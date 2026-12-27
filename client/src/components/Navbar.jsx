import React, { useEffect, useRef, useState } from 'react';
import {
  Zap,
  Compass,
  CalendarCheck,
  LayoutDashboard,
  PlusCircle,
  LogOut,
  UserCircle2,
  ChevronDown,
  LogIn,
  Sun,
  Moon,
} from 'lucide-react';

export default function Navbar({
  activeTab,
  onChangeTab,
  bookingCount,
  hostListingCount,
  onOpenNewListing,
  currentUser,
  onOpenAuth,
  onOpenProfile,
  onLogout,
  theme = 'light',
  onToggleTheme,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const tabs = [
    { id: 'explore', label: 'Explore Chargers', shortLabel: 'Explore', icon: Compass },
    { id: 'bookings', label: 'My Bookings', shortLabel: 'Bookings', icon: CalendarCheck, badge: currentUser ? bookingCount : 0 },
    { id: 'host', label: 'Host Dashboard', shortLabel: 'Host', icon: LayoutDashboard, badge: currentUser ? hostListingCount : 0 },
  ];

  const initials = currentUser?.name
    ? currentUser.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          onClick={() => onChangeTab('explore')}
          className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-sm shadow-emerald-600/20 group-hover:scale-105 transition-transform">
            <Zap className="w-5 h-5 text-white fill-white" />
          </div>
          <div className="text-left leading-none">
            <div className="text-lg font-extrabold tracking-tight text-slate-900">
              Charge<span className="text-emerald-600">BnB</span>
            </div>
            <div className="text-[10px] font-medium text-slate-500 tracking-wide uppercase">
              Home EV Sharing
            </div>
          </div>
        </button>

        {/* Center Nav */}
        <nav className="hidden md:flex items-center bg-slate-100 p-1 rounded-full border border-slate-200/70 shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 xl:px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-600' : 'text-slate-500'}`} />
                <span className="xl:hidden">{tab.shortLabel}</span>
                <span className="hidden xl:inline">{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`ml-0.5 px-1.5 py-0.5 text-[11px] rounded-full font-bold leading-none ${
                      active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          <button
            onClick={onOpenNewListing}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs lg:text-sm font-semibold shadow-sm shadow-emerald-600/20 whitespace-nowrap transition-colors"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span className="lg:hidden">List</span>
            <span className="hidden lg:inline">List your charger</span>
          </button>

          {!currentUser ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
              >
                <LogIn className="w-4 h-4 text-emerald-600" />
                <span>Log in</span>
              </button>
              <button
                onClick={() => onOpenAuth('signup')}
                className="hidden lg:inline-flex items-center px-3.5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
              >
                Sign up
              </button>
            </div>
          ) : (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center ring-2 ring-emerald-500/25">
                  {initials}
                </div>
                <span className="hidden xl:inline text-xs font-bold text-slate-800 max-w-[100px] truncate">
                  {currentUser.name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="text-sm font-extrabold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{currentUser.email}</div>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-emerald-50 text-emerald-700">
                      {currentUser.role === 'both' ? 'Driver & Host' : currentUser.role}
                    </span>
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeTab('bookings');
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <CalendarCheck className="w-4 h-4 text-slate-400" /> My Bookings
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeTab('host');
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <LayoutDashboard className="w-4 h-4 text-slate-400" /> Host Dashboard
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenNewListing();
                      }}
                      className="sm:hidden w-full px-4 py-2 text-left text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                    >
                      <PlusCircle className="w-4 h-4" /> List your charger
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <UserCircle2 className="w-4 h-4 text-slate-400" /> Profile & EV settings
                    </button>
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" /> Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Tab Bar */}
      <div className="md:hidden flex border-t border-slate-100 bg-white">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
                  : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label.split(' ')[0]}</span>
              {tab.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-emerald-100 text-emerald-700 font-bold leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
