import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { prisma, formatCharger, formatBooking } from './db.js';
import { queryCache } from './cache.js';
import { getNearbyPublicStations } from './stations.js';
import { resetAndSeedDatabase } from '../prisma/seed.js';
import {
  sendBookingConfirmationEmail,
  sendCancellationEmail,
  sendHostReservationEmail,
  sendSessionCompletedEmail,
  sendWelcomeEmail,
} from './email.js';
import {
  createRazorpayOrder,
  fetchRazorpayOrder,
  refundRazorpayPayment,
  verifyRazorpaySignature,
  verifyWebhookSignature,
} from './payments.js';
import {
  clearSessionCookie,
  createSessionRecord,
  extractToken,
  hashPassword,
  normalizeEmail,
  sanitizeUser,
  setSessionCookie,
  verifyPassword,
} from './auth.js';
import {
  chargerBaseSchema,
  createBookingSchema,
  createReviewSchema,
  loginSchema,
  pricingPreviewSchema,
  signupSchema,
  updateChargerSchema,
  updateProfileSchema,
  validate,
} from './validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

if (config.trustProxy) {
  app.set('trust proxy', 1);
}

// Security headers (CSP allows CARTO/OpenStreetMap tiles and Google Fonts)
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://checkout.razorpay.com'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://tile.openstreetmap.org',
          'https://*.tile.openstreetmap.org',
          'https://server.arcgisonline.com',
        ],
        connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
      },
    },
  })
);

// Gzip/Deflate compression for API JSON & static assets
app.use(compression({ threshold: 1024 }));

// Strict CORS allowlist
app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true); // same-origin / curl / health checks
      if (config.clientOrigins.includes(origin)) return cb(null, true);
      return cb(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: true,
  })
);

const MAX_PHOTOS_PER_CHARGER = 5;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB decoded
const PHOTO_SELECT = { id: true, isCover: true, sizeBytes: true, createdAt: true };

function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const photoUploadParser = express.json({ limit: '4mb' });

app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/payments/webhook') {
    return express.raw({ type: 'application/json', limit: '512kb' })(req, res, next);
  }
  if (req.method === 'POST' && /^\/api\/chargers\/[^/]+\/photos\/?$/.test(req.path)) {
    return photoUploadParser(req, res, next);
  }
  return express.json({ limit: '256kb' })(req, res, next);
});

// Structured lightweight request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api')) {
      const ms = Date.now() - start;
      const line = JSON.stringify({
        ts: new Date().toISOString(),
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms,
      });
      console.log(line);
    }
  });
  next();
});

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 15 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

app.use('/api', apiLimiter);

const PROMO_CODES = {
  CHARGE10: 0.1,
  FIRSTEV: 0.15,
  GREEN50: 'flat50',
};

function computePricing({ pricePerHour, durationHours, powerKw, promoCode }) {
  const subtotal = Math.round(Number(pricePerHour) * Number(durationHours));
  const cleanCode = (promoCode || '').trim().toUpperCase();
  let discount = 0;
  let appliedPromo = null;

  if (cleanCode && PROMO_CODES[cleanCode]) {
    const rule = PROMO_CODES[cleanCode];
    discount = rule === 'flat50' ? Math.min(50, subtotal) : Math.round(subtotal * rule);
    appliedPromo = cleanCode;
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const serviceFee = Math.round(discountedSubtotal * 0.1);
  const gst = Math.round(serviceFee * 0.18);
  const total = discountedSubtotal + serviceFee + gst;
  const estimatedKwh = Math.round(Number(powerKw) * Number(durationHours) * 0.9 * 10) / 10;

  return {
    subtotal,
    discount,
    promoCode: appliedPromo,
    serviceFee,
    gst,
    total,
    estimatedKwh,
  };
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function isScooterFriendly(charger) {
  const text = `${charger.vehicleSize || ''} ${charger.connectorType || ''} ${charger.title || ''} ${
    charger.chargerBrand || ''
  } ${(charger.amenities || []).join(' ')}`.toLowerCase();
  return (
    /2w|2-wheel|scooter|scooty|bike|ather|vida|ola|iqube|chetak|15a|portable/.test(text) ||
    Number(charger.powerKw) <= 3.5
  );
}

function isCarFriendly(charger) {
  const vs = String(charger.vehicleSize || '').toLowerCase();
  const conn = String(charger.connectorType || '').toLowerCase();
  if (vs.includes('2w only') || vs.includes('scooter only') || vs.includes('scooty only')) {
    return false;
  }
  if (['ather grid', 'vida / hero', 'ola / portable'].includes(conn)) {
    return vs.includes('suv') || vs.includes('sedan') || vs.includes('car');
  }
  return true;
}

function hasOverlap(existingBooking, { date, startHour, durationHours }) {
  if (existingBooking.status === 'cancelled') return false;
  if (existingBooking.date !== date) return false;
  const aStart = Number(existingBooking.startHour);
  const aEnd = aStart + Number(existingBooking.durationHours);
  const bStart = Number(startHour);
  const bEnd = bStart + Number(durationHours);
  return bStart < aEnd && aStart < bEnd;
}

function generateBookingId() {
  return `CB-${Math.floor(100000 + Math.random() * 900000)}`;
}

function generateTxnId() {
  return `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`;
}

function generatePin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function maskPublicCharger(charger, viewerId = null) {
  if (viewerId && charger.hostId === viewerId) {
    return { ...charger, isOwner: true };
  }
  const { gatePin, accessInstructions, address, ...pub } = charger;
  return {
    ...pub,
    address: `${charger.neighborhood}, ${charger.city}`,
    gatePin: null,
    accessInstructions: null,
    isOwner: false,
  };
}

function maskPendingBookingForViewer(booking, viewerId) {
  if (!booking) return booking;
  if (booking.status === 'pending' && booking.hostId !== viewerId) {
    return {
      ...booking,
      address: `${booking.neighborhood} (exact address unlocks after host approval)`,
      gatePin: null,
      accessInstructions: 'Waiting for host approval to unlock gate PIN and instructions.',
    };
  }
  return booking;
}

function buildEarningsChart(bookings) {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
    days.push({ date: iso, label, payout: 0, sessions: 0, kwh: 0 });
  }
  const byDate = new Map(days.map((d) => [d.date, d]));
  bookings.forEach((b) => {
    if (b.status === 'cancelled' || b.status === 'pending') return;
    const bucket = byDate.get(b.date);
    if (bucket) {
      bucket.payout += Math.max(0, Number(b.subtotal) - Number(b.discount || 0));
      bucket.sessions += 1;
      bucket.kwh = Math.round((bucket.kwh + Number(b.estimatedKwh || 0)) * 10) / 10;
    }
  });
  return days;
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Attach authenticated user from Prisma Session table
const attachUser = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    req.sessionToken = null;
    return next();
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user) {
    if (session) {
      await prisma.session.delete({ where: { token } }).catch(() => {});
    }
    req.user = null;
    req.sessionToken = null;
    return next();
  }

  req.user = session.user;
  req.sessionToken = token;
  next();
});

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

