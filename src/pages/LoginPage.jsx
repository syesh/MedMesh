import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, Building2, Eye, EyeOff, Package, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DEMO_USERS } from '../data/seedData';
import { useApp } from '../context/AppContext';

export function LoginPage() {
  const { loginWithCredentials, loginAsDemoRole } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from?.pathname || '/app/dashboard';

  const [email, setEmail] = useState('admin@medmesh.demo');
  const [password, setPassword] = useState('demo123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const result = loginWithCredentials(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate(redirectPath, { replace: true });
  };

  const handleQuickRole = (userId) => {
    loginAsDemoRole(userId);
    navigate(redirectPath, { replace: true });
  };

  const roleIcons = {
    'System Administrator': ShieldCheck,
    'Facility Manager': Building2,
    'Inventory Manager': Package,
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FB] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-navy-900">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <BrandLogo />
        </div>

        {/* Instant Demo Access */}
        <div className="mm-card p-6">
          <h1 className="text-lg font-bold tracking-tight text-navy-900">Sign in to MedMesh</h1>
          <p className="mt-1 text-xs text-slate-500">
            Select a demonstration role for instant access, or sign in below.
          </p>

          <div className="mt-4 space-y-2">
            {DEMO_USERS.map((demo) => {
              const Icon = roleIcons[demo.role] || ShieldCheck;
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => handleQuickRole(demo.id)}
                  className="group flex w-full items-center justify-between rounded-lg border border-slate-200/80 bg-[#F7F9FB] px-3.5 py-2.5 text-left transition hover:border-teal-500/60 hover:bg-teal-50/40"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-900 text-teal-400">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-navy-900">{demo.role}</p>
                      <p className="text-[11px] text-slate-500">{demo.name} · {demo.email}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-600" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="my-5 flex items-center gap-3 text-[11px] text-slate-400">
            <span className="h-px flex-1 bg-slate-200/80" />
            <span>or use credentials (password: demo123)</span>
            <span className="h-px flex-1 bg-slate-200/80" />
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] leading-relaxed text-slate-500">
          Local browser demonstration authentication only — not for production security or live clinical records.
        </p>
      </div>
    </div>
  );
}
