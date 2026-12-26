import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { prisma, formatCharger, formatBooking } from './db.js';
import { resetAndSeedDatabase } from '../prisma/seed.js';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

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

// Wrap async Express route handlers to forward errors cleanly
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

// Health check (verifies DB connectivity)
app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'chargebnb-api',
      database: 'connected',
      time: new Date().toISOString(),
    });
  })
);

// ========================
// AUTH ROUTES
// ========================

app.post(
  '/api/auth/signup',
  asyncHandler(async (req, res) => {
    const { name, email, password, role = 'both', phone = '', vehicleModel = '' } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || '');

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const validRoles = ['driver', 'host', 'both'];
    const assignedRole = validRoles.includes(role) ? role : 'both';

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Try logging in.' });
    }

    const { salt, hash } = hashPassword(cleanPassword);
    const userId = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const sessionRecord = createSessionRecord(userId);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          id: userId,
          name: cleanName,
          email: cleanEmail,
          passwordSalt: salt,
          passwordHash: hash,
          role: assignedRole,
          phone: String(phone || '').trim(),
          vehicleModel: String(vehicleModel || '').trim(),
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
    res.status(201).json({ user: sanitizeUser(user), token: sessionRecord.token });
  })
);

app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user || !verifyPassword(cleanPassword, user.passwordSalt, user.passwordHash)) {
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
    const { name, phone, vehicleModel, role } = req.body || {};
    const data = {};

    if (name !== undefined && String(name).trim().length >= 2) {
      data.name = String(name).trim();
    }
    if (phone !== undefined) {
      data.phone = String(phone).trim();
    }
    if (vehicleModel !== undefined) {
      data.vehicleModel = String(vehicleModel).trim();
    }
    if (role && ['driver', 'host', 'both'].includes(role)) {
      data.role = role;
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data,
    });
    res.json({ user: sanitizeUser(updated) });
  })
);

// ========================
// CHARGER ROUTES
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
    } = req.query;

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

    const rows = await prisma.charger.findMany({ where });
    let list = rows.map(formatCharger);

    const query = String(q).trim().toLowerCase();
    if (query) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(query) ||
          c.neighborhood.toLowerCase().includes(query) ||
          c.city.toLowerCase().includes(query) ||
          c.connectorType.toLowerCase().includes(query) ||
          (c.chargerBrand || '').toLowerCase().includes(query)
      );
    }

    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.pricePerHour - b.pricePerHour);
        break;
      case 'price_desc':
        list.sort((a, b) => b.pricePerHour - a.pricePerHour);
        break;
      case 'power_desc':
        list.sort((a, b) => b.powerKw - a.powerKw);
        break;
      case 'rating_desc':
        list.sort((a, b) => b.rating - a.rating);
        break;
      case 'distance':
        list.sort((a, b) => (a.distanceKm || 99) - (b.distanceKm || 99));
        break;
      default:
        list.sort((a, b) => {
          const scoreA = (a.hostSuperhost ? 1 : 0) + (a.availableNow ? 0.5 : 0) + a.rating / 5;
          const scoreB = (b.hostSuperhost ? 1 : 0) + (b.availableNow ? 0.5 : 0) + b.rating / 5;
          return scoreB - scoreA;
        });
    }

    const masked = list.map((c) => maskPublicCharger(c, req.user?.id));
    res.json({ chargers: masked, total: masked.length });
  })
);

app.get(
  '/api/chargers/:id',
  asyncHandler(async (req, res) => {
    const row = await prisma.charger.findUnique({ where: { id: req.params.id } });
    if (!row) {
      return res.status(404).json({ error: 'Charger not found' });
    }

    const bookedSlots = await prisma.booking.findMany({
      where: { chargerId: row.id, status: { not: 'cancelled' } },
      select: { date: true, startHour: true, durationHours: true, status: true },
    });

    res.json({ charger: maskPublicCharger(formatCharger(row), req.user?.id), bookedSlots });
  })
);