app.use('/api', attachUser);

// Health check
app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'chargebnb-api',
      env: config.nodeEnv,
      database: 'connected',
      demoMode: config.allowDemoReset,
      emailConfigured: Boolean(config.resendApiKey),
      paymentsConfigured: config.razorpayEnabled,
      paymentProvider: config.razorpayEnabled ? 'razorpay' : 'mock',
      cache: queryCache.stats(),
      time: new Date().toISOString(),
    });
  })
);

// ========================
// AUTH ROUTES
// ========================

app.post(
  '/api/auth/signup',
  authLimiter,
  asyncHandler(async (req, res) => {
    const check = validate(signupSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const { name, email, password, role, phone, vehicleModel } = check.data;
    const cleanEmail = normalizeEmail(email);

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Try logging in.' });
    }

    const { salt, hash } = hashPassword(password);
    const userId = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const sessionRecord = createSessionRecord(userId);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id: userId,
          name,
          email: cleanEmail,
          passwordSalt: salt,
          passwordHash: hash,
          role,
          phone,
          vehicleModel,
          memberSince: String(new Date().getFullYear()),
          superhost: false,
        },
      });
      await tx.session.create({
        data: {
          token: sessionRecord.token,
          userId: created.id,
          createdAt: new Date(sessionRecord.createdAt),
          expiresAt: new Date(sessionRecord.expiresAt),
        },
      });
      return created;
    });

    setSessionCookie(res, sessionRecord.token);
    // Fire-and-forget welcome email so signup never blocks on email API
    sendWelcomeEmail(user).catch(() => {});
    res.status(201).json({ user: sanitizeUser(user), token: sessionRecord.token });
  })
);

app.post(
  '/api/auth/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const check = validate(loginSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const { email, password } = check.data;
    const cleanEmail = normalizeEmail(email);

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const sessionRecord = createSessionRecord(user.id);
    await prisma.$transaction([
      prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
      prisma.session.create({
        data: {
          token: sessionRecord.token,
          userId: user.id,
          createdAt: new Date(sessionRecord.createdAt),
          expiresAt: new Date(sessionRecord.expiresAt),
        },
      }),
    ]);

    setSessionCookie(res, sessionRecord.token);
    res.json({ user: sanitizeUser(user), token: sessionRecord.token });
  })
);

app.post(
  '/api/auth/logout',
  asyncHandler(async (req, res) => {
    if (req.sessionToken) {
      await prisma.session.delete({ where: { token: req.sessionToken } }).catch(() => {});
    }
    clearSessionCookie(res);
    res.json({ loggedOut: true });
  })
);

app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  res.json({ user: sanitizeUser(req.user) });
});

app.patch(
  '/api/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const check = validate(updateProfileSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: check.data,
    });
    res.json({ user: sanitizeUser(updated) });
  })
);

// ========================
// CHARGER & REVIEW ROUTES
// ========================

