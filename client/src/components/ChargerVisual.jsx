import React, { useState } from 'react';

const PALETTES = {
  emerald: {
    sky: ['#d1fae5', '#ecfdf5'],
    accent: '#059669',
    dark: '#064e3b',
    wall: '#f8fafc',
    roof: '#1e293b',
    glow: '#34d399',
  },
  teal: {
    sky: ['#ccfbf1', '#f0fdfa'],
    accent: '#0d9488',
    dark: '#134e4a',
    wall: '#f8fafc',
    roof: '#0f172a',
    glow: '#2dd4bf',
  },
  sky: {
    sky: ['#e0f2fe', '#f0f9ff'],
    accent: '#0284c7',
    dark: '#0c4a6e',
    wall: '#f8fafc',
    roof: '#334155',
    glow: '#38bdf8',
  },
  indigo: {
    sky: ['#e0e7ff', '#eef2ff'],
    accent: '#4f46e5',
    dark: '#312e81',
    wall: '#f1f5f9',
    roof: '#1e1b4b',
    glow: '#818cf8',
  },
  amber: {
    sky: ['#fef3c7', '#fffbeb'],
    accent: '#d97706',
    dark: '#78350f',
    wall: '#fffdf7',
    roof: '#451a03',
    glow: '#fbbf24',
  },
  slate: {
    sky: ['#e2e8f0', '#f1f5f9'],
    accent: '#10b981',
    dark: '#0f172a',
    wall: '#f8fafc',
    roof: '#0f172a',
    glow: '#34d399',
  },
  cyan: {
    sky: ['#cffafe', '#ecfeff'],
    accent: '#0891b2',
    dark: '#164e63',
    wall: '#f8fafc',
    roof: '#1e293b',
    glow: '#22d3ee',
  },
};

