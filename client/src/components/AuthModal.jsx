import React, { useState } from 'react';
import { X, Zap, Eye, EyeOff, Loader2, ShieldCheck, Car, Home } from 'lucide-react';
import { api } from '../api.js';

const DEMO_ACCOUNTS = [
  {
    label: 'Deependra · Driver & Host',
    email: 'deependra@chargebnb.in',
    password: 'Charge123!',
    hint: '2 listings + 2 bookings',
  },
  {
    label: 'Arjun · Host',
    email: 'arjun@chargebnb.in',
    password: 'Host123!',
    hint: 'Indiranagar 22kW',
  },
  {
    label: 'Priya · Driver',
    email: 'priya@chargebnb.in',
    password: 'Driver123!',
    hint: 'MG ZS EV booking',
  },
];

export default function AuthModal({ initialMode = 'login', reason = '', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [role, setRole] = useState('both');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await api.signup({ name, email, password, role, vehicleModel })
          : await api.login({ email, password });
      onSuccess(res.user, mode);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demo) => {
    setError('');
    setMode('login');
    setEmail(demo.email);
    setPassword(demo.password);
    setLoading(true);
    try {
      const res = await api.login({ email: demo.email, password: demo.password });
      onSuccess(res.user, 'login');
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[94vh] overflow-y-auto custom-scroll bg-white rounded-3xl shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-colors"
          aria-label="Close login modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="px-6 pt-7 pb-4 text-center">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center mx-auto shadow-md shadow-emerald-600/20 mb-3">
            <Zap className="w-6 h-6 text-white fill-white" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            {mode === 'login' ? 'Welcome back to ChargeBnB' : 'Create your ChargeBnB account'}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {reason ||
              (mode === 'login'
                ? 'Sign in to book chargers, view gate PINs, or manage your listings.'
                : 'Rent nearby EV chargers or start earning from your home wallbox.')}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="px-6">
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-full border border-slate-200/70">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-1.5 rounded-full text-xs font-bold transition-all ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`py-1.5 rounded-full text-xs font-bold transition-all ${
                mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Sign up
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="text-xs font-bold text-slate-700">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ananya Rao"
                className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700">Email Address</label>
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Password</label>
            <div className="relative mt-1">
              <input
                required
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={mode === 'signup' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <>
              <div>
                <label className="text-xs font-bold text-slate-700 mb-1.5 block">
                  How will you use ChargeBnB?
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'driver', label: 'Driver', icon: Car },
                    { id: 'host', label: 'Host', icon: Home },
                    { id: 'both', label: 'Both', icon: Zap },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = role === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRole(opt.id)}
                        className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-400'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">
                  EV Model <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g., Tata Nexon EV, Ather 450X"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Log in' : 'Create account'}
          </button>

          {/* Security badge */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Salted scrypt passwords & HttpOnly session cookies</span>
          </div>

          {/* Quick demo accounts (hidden when VITE_HIDE_DEMO_LOGIN=true) */}
          {import.meta.env.VITE_HIDE_DEMO_LOGIN !== 'true' && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                Quick demo sign-in
              </div>
              <div className="space-y-1.5">
                {DEMO_ACCOUNTS.map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemo(demo)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-emerald-50 hover:border-emerald-300 transition-all text-left"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800">{demo.label}</div>
                      <div className="text-[11px] text-slate-500">{demo.email}</div>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700">{demo.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