app.get(
  '/api/chargers',
  asyncHandler(async (req, res) => {
    const {
      q = '',
      connector = '',
      minPower = 0,
      maxPrice = 99999,
      instantBook = '',
      availableNow = '',
      includeInactive = 'false',
      sort = 'recommended',
      vehicleType = '',
      userLat = '',
      userLng = '',
      radiusKm = '',
      page = '1',
      limit = '50',
    } = req.query;

    const safePage = Math.max(1, parseInt(String(page), 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));

    // Cache public (non-user-specific) charger queries for 15s
    const cacheKey = `chargers:${JSON.stringify({
      q: String(q).trim().toLowerCase(),
      connector,
      minPower,
      maxPrice,
      instantBook,
      availableNow,
      includeInactive,
      sort,
      vehicleType,
      userLat,
      userLng,
      radiusKm,
      page: safePage,
      limit: safeLimit,
    })}`;

    let payload = !req.user ? queryCache.get(cacheKey) : null;
    if (!payload) {
      const where = {};
      if (includeInactive !== 'true') {
        where.active = true;
      }
      if (connector && connector !== 'All') {
        where.connectorType = String(connector);
      }
      const minP = Number(minPower);
      if (!Number.isNaN(minP) && minP > 0) {
        where.powerKw = { gte: minP };
      }
      const maxPr = Number(maxPrice);
      if (!Number.isNaN(maxPr) && maxPr > 0) {
        where.pricePerHour = { lte: Math.floor(maxPr) };
      }
      if (instantBook === 'true') {
        where.instantBook = true;
      }
      if (availableNow === 'true') {
        where.availableNow = true;
      }

      // Push text search directly into PostgreSQL
      const query = String(q).trim();
      if (query) {
        where.OR = [
          { title: { contains: query, mode: 'insensitive' } },
          { neighborhood: { contains: query, mode: 'insensitive' } },
          { city: { contains: query, mode: 'insensitive' } },
          { connectorType: { contains: query, mode: 'insensitive' } },
          { chargerBrand: { contains: query, mode: 'insensitive' } },
        ];
      }

      // Geo bounding-box SQL pre-filter so Haversine only runs on nearby rows
      const parsedLat = userLat !== '' ? Number(userLat) : NaN;
      const parsedLng = userLng !== '' ? Number(userLng) : NaN;
      const hasUserCoords =
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= -90 &&
        parsedLat <= 90 &&
        parsedLng >= -180 &&
        parsedLng <= 180;
      const rad = Number(radiusKm);
      if (hasUserCoords && Number.isFinite(rad) && rad > 0) {
        const latDelta = rad / 111.0;
        const lngDelta = rad / (111.0 * Math.max(0.2, Math.cos((parsedLat * Math.PI) / 180)));
        where.lat = { gte: parsedLat - latDelta, lte: parsedLat + latDelta };
        where.lng = { gte: parsedLng - lngDelta, lte: parsedLng + lngDelta };
      }

      // Push sort order into PostgreSQL when possible
      let orderBy;
      switch (sort) {
        case 'price_asc':
          orderBy = { pricePerHour: 'asc' };
          break;
        case 'price_desc':
          orderBy = { pricePerHour: 'desc' };
          break;
        case 'power_desc':
          orderBy = { powerKw: 'desc' };
          break;
        case 'rating_desc':
          orderBy = { rating: 'desc' };
          break;
        default:
          orderBy = { createdAt: 'desc' };
      }

      const rows = await prisma.charger.findMany({
        where,
        orderBy,
        include: {
          photos: { select: PHOTO_SELECT, orderBy: { createdAt: 'asc' } },
        },
      });
      let list = rows.map(formatCharger);

      if (vehicleType === 'scooter') {
        list = list.filter(isScooterFriendly);
      } else if (vehicleType === 'car') {
        list = list.filter(isCarFriendly);
      }

      if (hasUserCoords) {
        list = list.map((c) => ({
          ...c,
          distanceKm: haversineKm(parsedLat, parsedLng, c.lat, c.lng),
          distanceIsLive: true,
        }));
        if (Number.isFinite(rad) && rad > 0) {
          list = list.filter((c) => c.distanceKm <= rad);
        }
      }

      if (sort === 'distance') {
        list.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
      } else if (sort === 'recommended') {
        list.sort((a, b) => {
          const scoreA = (a.hostSuperhost ? 1 : 0) + (a.availableNow ? 0.5 : 0) + a.rating / 5;
          const scoreB = (b.hostSuperhost ? 1 : 0) + (b.availableNow ? 0.5 : 0) + b.rating / 5;
          return scoreB - scoreA;
        });
      }

      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const start = (safePage - 1) * safeLimit;
      const pageItems = list.slice(start, start + safeLimit);

      payload = {
        items: pageItems,
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      };
      if (!req.user) {
        queryCache.set(cacheKey, payload);
      }
    }

    const masked = payload.items.map((c) => maskPublicCharger(c, req.user?.id));
    res.json({
      chargers: masked,
      total: payload.total,
      page: payload.page,
      limit: payload.limit,
      totalPages: payload.totalPages,
      hasMore: payload.hasMore,
    });
  })
);

app.get(
  '/api/stations/nearby',
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = req.query.radiusKm !== undefined ? Number(req.query.radiusKm) : 12;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }

    const result = await getNearbyPublicStations({ lat, lng, radiusKm });
    res.json(result);
  })
);

