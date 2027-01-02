import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Zap, Map as MapIcon, List, Loader2 } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import SearchFilterBar from './components/SearchFilterBar.jsx';
import ChargerCard from './components/ChargerCard.jsx';
import MapView from './components/MapView.jsx';
import { api } from './api.js';
import { requestBrowserLocation } from './utils/geo.js';

// Lazy-load secondary views & modals so the initial Explore bundle stays small
const ChargerDetailModal = lazy(() => import('./components/ChargerDetailModal.jsx'));
const CheckoutModal = lazy(() => import('./components/CheckoutModal.jsx'));
const ReceiptModal = lazy(() => import('./components/ReceiptModal.jsx'));
const BookingsView = lazy(() => import('./components/BookingsView.jsx'));
const HostDashboard = lazy(() => import('./components/HostDashboard.jsx'));
const HostListingModal = lazy(() => import('./components/HostListingModal.jsx'));
const AuthModal = lazy(() => import('./components/AuthModal.jsx'));
const ProfileModal = lazy(() => import('./components/ProfileModal.jsx'));

function LazyFallback() {
  return (
    <div className="flex items-center justify-center py-20 text-slate-500 text-xs font-semibold gap-2">
      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
      <span>Loading…</span>
    </div>
  );
}

const DEFAULT_FILTERS = {
  q: '',
  connector: 'All',
  vehicleType: 'All',
  minPower: 0,
  maxPrice: 400,
  instantBook: false,
  availableNow: false,
  radiusKm: 0,
  sort: 'recommended',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('explore');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [viewMode, setViewMode] = useState('list');
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('chargebnb-theme', theme);
    } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0a0a0b' : '#ffffff');
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [paymentsConfigured, setPaymentsConfigured] = useState(false);
  const [authModal, setAuthModal] = useState(null); // { mode, reason }
  const [pendingAction, setPendingAction] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [chargers, setChargers] = useState([]);
  const [loadingChargers, setLoadingChargers] = useState(true);
  const [publicStations, setPublicStations] = useState([]);
  const [loadingPublicStations, setLoadingPublicStations] = useState(false);
  const [stationFilter, setStationFilter] = useState('all');
  const [bookings, setBookings] = useState([]);
  const [hostData, setHostData] = useState({ chargers: [], bookings: [], stats: {} });

  const [activeChargerId, setActiveChargerId] = useState(null);
  const [selectedCharger, setSelectedCharger] = useState(null);
  const [bookingDraft, setBookingDraft] = useState(null);
  const [activeReceipt, setActiveReceipt] = useState(null);

  const [showHostModal, setShowHostModal] = useState(false);
  const [editingCharger, setEditingCharger] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3400);
  }, []);

  const fetchChargers = useCallback(
    async (currentFilters, currentLocation) => {
      setLoadingChargers(true);
      try {
        const res = await api.getChargers({
          q: currentFilters.q,
          connector: currentFilters.connector,
          vehicleType: currentFilters.vehicleType !== 'All' ? currentFilters.vehicleType : '',
          minPower: currentFilters.minPower,
          maxPrice: currentFilters.maxPrice,
          instantBook: currentFilters.instantBook ? 'true' : '',
          availableNow: currentFilters.availableNow ? 'true' : '',
          sort: currentFilters.sort,
          userLat: currentLocation?.lat ?? '',
          userLng: currentLocation?.lng ?? '',
          radiusKm: currentLocation && currentFilters.radiusKm > 0 ? currentFilters.radiusKm : '',
        });
        setChargers(res.chargers || []);
      } catch (err) {
        console.error(err);
        showToast('Could not load chargers from API. Is the server running?', 'error');
      } finally {
        setLoadingChargers(false);
      }
    },
    [showToast]
  );

  const fetchPrivateData = useCallback(async () => {
    try {
      const [bookingsRes, hostRes] = await Promise.all([
        api.getBookings('driver'),
        api.getHostSummary(),
      ]);
      setBookings(bookingsRes.bookings || []);
      setHostData(hostRes);
    } catch (err) {
      if (err.status === 401) {
        setCurrentUser(null);
        setBookings([]);
        setHostData({ chargers: [], bookings: [], stats: {} });
      }
    }
  }, []);

  // Restore session cookie & check server mode on page load
  useEffect(() => {
    api
      .health()
      .then((h) => {
        setDemoMode(Boolean(h.demoMode));
        setPaymentsConfigured(Boolean(h.paymentsConfigured));
      })
      .catch(() => {
        setDemoMode(false);
        setPaymentsConfigured(false);
      });

    api
      .getMe()
      .then((res) => {
        setCurrentUser(res.user);
      })
      .catch(() => {
        setCurrentUser(null);
      })
      .finally(() => {
        setAuthReady(true);
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchChargers(filters, userLocation), 140);
    return () => clearTimeout(timer);
  }, [filters, userLocation, fetchChargers]);

  // Fetch nearby public EV charging stations (OSM / Open Charge Map via cached backend proxy)
  useEffect(() => {
    if (activeTab !== 'explore' || stationFilter === 'hosts') return;

    const anchorLat =
      userLocation?.lat ??
      (chargers.length > 0
        ? chargers.reduce((sum, c) => sum + c.lat, 0) / chargers.length
        : 26.8467);
    const anchorLng =
      userLocation?.lng ??
      (chargers.length > 0
        ? chargers.reduce((sum, c) => sum + c.lng, 0) / chargers.length
        : 80.9462);
    const radiusKm = userLocation && filters.radiusKm > 0 ? filters.radiusKm : 12;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingPublicStations(true);
      try {
        const res = await api.getNearbyStations({
          lat: anchorLat,
          lng: anchorLng,
          radiusKm,
        });
        if (!cancelled) {
          setPublicStations(res.stations || []);
        }
      } catch {
        if (!cancelled) setPublicStations([]);
      } finally {
        if (!cancelled) setLoadingPublicStations(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    activeTab,
    stationFilter,
    userLocation,
    filters.radiusKm,
    chargers.length > 0 ? chargers[0].city : '',
  ]);

  const handleLocateUser = async () => {
    setLocating(true);
    try {
      const coords = await requestBrowserLocation();
      setUserLocation(coords);
      setFilters((prev) => ({
        ...prev,
        sort: 'distance',
      }));
      showToast(
        `Live location active (±${coords.accuracy}m) — sorted by nearest chargers!`
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLocating(false);
    }
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    setFilters((prev) => ({
      ...prev,
      radiusKm: 0,
      sort: prev.sort === 'distance' ? 'recommended' : prev.sort,
    }));
    showToast('Live location turned off.');
  };

  useEffect(() => {
    if (currentUser) {
      fetchPrivateData();
    } else {
      setBookings([]);
      setHostData({ chargers: [], bookings: [], stats: {} });
    }
  }, [currentUser, fetchPrivateData]);

  const requireLogin = (reason, action) => {
    if (currentUser) {
      action();
      return;
    }
    setPendingAction(() => action);
    setAuthModal({ mode: 'login', reason });
  };

  const handleAuthSuccess = async (user, mode) => {
    setCurrentUser(user);
    setAuthModal(null);
    showToast(
      mode === 'signup'
        ? `Welcome to ChargeBnB, ${user.name.split(' ')[0]}!`
        : `Signed in as ${user.name}`
    );
    await Promise.all([fetchChargers(filters, userLocation), fetchPrivateData()]);

    if (pendingAction) {
      const run = pendingAction;
      setPendingAction(null);
      run();
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local state regardless
    }
    setCurrentUser(null);
    setShowProfileModal(false);
    setShowHostModal(false);
    setEditingCharger(null);
    setBookingDraft(null);
    setActiveReceipt(null);
    if (activeTab !== 'explore') {
      setActiveTab('explore');
    }
    await fetchChargers(filters, userLocation);
    showToast('You have been logged out.');
  };

  const handleTabChange = (tab) => {
    if (tab === 'bookings') {
      requireLogin('Log in to view your upcoming bookings, gate PINs, and receipts.', () =>
        setActiveTab('bookings')
      );
      return;
    }
    if (tab === 'host') {
      requireLogin('Log in to manage your charger listings and view host earnings.', () =>
        setActiveTab('host')
      );
      return;
    }
    setActiveTab(tab);
  };

  const handleOpenNewListing = () => {
    requireLogin('Log in or create an account to list your home EV charger.', () => {
      setEditingCharger(null);
      setShowHostModal(true);
    });
  };

  const handleProceedToCheckout = (draft) => {
    requireLogin('Log in to reserve this charging slot and unlock the gate PIN.', () => {
      setBookingDraft(draft);
    });
  };

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleBookingSuccess = async (booking, emailConfigured = false) => {
    setBookingDraft(null);
    setSelectedCharger(null);
    setActiveReceipt(booking);
    if (booking.status === 'pending') {
      showToast(`Request ${booking.id} sent! Gate PIN unlocks once the host approves.`);
    } else {
      showToast(
        emailConfigured
          ? `Booking ${booking.id} confirmed! Receipt & PIN emailed to ${booking.driverEmail}.`
          : `Booking ${booking.id} confirmed! Gate PIN unlocked.`
      );
    }
    await fetchPrivateData();
  };

  const handleApproveBooking = async (bookingId) => {
    try {
      await api.approveBooking(bookingId);
      showToast(`Booking ${bookingId} approved! Driver received the gate PIN.`);
      await fetchPrivateData();
    } catch (err) {
      showToast(err.message || 'Could not approve booking', 'error');
    }
  };

  const handleCompleteBooking = async (bookingId) => {
    try {
      await api.completeBooking(bookingId);
      showToast(`Session ${bookingId} marked complete!`);
      await fetchPrivateData();
    } catch (err) {
      showToast(err.message || 'Could not complete booking', 'error');
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      const res = await api.cancelBooking(bookingId);
      showToast(
        res.refunded
          ? `Booking ${bookingId} cancelled & Razorpay refund initiated (${res.refundId}).`
          : `Booking ${bookingId} cancelled. Slot released.`
      );
      await fetchPrivateData();
    } catch (err) {
      showToast(err.message || 'Could not cancel booking', 'error');
    }
  };

  const handleSubmitReview = async (chargerId, payload) => {
    try {
      await api.createReview(chargerId, payload);
      showToast('Thanks! Your verified review has been posted.');
      await Promise.all([fetchChargers(filters, userLocation), fetchPrivateData()]);
    } catch (err) {
      showToast(err.message || 'Could not submit review', 'error');
      throw err;
    }
  };

  const handleSaveListing = async (payload, existingId, stagedPhotos = []) => {
    let targetId = existingId;
    if (existingId) {
      await api.updateCharger(existingId, payload);
    } else {
      const created = await api.createCharger(payload);
      targetId = created.charger?.id;
      const me = await api.getMe().catch(() => null);
      if (me?.user) setCurrentUser(me.user);
    }

    // Upload any staged compressed photos sequentially
    let uploadedCount = 0;
    if (targetId && stagedPhotos.length > 0) {
      for (const photo of stagedPhotos) {
        await api.uploadChargerPhoto(targetId, {
          base64: photo.base64,
        });
        uploadedCount += 1;
      }
    }

    if (existingId) {
      showToast(
        uploadedCount > 0
          ? `Listing updated & ${uploadedCount} photo${uploadedCount > 1 ? 's' : ''} uploaded!`
          : 'Charger listing updated!'
      );
    } else {
      showToast(
        uploadedCount > 0
          ? `Charger live with ${uploadedCount} real photo${uploadedCount > 1 ? 's' : ''}!`
          : 'Your new EV charger is now live on the map!'
      );
    }

    setShowHostModal(false);
    setEditingCharger(null);
    await Promise.all([fetchChargers(filters, userLocation), fetchPrivateData()]);
  };

  const handleToggleActive = async (charger) => {
    try {
      await api.updateCharger(charger.id, { active: !charger.active });
      showToast(charger.active ? 'Listing paused.' : 'Listing is now live!');
      await Promise.all([fetchChargers(filters, userLocation), fetchPrivateData()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteListing = async (charger) => {
    try {
      await api.deleteCharger(charger.id);
      showToast(`Deleted "${charger.title}".`);
      await Promise.all([fetchChargers(filters, userLocation), fetchPrivateData()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResetDemo = async () => {
    try {
      await api.resetDemo();
      setCurrentUser(null);
      setActiveTab('explore');
      setFilters(DEFAULT_FILTERS);
      setUserLocation(null);
      await fetchChargers(DEFAULT_FILTERS, null);
      showToast('Demo data reset. Log back in with a demo account anytime.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCopyPin = (pin) => {
    navigator.clipboard?.writeText(String(pin)).catch(() => {});
    showToast(`Gate PIN ${pin} copied to clipboard!`);
  };

  const upcomingCount = bookings.filter((b) => b.status === 'confirmed').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar
        activeTab={activeTab}
        onChangeTab={handleTabChange}
        bookingCount={upcomingCount}
        hostListingCount={hostData.stats?.totalListings || 0}
        onOpenNewListing={handleOpenNewListing}
        currentUser={authReady ? currentUser : null}
        onOpenAuth={(mode = 'login') => {
          setPendingAction(null);
          setAuthModal({ mode, reason: '' });
        }}
        onOpenProfile={() => setShowProfileModal(true)}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col">
        {activeTab === 'explore' && (
          <>
            <SearchFilterBar
              filters={filters}
              onChange={handleFilterChange}
              onReset={() => setFilters(DEFAULT_FILTERS)}
              totalResults={chargers.length}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              userLocation={userLocation}
              locating={locating}
              onLocateUser={handleLocateUser}
              onClearLocation={handleClearLocation}
            />

            <div className="flex-1 max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12">
              <section
                className={`lg:col-span-7 xl:col-span-7 p-4 sm:p-6 ${
                  viewMode === 'map' ? 'hidden lg:block' : 'block'
                }`}
              >
                {loadingChargers ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse"
                      />
                    ))}
                  </div>
                ) : chargers.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3 my-6">
                    <Zap className="w-9 h-9 text-emerald-500 mx-auto" />
                    <h3 className="text-lg font-extrabold text-slate-900">
                      No matching chargers found
                    </h3>
                    <p className="text-sm text-slate-500 max-w-sm mx-auto">
                      Try widening your max price, clearing the search term, or switching connector type to All.
                    </p>
                    <button
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="mt-2 px-5 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                    >
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {chargers.map((charger, idx) => (
                      <ChargerCard
                        key={charger.id}
                        charger={charger}
                        index={idx}
                        isActive={activeChargerId === charger.id}
                        onHover={(id) => setActiveChargerId(id)}
                        onLeave={() => setActiveChargerId(null)}
                        onSelect={(c) => setSelectedCharger(c)}
                      />
                    ))}
                  </div>
                )}
              </section>

              <aside
                className={`lg:col-span-5 xl:col-span-5 p-3 sm:p-4 lg:p-5 lg:pl-0 ${
                  viewMode === 'list' ? 'hidden lg:block' : 'block'
                }`}
              >
                <div className="sticky top-[168px] h-[calc(100vh-205px)] lg:h-[calc(100vh-192px)] min-h-[460px] rounded-2xl overflow-hidden border border-slate-200/80 shadow-xs">
                  <MapView
                    chargers={chargers}
                    publicStations={publicStations}
                    loadingPublicStations={loadingPublicStations}
                    stationFilter={stationFilter}
                    onStationFilterChange={setStationFilter}
                    onHostNearby={handleOpenNewListing}
                    activeChargerId={activeChargerId}
                    onHoverCharger={setActiveChargerId}
                    onSelectCharger={(c) => setSelectedCharger(c)}
                    userLocation={userLocation}
                    locating={locating}
                    onLocateUser={handleLocateUser}
                  />
                </div>
              </aside>
            </div>

            {/* Floating Map / List toggle on mobile & narrower screens */}
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'list' ? 'map' : 'list'))}
              className="t-pill-up t-press lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-xl border border-slate-700"
            >
              {viewMode === 'list' ? (
                <>
                  <MapIcon className="w-4 h-4 text-emerald-400" /> Show map
                </>
              ) : (
                <>
                  <List className="w-4 h-4 text-emerald-400" /> Show list
                </>
              )}
            </button>
          </>
        )}

        {activeTab === 'bookings' && currentUser && (
          <Suspense fallback={<LazyFallback />}>
            <BookingsView
              bookings={bookings}
              onOpenReceipt={(b) => setActiveReceipt(b)}
              onCancelBooking={handleCancelBooking}
              onSubmitReview={handleSubmitReview}
              onExplore={() => setActiveTab('explore')}
            />
          </Suspense>
        )}

        {activeTab === 'host' && currentUser && (
          <Suspense fallback={<LazyFallback />}>
            <HostDashboard
              hostData={hostData}
              demoMode={demoMode}
              onAddListing={handleOpenNewListing}
              onEditListing={(c) => {
                setEditingCharger(c);
                setShowHostModal(true);
              }}
              onToggleActive={handleToggleActive}
              onDeleteListing={handleDeleteListing}
              onApproveBooking={handleApproveBooking}
              onCompleteBooking={handleCompleteBooking}
              onCancelBooking={handleCancelBooking}
              onResetDemo={handleResetDemo}
            />
          </Suspense>
        )}
      </main>

      {/* Lazy-loaded Modals */}
      <Suspense fallback={null}>
        {selectedCharger && !bookingDraft && (
          <ChargerDetailModal
            charger={selectedCharger}
            onClose={() => setSelectedCharger(null)}
            onProceedToCheckout={handleProceedToCheckout}
          />
        )}

        {bookingDraft && currentUser && (
          <CheckoutModal
            bookingDraft={bookingDraft}
            currentUser={currentUser}
            paymentsConfigured={paymentsConfigured}
            onBack={() => setBookingDraft(null)}
            onClose={() => {
              setBookingDraft(null);
              setSelectedCharger(null);
            }}
            onSuccess={handleBookingSuccess}
          />
        )}

        {activeReceipt && (
          <ReceiptModal
            booking={activeReceipt}
            onClose={() => setActiveReceipt(null)}
            onCopyPin={handleCopyPin}
          />
        )}

        {showHostModal && currentUser && (
          <HostListingModal
            existingCharger={editingCharger}
            onClose={() => {
              setShowHostModal(false);
              setEditingCharger(null);
            }}
            onSave={handleSaveListing}
          />
        )}

        {authModal && (
          <AuthModal
            initialMode={authModal.mode}
            reason={authModal.reason}
            onClose={() => {
              setAuthModal(null);
              setPendingAction(null);
            }}
            onSuccess={handleAuthSuccess}
          />
        )}

        {showProfileModal && currentUser && (
          <ProfileModal
            user={currentUser}
            onClose={() => setShowProfileModal(false)}
            onUpdated={(updatedUser) => {
              setCurrentUser(updatedUser);
              showToast('Profile updated!');
            }}
            onLogout={handleLogout}
          />
        )}
      </Suspense>

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast.message}
          className="t-toast no-print fixed bottom-5 right-5 z-[60] max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-semibold shadow-2xl border border-slate-700"
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
