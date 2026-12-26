import React, { useMemo, useState } from 'react';
import {
  X,
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Wallet,
  Tag,
  CheckCircle2,
  Loader2,
  Calendar,
  Zap,
} from 'lucide-react';
import { api } from '../api.js';
import {
  calculateLocalPricing,
  formatDateLabel,
  formatHour,
  formatINR,
} from '../utils/pricing.js';

const PAYMENT_METHODS = [
  {
    id: 'upi',
    label: 'UPI Instant Pay',
    detail: 'GPay / PhonePe / Paytm',
    value: 'UPI •••• @okaxis',
    icon: Smartphone,
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    detail: 'Visa •••• 4242 (Mock)',
    value: 'Visa •••• 4242',
    icon: CreditCard,
  },
  {
    id: 'wallet',
    label: 'ChargeBnB Wallet',
    detail: 'Balance: ₹2,450',
    value: 'ChargeBnB Wallet',
    icon: Wallet,
  },
];

export default function CheckoutModal({ bookingDraft, currentUser, onBack, onClose, onSuccess }) {
  const { charger, date, startHour, durationHours } = bookingDraft;

  const [driverName, setDriverName] = useState(currentUser?.name || '');
  const [driverEmail, setDriverEmail] = useState(currentUser?.email || '');
  const [vehicleModel, setVehicleModel] = useState(currentUser?.vehicleModel || 'EV');
  const [paymentId, setPaymentId] = useState('upi');
  const [upiId, setUpiId] = useState(
    currentUser?.email ? `${currentUser.email.split('@')[0]}@okaxis` : 'driver@okaxis'
  );
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoFeedback, setPromoFeedback] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pricing = useMemo(
    () =>
      calculateLocalPricing({
        pricePerHour: charger.pricePerHour,
        durationHours,
        powerKw: charger.powerKw,
        promoCode: appliedPromo,
      }),
    [charger.pricePerHour, charger.powerKw, durationHours, appliedPromo]
  );

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo('');
      setPromoFeedback(null);
      return;
    }
    const test = calculateLocalPricing({
      pricePerHour: charger.pricePerHour,
      durationHours,
      powerKw: charger.powerKw,
      promoCode: code,
    });
    if (test.promoCode) {
      setAppliedPromo(test.promoCode);
      setPromoFeedback({ ok: true, msg: `Applied ${test.promoCode}! Saved ${formatINR(test.discount)}.` });
    } else {
      setAppliedPromo('');
      setPromoFeedback({ ok: false, msg: 'Try CHARGE10, FIRSTEV, or GREEN50' });
    }
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const methodObj = PAYMENT_METHODS.find((m) => m.id === paymentId);
    const paymentMethod =
      paymentId === 'upi' && upiId.trim() ? `UPI •••• ${upiId.trim()}` : methodObj?.value || 'UPI';

    try {
      // Simulate brief payment gateway confirmation delay
      await new Promise((r) => setTimeout(r, 900));

      const res = await api.createBooking({
        chargerId: charger.id,
        date,
        startHour,
        durationHours,
        driverName,
        driverEmail,
        vehicleModel,
        paymentMethod,
        promoCode: appliedPromo,
      });

      onSuccess(res.booking, Boolean(res.emailConfigured));
    } catch (err) {
      setError(err.message || 'Payment failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[100dvh] sm:max-h-[92vh] bg-white sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
              aria-label="Back to slot picker"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Confirm & Pay (Demo)</h2>
              <p className="text-xs text-slate-500">Mock checkout — no real money is charged</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
            aria-label="Close checkout"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handlePay} className="overflow-y-auto custom-scroll p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Left: Driver & Payment Details */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Driver & Vehicle Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    required
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Email for Receipt</label>
                  <input
                    required
                    type="email"
                    value={driverEmail}
                    onChange={(e) => setDriverEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">EV Model</label>
                <input
                  required
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g., Hyundai Ioniq 5, Tata Nexon EV, Ather 450X"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Payment Method
              </h3>
              <div className="space-y-2">
                {PAYMENT_METHODS.map((m) => {
                  const Icon = m.icon;
                  const active = paymentId === m.id;
                  return (
                    <div
                      key={m.id}
                      onClick={() => setPaymentId(m.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                        active
                          ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/30'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-900">{m.label}</div>
                          <div className="text-xs text-slate-500">{m.detail}</div>
                        </div>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          active ? 'border-emerald-600' : 'border-slate-300'
                        }`}
                      >
                        {active && <div className="w-2 h-2 rounded-full bg-emerald-600" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {paymentId === 'upi' && (
                <div className="pt-1">
                  <label className="text-xs font-semibold text-slate-600">UPI ID (mock)</label>
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okaxis"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing mock payment…
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Pay {formatINR(pricing.total)} & Confirm Booking
                </>
              )}
            </button>
          </div>

          {/* Right: Order Summary & Promo */}
          <div className="md:col-span-5">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div>
                <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 fill-emerald-600" />
                  {charger.connectorType} · {charger.powerKw} kW
                </div>
                <h4 className="text-sm font-bold text-slate-900 mt-1">{charger.title}</h4>
                <p className="text-xs text-slate-500">{charger.neighborhood}</p>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200/70 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Date
                  </span>
                  <span className="font-bold text-slate-800">{formatDateLabel(date)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Time Slot</span>
                  <span className="font-bold text-slate-800">
                    {formatHour(startHour)} – {formatHour(startHour + durationHours)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Est. Energy</span>
                  <span className="font-bold text-emerald-700">~{pricing.estimatedKwh} kWh</span>
                </div>
              </div>

              {/* Promo Code */}
              <div>
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1 mb-1">
                  <Tag className="w-3 h-3 text-emerald-600" /> Promo Code
                </label>
                <div className="flex gap-1.5">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="CHARGE10"
                    className="flex-1 px-3 py-1.5 text-xs uppercase bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-white"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback ? (
                  <p
                    className={`text-[11px] font-medium mt-1 flex items-center gap-1 ${
                      promoFeedback.ok ? 'text-emerald-700' : 'text-amber-600'
                    }`}
                  >
                    {promoFeedback.ok && <CheckCircle2 className="w-3 h-3" />}
                    {promoFeedback.msg}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Try <span className="font-semibold text-slate-600">CHARGE10</span> or{' '}
                    <span className="font-semibold text-slate-600">GREEN50</span>
                  </p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {formatINR(charger.pricePerHour)} × {durationHours} hr
                  </span>
                  <span className="font-semibold text-slate-800">{formatINR(pricing.subtotal)}</span>
                </div>
                {pricing.discount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Promo ({pricing.promoCode})</span>
                    <span>−{formatINR(pricing.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Platform fee (10%)</span>
                  <span className="font-semibold text-slate-800">{formatINR(pricing.serviceFee)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (18% on fee)</span>
                  <span className="font-semibold text-slate-800">{formatINR(pricing.gst)}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-300">
                  <span>Total</span>
                  <span>{formatINR(pricing.total)}</span>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
