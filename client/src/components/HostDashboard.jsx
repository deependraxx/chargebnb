import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, Pencil, Trash2, ChevronDown } from 'lucide-react';
import ChargerVisual from './ChargerVisual.jsx';
import { formatDateLabel, formatHour, formatINR } from '../utils/pricing.js';

const BOOKING_FILTERS = ['all', 'pending', 'confirmed', 'completed', 'cancelled'];
const CHARGERS_PAGE_SIZE = 6;
const BOOKINGS_PAGE_SIZE = 10;

const STATUS_DOT = {
  pending: 'bg-amber-500',
  confirmed: 'bg-emerald-500',
  completed: 'bg-slate-400 dark:bg-zinc-500',
  cancelled: 'bg-rose-500',
};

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

  const [activeTab, setActiveTab] = useState(
    chargers.length > 0 && bookings.length === 0 ? 'listings' : 'reservations'
  );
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

  const statusCounts = useMemo(() => {
    const counts = { all: bookings.length, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
    for (const b of bookings) {
      if (counts[b.status] !== undefined) counts[b.status] += 1;
    }
    return counts;
  }, [bookings]);

  const displayedChargers = filteredChargers.slice(0, visibleChargers);
  const displayedBookings = filteredBookings.slice(0, visibleBookings);

  const maxPayout = Math.max(100, ...earningsChart.map((d) => d.payout || 0));
  const weekTotal = earningsChart.reduce((s, d) => s + (d.payout || 0), 0);
  const maxChargerPayout = Math.max(1, ...chargerBreakdown.map((x) => x.payout || 0));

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
      label: 'Earnings',
      value: formatINR(stats.grossEarnings || 0),
      sub: `${formatINR(weekTotal)} last 7 days`,
    },
    {
      label: 'Active chargers',
      value: `${stats.activeCount || 0}/${stats.totalListings || 0}`,
      sub: 'Live on Explore',
    },
    {
      label: 'Energy shared',
      value: `${stats.totalKwh || 0} kWh`,
      sub: `${stats.completedSessions || 0} completed`,
    },
    {
      label: 'Rating',
      value: (stats.avgRating || 5.0).toFixed(2),
      sub: `${stats.pendingCount || 0} pending · ${stats.upcomingCount || 0} upcoming`,
    },
  ];

  const payoutOf = (b) => Math.max(0, b.subtotal - (b.discount || 0));

  const renderStatus = (status) => (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 capitalize whitespace-nowrap">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status] || STATUS_DOT.completed}`} />
      {status}
    </span>
  );

  const renderBookingActions = (b) => {
    const isBusy = busyBookingId === b.id;
    if (b.status === 'pending') {
      return (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onApproveBooking)}
            className="t-press px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 dark:hover:bg-zinc-200 text-white text-xs font-medium disabled:opacity-50"
          >
            Approve
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onCancelBooking)}
            className="t-press px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Decline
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
            className="t-press px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 dark:hover:bg-zinc-200 text-white text-xs font-medium disabled:opacity-50"
          >
            Complete
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => runAction(b.id, onCancelBooking)}
            className="t-press px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>
        </>
      );
    }
    return <span className="text-xs text-slate-400">—</span>;
  };

  return (
    <div className="t-reveal w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 overflow-x-hidden">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight leading-tight">
            Host dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
            {stats.totalListings || 0} listing{(stats.totalListings || 0) === 1 ? '' : 's'}
            {' · '}
            {stats.pendingCount || 0} pending approval
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {demoMode && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
              title="Reset demo listings and bookings"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset demo
            </button>
          )}
          <button
            type="button"
            onClick={onAddListing}
            className="flex-1 sm:flex-none t-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:hover:bg-zinc-200 text-white text-xs sm:text-sm font-medium whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" /> Add charger
          </button>
        </div>
      </header>

      {/* Quiet pending notice */}
      {stats.pendingCount > 0 && (
        <div className="t-reveal flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-700">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            <span>
              <strong className="font-semibold text-slate-900 tabular-nums">
                {stats.pendingCount}
              </strong>{' '}
              reservation request{stats.pendingCount === 1 ? '' : 's'} awaiting approval
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('reservations');
              setStatusFilter('pending');
              setVisibleBookings(BOOKINGS_PAGE_SIZE);
            }}
            className="text-xs font-medium text-slate-900 underline underline-offset-4 hover:text-slate-600 transition-colors"
          >
            Review pending
          </button>
        </div>
      )}

      {/* Single hairline-divided KPI strip */}
      <section className="t-reveal-delay rounded-xl border border-slate-200 overflow-hidden bg-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-px">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="min-w-0 bg-white px-4 py-4 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-slate-500 truncate">{kpi.label}</div>
            <div className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight tabular-nums mt-1.5 truncate">
              {kpi.value}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 tabular-nums truncate">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Flat 7-day payouts + charger breakdown in one divided frame */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 min-w-0 p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900">7-day payouts</h2>
              <p className="text-xs text-slate-500 mt-0.5">Confirmed and completed bookings</p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-base sm:text-lg font-semibold text-slate-900 tabular-nums">
                {formatINR(weekTotal)}
              </div>
            </div>
          </div>

          <div className="h-36 sm:h-40 flex items-end gap-2 sm:gap-3 pt-2 border-t border-slate-100">
            {earningsChart.map((day, idx) => {
              const heightPct =
                day.payout > 0 ? Math.max(10, Math.round((day.payout / maxPayout) * 100)) : 3;
              return (
                <div
                  key={day.date}
                  className="flex-1 min-w-0 flex flex-col items-center justify-end gap-1.5 h-full group"
                  title={`${day.date}: ${formatINR(day.payout)} · ${day.sessions} session${
                    day.sessions === 1 ? '' : 's'
                  } · ${day.kwh} kWh`}
                >
                  <div className="text-[10px] font-medium text-slate-500 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity tabular-nums truncate max-w-full">
                    {day.payout > 0 ? formatINR(day.payout) : '₹0'}
                  </div>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      style={{ height: `${heightPct}%`, '--i': idx }}
                      className={`t-bar-y w-full rounded-t-[3px] transition-colors duration-200 ${
                        day.payout > 0
                          ? 'bg-slate-900 dark:bg-zinc-200 group-hover:bg-slate-700 dark:group-hover:bg-zinc-50'
                          : 'bg-slate-100 dark:bg-zinc-800'
                      }`}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{day.label}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 min-w-0 p-4 sm:p-5 flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-slate-900">By charger</h2>
          {chargerBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400">Add a charger to start tracking payouts.</p>
          ) : (
            <div className="space-y-3 max-h-44 overflow-y-auto custom-scroll pr-1">
              {chargerBreakdown.map((item, idx) => {
                const widthPct =
                  item.payout > 0 ? Math.max(4, Math.round((item.payout / maxChargerPayout) * 100)) : 0;
                return (
                  <div key={item.id} className="space-y-1.5 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-700 truncate">{item.title}</span>
                      <span className="font-medium text-slate-900 tabular-nums shrink-0">
                        {formatINR(item.payout)}
                      </span>
                    </div>
                    <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%`, '--i': Math.min(idx, 6) }}
                        className="t-bar-x h-full rounded-full bg-slate-900 dark:bg-zinc-200"
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      {item.sessions} booking{item.sessions === 1 ? '' : 's'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Underline tabs */}
      <div className="border-b border-slate-200 flex items-center gap-6">
        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          className={`pb-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
            activeTab === 'reservations'
              ? 'border-slate-900 dark:border-zinc-100 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Reservations
          <span className="ml-1.5 text-xs text-slate-400 tabular-nums">{bookings.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`pb-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
            activeTab === 'listings'
              ? 'border-slate-900 dark:border-zinc-100 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Listings
          <span className="ml-1.5 text-xs text-slate-400 tabular-nums">{chargers.length}</span>
        </button>
      </div>

      {/* Reservations Tab */}
      {activeTab === 'reservations' && (
        <section key="reservations" className="t-reveal space-y-4">
          <div className="flex items-center gap-4 overflow-x-auto pb-0.5 custom-scroll">
            {BOOKING_FILTERS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setVisibleBookings(BOOKINGS_PAGE_SIZE);
                  }}
                  className={`text-xs capitalize whitespace-nowrap pb-1 border-b transition-colors ${
                    active
                      ? 'font-semibold text-slate-900 border-slate-900 dark:border-zinc-100'
                      : 'font-medium text-slate-500 border-transparent hover:text-slate-900'
                  }`}
                >
                  {st}
                  <span className="ml-1 text-slate-400 tabular-nums">{statusCounts[st]}</span>
                </button>
              );
            })}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
              No {statusFilter === 'all' ? '' : statusFilter} reservations yet.
            </div>
          ) : (
            <>
              {/* Mobile hairline rows */}
              <div
                key={`m-${statusFilter}`}
                className="t-reveal md:hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden"
              >
                {displayedBookings.map((b) => (
                  <div key={b.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        {b.id}
                      </span>
                      {renderStatus(b.status)}
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {b.driverName}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {b.vehicleModel} · {b.chargerTitle}
                        </div>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatINR(payoutOf(b))}
                      </div>
                    </div>

                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatDateLabel(b.date)} · {formatHour(b.startHour)} –{' '}
                      {formatHour(b.startHour + b.durationHours)}
                    </div>

                    {(b.status === 'pending' || b.status === 'confirmed') && (
                      <div className="flex items-center gap-2 pt-1">
                        {renderBookingActions(b)}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop hairline table */}
              <div
                key={`d-${statusFilter}`}
                className="t-reveal hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                      <tr>
                        <th className="py-3 px-4">Booking</th>
                        <th className="py-3 px-4">Driver</th>
                        <th className="py-3 px-4">Charger</th>
                        <th className="py-3 px-4">Schedule</th>
                        <th className="py-3 px-4 text-right">Payout</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayedBookings.map((b) => (
                        <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4 font-medium text-slate-700 whitespace-nowrap tabular-nums">
                            {b.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900">{b.driverName}</div>
                            <div className="text-slate-500">{b.vehicleModel}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-slate-800 max-w-[190px] truncate">
                              {b.chargerTitle}
                            </div>
                            <div className="text-slate-400">{b.connectorType}</div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap tabular-nums">
                            <div className="text-slate-800">{formatDateLabel(b.date)}</div>
                            <div className="text-slate-500">
                              {formatHour(b.startHour)} – {formatHour(b.startHour + b.durationHours)}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-medium text-slate-900 whitespace-nowrap tabular-nums">
                            {formatINR(payoutOf(b))}
                          </td>
                          <td className="py-3.5 px-4">{renderStatus(b.status)}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-right">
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
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleBookings((n) => n + BOOKINGS_PAGE_SIZE)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    Show {filteredBookings.length - visibleBookings} more
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Listings Tab */}
      {activeTab === 'listings' && (
        <section key="listings" className="t-reveal space-y-4">
          {chargers.length > 2 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={chargerSearch}
                onChange={(e) => {
                  setChargerSearch(e.target.value);
                  setVisibleChargers(CHARGERS_PAGE_SIZE);
                }}
                placeholder="Filter chargers…"
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400 transition-colors"
              />
            </div>
          )}

          {filteredChargers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center space-y-3">
              <p className="text-sm text-slate-600">
                {chargers.length === 0
                  ? "You haven't listed any chargers yet."
                  : 'No chargers match your search.'}
              </p>
              {chargers.length === 0 && (
                <button
                  type="button"
                  onClick={onAddListing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:hover:bg-zinc-200 text-white text-xs font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add your first charger
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 overflow-hidden">
                {displayedChargers.map((c) => (
                  <div
                    key={c.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors hover:bg-slate-50/70 ${
                      c.active ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="w-full sm:w-28 h-36 sm:h-[74px] rounded-lg overflow-hidden shrink-0 bg-slate-100">
                      <ChargerVisual
                        theme={c.visualTheme}
                        scene={c.sceneType}
                        photoUrl={c.coverPhotoUrl}
                        alt={c.title}
                        className="w-full h-full"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <h3 className="text-sm font-medium text-slate-900 truncate">
                            {c.title}
                          </h3>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 shrink-0">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                c.active ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-zinc-500'
                              }`}
                            />
                            {c.active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <span className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatINR(c.pricePerHour)}/hr
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 truncate">
                        {c.neighborhood} · {c.connectorType} · {c.powerKw} kW · PIN{' '}
                        <span className="tabular-nums text-slate-700">{c.gatePin}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:pl-2">
                      <button
                        type="button"
                        onClick={() => onToggleActive(c)}
                        className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                      >
                        {c.active ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditListing(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteListing(c)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition-colors"
                        title="Delete charger"
                        aria-label={`Delete ${c.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {filteredChargers.length > visibleChargers && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleChargers((n) => n + CHARGERS_PAGE_SIZE)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    Show {filteredChargers.length - visibleChargers} more
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
