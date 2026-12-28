import React from 'react';
import { Search, X, LocateFixed, Loader2 } from 'lucide-react';
import { CONNECTOR_TYPES } from '../utils/pricing.js';

export default function SearchFilterBar({
  filters,
  onChange,
  onReset,
  totalResults,
  userLocation = null,
  locating = false,
  onLocateUser,
  onClearLocation,
}) {
  const hasActiveFilters =
    filters.q ||
    filters.connector !== 'All' ||
    filters.vehicleType !== 'All' ||
    filters.minPower > 0 ||
    filters.maxPrice < 400 ||
    filters.instantBook ||
    filters.availableNow ||
    filters.radiusKm > 0;

  return (
    <div className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-15 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 space-y-2.5">
        {/* Top Row: Minimal Search + Near Me + Sort */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => onChange({ q: e.target.value })}
              placeholder="Search neighborhood or charger..."
              className="w-full pl-9 pr-8 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:border-slate-400 transition-colors"
            />
            {filters.q && (
              <button
                onClick={() => onChange({ q: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Minimal Near Me */}
          {userLocation ? (
            <div className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-medium overflow-hidden">
              <button
                type="button"
                onClick={onLocateUser}
                disabled={locating}
                className="inline-flex items-center gap-1.5 pl-3 pr-2 py-2"
                title={`GPS active (±${userLocation.accuracy || 0}m)`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Near me</span>
              </button>
              <button
                type="button"
                onClick={onClearLocation}
                className="pl-1 pr-2.5 py-2 border-l border-emerald-200/70 hover:bg-emerald-100/60"
                aria-label="Turn off live location"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLocateUser}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{locating ? 'Locating…' : 'Near me'}</span>
            </button>
          )}

          {userLocation && (
            <select
              value={filters.radiusKm}
              onChange={(e) => onChange({ radiusKm: Number(e.target.value) })}
              className="px-3 py-2 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-medium focus:outline-none cursor-pointer"
            >
              <option value={0}>Any distance</option>
              <option value={2}>Within 2 km</option>
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={25}>Within 25 km</option>
            </select>
          )}

          <select
            value={filters.minPower}
            onChange={(e) => onChange({ minPower: Number(e.target.value) })}
            className="px-3 py-2 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-medium focus:outline-none cursor-pointer"
          >
            <option value={0}>Any speed</option>
            <option value={7}>7+ kW</option>
            <option value={15}>15+ kW</option>
            <option value={22}>22+ kW</option>
            <option value={30}>30+ kW</option>
          </select>

          <select
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value })}
            className="px-3 py-2 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-medium focus:outline-none cursor-pointer"
          >
            <option value="recommended">Recommended</option>
            <option value="distance">Nearest</option>
            <option value="price_asc">Price: Low–High</option>
            <option value="price_desc">Price: High–Low</option>
            <option value="power_desc">Fastest</option>
            <option value="rating_desc">Top rated</option>
          </select>

          <div className="ml-auto hidden sm:block text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {totalResults} spot{totalResults === 1 ? '' : 's'}
          </div>
        </div>

        {/* Bottom Row: Vehicle + Connectors + Subtle Toggles */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scroll">
          {/* Vehicle Segmented Pill */}
          <div className="inline-flex items-center bg-slate-100 rounded-full p-0.5 shrink-0">
            {[
              { id: 'All', label: 'All' },
              { id: 'car', label: 'Cars' },
              { id: 'scooter', label: 'Scooty' },
            ].map((vt) => {
              const active = (filters.vehicleType || 'All') === vt.id;
              return (
                <button
                  key={vt.id}
                  type="button"
                  onClick={() => onChange({ vehicleType: vt.id })}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                    active ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {vt.label}
                </button>
              );
            })}
          </div>

          <div className="h-4 w-px bg-slate-200 mx-1 shrink-0" />

          {CONNECTOR_TYPES.map((type) => {
            const active = filters.connector === type;
            return (
              <button
                key={type}
                onClick={() => onChange({ connector: type })}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {type === 'All' ? 'All plugs' : type}
              </button>
            );
          })}

          <div className="h-4 w-px bg-slate-200 mx-1 shrink-0" />

          <button
            onClick={() => onChange({ availableNow: !filters.availableNow })}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              filters.availableNow
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Available now
          </button>

          <button
            onClick={() => onChange({ instantBook: !filters.instantBook })}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              filters.instantBook
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            Instant book
          </button>

          {hasActiveFilters && (
            <button
              onClick={onReset}
              className="text-xs font-medium text-slate-400 hover:text-slate-900 px-2 py-1 whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
