import React from 'react';
import {
  PlusCircle,
  IndianRupee,
  Zap,
  Star,
  CalendarCheck,
  Power,
  Pencil,
  Trash2,
  MapPin,
  BatteryCharging,
  RotateCcw,
} from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { formatDateLabel, formatHour, formatINR, getConnectorColor } from '../utils/pricing.js';

export default function HostDashboard({
  hostData,
  demoMode = false,
  onAddListing,
  onEditListing,
  onToggleActive,
  onDeleteListing,
  onResetDemo,
}) {
  const { chargers = [], bookings = [], stats = {} } = hostData || {};

  const kpis = [
    {
      label: 'Host Earnings (Gross)',
      value: formatINR(stats.grossEarnings || 0),
      sub: 'From confirmed & past slots',
      icon: IndianRupee,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Active Chargers',
      value: `${stats.activeCount || 0} / ${stats.totalListings || 0}`,
      sub: 'Live on Explore map',
      icon: Zap,
      color: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Energy Shared',
      value: `${stats.totalKwh || 0} kWh`,
      sub: `${stats.completedSessions || 0} completed sessions`,
      icon: BatteryCharging,
      color: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Average Rating',
      value: (stats.avgRating || 5.0).toFixed(2),
      sub: `${stats.upcomingCount || 0} upcoming bookings`,
      icon: Star,
      color: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Host Console
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Manage your chargers & earnings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            List unused home EV charging hours, set your price, and accept nearby drivers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {demoMode && (
            <button
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 transition-colors"
              title="Reset demo listings and bookings"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset demo
            </button>
          )}
          <button
            onClick={onAddListing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm shadow-emerald-600/20 transition-colors"
          >
            <PlusCircle className="w-4 h-4" /> Add new charger
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                <div className={`p-2 rounded-xl ${kpi.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  {kpi.value}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Listings */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            Your Charger Listings ({chargers.length})
          </h2>
        </div>

        {chargers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
            <Zap className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">You haven't listed any chargers yet.</p>
            <button
              onClick={onAddListing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Create your first listing
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {chargers.map((c) => (
              <div
                key={c.id}
                className={`bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col sm:flex-row transition-all ${
                  c.active ? 'border-slate-200/80' : 'border-slate-200 opacity-75'
                }`}
              >
                <div className="relative sm:w-44 h-36 sm:h-auto shrink-0 bg-slate-100">
                  <ChargerVisual
                    theme={c.visualTheme}
                    scene={c.sceneType}
                    photoUrl={c.coverPhotoUrl}
                    alt={c.title}
                    className="w-full h-full"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide shadow-sm ${
                      c.active ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white'
                    }`}
                  >
                    {c.active ? 'Active' : 'Paused'}
                  </span>
                </div>

                <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                        {c.title}
                      </h3>
                      <span className="text-sm font-extrabold text-emerald-700 shrink-0">
                        {formatINR(c.pricePerHour)}/hr
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      {c.neighborhood}
                    </p>
                    <div className="flex items-center flex-wrap gap-1.5 mt-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getConnectorColor(
                          c.connectorType
                        )}`}
                      >
                        {c.connectorType} · {c.powerKw} kW
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        PIN: {c.gatePin}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => onToggleActive(c)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        c.active
                          ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {c.active ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      onClick={() => onEditListing(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      onClick={() => onDeleteListing(c)}
                      className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete charger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Incoming Bookings Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-emerald-600" />
          Driver Reservations ({bookings.length})
        </h2>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          {bookings.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No driver bookings on your chargers yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Booking</th>
                    <th className="py-3 px-4">Driver / EV</th>
                    <th className="py-3 px-4">Charger</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Payout</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">{b.id}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{b.driverName}</div>
                        <div className="text-slate-500">{b.vehicleModel}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{b.chargerTitle}</div>
                        <div className="text-slate-400">{b.connectorType}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{formatDateLabel(b.date)}</div>
                        <div className="text-slate-500">
                          {formatHour(b.startHour)} – {formatHour(b.startHour + b.durationHours)}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-emerald-700 whitespace-nowrap">
                        {formatINR(Math.max(0, b.subtotal - (b.discount || 0)))}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            b.status === 'confirmed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : b.status === 'completed'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
