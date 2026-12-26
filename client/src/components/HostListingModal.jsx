import React, { useState } from 'react';
import { X, Zap, MapPin, Check, Loader2, LocateFixed } from 'lucide-react';
import MapView from './MapView.jsx';
import { AMENITY_OPTIONS, formatINR } from '../utils/pricing.js';
import { requestBrowserLocation } from '../utils/geo.js';

const PARKING_TYPES = [
  'Covered Driveway',
  'Enclosed Garage',
  'Gated Villa',
  'Basement Bay',
  'Carport',
  'Open Porch',
];

const CONNECTOR_OPTIONS = ['Type 2', 'CCS2', 'GB/T', '15A Home'];

const SCENE_OPTIONS = [
  { id: 'solar', label: 'Solar Canopy', theme: 'emerald' },
  { id: 'villa', label: 'Private Villa', theme: 'teal' },
  { id: 'garage', label: 'Home Garage', theme: 'sky' },
  { id: 'basement', label: 'Basement Bay', theme: 'indigo' },
  { id: 'carport', label: 'Express Carport', theme: 'cyan' },
  { id: 'fastbay', label: 'DC Fast Bay', theme: 'slate' },
];

export default function HostListingModal({ existingCharger = null, onClose, onSave }) {
  const isEditing = Boolean(existingCharger);

  const [form, setForm] = useState({
    title: existingCharger?.title || '',
    neighborhood: existingCharger?.neighborhood || '',
    address: existingCharger?.address || '',
    city: existingCharger?.city || 'Bengaluru',
    connectorType: existingCharger?.connectorType || 'Type 2',
    powerKw: existingCharger?.powerKw || 11,
    chargerBrand: existingCharger?.chargerBrand || 'Wallbox Pulsar Plus 11kW',
    pricePerHour: existingCharger?.pricePerHour || 110,
    parkingType: existingCharger?.parkingType || 'Covered Driveway',
    vehicleSize: existingCharger?.vehicleSize || 'SUV / Sedan',
    openHour: existingCharger?.openHour ?? 6,
    closeHour: existingCharger?.closeHour ?? 23,
    gatePin: existingCharger?.gatePin || String(Math.floor(1000 + Math.random() * 9000)),
    cableIncluded: existingCharger?.cableIncluded ?? true,
    instantBook: existingCharger?.instantBook ?? true,
    availableNow: existingCharger?.availableNow ?? true,
    amenities: existingCharger?.amenities || ['Covered', 'CCTV', 'Wi-Fi'],
    accessInstructions:
      existingCharger?.accessInstructions ||
      'Enter the gate PIN on the keypad and park inside the marked EV bay.',
    description: existingCharger?.description || '',
    sceneType: existingCharger?.sceneType || 'solar',
    visualTheme: existingCharger?.visualTheme || 'emerald',
    lat: existingCharger?.lat || 12.9612,
    lng: existingCharger?.lng || 77.6387,
  });

  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleUseMyLocation = async () => {
    setError('');
    setLocating(true);
    try {
      const coords = await requestBrowserLocation();
      update({ lat: coords.lat, lng: coords.lng });
    } catch (err) {
      setError(err.message);
    } finally {
      setLocating(false);
    }
  };

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const toggleAmenity = (amenity) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter((a) => a !== amenity)
        : [...prev.amenities, amenity],
    }));
  };

  const estMonthlyEarnings = Math.round(Number(form.pricePerHour || 0) * 3 * 22);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form, existingCharger?.id);
    } catch (err) {
      setError(err.message || 'Could not save listing.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[100dvh] sm:max-h-[92vh] bg-white sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Zap className="w-5 h-5 text-emerald-600 fill-emerald-600" />
              {isEditing ? 'Edit Charger Listing' : 'List Your Home EV Charger'}
            </h2>
            <p className="text-xs text-slate-500">
              Start earning from unused driveway hours — goes live on the Explore map instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto custom-scroll p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left column fields */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700">Listing Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => update({ title: e.target.value })}
                  placeholder="e.g., Shaded 22kW Villa Charger Near Indiranagar Metro"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700">Neighborhood *</label>
                  <input
                    required
                    value={form.neighborhood}
                    onChange={(e) => update({ neighborhood: e.target.value })}
                    placeholder="e.g., Koramangala 6th Block"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Parking Type</label>
                  <select
                    value={form.parkingType}
                    onChange={(e) => update({ parkingType: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  >
                    {PARKING_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Full Street Address *</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => update({ address: e.target.value })}
                  placeholder="House/plot number, road, landmark, pincode"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Only shared with drivers after a booking is confirmed.
                </p>
              </div>

              {/* Technical Specs */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700">Connector *</label>
                  <select
                    value={form.connectorType}
                    onChange={(e) => update({ connectorType: e.target.value })}
                    className="mt-1 w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  >
                    {CONNECTOR_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Power (kW) *</label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="2"
                    max="150"
                    value={form.powerKw}
                    onChange={(e) => update({ powerKw: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Rate (₹/hr) *</label>
                  <input
                    required
                    type="number"
                    min="20"
                    max="1500"
                    value={form.pricePerHour}
                    onChange={(e) => update({ pricePerHour: Number(e.target.value) })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Earnings estimator */}
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-between text-xs">
                <span className="text-emerald-800 font-medium">
                  Estimated host earnings (3 hrs/day, 22 days/mo)
                </span>
                <span className="text-base font-extrabold text-emerald-700">
                  {formatINR(estMonthlyEarnings)}/mo
                </span>
              </div>

              {/* Hardware & Gate PIN */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700">Charger Brand / Model</label>
                  <input
                    value={form.chargerBrand}
                    onChange={(e) => update({ chargerBrand: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Smart Gate / Entry PIN</label>
                  <input
                    value={form.gatePin}
                    onChange={(e) => update({ gatePin: e.target.value })}
                    maxLength={8}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl tracking-widest font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Visual style */}
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  Card Illustration Style
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SCENE_OPTIONS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => update({ sceneType: sc.id, visualTheme: sc.theme })}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                        form.sceneType === sc.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amenities */}
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">Amenities</label>
                <div className="flex flex-wrap gap-1.5">
                  {AMENITY_OPTIONS.map((amenity) => {
                    const checked = form.amenities.includes(amenity);
                    return (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() => toggleAmenity(amenity)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                          checked
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                        {amenity}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description & Access */}
              <div>
                <label className="text-xs font-bold text-slate-700">Check-in Instructions</label>
                <textarea
                  rows={2}
                  value={form.accessInstructions}
                  onChange={(e) => update({ accessInstructions: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => update({ description: e.target.value })}
                  placeholder="Tell drivers what makes your charging spot great (shade, nearby cafes, safety)..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Right column: Map pin picker + Hours + Toggles */}
            <div className="lg:col-span-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Pin Charger Location on Map
                  </label>
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[11px] font-bold transition-colors"
                  >
                    {locating ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <LocateFixed className="w-3 h-3" />
                    )}
                    {locating ? 'Locating…' : 'Use my location'}
                  </button>
                </div>
                <div className="h-64 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                  <MapView
                    chargers={[]}
                    pickMode
                    pickedCoords={{ lat: form.lat, lng: form.lng }}
                    onPickCoords={({ lat, lng }) => update({ lat, lng })}
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5 font-mono">
                  Coordinates: {form.lat.toFixed(5)}, {form.lng.toFixed(5)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                <div>
                  <label className="text-xs font-bold text-slate-700">Open Hour</label>
                  <select
                    value={form.openHour}
                    onChange={(e) => update({ openHour: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Close Hour</label>
                  <select
                    value={form.closeHour}
                    onChange={(e) => update({ closeHour: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                {[
                  { key: 'cableIncluded', label: 'Charging cable included on-site' },
                  { key: 'instantBook', label: 'Allow instant booking' },
                  { key: 'availableNow', label: 'Show as Available Now' },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <span>{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(form[toggle.key])}
                      onChange={(e) => update({ [toggle.key]: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                  </label>
                ))}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {isEditing ? 'Save Changes' : 'Publish Charger Listing'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
