import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  CalendarCheck,
  LayoutDashboard,
  Plus,
  LogOut,
  UserCircle2,
  ChevronDown,
  Sun,
  Moon,
} from 'lucide-react';
import logoLight from '../assets/chargebnb-logo-light.png';
import logoDark from '../assets/chargebnb-logo-dark.png';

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
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck, badge: currentUser ? bookingCount : 0 },
    { id: 'host', label: 'Host', icon: LayoutDashboard, badge: currentUser ? hostListingCount : 0 },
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
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <button
          onClick={() => onChangeTab('explore')}
          className="t-press flex items-center shrink-0 focus:outline-none"
          aria-label="ChargeBnB home"
        >
          <img
            src={logoLight}
            alt="ChargeBnB"
            className="h-7 sm:h-8 w-auto object-contain block dark:hidden"
          />
          <img
            src={logoDark}
            alt="ChargeBnB"
            className="h-7 sm:h-8 w-auto object-contain hidden dark:block"
          />
        </button>

        {/* Quiet Center Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeTab(tab.id)}
                className={`t-press relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'text-slate-900 bg-slate-100 font-semibold'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    key={tab.badge}
                    className="t-pop text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 leading-none tabular-nums"
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Minimal Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="t-press p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenNewListing}
            className="t-press hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-[13px] font-medium whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            <span>List charger</span>
          </button>

          {!currentUser ? (
            <button
              onClick={() => onOpenAuth('login')}
              className="t-press px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[13px] font-medium transition-colors"
            >
              Sign in
            </button>
          ) : (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center">
                  {initials}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <div className="t-menu absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-slate-200 py-1.5 z-50">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="text-[13px] font-semibold text-slate-900 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{currentUser.email}</div>
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeTab('bookings');
                      }}
                      className="w-full px-4 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <CalendarCheck className="w-4 h-4 text-slate-400" /> Bookings
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeTab('host');
                      }}
                      className="w-full px-4 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <LayoutDashboard className="w-4 h-4 text-slate-400" /> Host dashboard
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenNewListing();
                      }}
                      className="sm:hidden w-full px-4 py-2 text-left text-[13px] font-medium text-emerald-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <Plus className="w-4 h-4" /> List charger
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full px-4 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <UserCircle2 className="w-4 h-4 text-slate-400" /> Profile
                    </button>
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-[13px] font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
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

      {/* Minimal Mobile Tab Bar */}
      <div className="md:hidden flex border-t border-slate-100 bg-white">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex-1 py-2.5 flex items-center justify-center gap-1.5 text-xs font-medium border-b-2 transition-colors ${
                active
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="text-[10px] font-bold text-slate-500 tabular-nums">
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
