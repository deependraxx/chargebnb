import React from 'react';
import { Star, Zap, MapPin, ShieldCheck, Camera, Bike } from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { formatINR, getConnectorColor, isScooterCharger } from '../utils/pricing.js';
import { formatDistance } from '../utils/geo.js';

export default function ChargerCard({ charger, isActive, onHover, onLeave, onSelect }) {
  return (
    <article
      onMouseEnter={() => onHover?.(charger.id)}
      onMouseLeave={() => onLeave?.()}
      onClick={() => onSelect(charger)}
      className={`group bg-white rounded-2xl overflow-hidden border transition-all cursor-pointer ${
        isActive
          ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-lg -translate-y-0.5'
          : 'border-slate-200/80 shadow-sm hover:shadow-md hover:border-slate-300'
      }`}
    >
      {/* Visual thumbnail */}
      <div className="relative overflow-hidden bg-slate-100">
        <ChargerVisual
          theme={charger.visualTheme}
          scene={charger.sceneType}
          photoUrl={charger.coverPhotoUrl}
          alt={charger.title}
          className="w-full h-44 transition-transform duration-300 group-hover:scale-105"
        />
        {charger.photosCount > 1 && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold backdrop-blur-sm">
            <Camera className="w-3 h-3" /> {charger.photosCount}
          </span>
        )}

        {/* Top badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {charger.availableNow ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-pulse" />
              Available
            </span>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800/80 text-white backdrop-blur-sm">
              Busy now
            </span>
          )}
          {charger.hostSuperhost && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/95 text-slate-800 shadow-sm backdrop-blur-sm">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              Superhost
            </span>
          )}
        </div>

        {/* Speed pill */}
        <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/85 text-white text-xs font-bold backdrop-blur-sm shadow">
          <Zap className="w-3 h-3 text-emerald-400 fill-emerald-400" />
          {charger.powerKw} kW
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-xs font-medium text-slate-500 truncate">
              <MapPin
                className={`w-3 h-3 shrink-0 ${
                  charger.distanceIsLive ? 'text-blue-600' : 'text-emerald-600'
                }`}
              />
              <span className="truncate">{charger.neighborhood}</span>
              {charger.distanceKm !== undefined && charger.distanceKm !== null && (
                <>
                  <span>·</span>
                  <span className={charger.distanceIsLive ? 'text-blue-700 font-semibold' : ''}>
                    {formatDistance(charger.distanceKm)}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-[15px] font-bold text-slate-900 truncate mt-0.5 group-hover:text-emerald-700 transition-colors">
              {charger.title}
            </h3>
          </div>
          <div className="flex items-center gap-1 shrink-0 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-100">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span className="text-xs font-bold text-slate-800">{charger.rating.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getConnectorColor(
              charger.connectorType
            )}`}
          >
            {charger.connectorType}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
            {charger.parkingType}
          </span>
          {isScooterCharger(charger) && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
              <Bike className="w-3 h-3" /> Scooty / 2W
            </span>
          )}
          {charger.instantBook && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700">
              Instant book
            </span>
          )}
        </div>

        <div className="flex items-end justify-between pt-1.5 border-t border-slate-100">
          <div>
            <span className="text-lg font-extrabold text-slate-900">
              {formatINR(charger.pricePerHour)}
            </span>
            <span className="text-xs font-medium text-slate-500"> / hour</span>
          </div>
          <span className="text-xs font-semibold text-emerald-600 group-hover:translate-x-0.5 transition-transform">
            Book slot →
          </span>
        </div>
      </div>
    </article>
  );
}
