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

  const rawPhotos = Array.isArray(row.photos) ? row.photos : [];
  const sortedPhotos = [...rawPhotos].sort((a, b) => Number(b.isCover) - Number(a.isCover));
  const photos = sortedPhotos.map((p) => ({
    id: p.id,
    url: `/api/photos/${p.id}`,
    isCover: Boolean(p.isCover),
    sizeBytes: p.sizeBytes || 0,
  }));

  const { amenitiesJson, photos: _ignored, ...rest } = row;
  return {
    ...rest,
    amenities,
    photos,
    coverPhotoUrl: photos[0]?.url || null,
    photosCount: photos.length,
  };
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
