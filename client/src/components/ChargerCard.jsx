import React from 'react';
import { Star, Camera } from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { formatINR, isScooterCharger } from '../utils/pricing.js';
import { formatDistance } from '../utils/geo.js';

export default function ChargerCard({ charger, index = 0, isActive, onHover, onLeave, onSelect }) {
  return (
    <article
      style={{ '--i': Math.min(index, 8) }}
      onMouseEnter={() => onHover?.(charger.id)}
      onMouseLeave={() => onLeave?.()}
      onClick={() => onSelect(charger)}
      className={`t-stagger t-press group rounded-2xl overflow-hidden bg-white border cursor-pointer ${
        isActive
          ? 'border-slate-400 shadow-md -translate-y-0.5'
          : 'border-slate-200/80 hover:border-slate-300 hover:shadow-sm'
      }`}
    >
      {/* Clean Photo Frame */}
      <div className="relative overflow-hidden bg-slate-100 aspect-[16/10]">
        <ChargerVisual
          theme={charger.visualTheme}
          scene={charger.sceneType}
          photoUrl={charger.coverPhotoUrl}
          alt={charger.title}
          className="w-full h-full transition-transform duration-500 group-hover:scale-[1.03]"
        />

        {/* Single subtle availability dot badge */}
        <div className="absolute top-3 left-3">
          {charger.availableNow ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/95 text-slate-900 shadow-xs backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Available
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/75 text-white backdrop-blur-sm">
              Occupied
            </span>
          )}
        </div>

        {/* Minimal photo count */}
        {charger.photosCount > 1 && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/65 text-white text-[10px] font-medium backdrop-blur-sm">
            <Camera className="w-3 h-3" /> {charger.photosCount}
          </span>
        )}
      </div>

      {/* Calm Minimal Details */}
      <div className="p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">
            {charger.neighborhood}
            {charger.distanceKm !== undefined && charger.distanceKm !== null && (
              <>
                {' · '}
                <span className={charger.distanceIsLive ? 'text-emerald-700 font-medium' : ''}>
                  {formatDistance(charger.distanceKm)}
                </span>
              </>
            )}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 font-medium text-slate-800 tabular-nums">
            <Star className="w-3 h-3 fill-slate-900 text-slate-900 dark:fill-amber-400 dark:text-amber-400" />
            {charger.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="text-[15px] font-semibold text-slate-900 truncate tracking-tight">
          {charger.title}
        </h3>

        <p className="text-xs text-slate-500 truncate">
          {charger.connectorType} · {charger.powerKw} kW
          {isScooterCharger(charger) ? ' · Scooty OK' : ''}
        </p>

        <div className="flex items-baseline justify-between pt-2">
          <div>
            <span className="text-[15px] font-bold text-slate-900 tabular-nums">
              {formatINR(charger.pricePerHour)}
            </span>
            <span className="text-xs text-slate-500"> / hr</span>
          </div>
          <span className="text-xs font-medium text-slate-400 group-hover:text-emerald-600 transition-colors">
            Reserve →
          </span>
        </div>
      </div>
    </article>
  );
}