app.post(
  '/api/chargers',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const required = ['title', 'neighborhood', 'address', 'connectorType', 'powerKw', 'pricePerHour'];
    for (const field of required) {
      if (!body[field] && body[field] !== 0) {
        return res.status(400).json({ error: `Missing required field: ${field}` });
      }
    }

    const count = await prisma.charger.count();
    const id = `chg-${Date.now().toString(36)}`;
    const scenes = ['solar', 'villa', 'garage', 'basement', 'carport', 'fastbay'];
    const themes = ['emerald', 'teal', 'sky', 'indigo', 'cyan', 'slate'];

    const lat = Number(body.lat) || 12.95 + (Math.random() - 0.5) * 0.08;
    const lng = Number(body.lng) || 77.63 + (Math.random() - 0.5) * 0.08;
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
          title: String(body.title).trim(),
          neighborhood: String(body.neighborhood).trim(),
          city: String(body.city || 'Bengaluru').trim(),
          address: String(body.address).trim(),
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          connectorType: String(body.connectorType),
          powerKw: Number(body.powerKw),
          chargerBrand: String(body.chargerBrand || `${body.powerKw}kW Smart Wallbox`).trim(),
          pricePerHour: Math.round(Number(body.pricePerHour)),
          rating: 5.0,
          reviewsCount: 0,
          distanceKm: Number((1.2 + Math.random() * 6.5).toFixed(1)),
          parkingType: String(body.parkingType || 'Covered Driveway'),
          instantBook: body.instantBook !== false,
          availableNow: body.availableNow !== false,
          active: true,
          openHour: Number.isFinite(Number(body.openHour)) ? Number(body.openHour) : 6,
          closeHour: Number.isFinite(Number(body.closeHour)) ? Number(body.closeHour) : 23,
          amenitiesJson: JSON.stringify(amenities),
          vehicleSize: String(body.vehicleSize || 'SUV / Sedan'),
          cableIncluded: body.cableIncluded !== false,
          accessInstructions:
            String(body.accessInstructions || '').trim() ||
            'Park inside the marked bay and enter your booking PIN on the gate keypad.',
          gatePin: String(body.gatePin || generatePin()).trim(),
          description:
            String(body.description || '').trim() ||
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

    const allowed = [
      'title',
      'neighborhood',
      'city',
      'address',
      'lat',
      'lng',
      'connectorType',
      'powerKw',
      'chargerBrand',
      'pricePerHour',
      'parkingType',
      'instantBook',
      'availableNow',
      'active',
      'openHour',
      'closeHour',
      'vehicleSize',
      'cableIncluded',
      'accessInstructions',
      'gatePin',
      'description',
      'visualTheme',
      'sceneType',
    ];

    const data = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        data[key] = req.body[key];
      }
    }
    if (Array.isArray(req.body.amenities)) {
      data.amenitiesJson = JSON.stringify(req.body.amenities);
    }
    if (data.powerKw !== undefined) data.powerKw = Number(data.powerKw);
    if (data.pricePerHour !== undefined) data.pricePerHour = Math.round(Number(data.pricePerHour));
    if (data.lat !== undefined) data.lat = Number(data.lat);
    if (data.lng !== undefined) data.lng = Number(data.lng);
    if (data.openHour !== undefined) data.openHour = Number(data.openHour);
    if (data.closeHour !== undefined) data.closeHour = Number(data.closeHour);

    const updated = await prisma.charger.update({
      where: { id: req.params.id },
      data,
    });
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
    res.json({ deleted: true, id: req.params.id });
  })
);

// ========================
// BOOKING ROUTES (AUTH + ATOMIC TRANSACTIONS)
// ========================

app.get(
  '/api/bookings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { role = 'driver', chargerId } = req.query;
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

    const rows = await prisma.booking.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    res.json({ bookings: rows.map(formatBooking), total: rows.length });
  })
);