app.get(
  '/api/chargers/:id',
  asyncHandler(async (req, res) => {
    const row = await prisma.charger.findUnique({
      where: { id: req.params.id },
      include: {
        photos: { select: PHOTO_SELECT, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!row) {
      return res.status(404).json({ error: 'Charger not found' });
    }

    const [bookedSlots, reviews] = await Promise.all([
      prisma.booking.findMany({
        where: { chargerId: row.id, status: { not: 'cancelled' } },
        select: { date: true, startHour: true, durationHours: true, status: true },
      }),
      prisma.review.findMany({
        where: { chargerId: row.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          authorName: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      }),
    ]);

    res.json({
      charger: maskPublicCharger(formatCharger(row), req.user?.id),
      bookedSlots,
      reviews,
    });
  })
);

app.get(
  '/api/chargers/:id/reviews',
  asyncHandler(async (req, res) => {
    const reviews = await prisma.review.findMany({
      where: { chargerId: req.params.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        authorName: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });
    res.json({ reviews, total: reviews.length });
  })
);

app.post(
  '/api/chargers/:id/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    const check = validate(createReviewSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const { bookingId, rating, comment } = check.data;

    const result = await prisma.$transaction(async (tx) => {
      const charger = await tx.charger.findUnique({ where: { id: req.params.id } });
      if (!charger) {
        return { errorStatus: 404, error: 'Charger not found.' };
      }
      if (charger.hostId === req.user.id) {
        return { errorStatus: 403, error: 'Hosts cannot review their own charger.' };
      }

      // Require a real non-cancelled booking by this driver for verified reviews
      let targetBooking = null;
      if (bookingId) {
        targetBooking = await tx.booking.findUnique({
          where: { id: bookingId },
          include: { review: true },
        });
        if (!targetBooking || targetBooking.chargerId !== charger.id) {
          return { errorStatus: 404, error: 'Booking not found for this charger.' };
        }
        if (targetBooking.driverId !== req.user.id) {
          return { errorStatus: 403, error: 'You can only review your own bookings.' };
        }
        if (targetBooking.status === 'cancelled') {
          return { errorStatus: 400, error: 'Cancelled bookings cannot be reviewed.' };
        }
        if (targetBooking.review) {
          return { errorStatus: 409, error: 'You already reviewed this booking.' };
        }
      } else {
        targetBooking = await tx.booking.findFirst({
          where: {
            chargerId: charger.id,
            driverId: req.user.id,
            status: { not: 'cancelled' },
            review: null,
          },
          orderBy: { createdAt: 'desc' },
        });
        if (!targetBooking) {
          return {
            errorStatus: 403,
            error: 'Book this charger first to leave a verified review.',
          };
        }
      }

      const review = await tx.review.create({
        data: {
          chargerId: charger.id,
          bookingId: targetBooking.id,
          authorId: req.user.id,
          authorName: req.user.name,
          rating,
          comment,
        },
        select: {
          id: true,
          chargerId: true,
          bookingId: true,
          authorName: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      });

      // Incrementally update average rating on the charger
      const prevCount = charger.reviewsCount || 0;
      const newCount = prevCount + 1;
      const newRating = Number((((charger.rating * prevCount) + rating) / newCount).toFixed(2));

      await tx.charger.update({
        where: { id: charger.id },
        data: { rating: newRating, reviewsCount: newCount },
      });

      return { review, rating: newRating, reviewsCount: newCount };
    });

    if (result.error) {
      return res.status(result.errorStatus).json({ error: result.error });
    }
    queryCache.invalidatePrefix('chargers:');
    res.status(201).json(result);
  })
);

app.post(
  '/api/chargers',
  requireAuth,
  asyncHandler(async (req, res) => {
    const check = validate(chargerBaseSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const body = check.data;

    const count = await prisma.charger.count();
    const id = `chg-${Date.now().toString(36)}`;
    const scenes = ['solar', 'villa', 'garage', 'basement', 'carport', 'fastbay'];
    const themes = ['emerald', 'teal', 'sky', 'indigo', 'cyan', 'slate'];

    const lat = body.lat ?? 12.95 + (Math.random() - 0.5) * 0.08;
    const lng = body.lng ?? 77.63 + (Math.random() - 0.5) * 0.08;
    const amenities =
      Array.isArray(body.amenities) && body.amenities.length > 0 ? body.amenities : ['Covered', 'CCTV'];

    const created = await prisma.$transaction(async (tx) => {
      const charger = await tx.charger.create({
        data: {
          id,
          hostId: req.user.id,
          hostName: req.user.name,
          hostSince: req.user.memberSince || '2026',
          hostResponseTime: '~5 mins',
          hostSuperhost: Boolean(req.user.superhost),
          title: body.title,
          neighborhood: body.neighborhood,
          city: body.city,
          address: body.address,
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          connectorType: body.connectorType,
          powerKw: body.powerKw,
          chargerBrand: body.chargerBrand || `${body.powerKw}kW Smart Wallbox`,
          pricePerHour: body.pricePerHour,
          rating: 5.0,
          reviewsCount: 0,
          distanceKm: Number((1.2 + Math.random() * 6.5).toFixed(1)),
          parkingType: body.parkingType,
          instantBook: body.instantBook,
          availableNow: body.availableNow,
          active: true,
          openHour: body.openHour,
          closeHour: Math.max(body.openHour + 1, body.closeHour),
          amenitiesJson: JSON.stringify(amenities),
          vehicleSize: body.vehicleSize,
          cableIncluded: body.cableIncluded,
          accessInstructions:
            body.accessInstructions ||
            'Park inside the marked bay and enter your booking PIN on the gate keypad.',
          gatePin: body.gatePin || generatePin(),
          description:
            body.description ||
            `Clean, reliable ${body.powerKw} kW ${body.connectorType} home EV charger available for easy neighborhood top-ups.`,
          visualTheme: body.visualTheme || themes[count % themes.length],
          sceneType: body.sceneType || scenes[count % scenes.length],
        },
      });

      if (req.user.role === 'driver') {
        await tx.user.update({
          where: { id: req.user.id },
          data: { role: 'both' },
        });
      }

      return charger;
    });

    queryCache.invalidatePrefix('chargers:');
    res.status(201).json({ charger: formatCharger(created) });
  })
);

app.patch(
  '/api/chargers/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.charger.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Charger not found' });
    }
    if (existing.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own charger listings.' });
    }

    const check = validate(updateChargerSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }

    const { amenities, ...rest } = check.data;
    const data = { ...rest };
    if (amenities !== undefined) {
      data.amenitiesJson = JSON.stringify(amenities);
    }

    const updated = await prisma.charger.update({
      where: { id: req.params.id },
      data,
    });
    queryCache.invalidatePrefix('chargers:');
    res.json({ charger: formatCharger(updated) });
  })
);

app.delete(
  '/api/chargers/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.charger.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Charger not found' });
    }
    if (existing.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own charger listings.' });
    }
    await prisma.charger.delete({ where: { id: req.params.id } });
    queryCache.invalidatePrefix('chargers:');
    res.json({ deleted: true, id: req.params.id });
  })
);

// ========================
// CHARGER PHOTO ROUTES
// ========================

