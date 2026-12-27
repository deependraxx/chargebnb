export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatHour(hour) {
  const h = Number(hour) % 24;
  if (h === 0) return '12:00 AM';
  if (h === 12) return '12:00 PM';
  if (h < 12) return `${h}:00 AM`;
  return `${h - 12}:00 PM`;
}

export function formatHourShort(hour) {
  const h = Number(hour) % 24;
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

export function formatDateLabel(isoDate) {
  if (!isoDate) return '';
  const today = new Date().toISOString().split('T')[0];
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = tomorrowDate.toISOString().split('T')[0];

  if (isoDate === today) return 'Today';
  if (isoDate === tomorrow) return 'Tomorrow';

  const d = new Date(`${isoDate}T12:00:00`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

export function calculateLocalPricing({ pricePerHour, durationHours, powerKw, promoCode = '' }) {
  const subtotal = Math.round(Number(pricePerHour) * Number(durationHours));
  const cleanCode = promoCode.trim().toUpperCase();
  let discount = 0;
  let appliedPromo = null;

  if (cleanCode === 'CHARGE10') {
    discount = Math.round(subtotal * 0.1);
    appliedPromo = 'CHARGE10';
  } else if (cleanCode === 'FIRSTEV') {
    discount = Math.round(subtotal * 0.15);
    appliedPromo = 'FIRSTEV';
  } else if (cleanCode === 'GREEN50') {
    discount = Math.min(50, subtotal);
    appliedPromo = 'GREEN50';
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const serviceFee = Math.round(discountedSubtotal * 0.1);
  const gst = Math.round(serviceFee * 0.18);
  const total = discountedSubtotal + serviceFee + gst;
  const estimatedKwh = Math.round(Number(powerKw) * Number(durationHours) * 0.9 * 10) / 10;
  // Electric scooters get ~28 km/kWh; cars average ~6.5 km/kWh
  const isLowPower = Number(powerKw) <= 3.5;
  const estimatedRangeKm = Math.round(estimatedKwh * (isLowPower ? 28 : 6.5));

  return {
    subtotal,
    discount,
    promoCode: appliedPromo,
    serviceFee,
    gst,
    total,
    estimatedKwh,
    estimatedRangeKm,
  };
}

export function isSlotBooked(bookedSlots = [], date, hour) {
  return bookedSlots.some(
    (s) =>
      s.status !== 'cancelled' &&
      s.date === date &&
      hour >= Number(s.startHour) &&
      hour < Number(s.startHour) + Number(s.durationHours)
  );
}

export function isRangeAvailable(bookedSlots = [], date, startHour, durationHours, closeHour = 24) {
  if (startHour + durationHours > closeHour) return false;
  for (let h = startHour; h < startHour + durationHours; h += 1) {
    if (isSlotBooked(bookedSlots, date, h)) return false;
  }
  return true;
}

export function getConnectorColor(type) {
  switch (type) {
    case 'CCS2':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Type 2':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'GB/T':
      return 'bg-violet-50 text-violet-700 border-violet-200';
    case '15A Home':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Ather Grid':
    case 'Vida / Hero':
    case 'Ola / Portable':
      return 'bg-teal-50 text-teal-700 border-teal-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function isScooterCharger(charger) {
  if (!charger) return false;
  const text = `${charger.vehicleSize || ''} ${charger.connectorType || ''} ${charger.title || ''} ${
    charger.chargerBrand || ''
  } ${(charger.amenities || []).join(' ')}`.toLowerCase();
  return (
    /2w|2-wheel|scooter|scooty|bike|ather|vida|ola|iqube|chetak|15a|portable/.test(text) ||
    Number(charger.powerKw) <= 3.5
  );
}

export const CONNECTOR_TYPES = [
  'All',
  'Type 2',
  'CCS2',
  'GB/T',
  '15A Home',
  'Ather Grid',
  'Vida / Hero',
  'Ola / Portable',
];

export const AMENITY_OPTIONS = [
  'Covered',
  'CCTV',
  'Wi-Fi',
  'Solar Powered',
  '24/7 Access',
  'Security Guard',
  'Waiting Lounge',
  'Restroom',
  'Overnight OK',
  '2-Wheeler OK',
  'Coffee Nearby',
  'Elevator',
];