app.post(
  '/api/pricing/preview',
  asyncHandler(async (req, res) => {
    const { chargerId, durationHours = 1, promoCode = '' } = req.body || {};
    const charger = await prisma.charger.findUnique({ where: { id: String(chargerId || '') } });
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
    } = req.body || {};

    if (!chargerId || !date || startHour === undefined || !durationHours) {
      return res.status(400).json({ error: 'Missing required booking fields.' });
    }

    const start = Number(startHour);
    const duration = Number(durationHours);
    if (Number.isNaN(start) || Number.isNaN(duration) || duration <= 0 || duration > 12) {
      return res.status(400).json({ error: 'Invalid booking duration.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const charger = await tx.charger.findUnique({ where: { id: String(chargerId) } });
      if (!charger) {
        return { errorStatus: 404, error: 'Charger not found.' };
      }
      if (!charger.active) {
        return { errorStatus: 409, error: 'This charger is currently paused by the host.' };
      }

      const sameDayBookings = await tx.booking.findMany({
        where: { chargerId: charger.id, date: String(date), status: { not: 'cancelled' } },
      });

      const conflict = sameDayBookings.find((b) =>
        hasOverlap(b, { date: String(date), startHour: start, durationHours: duration })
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
        durationHours: duration,
        powerKw: charger.powerKw,
        promoCode,
      });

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
          driverName: String(driverName || req.user.name).trim(),
          driverEmail: String(driverEmail || req.user.email).trim(),
          vehicleModel: String(vehicleModel || req.user.vehicleModel || 'EV').trim(),
          connectorType: charger.connectorType,
          powerKw: charger.powerKw,
          date: String(date),
          startHour: start,
          durationHours: duration,
          estimatedKwh: pricing.estimatedKwh,
          pricePerHour: charger.pricePerHour,
          subtotal: pricing.subtotal,
          discount: pricing.discount,
          promoCode: pricing.promoCode,
          serviceFee: pricing.serviceFee,
          gst: pricing.gst,
          total: pricing.total,
          paymentMethod: String(paymentMethod || 'UPI •••• @okaxis').trim(),
          transactionId: generateTxnId(),
          gatePin: charger.gatePin || generatePin(),
          accessInstructions: charger.accessInstructions,
          status: 'confirmed',
        },
      });

      return { booking };
    });

    if (result.error) {
      return res.status(result.errorStatus).json({ error: result.error });
    }
    res.status(201).json({ booking: formatBooking(result.booking) });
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
    res.json({ booking: formatBooking(updated) });
  })
);

// ========================
// HOST DASHBOARD (AUTH REQUIRED)
// ========================

app.get(
  '/api/host/summary',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [chargerRows, bookingRows] = await Promise.all([
      prisma.charger.findMany({ where: { hostId: req.user.id }, orderBy: { createdAt: 'desc' } }),
      prisma.booking.findMany({ where: { hostId: req.user.id }, orderBy: { createdAt: 'desc' } }),
    ]);

    const myChargers = chargerRows.map(formatCharger);
    const myBookings = bookingRows.map(formatBooking);
    const validBookings = myBookings.filter((b) => b.status !== 'cancelled');

    const grossEarnings = validBookings.reduce((sum, b) => sum + Math.max(0, b.subtotal - (b.discount || 0)), 0);
    const totalKwh = Math.round(validBookings.reduce((sum, b) => sum + (b.estimatedKwh || 0), 0) * 10) / 10;
    const activeCount = myChargers.filter((c) => c.active !== false).length;
    const upcomingCount = myBookings.filter((b) => b.status === 'confirmed').length;
    const rated = myChargers.filter((c) => c.reviewsCount > 0);
    const avgRating =
      rated.length > 0 ? Number((rated.reduce((s, c) => s + c.rating, 0) / rated.length).toFixed(2)) : 5.0;

    res.json({
      hostId: req.user.id,
      chargers: myChargers,
      bookings: myBookings,
      stats: {
        grossEarnings,
        totalKwh,
        activeCount,
        totalListings: myChargers.length,
        upcomingCount,
        completedSessions: myBookings.filter((b) => b.status === 'completed').length,
        avgRating,
      },
    });
  })
);

// Reset demo data
app.post(
  '/api/reset',
  asyncHandler(async (req, res) => {
    const counts = await resetAndSeedDatabase(prisma);
    clearSessionCookie(res);
    res.json({ reset: true, ...counts });
  })
);

// Serve production build if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(clientDist, 'index.html'));
    } else {
      res.status(404).json({ error: 'API route not found' });
    }
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('API Error:', err);
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`ChargeBnB API (Prisma) running on http://localhost:${PORT}`);
});
