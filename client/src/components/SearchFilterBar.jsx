import React from 'react';
import { Search, SlidersHorizontal, Zap, Clock, X, MapPin } from 'lucide-react';
import { CONNECTOR_TYPES } from '../utils/pricing.js';

export default function SearchFilterBar({
  filters,
  onChange,
  onReset,
  totalResults,
  viewMode,
  onChangeViewMode,
}) {
  const hasActiveFilters =
    filters.q ||
    filters.connector !== 'All' ||
    filters.minPower > 0 ||
    filters.maxPrice < 400 ||
    filters.instantBook ||
    filters.availableNow;

  return (
    <div className="bg-white border-b border-slate-200/80 sticky top-16 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 space-y-3">
        {/* Top Row: Search + Power + Max Price + Sort */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search input */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => onChange({ q: e.target.value })}
              placeholder="Search neighborhood, street, or charger..."
              className="w-full pl-10 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all"
            />
            {filters.q && (
              <button
                onClick={() => onChange({ q: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Min Power selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-sm">
            <Zap className="w-3.5 h-3.5 text-emerald-600" />
            <select
              value={filters.minPower}
              onChange={(e) => onChange({ minPower: Number(e.target.value) })}
              className="bg-transparent text-slate-700 font-medium focus:outline-none cursor-pointer"
            >
              <option value={0}>Any speed</option>
              <option value={7}>7+ kW (AC)</option>
              <option value={15}>15+ kW</option>
              <option value={22}>22+ kW (Fast)</option>
              <option value={30}>30+ kW (DC Rapid)</option>
            </select>
          </div>

          {/* Max Price selector */}
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-sm">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500 whitespace-nowrap">Max</span>
            <input
              type="range"
              min={50}
              max={400}
              step={10}
              value={filters.maxPrice}
              onChange={(e) => onChange({ maxPrice: Number(e.target.value) })}
              className="w-20 accent-emerald-600 cursor-pointer"
            />
            <span className="font-semibold text-slate-800 w-12 text-right tabular-nums">
              ₹{filters.maxPrice}
            </span>
          </div>

          {/* Sort */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-sm">
            <select
              value={filters.sort}
              onChange={(e) => onChange({ sort: e.target.value })}
              className="bg-transparent text-slate-700 font-medium focus:outline-none cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="distance">Nearest first</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="power_desc">Fastest chargers</option>
              <option value="rating_desc">Highest rated</option>
            </select>
          </div>

          {/* Mobile view switch */}
          <div className="lg:hidden ml-auto flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200">
            <button
              onClick={() => onChangeViewMode('list')}
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              List
            </button>
            <button
              onClick={() => onChangeViewMode('map')}
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                viewMode === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Map
            </button>
          </div>
        </div>

        {/* Bottom Row: Connector Pills + Quick toggles + Count */}
        <div className="flex items-center justify-between gap-3 overflow-x-auto pb-0.5 custom-scroll">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
              <MapPin className="w-3 h-3" /> Bengaluru
            </span>
            {CONNECTOR_TYPES.map((type) => {
              const active = filters.connector === type;
              return (
                <button
                  key={type}
                  onClick={() => onChange({ connector: type })}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {type === 'All' ? 'All connectors' : type}
                </button>
              );
            })}

            <div className="h-4 w-px bg-slate-200 mx-1" />

            <button
              onClick={() => onChange({ availableNow: !filters.availableNow })}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap ${
                filters.availableNow
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Clock className="w-3 h-3" />
              Available now
            </button>

            <button
              onClick={() => onChange({ instantBook: !filters.instantBook })}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold border transition-all whitespace-nowrap ${
                filters.instantBook
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Zap className="w-3 h-3" />
              Instant book
            </button>

            {hasActiveFilters && (
              <button
                onClick={onReset}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 py-1 whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>

          <div className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 hidden sm:block">
            <span className="font-bold text-slate-900">{totalResults}</span> nearby charger
            {totalResults === 1 ? '' : 's'}
          </div>
        </div>
      </div>
    </div>
  );
}
