import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__chargebnbPrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__chargebnbPrisma = prisma;
}

export function formatCharger(row) {
  if (!row) return null;
  let amenities = [];
  try {
    amenities = JSON.parse(row.amenitiesJson || '[]');
    if (!Array.isArray(amenities)) amenities = [];
  } catch {
    amenities = [];
  }
  const { amenitiesJson, ...rest } = row;
  return { ...rest, amenities };
}

export function formatBooking(row) {
  if (!row) return null;
  return {
    ...row,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
    cancelledAt:
      row.cancelledAt instanceof Date ? row.cancelledAt.toISOString() : row.cancelledAt || null,
  };
}