app.get(
  '/api/photos/:id',
  asyncHandler(async (req, res) => {
    const photo = await prisma.chargerPhoto.findUnique({
      where: { id: req.params.id },
      select: { id: true, mimeType: true, data: true, sizeBytes: true },
    });
    if (!photo) {
      return res.status(404).json({ error: 'Photo not found.' });
    }
    const etag = `"photo-${photo.id}"`;
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    const buf = Buffer.isBuffer(photo.data) ? photo.data : Buffer.from(photo.data);
    res.setHeader('Content-Type', photo.mimeType);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', etag);
    res.end(buf);
  })
);

app.post(
  '/api/chargers/:id/photos',
  requireAuth,
  asyncHandler(async (req, res) => {
    const charger = await prisma.charger.findUnique({
      where: { id: req.params.id },
      include: { photos: { select: PHOTO_SELECT } },
    });
    if (!charger) {
      return res.status(404).json({ error: 'Charger not found.' });
    }
    if (charger.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You can only upload photos to your own chargers.' });
    }
    if (charger.photos.length >= MAX_PHOTOS_PER_CHARGER) {
      return res
        .status(400)
        .json({ error: `Maximum of ${MAX_PHOTOS_PER_CHARGER} photos per charger.` });
    }

    const rawBase64 = String(req.body?.base64 || '').trim();
    const cleaned = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    if (!cleaned) {
      return res.status(400).json({ error: 'No image data provided.' });
    }

    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_PHOTO_BYTES) {
      return res.status(400).json({ error: 'Image must be smaller than 2 MB.' });
    }

    const detectedMime = detectImageMime(buffer);
    if (!detectedMime) {
      return res
        .status(400)
        .json({ error: 'Unsupported image format. Upload JPEG, PNG, or WebP only.' });
    }

    const makeCover = Boolean(req.body?.isCover) || charger.photos.length === 0;

    const photo = await prisma.$transaction(async (tx) => {
      if (makeCover) {
        await tx.chargerPhoto.updateMany({
          where: { chargerId: charger.id, isCover: true },
          data: { isCover: false },
        });
      }
      return tx.chargerPhoto.create({
        data: {
          chargerId: charger.id,
          mimeType: detectedMime,
          data: buffer,
          sizeBytes: buffer.length,
          isCover: makeCover,
        },
        select: PHOTO_SELECT,
      });
    });

    queryCache.invalidatePrefix('chargers:');
    res.status(201).json({
      photo: {
        id: photo.id,
        url: `/api/photos/${photo.id}`,
        isCover: photo.isCover,
        sizeBytes: photo.sizeBytes,
      },
    });
  })
);

app.patch(
  '/api/chargers/:id/photos/:photoId/cover',
  requireAuth,
  asyncHandler(async (req, res) => {
    const charger = await prisma.charger.findUnique({ where: { id: req.params.id } });
    if (!charger) return res.status(404).json({ error: 'Charger not found.' });
    if (charger.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You can only manage photos on your own chargers.' });
    }

    const photo = await prisma.chargerPhoto.findFirst({
      where: { id: req.params.photoId, chargerId: charger.id },
    });
    if (!photo) return res.status(404).json({ error: 'Photo not found.' });

    await prisma.$transaction([
      prisma.chargerPhoto.updateMany({
        where: { chargerId: charger.id },
        data: { isCover: false },
      }),
      prisma.chargerPhoto.update({
        where: { id: photo.id },
        data: { isCover: true },
      }),
    ]);

    queryCache.invalidatePrefix('chargers:');
    res.json({ updated: true, coverPhotoId: photo.id });
  })
);

app.delete(
  '/api/chargers/:id/photos/:photoId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const charger = await prisma.charger.findUnique({ where: { id: req.params.id } });
    if (!charger) return res.status(404).json({ error: 'Charger not found.' });
    if (charger.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete photos on your own chargers.' });
    }

    const target = await prisma.chargerPhoto.findFirst({
      where: { id: req.params.photoId, chargerId: charger.id },
    });
    if (!target) return res.status(404).json({ error: 'Photo not found.' });

    await prisma.$transaction(async (tx) => {
      await tx.chargerPhoto.delete({ where: { id: target.id } });
      if (target.isCover) {
        const next = await tx.chargerPhoto.findFirst({
          where: { chargerId: charger.id },
          orderBy: { createdAt: 'asc' },
        });
        if (next) {
          await tx.chargerPhoto.update({
            where: { id: next.id },
            data: { isCover: true },
          });
        }
      }
    });

    queryCache.invalidatePrefix('chargers:');
    res.json({ deleted: true, id: target.id });
  })
);

// ========================
// PAYMENT ROUTES (RAZORPAY)
// ========================

app.post(
  '/api/payments/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const check = validate(createBookingSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const { chargerId, date, startHour, durationHours, promoCode } = check.data;

    const charger = await prisma.charger.findUnique({ where: { id: chargerId } });
    if (!charger) {
      return res.status(404).json({ error: 'Charger not found.' });
    }
    if (!charger.active) {
      return res.status(409).json({ error: 'This charger is currently paused by the host.' });
    }

    const sameDayBookings = await prisma.booking.findMany({
      where: { chargerId: charger.id, date, status: { not: 'cancelled' } },
    });
    const conflict = sameDayBookings.find((b) =>
      hasOverlap(b, { date, startHour, durationHours })
    );
    if (conflict) {
      return res.status(409).json({
        error: `That time slot overlaps with an existing reservation (${conflict.startHour}:00–${
          conflict.startHour + conflict.durationHours
        }:00). Please pick another slot.`,
      });
    }

    const pricing = computePricing({
      pricePerHour: charger.pricePerHour,
      durationHours,
      powerKw: charger.powerKw,
      promoCode,
    });

    if (!config.razorpayEnabled) {
      return res.json({ mode: 'mock', pricing });
    }

    const amountPaise = Math.round(pricing.total * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({ error: 'Minimum payment amount is ₹1 (100 paise).' });
    }
    const receipt = `cb_${Date.now().toString(36)}`;
    let order;
    try {
      order = await createRazorpayOrder({
        amountPaise,
        receipt,
        notes: {
          chargerId: charger.id,
          date,
          startHour: String(startHour),
          durationHours: String(durationHours),
          userId: req.user.id,
        },
      });
    } catch (err) {
      const msg = err?.error?.description || err?.message || 'Failed to create Razorpay order.';
      return res.status(500).json({ error: msg });
    }

    res.json({
      mode: 'razorpay',
      orderId: order.id,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: config.razorpayKeyId,
      pricing,
    });
  })
);

