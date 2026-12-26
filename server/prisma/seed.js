import { pathToFileURL } from 'node:url';
import { hashPassword } from '../src/auth.js';
import { SEED_BOOKINGS, SEED_CHARGERS } from '../src/seed.js';

function buildRelationalSeedUsers() {
  const mk = (id, name, email, password, role, phone, vehicleModel, memberSince, superhost) => {
    const { salt, hash } = hashPassword(password);
    return {
      id,
      name,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      role,
      phone,
      vehicleModel,
      memberSince,
      superhost,
    };
  };

  return [
    mk('host-you', 'Deependra Singh', 'deependra@chargebnb.in', 'Charge123!', 'both', '+91 98765 43210', 'Tata Nexon EV Max', '2025', true),
    mk('host-arjun', 'Arjun Nair', 'arjun@chargebnb.in', 'Host123!', 'host', '+91 98450 11223', 'Hyundai Ioniq 5', '2024', true),
    mk('driver-priya', 'Priya Sharma', 'priya@chargebnb.in', 'Driver123!', 'driver', '+91 99001 44556', 'MG ZS EV', '2025', false),
    mk('host-meera', 'Meera Krishnan', 'meera@chargebnb.in', 'Host123!', 'host', '+91 98451 22334', 'BYD Atto 3', '2024', true),
    mk('host-rohan', 'Rohan Deshmukh', 'rohan@chargebnb.in', 'Host123!', 'host', '+91 98452 33445', 'Tata Tiago EV', '2025', false),
    mk('host-ananya', 'Ananya Rao', 'ananya@chargebnb.in', 'Host123!', 'host', '+91 98453 44556', 'BMW i4', '2023', true),
    mk('host-kabir', 'Kabir Malhotra', 'kabir@chargebnb.in', 'Host123!', 'host', '+91 98454 55667', 'Ather 450X', '2024', false),
    mk('host-sara', 'Sara Menon', 'sara@chargebnb.in', 'Host123!', 'host', '+91 98455 66778', 'Kia EV6', '2024', true),
    mk('host-vikram', 'Vikram Shetty', 'vikram@chargebnb.in', 'Host123!', 'host', '+91 98456 77889', 'Volvo XC40 Recharge', '2025', false),
    mk('driver-karthik', 'Karthik Iyer', 'karthik@chargebnb.in', 'Driver123!', 'driver', '+91 99002 55667', 'Mahindra XUV400', '2025', false),
  ];
}

const SEED_REVIEWS = [
  {
    id: 'rev-01',
    chargerId: 'chg-01',
    bookingId: null,
    authorId: 'driver-priya',
    authorName: 'Priya Sharma',
    rating: 5,
    comment: 'Super clean solar canopy and full 22 kW speed on my MG ZS EV. Gate PIN worked instantly!',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
  },
  {
    id: 'rev-02',
    chargerId: 'chg-01',
    bookingId: null,
    authorId: 'driver-karthik',
    authorName: 'Karthik Iyer',
    rating: 5,
    comment: 'Easy parking off 12th Main and great cafes nearby while charging.',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12),
  },
  {
    id: 'rev-03',
    chargerId: 'chg-02',
    bookingId: 'CB-731502',
    authorId: 'host-you',
    authorName: 'Deependra Singh',
    rating: 5,
    comment: 'Blazing fast 30 kW DC top-up before a Mysore highway trip. Very friendly security staff.',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 36),
  },
  {
    id: 'rev-04',
    chargerId: 'chg-05',
    bookingId: null,
    authorId: 'driver-priya',
    authorName: 'Priya Sharma',
    rating: 5,
    comment: 'My go-to spot near ITPL. Shaded driveway and spotless cable.',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4),
  },
  {
    id: 'rev-05',
    chargerId: 'chg-09',
    bookingId: 'CB-912881',
    authorId: 'driver-karthik',
    authorName: 'Karthik Iyer',
    rating: 5,
    comment: 'Great shaded corner bay and super responsive host. Will book again!',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
  },
];

export async function resetAndSeedDatabase(prisma) {
  const users = buildRelationalSeedUsers();

  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany();
    await tx.booking.deleteMany();
    await tx.session.deleteMany();
    await tx.charger.deleteMany();
    await tx.user.deleteMany();

    await tx.user.createMany({ data: users });

    for (const c of SEED_CHARGERS) {
      const { amenities, ...rest } = c;
      await tx.charger.create({
        data: {
          ...rest,
          amenitiesJson: JSON.stringify(amenities || []),
        },
      });
    }

    for (const b of SEED_BOOKINGS) {
      await tx.booking.create({
        data: {
          ...b,
          createdAt: b.createdAt ? new Date(b.createdAt) : new Date(),
          cancelledAt: b.cancelledAt ? new Date(b.cancelledAt) : null,
        },
      });
    }

    await tx.review.createMany({ data: SEED_REVIEWS });
  });

  return {
    users: users.length,
    chargers: SEED_CHARGERS.length,
    bookings: SEED_BOOKINGS.length,
    reviews: SEED_REVIEWS.length,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { PrismaClient } = await import('@prisma/client');
  const prisma = new PrismaClient();
  try {
    const counts = await resetAndSeedDatabase(prisma);
    console.log('Seeded ChargeBnB database:', counts);
  } finally {
    await prisma.$disconnect();
  }
}