export default function ChargerVisual({
  theme = 'emerald',
  scene = 'solar',
  photoUrl = null,
  alt = 'EV charger spot',
  className = 'w-full h-44',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={alt}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={`object-cover bg-slate-200 ${className}`}
      />
    );
  }

  const p = PALETTES[theme] || PALETTES.emerald;
  const gradId = `sky-${theme}-${scene}`;

  return (
    <svg
      viewBox="0 0 400 220"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.sky[0]} />
          <stop offset="100%" stopColor={p.sky[1]} />
        </linearGradient>
      </defs>

      {/* Sky / Background */}
      <rect width="400" height="220" fill={`url(#${gradId})`} />

      {/* Subtle ambient circles */}
      <circle cx="332" cy="48" r="34" fill={p.glow} opacity="0.22" />
      <circle cx="332" cy="48" r="20" fill="#ffffff" opacity="0.55" />

      {/* Ground / Driveway */}
      <rect x="0" y="168" width="400" height="52" fill="#e2e8f0" />
      <path d="M0 168 L400 168" stroke="#cbd5e1" strokeWidth="2" />
      <path d="M120 168 L60 220 M280 168 L340 220" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="8 6" />

      {/* Green shrubbery */}
      <circle cx="42" cy="160" r="20" fill={p.accent} opacity="0.28" />
      <circle cx="66" cy="164" r="14" fill={p.accent} opacity="0.36" />
      <circle cx="352" cy="158" r="22" fill={p.accent} opacity="0.25" />
      <circle cx="378" cy="164" r="15" fill={p.accent} opacity="0.34" />

      {/* Main Structure depending on scene */}
      {scene === 'basement' ? (
        <>
          <rect x="28" y="34" width="344" height="134" rx="10" fill={p.dark} />
          <rect x="44" y="48" width="312" height="120" rx="4" fill="#1e293b" />
          {/* Ceiling LED strips */}
          <rect x="78" y="58" width="90" height="5" rx="2.5" fill={p.glow} opacity="0.9" />
          <rect x="232" y="58" width="90" height="5" rx="2.5" fill={p.glow} opacity="0.9" />
          {/* Pillars */}
          <rect x="64" y="64" width="18" height="104" fill="#334155" />
          <rect x="318" y="64" width="18" height="104" fill="#334155" />
          <rect x="64" y="138" width="18" height="8" fill={p.accent} />
          <rect x="318" y="138" width="18" height="8" fill={p.accent} />
          {/* Parking bay stripe */}
          <rect x="128" y="168" width="144" height="52" fill="#475569" opacity="0.4" />
          <text x="196" y="198" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700" opacity="0.8">
            EV BAY #14
          </text>
        </>
      ) : scene === 'garage' ? (
        <>
          <rect x="68" y="54" width="264" height="114" rx="6" fill={p.wall} stroke="#cbd5e1" strokeWidth="2" />
          <polygon points="56,56 200,22 344,56" fill={p.roof} />
          <rect x="96" y="76" width="208" height="92" rx="4" fill="#1e293b" />
          {/* Garage shutter slats */}
          <line x1="96" y1="88" x2="304" y2="88" stroke="#334155" strokeWidth="2" />
          <line x1="96" y1="100" x2="304" y2="100" stroke="#334155" strokeWidth="2" />
          <rect x="96" y="76" width="208" height="6" fill={p.accent} opacity="0.9" />
        </>
      ) : (
        <>
          {/* Modern villa / solar canopy */}
          <rect x="78" y="68" width="244" height="100" fill={p.wall} stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Window */}
          <rect x="96" y="88" width="54" height="36" rx="4" fill={p.sky[0]} stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="123" y1="88" x2="123" y2="124" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Door */}
          <rect x="256" y="96" width="38" height="72" rx="3" fill={p.dark} opacity="0.88" />
          {/* Canopy / Pergola */}
          <path d="M58 68 L342 68 L328 52 L72 52 Z" fill={p.roof} />
          {scene === 'solar' && (
            <>
              <rect x="92" y="42" width="60" height="14" rx="2" fill="#0f172a" stroke={p.glow} strokeWidth="1.5" />
              <rect x="168" y="42" width="60" height="14" rx="2" fill="#0f172a" stroke={p.glow} strokeWidth="1.5" />
              <rect x="244" y="42" width="60" height="14" rx="2" fill="#0f172a" stroke={p.glow} strokeWidth="1.5" />
            </>
          )}
          {/* Canopy columns */}
          <rect x="76" y="68" width="8" height="100" fill="#475569" />
          <rect x="316" y="68" width="8" height="100" fill="#475569" />
        </>
      )}

      {/* Wallbox Charger Unit */}
      <g transform="translate(106, 98)">
        <rect x="0" y="0" width="28" height="42" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <rect x="5" y="6" width="18" height="12" rx="3" fill="#0f172a" />
        <rect x="8" y="10" width="12" height="4" rx="2" fill={p.glow} />
        <circle cx="14" cy="29" r="5" fill={p.accent} opacity="0.18" />
        <path
          d="M15 24 L11 30 H14 L13 34 L17 28 H14 Z"
          fill={p.accent}
        />
        {/* Charging cable curving to EV */}
        <path
          d="M28 24 C46 24, 42 58, 72 52"
          fill="none"
          stroke={p.accent}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>

      {/* Stylized Modern EV or Electric Scooter Silhouette */}
      {scene === 'scooter' ? (
        <g transform="translate(178, 108)">
          {/* Shadow */}
          <ellipse cx="52" cy="62" rx="46" ry="6" fill="#0f172a" opacity="0.14" />
          {/* Rear wheel */}
          <circle cx="20" cy="52" r="11" fill="#0f172a" />
          <circle cx="20" cy="52" r="5" fill="#cbd5e1" />
          {/* Front wheel */}
          <circle cx="84" cy="52" r="11" fill="#0f172a" />
          <circle cx="84" cy="52" r="5" fill="#cbd5e1" />
          {/* Rear deck & seat */}
          <path
            d="M14 48 L22 30 Q26 24 38 24 L56 26 Q60 28 58 34 L50 48 Z"
            fill="#ffffff"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Seat cushion */}
          <path
            d="M22 28 Q34 21 54 24 L52 29 L22 30 Z"
            fill={p.dark}
          />
          {/* Floorboard */}
          <path d="M36 48 L70 48" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
          {/* Front apron & steering stem */}
          <path
            d="M66 48 L74 14 Q76 8 82 8 L88 12 L84 44 Z"
            fill="#ffffff"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Accent stripe */}
          <line x1="20" y1="38" x2="48" y2="38" stroke={p.accent} strokeWidth="2.5" strokeLinecap="round" />
          {/* Handlebar */}
          <line x1="68" y1="9" x2="88" y2="9" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
          {/* Headlight */}
          <circle cx="88" cy="18" r="3.5" fill={p.glow} />
          {/* Charge port glow */}
          <circle cx="62" cy="36" r="3.5" fill={p.glow} />
        </g>
      ) : (
        <g transform="translate(168, 120)">
          {/* Car shadow */}
          <ellipse cx="70" cy="50" rx="64" ry="7" fill="#0f172a" opacity="0.14" />
          {/* Car body */}
          <path
            d="M10 38 L16 20 Q20 12 32 10 L72 6 Q92 6 106 16 L124 22 Q132 25 134 34 L134 40 Q134 44 128 44 L12 44 Q8 44 10 38 Z"
            fill="#ffffff"
            stroke="#334155"
            strokeWidth="2"
          />
          {/* Windows */}
          <path
            d="M28 16 Q32 12 44 11 L70 10 Q86 10 96 18 L100 22 L24 22 Z"
            fill={p.dark}
            opacity="0.82"
          />
          {/* Accent stripe */}
          <line x1="20" y1="32" x2="120" y2="32" stroke={p.accent} strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          {/* Headlight */}
          <rect x="122" y="27" width="10" height="4" rx="2" fill={p.glow} />
          {/* Wheels */}
          <circle cx="34" cy="43" r="11" fill="#0f172a" />
          <circle cx="34" cy="43" r="5" fill="#cbd5e1" />
          <circle cx="106" cy="43" r="11" fill="#0f172a" />
          <circle cx="106" cy="43" r="5" fill="#cbd5e1" />
          {/* Charge port glow */}
          <circle cx="14" cy="30" r="4" fill={p.glow} />
        </g>
      )}
    </svg>
  );
}
