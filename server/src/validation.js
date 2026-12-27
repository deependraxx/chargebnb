import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters long.').max(128),
  role: z.enum(['driver', 'host', 'both']).optional().default('both'),
  phone: z.string().trim().max(30).optional().default(''),
  vehicleModel: z.string().trim().max(80).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  vehicleModel: z.string().trim().max(80).optional(),
  role: z.enum(['driver', 'host', 'both']).optional(),
});

export const chargerBaseSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
  neighborhood: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60).optional().default('Bengaluru'),
  address: z.string().trim().min(5, 'Full street address is required.').max(250),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  connectorType: z.enum([
    'Type 2',
    'CCS2',
    'GB/T',
    '15A Home',
    'Ather Grid',
    'Ola / Portable',
    'Vida / Hero',
  ]),
  powerKw: z.coerce.number().min(0.5).max(350),
  chargerBrand: z.string().trim().max(100).optional(),
  pricePerHour: z.coerce.number().int().min(10).max(5000),
  parkingType: z.string().trim().max(60).optional().default('Covered Driveway'),
  instantBook: z.boolean().optional().default(true),
  availableNow: z.boolean().optional().default(true),
  active: z.boolean().optional(),
  openHour: z.coerce.number().int().min(0).max(23).optional().default(6),
  closeHour: z.coerce.number().int().min(1).max(24).optional().default(23),
  amenities: z.array(z.string().trim().max(40)).max(20).optional(),
  vehicleSize: z.string().trim().max(60).optional().default('SUV / Sedan'),
  cableIncluded: z.boolean().optional().default(true),
  accessInstructions: z.string().trim().max(500).optional(),
  gatePin: z.string().trim().max(12).optional(),
  description: z.string().trim().max(1000).optional(),
  visualTheme: z.enum(['emerald', 'teal', 'sky', 'indigo', 'amber', 'slate', 'cyan']).optional(),
  sceneType: z.enum(['solar', 'villa', 'garage', 'basement', 'porch', 'carport', 'fastbay', 'scooter']).optional(),
});

export const updateChargerSchema = chargerBaseSchema.partial();

export const createBookingSchema = z.object({
  chargerId: z.string().trim().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.'),
  startHour: z.coerce.number().int().min(0).max(23),
  durationHours: z.coerce.number().int().min(1).max(12),
  driverName: z.string().trim().min(2).max(80).optional(),
  driverEmail: z.string().trim().email().max(120).optional(),
  vehicleModel: z.string().trim().max(80).optional(),
  paymentMethod: z.string().trim().max(80).optional(),
  promoCode: z.string().trim().max(30).optional().default(''),
});

export const pricingPreviewSchema = z.object({
  chargerId: z.string().trim().min(1),
  durationHours: z.coerce.number().int().min(1).max(12).optional().default(1),
  promoCode: z.string().trim().max(30).optional().default(''),
});

export const createReviewSchema = z.object({
  bookingId: z.string().trim().min(1).optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3, 'Please write a short review (at least 3 characters).').max(600),
});

export function validate(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      error: first?.message || 'Invalid request data.',
      details: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    };
  }
  return { ok: true, data: result.data };
}
