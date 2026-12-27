import React, { useMemo, useState } from 'react';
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
  CheckCircle2,
  XCircle,
  TrendingUp,
  Clock,
  Search,
  ChevronDown,
} from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { formatDateLabel, formatHour, formatINR, getConnectorColor } from '../utils/pricing.js';

const BOOKING_FILTERS = ['all', 'pending', 'confirmed', 'completed', 'cancelled'];
const CHARGERS_PAGE_SIZE = 6;
const BOOKINGS_PAGE_SIZE = 10;

export default function HostDashboard({
  hostData,
  demoMode = false,
  onAddListing,
  onEditListing,
  onToggleActive,
  onDeleteListing,
  onApproveBooking,
  onCompleteBooking,
  onCancelBooking,
  onResetDemo,
}) {
  const {
    chargers = [],
    bookings = [],
    earningsChart = [],
    chargerBreakdown = [],
    stats = {},
  } = hostData || {};

  const [statusFilter, setStatusFilter] = useState('all');
  const [chargerSearch, setChargerSearch] = useState('');
  const [visibleChargers, setVisibleChargers] = useState(CHARGERS_PAGE_SIZE);
  const [visibleBookings, setVisibleBookings] = useState(BOOKINGS_PAGE_SIZE);
  const [busyBookingId, setBusyBookingId] = useState(null);

  const filteredChargers = useMemo(() => {
    const q = chargerSearch.trim().toLowerCase();
    if (!q) return chargers;
    return chargers.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.neighborhood.toLowerCase().includes(q) ||
        c.connectorType.toLowerCase().includes(q)
    );
  }, [chargers, chargerSearch]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const displayedChargers = filteredChargers.slice(0, visibleChargers);
  const displayedBookings = filteredBookings.slice(0, visibleBookings);

  const maxPayout = Math.max(100, ...earningsChart.map((d) => d.payout || 0));
  const weekTotal = earningsChart.reduce((s, d) => s + (d.payout || 0), 0);

  const runAction = async (bookingId, fn) => {
    setBusyBookingId(bookingId);
    try {
      await fn(bookingId);
    } finally {
      setBusyBookingId(null);
    }
  };

  const kpis = [
    {
      label: 'Host Earnings',
      value: formatINR(stats.grossEarnings || 0),
      sub: `${formatINR(weekTotal)} in last 7 days`,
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
      sub: `${stats.completedSessions || 0} completed`,
      icon: BatteryCharging,
      color: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Average Rating',
      value: (stats.avgRating || 5.0).toFixed(2),
      sub: `${stats.pendingCount || 0} pending · ${stats.upcomingCount || 0} upcoming`,
      icon: Star,
      color: 'bg-amber-50 text-amber-700',
    },
  ];

  const statusBadgeClass = (status) => {
    if (status === 'pending') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'confirmed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'completed') return 'bg-slate-100 text-slate-700 border-slate-200';
    return 'bg-rose-50 text-rose-700 border-rose-200';
  };

  const renderBookingActions = (b) => {
    const isBusy = busyBookingId === b.id;
    if (b.status === 'pending') {
      return (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onApproveBooking)}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onCancelBooking)}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-bold disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" /> Decline
          </button>
        </>
      );
    }
    if (b.status === 'confirmed') {
      return (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onCompleteBooking)}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 text-[11px] font-bold disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Complete
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onCancelBooking)}
            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold disabled:opacity-50"
            title="Cancel booking"
          >
            <XCircle className="w-3.5 h-3.5" />
          </button>
        </>
      );
    }
    return <span className="text-[11px] text-slate-400">—</span>;
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
            Host Console
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 leading-tight">
            Manage your chargers & earnings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Approve requests, complete charging sessions, and track your live 7-day payout chart.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm shadow-emerald-600/20 whitespace-nowrap transition-colors"
          >
            <PlusCircle className="w-4 h-4 shrink-0" /> Add new charger
          </button>
        </div>
      </div>

      {/* Pending approval alert */}
      {stats.pendingCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-amber-800">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              {stats.pendingCount} booking request{stats.pendingCount > 1 ? 's' : ''} waiting for approval
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('pending');
              setVisibleBookings(BOOKINGS_PAGE_SIZE);
            }}
            className="px-3.5 py-1.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            Review pending
          </button>
        </div>
      )}

      {/* KPIs: 2x2 on phones, 4-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                  {kpi.label}
                </span>
                <div className={`p-1.5 sm:p-2 rounded-xl shrink-0 ${kpi.color}`}>
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
                  {kpi.value}
                </div>
                <div className="text-[11px] sm:text-xs text-slate-400 mt-0.5 truncate">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live 7-Day Earnings Chart + Charger Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
                7-Day Host Payouts
              </h2>
              <p className="text-xs text-slate-500 truncate">Confirmed & completed reservations</p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-extrabold text-emerald-700">{formatINR(weekTotal)}</div>
              <div className="text-[11px] text-slate-400">last 7 days</div>
            </div>
          </div>

          <div className="h-40 sm:h-44 flex items-end gap-1.5 sm:gap-3 pt-4 border-t border-slate-100">
            {earningsChart.map((day) => {
              const heightPct = day.payout > 0 ? Math.max(12, Math.round((day.payout / maxPayout) * 100)) : 5;
              return (
                <div
                  key={day.date}
                  className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1 h-full group"
                  title={`${day.date}: ${formatINR(day.payout)} · ${day.sessions} session${day.sessions === 1 ? '' : 's'} · ${day.kwh} kWh`}
                >
                  <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity tabular-nums truncate max-w-full">
                    {day.payout > 0 ? formatINR(day.payout) : '₹0'}
                  </div>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg sm:rounded-t-xl transition-all duration-300 ${
                        day.payout > 0
                          ? 'bg-gradient-to-t from-emerald-600 to-teal-400 group-hover:from-emerald-500 group-hover:to-teal-300 shadow-xs'
                          : 'bg-slate-200'
                      }`}
                    />
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-semibold text-slate-500 truncate">
                    {day.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">Earnings by Charger</h2>
          {chargerBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400">Add a charger to start tracking payouts.</p>
          ) : (
            <div className="space-y-3 max-h-48 overflow-y-auto custom-scroll pr-1">
              {chargerBreakdown.map((item) => {
                const maxChg = Math.max(1, ...chargerBreakdown.map((x) => x.payout));
                const widthPct = item.payout > 0 ? Math.max(8, Math.round((item.payout / maxChg) * 100)) : 0;
                return (
                  <div key={item.id} className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-slate-700 truncate">{item.title}</span>
                      <span className="font-extrabold text-slate-900 shrink-0">
                        {formatINR(item.payout)}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.sessions} booking{item.sessions === 1 ? '' : 's'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Listings with search & pagination */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            Your Charger Listings ({filteredChargers.length})
          </h2>

          {chargers.length > 2 && (
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={chargerSearch}
                onChange={(e) => {
                  setChargerSearch(e.target.value);
                  setVisibleChargers(CHARGERS_PAGE_SIZE);
                }}
                placeholder="Filter your chargers…"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-full focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}
        </div>

        {filteredChargers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-10 text-center space-y-3">
            <Zap className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              {chargers.length === 0
                ? "You haven't listed any chargers yet."
                : 'No chargers match your search.'}
            </p>
            {chargers.length === 0 && (
              <button
                onClick={onAddListing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Create your first listing
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {displayedChargers.map((c) => (
                <div
                  key={c.id}
                  className={`min-w-0 bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col sm:flex-row transition-all ${
                    c.active ? 'border-slate-200/80' : 'border-slate-200 opacity-75'
                  }`}
                >
                  <div className="relative sm:w-44 h-40 sm:h-auto shrink-0 bg-slate-100">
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

                  <div className="flex-1 min-w-0 p-4 flex flex-col justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">
                          {c.title}
                        </h3>
                        <span className="text-sm font-extrabold text-emerald-700 shrink-0">
                          {formatINR(c.pricePerHour)}/hr
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-1 truncate">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{c.neighborhood}</span>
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

                    <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-slate-100">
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

            {filteredChargers.length > visibleChargers && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setVisibleChargers((n) => n + CHARGERS_PAGE_SIZE)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Show more chargers ({filteredChargers.length - visibleChargers} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Incoming Bookings: Responsive Cards on Mobile + Table on Desktop */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            Driver Reservations ({filteredBookings.length})
          </h2>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scroll">
            {BOOKING_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setVisibleBookings(BOOKINGS_PAGE_SIZE);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold capitalize whitespace-nowrap border transition-all ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredBookings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-8 text-center text-sm text-slate-500">
            No {statusFilter === 'all' ? '' : statusFilter} reservations yet.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {displayedBookings.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">{b.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass(
                        b.status
                      )}`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-extrabold text-slate-900">{b.driverName}</div>
                    <div className="text-xs text-slate-500">
                      {b.vehicleModel} · {b.chargerTitle}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                    <div>
                      <div className="font-semibold text-slate-800">{formatDateLabel(b.date)}</div>
                      <div className="text-slate-500">
                        {formatHour(b.startHour)} – {formatHour(b.startHour + b.durationHours)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400 font-semibold">Payout</div>
                      <div className="text-sm font-extrabold text-emerald-700">
                        {formatINR(Math.max(0, b.subtotal - (b.discount || 0)))}
                      </div>
                    </div>
                  </div>

                  {(b.status === 'pending' || b.status === 'confirmed') && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {renderBookingActions(b)}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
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
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                          {b.id}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{b.driverName}</div>
                          <div className="text-slate-500">{b.vehicleModel}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800 max-w-[180px] truncate">
                            {b.chargerTitle}
                          </div>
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
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass(
                              b.status
                            )}`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {renderBookingActions(b)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {filteredBookings.length > visibleBookings && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setVisibleBookings((n) => n + BOOKINGS_PAGE_SIZE)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Show more reservations ({filteredBookings.length - visibleBookings} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