app.post(
  '/api/payments/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!config.razorpayEnabled) {
      return res.status(400).json({ error: 'Razorpay is not configured on this server.' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingDraft } =
      req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing Razorpay payment confirmation fields.' });
    }

    // 1. Cryptographic HMAC-SHA256 verification
    const validSig = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!validSig) {
      return res.status(400).json({ error: 'Invalid payment signature. Verification failed.' });
    }

    const check = validate(createBookingSchema, bookingDraft);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const {
      chargerId,
      date,
      startHour,
      durationHours,
      driverName,
      driverEmail,
      vehicleModel,
      promoCode,
    } = check.data;

    // 2. Prevent replay / reuse of a payment ID
    const existingTxn = await prisma.booking.findFirst({
      where: { transactionId: String(razorpay_payment_id) },
    });
    if (existingTxn) {
      return res.status(409).json({ error: 'This payment has already been used for a booking.' });
    }

    // 3. Recompute server-side amount & cross-check against Razorpay order
    const chargerCheck = await prisma.charger.findUnique({ where: { id: chargerId } });
    if (!chargerCheck) {
      return res.status(404).json({ error: 'Charger not found.' });
    }
    const pricing = computePricing({
      pricePerHour: chargerCheck.pricePerHour,
      durationHours,
      powerKw: chargerCheck.powerKw,
      promoCode,
    });
    const expectedPaise = Math.round(pricing.total * 100);
    const order = await fetchRazorpayOrder(razorpay_order_id);
    if (Number(order.amount) !== expectedPaise) {
      return res.status(400).json({ error: 'Payment amount mismatch. Please contact support.' });
    }

    // 4. Atomically verify slot & insert booking
    const result = await prisma.$transaction(async (tx) => {
      const charger = await tx.charger.findUnique({ where: { id: chargerId } });
      if (!charger || !charger.active) {
        return { errorStatus: 409, error: 'Charger is no longer available.' };
      }
      const sameDayBookings = await tx.booking.findMany({
        where: { chargerId: charger.id, date, status: { not: 'cancelled' } },
      });
      const conflict = sameDayBookings.find((b) =>
        hasOverlap(b, { date, startHour, durationHours })
      );
      if (conflict) {
        return {
          errorStatus: 409,
          error: 'Slot was just booked by someone else. Your payment will be refunded automatically.',
          shouldRefund: true,
        };
      }

      const initialStatus = charger.instantBook ? 'confirmed' : 'pending';
      const booking = await tx.booking.create({
        data: {
          id: generateBookingId(),
          chargerId: charger.id,
          chargerTitle: charger.title,
          neighborhood: charger.neighborhood,
          address: charger.address,
          hostId: charger.hostId,
          hostName: charger.hostName,
          driverId: req.user.id,
          driverName: driverName || req.user.name,
          driverEmail: driverEmail || req.user.email,
          vehicleModel: vehicleModel || req.user.vehicleModel || 'EV',
          connectorType: charger.connectorType,
          powerKw: charger.powerKw,
          date,
          startHour,
          durationHours,
          estimatedKwh: pricing.estimatedKwh,
          pricePerHour: charger.pricePerHour,
          subtotal: pricing.subtotal,
          discount: pricing.discount,
          promoCode: pricing.promoCode,
          serviceFee: pricing.serviceFee,
          gst: pricing.gst,
          total: pricing.total,
          paymentMethod: 'Razorpay (UPI / Card / Netbanking)',
          transactionId: String(razorpay_payment_id),
          gatePin: charger.gatePin || generatePin(),
          accessInstructions: charger.accessInstructions,
          status: initialStatus,
        },
      });
      return { booking };
    });

    if (result.error) {
      if (result.shouldRefund) {
        await refundRazorpayPayment(razorpay_payment_id, expectedPaise);
      }
      return res.status(result.errorStatus).json({ error: result.error });
    }

    const rawFormatted = formatBooking(result.booking);
    if (rawFormatted.status === 'confirmed') {
      sendBookingConfirmationEmail(rawFormatted).catch(() => {});
    }
    prisma.user
      .findUnique({ where: { id: rawFormatted.hostId }, select: { email: true, name: true } })
      .then((host) => {
        if (host?.email) {
          sendHostReservationEmail({
            booking: rawFormatted,
            hostEmail: host.email,
            hostName: host.name,
          }).catch(() => {});
        }
      })
      .catch(() => {});

    res.status(201).json({
      booking: maskPendingBookingForViewer(rawFormatted, req.user.id),
      emailConfigured: Boolean(config.resendApiKey),
      paymentProvider: 'razorpay',
    });
  })
);

