import React from 'react';
import { Calendar, Clock, MapPin, ReceiptText, Zap, XCircle, Compass } from 'lucide-react';
import { formatDateLabel, formatHour, formatINR } from '../utils/pricing.js';

export default function BookingsView({ bookings, onOpenReceipt, onCancelBooking, onExplore }) {
  const statusStyles = {
    confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-slate-100 text-slate-700 border-slate-200',
    cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  if (bookings.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">My Charging Bookings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Access your smart gate PINs, charging windows, and downloadable receipts.
          </p>
        </div>
        <button
          onClick={onExplore}
          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs"
        >
          <Compass className="w-3.5 h-3.5 text-emerald-600" /> Book another slot
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bookings.map((b) => (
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
                    {b.status === 'cancelled' ? '—' : b.gatePin}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <div className="text-[11px] text-slate-400 font-semibold">Total paid</div>
                <div className="text-lg font-extrabold text-slate-900">{formatINR(b.total)}</div>
              </div>

              <div className="flex items-center gap-2">
                {b.status === 'confirmed' && (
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
        ))}
      </div>
    </div>
  );
}
