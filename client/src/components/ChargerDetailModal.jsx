import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Star,
  MapPin,
  Zap,
  ShieldCheck,
  Cable,
  Car,
  Clock,
  Calendar,
  BatteryCharging,
  CheckCircle2,
  Lock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { api } from '../api.js';
import {
  calculateLocalPricing,
  formatDateLabel,
  formatHour,
  formatHourShort,
  formatINR,
  getConnectorColor,
  getTodayISO,
  isRangeAvailable,
  isSlotBooked,
} from '../utils/pricing.js';

export default function ChargerDetailModal({ charger, onClose, onProceedToCheckout }) {
  const [bookedSlots, setBookedSlots] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [photos, setPhotos] = useState(charger.photos || []);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [date, setDate] = useState(getTodayISO(0));
  const [durationHours, setDurationHours] = useState(2);
  const [startHour, setStartHour] = useState(null);

  const openHour = Number.isFinite(charger.openHour) ? charger.openHour : 6;
  const closeHour = Number.isFinite(charger.closeHour) ? charger.closeHour : 23;

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    api
      .getCharger(charger.id)
      .then((res) => {
        if (active) {
          setBookedSlots(res.bookedSlots || []);
          setReviews(res.reviews || []);
          setPhotos(res.charger?.photos || charger.photos || []);
          setActivePhotoIdx(0);
        }
      })
      .catch(() => {
        if (active) {
          setBookedSlots([]);
          setReviews([]);
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [charger.id]);

  const hours = useMemo(() => {
    const arr = [];
    for (let h = openHour; h < closeHour; h += 1) {
      arr.push(h);
    }
    return arr;
  }, [openHour, closeHour]);

  // Auto-select the first available slot when date or duration changes
  useEffect(() => {
    const firstValid = hours.find((h) =>
      isRangeAvailable(bookedSlots, date, h, durationHours, closeHour)
    );
    setStartHour(firstValid !== undefined ? firstValid : null);
  }, [date, durationHours, bookedSlots, hours, closeHour]);

  const pricing = useMemo(
    () =>
      calculateLocalPricing({
        pricePerHour: charger.pricePerHour,
        durationHours,
        powerKw: charger.powerKw,
      }),
    [charger.pricePerHour, charger.powerKw, durationHours]
  );

  const dateChoices = [0, 1, 2, 3].map((offset) => getTodayISO(offset));

  return (
    <div
      className="t-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="t-sheet-modal relative w-full max-w-4xl max-h-[95dvh] sm:max-h-[92vh] bg-white rounded-t-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-white/95 hover:bg-white text-slate-700 shadow-md border border-slate-200 transition-colors"
          aria-label="Close details"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Scrollable Content */}
        <div className="overflow-y-auto custom-scroll flex-1">
          {/* Hero banner / Photo Gallery */}
          <div className="relative h-56 sm:h-64 bg-slate-100">
            <ChargerVisual
              theme={charger.visualTheme}
              scene={charger.sceneType}
              photoUrl={photos[activePhotoIdx]?.url || null}
              alt={charger.title}
              className="w-full h-full"
            />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIdx((idx) => (idx - 1 + photos.length) % photos.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoIdx((idx) => (idx + 1) % photos.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute top-3.5 left-4 z-10 px-2.5 py-1 rounded-full bg-slate-900/70 text-white text-[11px] font-bold backdrop-blur-sm">
                  {activePhotoIdx + 1} / {photos.length}
                </div>
              </>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-5 right-14 text-white">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border bg-white/95 ${getConnectorColor(
                    charger.connectorType
                  )}`}
                >
                  {charger.connectorType} · {charger.powerKw} kW
                </span>
                {charger.availableNow && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500 text-white">
                    Available now
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight">
                {charger.title}
              </h2>
              <div className="flex items-center gap-3 text-xs sm:text-sm text-white/90 mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                  {charger.neighborhood}, {charger.city}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {charger.rating.toFixed(2)} ({charger.reviewsCount} reviews)
                </span>
              </div>
            </div>
          </div>

          {/* Two-column body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 sm:p-6">
            {/* Left Info */}
            <div className="lg:col-span-6 space-y-5">
              {/* Host card */}
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
                    {charger.hostName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">
                        Hosted by {charger.hostName}
                      </span>
                      {charger.hostSuperhost && (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" title="Verified Superhost" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Replies {charger.hostResponseTime} · Member since {charger.hostSince}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{charger.description}</p>

              {/* Specs grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                    <Zap className="w-3 h-3 text-emerald-600" /> Hardware
                  </div>
                  <div className="text-xs font-bold text-slate-800 mt-1">{charger.chargerBrand}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                    <Car className="w-3 h-3 text-emerald-600" /> Vehicle Fit
                  </div>
                  <div className="text-xs font-bold text-slate-800 mt-1">{charger.vehicleSize}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                    <Cable className="w-3 h-3 text-emerald-600" /> Cable
                  </div>
                  <div className="text-xs font-bold text-slate-800 mt-1">
                    {charger.cableIncluded ? 'Tethered cable included' : 'Bring your own cable'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-600" /> Hours
                  </div>
                  <div className="text-xs font-bold text-slate-800 mt-1">
                    {openHour === 0 && closeHour === 24
                      ? 'Open 24/7'
                      : `${formatHourShort(openHour)} – ${formatHourShort(closeHour)}`}
                  </div>
                </div>
              </div>

              {/* Amenities */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Amenities & Security
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {charger.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50/70 text-emerald-800 border border-emerald-200/70 text-xs font-medium"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>

              {/* Location teaser */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Exact address & gate PIN</span>{' '}
                  unlock instantly on your receipt after booking confirmation. Area:{' '}
                  <span className="font-medium text-slate-700">{charger.neighborhood}</span>.
                </div>
              </div>

              {/* Verified Reviews */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    Verified Driver Reviews ({reviews.length})
                  </h3>
                </div>
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No written reviews yet. Book this charger to leave the first verified review!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto custom-scroll pr-1">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{rev.authorName}</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Booking & Pricing Calculator */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5 space-y-4 sticky top-0">
                <div className="flex items-end justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-2xl font-extrabold text-slate-900">
                      {formatINR(charger.pricePerHour)}
                    </span>
                    <span className="text-sm font-medium text-slate-500"> / hour</span>
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                    ~{charger.powerKw} kW peak
                  </div>
                </div>

                {/* Date Picker */}
                <div>
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Select Date
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {dateChoices.map((d) => {
                      const active = d === date;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDate(d)}
                          className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-all ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {formatDateLabel(d)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" /> Duration
                    </label>
                    <span className="text-xs font-semibold text-emerald-700">
                      {durationHours} hr{durationHours > 1 ? 's' : ''} · ~{pricing.estimatedKwh} kWh
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((hr) => (
                      <button
                        key={hr}
                        type="button"
                        onClick={() => setDurationHours(hr)}
                        className={`py-1.5 rounded-xl text-xs font-bold border transition-all ${
                          durationHours === hr
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        {hr} hr{hr > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start Time Slot Grid */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-700">
                      Pick Start Time
                    </label>
                    {loadingSlots && (
                      <span className="text-[11px] text-slate-400">Checking live slots…</span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-40 overflow-y-auto custom-scroll pr-1">
                    {hours.map((h) => {
                      const booked = isSlotBooked(bookedSlots, date, h);
                      const validStart = isRangeAvailable(bookedSlots, date, h, durationHours, closeHour);
                      const selected =
                        startHour !== null && h >= startHour && h < startHour + durationHours;
                      const isStart = startHour === h;

                      return (
                        <button
                          key={h}
                          type="button"
                          disabled={!validStart && !booked}
                          onClick={() => validStart && setStartHour(h)}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                            booked
                              ? 'bg-slate-100 text-slate-300 border-slate-100 line-through cursor-not-allowed'
                              : selected
                              ? isStart
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : validStart
                              ? 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40'
                              : 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                          }`}
                        >
                          {formatHourShort(h)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-emerald-600" /> Start
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-emerald-100 border border-emerald-300" /> Selected
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded bg-slate-100 border border-slate-200" /> Booked
                    </span>
                  </div>
                </div>

                {/* Estimated Energy Callout */}
                <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BatteryCharging className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div className="text-xs">
                      <div className="font-bold text-emerald-900">
                        ~{pricing.estimatedKwh} kWh energy delivered
                      </div>
                      <div className="text-emerald-700">
                        Adds approx. {pricing.estimatedRangeKm} km of driving range
                      </div>
                    </div>
                  </div>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {formatINR(charger.pricePerHour)} × {durationHours} hr{durationHours > 1 ? 's' : ''}
                    </span>
                    <span className="font-semibold text-slate-800">{formatINR(pricing.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>ChargeBnB platform fee (10%)</span>
                    <span className="font-semibold text-slate-800">{formatINR(pricing.serviceFee)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST (18% on platform fee)</span>
                    <span className="font-semibold text-slate-800">{formatINR(pricing.gst)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                    <span>Total payable</span>
                    <span>{formatINR(pricing.total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={startHour === null}
                  onClick={() =>
                    onProceedToCheckout({
                      charger,
                      date,
                      startHour,
                      durationHours,
                      pricing,
                    })
                  }
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all"
                >
                  {startHour === null
                    ? 'No contiguous slot available'
                    : `Reserve ${formatHour(startHour)} – ${formatHour(startHour + durationHours)} · ${formatINR(
                        pricing.total
                      )}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