app.post('/api/payments/webhook', (req, res) => {
  const sig = req.headers['x-razorpay-signature'];
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!config.razorpayWebhookSecret) {
    return res.status(200).json({ received: true, verified: false });
  }
  if (!verifyWebhookSignature(rawBody, sig)) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }
  try {
    const event = JSON.parse(rawBody);
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'info',
        event: 'razorpay_webhook',
        type: event?.event,
      })
    );
  } catch {
    // ignore malformed event payload log
  }
  res.json({ received: true, verified: true });
});

// ========================
// BOOKING ROUTES
// ========================

app.get(
  '/api/bookings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { role = 'driver', chargerId, page = '1', limit = '50' } = req.query;
    const safePage = Math.max(1, parseInt(String(page), 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const where = {};

    if (chargerId) {
      where.chargerId = String(chargerId);
    }
    if (role === 'host') {
      where.hostId = req.user.id;
    } else if (role === 'all') {
      where.OR = [{ driverId: req.user.id }, { hostId: req.user.id }];
    } else {
      where.driverId = req.user.id;
    }

    const [rows, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: { review: { select: { id: true, rating: true, comment: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      prisma.booking.count({ where }),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    res.json({
      bookings: rows.map((r) => maskPendingBookingForViewer(formatBooking(r), req.user.id)),
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasMore: safePage < totalPages,
    });
  })
);

app.post(
  '/api/pricing/preview',
  asyncHandler(async (req, res) => {
    const check = validate(pricingPreviewSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const { chargerId, durationHours, promoCode } = check.data;
    const charger = await prisma.charger.findUnique({ where: { id: chargerId } });
    if (!charger) {
      return res.status(404).json({ error: 'Charger not found' });
    }
    const pricing = computePricing({
      pricePerHour: charger.pricePerHour,
      durationHours,
      powerKw: charger.powerKw,
      promoCode,
    });
    const promoValid = promoCode ? Boolean(pricing.promoCode) : true;
    res.json({ pricing, promoValid });
  })
);

app.post(
  '/api/bookings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const check = validate(createBookingSchema, req.body);
    if (!check.ok) {
      return res.status(400).json({ error: check.error, details: check.details });
    }
    const {
      chargerId,
      date,
      startHour,
      durationHours,
      driverName,
      driverEmail,
      vehicleModel,
      paymentMethod,
      promoCode,
    } = check.data;

    const result = await prisma.$transaction(async (tx) => {
      const charger = await tx.charger.findUnique({ where: { id: chargerId } });
      if (!charger) {
        return { errorStatus: 404, error: 'Charger not found.' };
      }
      if (!charger.active) {
        return { errorStatus: 409, error: 'This charger is currently paused by the host.' };
      }

      const sameDayBookings = await tx.booking.findMany({
        where: { chargerId: charger.id, date, status: { not: 'cancelled' } },
      });

      const conflict = sameDayBookings.find((b) =>
        hasOverlap(b, { date, startHour, durationHours })
      );
      if (conflict) {
        return {
          errorStatus: 409,
          error: `That time slot overlaps with an existing reservation (${conflict.startHour}:00–${
            conflict.startHour + conflict.durationHours
          }:00). Please pick another slot.`,
        };
      }

      const pricing = computePricing({
        pricePerHour: charger.pricePerHour,
        durationHours,
        powerKw: charger.powerKw,
        promoCode,
      });

      const initialStatus = charger.instantBook ? 'confirmed' : 'pending';

      const booking = await tx.booking.create({
        data: {
          id: generateBookingId(),
          chargerId: charger.id,
          chargerTitle: charger.title,
          neighborhood: charger.neighborhood,
          address: charger.address,
          hostId: charger.hostId,
          hostName: charger.hostName,
          driverId: req.user.id,
          driverName: driverName || req.user.name,
          driverEmail: driverEmail || req.user.email,
          vehicleModel: vehicleModel || req.user.vehicleModel || 'EV',
          connectorType: charger.connectorType,
          powerKw: charger.powerKw,
          date,
          startHour,
          durationHours,
          estimatedKwh: pricing.estimatedKwh,
          pricePerHour: charger.pricePerHour,
          subtotal: pricing.subtotal,
          discount: pricing.discount,
          promoCode: pricing.promoCode,
          serviceFee: pricing.serviceFee,
          gst: pricing.gst,
          total: pricing.total,
          paymentMethod: paymentMethod || 'UPI •••• @okaxis',
          transactionId: generateTxnId(),
          gatePin: charger.gatePin || generatePin(),
          accessInstructions: charger.accessInstructions,
          status: initialStatus,
        },
      });

      return { booking };
    });

    if (result.error) {
      return res.status(result.errorStatus).json({ error: result.error });
    }
    const rawFormatted = formatBooking(result.booking);
    // Only send gate-PIN confirmation email immediately when instant-booked
    if (rawFormatted.status === 'confirmed') {
      sendBookingConfirmationEmail(rawFormatted).catch(() => {});
    }
    prisma.user
      .findUnique({ where: { id: rawFormatted.hostId }, select: { email: true, name: true } })
      .then((host) => {
        if (host?.email) {
          sendHostReservationEmail({
            booking: rawFormatted,
            hostEmail: host.email,
            hostName: host.name,
          }).catch(() => {});
        }
      })
      .catch(() => {});

    res.status(201).json({
      booking: maskPendingBookingForViewer(rawFormatted, req.user.id),
      emailConfigured: Boolean(config.resendApiKey),
    });
  })
);

app.post(
  '/api/bookings/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (existing.driverId !== req.user.id && existing.hostId !== req.user.id) {
      return res.status(403).json({ error: 'You do not have permission to cancel this booking.' });
    }
    const updated = await prisma.booking.update({
      where: { id: req.params.id },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });
    const formatted = formatBooking(updated);
    // Automatically refund if paid through Razorpay
    const refund = await refundRazorpayPayment(
      formatted.transactionId,
      Math.round(Number(formatted.total) * 100)
    );
    sendCancellationEmail({
      booking: formatted,
      recipientEmail: formatted.driverEmail,
      recipientName: formatted.driverName,
    }).catch(() => {});
    prisma.user
      .findUnique({ where: { id: formatted.hostId }, select: { email: true, name: true } })
      .then((host) => {
        if (host?.email && host.email !== formatted.driverEmail) {
          sendCancellationEmail({
            booking: formatted,
            recipientEmail: host.email,
            recipientName: host.name,
          }).catch(() => {});
        }
      })
      .catch(() => {});

    res.json({ booking: formatted, refunded: Boolean(refund?.refunded), refundId: refund?.refundId || null });
  })
);

