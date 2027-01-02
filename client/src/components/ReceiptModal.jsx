import React from 'react';
import {
  X,
  CheckCircle2,
  Printer,
  Zap,
  MapPin,
  KeyRound,
  Calendar,
  Clock,
  ReceiptText,
  Copy,
  Navigation,
} from 'lucide-react';
import { formatDateLabel, formatHour, formatINR } from '../utils/pricing.js';

export default function ReceiptModal({ booking, onClose, onCopyPin }) {
  if (!booking) return null;

  const isCancelled = booking.status === 'cancelled';
  const isPending = booking.status === 'pending';

  // Deterministic pseudo-QR grid based on booking ID
  const qrPattern = Array.from({ length: 49 }, (_, i) => {
    const code = booking.id.charCodeAt(i % booking.id.length) + i * 7;
    const isCorner =
      (i < 3 && i % 7 < 3) ||
      (i < 21 && i % 7 < 3 && (i < 7 || i >= 14)) ||
      (i >= 4 && i < 7) ||
      (i >= 28 && i % 7 < 3);
    return isCorner || code % 3 === 0;
  });

  return (
    <div
      className="t-backdrop fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        id="printable-receipt"
        className="t-modal relative w-full max-w-lg max-h-[94vh] overflow-y-auto custom-scroll bg-white rounded-3xl shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="no-print absolute top-3.5 right-3.5 flex items-center gap-1.5 z-10">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-700 text-xs font-bold shadow border border-slate-200"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow border border-slate-200"
            aria-label="Close receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Header */}
        <div
          className={`px-6 pt-7 pb-6 text-white ${
            isCancelled
              ? 'bg-gradient-to-br from-slate-600 to-slate-800'
              : isPending
              ? 'bg-gradient-to-br from-amber-500 to-orange-600'
              : 'bg-gradient-to-br from-emerald-600 to-teal-700'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-xs font-bold mb-3">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isCancelled
              ? 'Booking Cancelled'
              : isPending
              ? 'Awaiting Host Approval'
              : booking.status === 'completed'
              ? 'Completed Receipt'
              : 'Booking Confirmed'}
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <ReceiptText className="w-6 h-6" />
            {booking.id}
          </h2>
          <p className="text-xs text-white/85 mt-1">
            Transaction {booking.transactionId} · Paid via {booking.paymentMethod}
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Check-in PIN + QR */}
          {!isCancelled && !isPending && booking.gatePin && (
            <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200/80">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> Smart Gate PIN
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-black tracking-[0.22em] text-slate-900 tabular-nums">
                    {booking.gatePin}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyPin?.(booking.gatePin)}
                    className="no-print p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                    title="Copy PIN"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-emerald-800 leading-snug">
                  Show QR or enter PIN upon arrival
                </p>
              </div>
              <div className="w-16 h-16 p-1.5 bg-white rounded-xl border border-emerald-200 grid grid-cols-7 gap-0.5 shrink-0">
                {qrPattern.map((filled, idx) => (
                  <div
                    key={idx}
                    className={`rounded-[1px] ${filled ? 'bg-slate-900' : 'bg-transparent'}`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Charger Info */}
          <div className="space-y-1">
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 fill-emerald-600" />
              {booking.connectorType} · {booking.powerKw} kW
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{booking.chargerTitle}</h3>
            <p className="text-xs text-slate-600 flex items-start gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>{booking.address}</span>
            </p>
            {booking.accessInstructions && !isCancelled && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl p-2.5 mt-2">
                <span className="font-bold text-slate-800">Host note: </span>
                {booking.accessInstructions}
              </p>
            )}
          </div>

          {/* Schedule */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-slate-400 font-semibold flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Date
              </div>
              <div className="font-bold text-slate-800 mt-0.5">{formatDateLabel(booking.date)} ({booking.date})</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-slate-400 font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3" /> Time Window
              </div>
              <div className="font-bold text-slate-800 mt-0.5">
                {formatHour(booking.startHour)} – {formatHour(booking.startHour + booking.durationHours)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-slate-400 font-semibold">Driver & EV</div>
              <div className="font-bold text-slate-800 mt-0.5 truncate">
                {booking.driverName} · {booking.vehicleModel}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-slate-400 font-semibold">Est. Energy</div>
              <div className="font-bold text-emerald-700 mt-0.5">~{booking.estimatedKwh} kWh</div>
            </div>
          </div>

          {/* Itemized Invoice */}
          <div className="border-t border-dashed border-slate-300 pt-4 space-y-1.5 text-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Payment Summary
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                Charging slot ({formatINR(booking.pricePerHour)} × {booking.durationHours} hr)
              </span>
              <span className="font-semibold text-slate-800">{formatINR(booking.subtotal)}</span>
            </div>
            {booking.discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Promo discount ({booking.promoCode})</span>
                <span>−{formatINR(booking.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Platform service fee</span>
              <span className="font-semibold text-slate-800">{formatINR(booking.serviceFee)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (18% on platform fee)</span>
              <span className="font-semibold text-slate-800">{formatINR(booking.gst)}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2.5 mt-1 border-t border-slate-200">
              <span>Total Paid</span>
              <span>{formatINR(booking.total)}</span>
            </div>
          </div>

          <div className="no-print flex items-center justify-end gap-2 pt-2">
            {!isCancelled && !isPending && booking.address && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                  booking.address
                )}&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm font-bold transition-colors"
              >
                <Navigation className="w-4 h-4" />
                Directions
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
