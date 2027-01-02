import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  ReceiptText,
  Zap,
  XCircle,
  Compass,
  Star,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { formatDateLabel, formatHour, formatINR } from '../utils/pricing.js';

export default function BookingsView({
  bookings,
  onOpenReceipt,
  onCancelBooking,
  onSubmitReview,
  onExplore,
}) {
  const [reviewingId, setReviewingId] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');

  const statusStyles = {
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-slate-100 text-slate-700 border-slate-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  const filteredBookings =
    statusFilter === 'all' ? bookings : bookings.filter((b) => b.status === statusFilter);

  const handleReviewSubmit = async (e, booking) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitReview(booking.chargerId, {
        bookingId: booking.id,
        rating,
        comment: comment.trim(),
      });
      setReviewingId(null);
      setComment('');
      setRating(5);
    } finally {
      setSubmitting(false);
    }
  };

  if (bookings.length === 0) {
    return (
      <div className="t-reveal max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <Zap className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-slate-900">No charging sessions yet</h2>
        <p className="text-sm text-slate-500">
          Book a nearby home EV charger to see your upcoming slots, gate PINs, and receipts here.
        </p>
        <button
          onClick={onExplore}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm"
        >
          <Compass className="w-4 h-4" /> Explore nearby chargers
        </button>
      </div>
    );
  }

  return (
    <div className="t-reveal max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Charging Bookings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Access your smart gate PINs, charging windows, receipts, and leave verified reviews.
          </p>
        </div>
        <button
          onClick={onExplore}
          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs"
        >
          <Compass className="w-3.5 h-3.5 text-emerald-600" /> Book another slot
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1 rounded-full text-xs font-semibold capitalize border transition-all ${
              statusFilter === st
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredBookings.map((b) => {
          const isReviewOpen = reviewingId === b.id;
          return (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-500">{b.id}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${
                      statusStyles[b.status] || statusStyles.confirmed
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-slate-900">{b.chargerTitle}</h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{b.neighborhood} · {b.connectorType} ({b.powerKw} kW)</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    {formatDateLabel(b.date)}
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    {formatHour(b.startHour)} – {formatHour(b.startHour + b.durationHours)}
                  </div>
                  <div className="text-slate-500">EV: {b.vehicleModel}</div>
                  <div className="text-slate-500">
                    Gate PIN:{' '}
                    <span className="font-bold text-slate-900 tracking-wider">
                      {b.status === 'cancelled'
                        ? '—'
                        : b.status === 'pending'
                        ? 'Pending approval'
                        : b.gatePin}
                    </span>
                  </div>
                </div>

                {/* Review section */}
                {b.review && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-900">Your review ({b.review.rating}/5): </span>
                      <span className="text-amber-800">{b.review.comment}</span>
                    </div>
                  </div>
                )}

                {isReviewOpen && (
                  <form
                    onSubmit={(e) => handleReviewSubmit(e, b)}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Rate your experience</span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setRating(star)}
                            className="p-0.5"
                            aria-label={`Rate ${star} stars`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= rating
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      required
                      minLength={3}
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="How was the charging speed, parking access, and host?"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingId(null);
                          setComment('');
                        }}
                        className="px-3 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
                        Submit review
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div>
                  <div className="text-[11px] text-slate-400 font-semibold">Total paid</div>
                  <div className="text-lg font-extrabold text-slate-900">{formatINR(b.total)}</div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {b.status !== 'cancelled' && b.status !== 'pending' && !b.review && !isReviewOpen && (
                    <button
                      onClick={() => {
                        setReviewingId(b.id);
                        setRating(5);
                        setComment('');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-bold transition-colors"
                    >
                      <Star className="w-3.5 h-3.5" /> Review
                    </button>
                  )}
                  {(b.status === 'confirmed' || b.status === 'pending') && (
                    <button
                      onClick={() => onCancelBooking(b.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                  <button
                    onClick={() => onOpenReceipt(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                  >
                    <ReceiptText className="w-3.5 h-3.5" /> Receipt
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