app.post(
  '/api/bookings/:id/approve',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (existing.hostId !== req.user.id) {
      return res.status(403).json({ error: 'Only the host can approve this booking.' });
    }
    if (existing.status !== 'pending') {
      return res.status(409).json({ error: `Cannot approve a booking with status "${existing.status}".` });
    }

    const updated = await prisma.booking.update({
      where: { id: req.params.id },
      data: { status: 'confirmed' },
    });
    const formatted = formatBooking(updated);
    sendBookingConfirmationEmail(formatted).catch(() => {});
    res.json({ booking: formatted });
  })
);

app.post(
  '/api/bookings/:id/complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    const existing = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (existing.hostId !== req.user.id) {
      return res.status(403).json({ error: 'Only the host can mark a session complete.' });
    }
    if (existing.status !== 'confirmed') {
      return res
        .status(409)
        .json({ error: `Only confirmed bookings can be marked complete (current: "${existing.status}").` });
    }

    const updated = await prisma.booking.update({
      where: { id: req.params.id },
      data: { status: 'completed' },
    });
    const formatted = formatBooking(updated);
    sendSessionCompletedEmail(formatted).catch(() => {});
    res.json({ booking: formatted });
  })
);

// ========================
// HOST DASHBOARD
// ========================

app.get(
  '/api/host/summary',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [chargerRows, bookingRows] = await Promise.all([
      prisma.charger.findMany({
        where: { hostId: req.user.id },
        include: { photos: { select: PHOTO_SELECT, orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.booking.findMany({ where: { hostId: req.user.id }, orderBy: { createdAt: 'desc' } }),
    ]);

    const myChargers = chargerRows.map(formatCharger);
    const myBookings = bookingRows.map(formatBooking);
    const earnedBookings = myBookings.filter(
      (b) => b.status === 'confirmed' || b.status === 'completed'
    );

    const grossEarnings = earnedBookings.reduce(
      (sum, b) => sum + Math.max(0, b.subtotal - (b.discount || 0)),
      0
    );
    const totalKwh =
      Math.round(earnedBookings.reduce((sum, b) => sum + (b.estimatedKwh || 0), 0) * 10) / 10;
    const activeCount = myChargers.filter((c) => c.active !== false).length;
    const pendingCount = myBookings.filter((b) => b.status === 'pending').length;
    const upcomingCount = myBookings.filter((b) => b.status === 'confirmed').length;
    const completedSessions = myBookings.filter((b) => b.status === 'completed').length;
    const cancelledCount = myBookings.filter((b) => b.status === 'cancelled').length;
    const rated = myChargers.filter((c) => c.reviewsCount > 0);
    const avgRating =
      rated.length > 0 ? Number((rated.reduce((s, c) => s + c.rating, 0) / rated.length).toFixed(2)) : 5.0;

    const earningsChart = buildEarningsChart(myBookings);
    const chargerBreakdown = myChargers.map((c) => {
      const chgBookings = earnedBookings.filter((b) => b.chargerId === c.id);
      return {
        id: c.id,
        title: c.title,
        sessions: chgBookings.length,
        payout: chgBookings.reduce((s, b) => s + Math.max(0, b.subtotal - (b.discount || 0)), 0),
      };
    });

    res.json({
      hostId: req.user.id,
      chargers: myChargers,
      bookings: myBookings,
      earningsChart,
      chargerBreakdown,
      stats: {
        grossEarnings,
        totalKwh,
        activeCount,
        totalListings: myChargers.length,
        pendingCount,
        upcomingCount,
        completedSessions,
        cancelledCount,
        avgRating,
      },
    });
  })
);

// Demo reset — disabled by default in production!
app.post(
  '/api/reset',
  asyncHandler(async (req, res) => {
    if (!config.allowDemoReset) {
      return res.status(403).json({ error: 'Demo reset is disabled in production.' });
    }
    const counts = await resetAndSeedDatabase(prisma);
    queryCache.clear();
    clearSessionCookie(res);
    res.json({ reset: true, ...counts });
  })
);

// Serve production frontend build with immutable hashed asset caching
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      maxAge: config.isProd ? '365d' : 0,
      immutable: config.isProd,
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
      },
    })
  );
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(path.join(clientDist, 'index.html'));
    } else {
      res.status(404).json({ error: 'API route not found' });
    }
  });
} else {
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'error',
      path: req.path,
      code: err?.code,
      message: err?.message,
    })
  );
  if (err?.message === 'Origin not allowed by CORS policy.') {
    return res.status(403).json({ error: err.message });
  }
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

const server = app.listen(config.port, () => {
  console.log(
    `ChargeBnB API (${config.nodeEnv}) running on http://localhost:${config.port} [demoReset=${config.allowDemoReset}]`
  );
});

// Tune keep-alive timeouts higher than reverse proxies (Render / Cloudflare / ALB)
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

// Graceful shutdown
async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
