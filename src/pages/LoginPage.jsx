import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Package,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DEMO_USERS } from '../data/seedData';
import { useApp } from '../context/AppContext';
import { ROLE_PREVIEW_ENABLED } from '../lib/supabase';

export function LoginPage() {
  const {
    state,
    user,
    loginWithCredentials,
    signUpWithEmail,
    loginAsRole,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectPath = location.state?.from?.pathname || '/app/dashboard';

  const [mode, setMode] = useState(() => (searchParams.get('mode') === 'signup' ? 'signup' : 'signin'));
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('System Administrator');
  const [facilityId, setFacilityId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await signUpWithEmail({
          email,
          password,
          fullName,
          role,
          facilityId: role === 'System Administrator' ? null : facilityId || 'FAC-A',
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setNotice('Account created. Check your email inbox to confirm your address, then sign in.');
          setMode('signin');
          setPassword('');
          return;
        }
        navigate(redirectPath, { replace: true });
      } else {
        const result = await loginWithCredentials(email, password);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        navigate(redirectPath, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickRole = (userId) => {
    loginAsRole(userId);
    navigate(redirectPath, { replace: true });
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    setPassword('');
  };

  const roleIcons = {
    'System Administrator': ShieldCheck,
    'Facility Manager': Building2,
    'Inventory Manager': Package,
  };

  return (
    <div className="mm-hero-bg flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
          <BrandLogo />
        </div>

        <div className="mm-card border-t-4 border-t-teal-500 p-8 shadow-elevated">
          {user && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/70 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-900">Signed in as {user.name}</p>
                <p className="truncate text-xs text-slate-500">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(redirectPath, { replace: true })}
                className="mm-btn-primary shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
              >
                Continue
              </button>
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              {mode === 'signin' ? 'Sign in to MedMesh' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'signin'
                ? 'Enter your credentials to access your hospital supply command center.'
                : 'Set up your MedMesh operator profile to manage network supply.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="signup-name" className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Ananya Rao"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="signup-role" className="block text-xs font-semibold text-slate-700">
                    Role
                  </label>
                  <select
                    id="signup-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-teal-600 focus:outline-none"
                  >
                    <option value="System Administrator">System Administrator</option>
                    <option value="Facility Manager">Facility Manager</option>
                    <option value="Inventory Manager">Inventory Manager</option>
                  </select>
                </div>

                {role !== 'System Administrator' && (
                  <div>
                    <label htmlFor="signup-facility" className="block text-xs font-semibold text-slate-700">
                      Primary Facility
                    </label>
                    <select
                      id="signup-facility"
                      value={facilityId || state.facilities[0]?.id || 'FAC-A'}
                      onChange={(e) => setFacilityId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-teal-600 focus:outline-none"
                    >
                      {state.facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.shortName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                Work Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="name@hospital.in"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={8}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mm-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {mode === 'signup' ? (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
                </>
              ) : (
                <>
                  <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-slate-500">
            {mode === 'signin' ? (
              <p>
                New to MedMesh?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  Create an account
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          {ROLE_PREVIEW_ENABLED && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Role Access
            </p>
            <div className="space-y-2">
              {DEMO_USERS.map((account) => {
                const Icon = roleIcons[account.role] || ShieldCheck;
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => handleQuickRole(account.id)}
                    className="group flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-[#F7F9FB] px-3.5 py-2.5 text-left transition hover:border-teal-500/60 hover:bg-teal-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-navy-900 to-navy-700 text-teal-300">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-navy-900">{account.role}</p>
                        <p className="text-[11px] text-slate-500">{account.name}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-600" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
}
