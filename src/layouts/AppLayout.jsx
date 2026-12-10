import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Bell,
  Bot,
  Building2,
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Sliders,
  Sparkles,
  TrendingDown,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { AskAIDrawer } from '../components/AskAIDrawer';

const NAV_GROUPS = [
  {
    heading: 'Command',
    items: [
      { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['all'] },
      { to: '/app/stockouts', label: 'Stockout Radar', icon: TrendingDown, countKey: 'critical', roles: ['all'] },
      { to: '/app/expiry', label: 'Expiry Monitor', icon: CalendarClock, countKey: 'expiry', roles: ['all'] },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { to: '/app/redistribution', label: 'Redistribution', icon: ArrowLeftRight, countKey: 'proposals', roles: ['all'] },
      { to: '/app/procurement', label: 'Procurement', icon: ShoppingCart, countKey: 'procurement', roles: ['all'] },
      { to: '/app/inventory', label: 'Inventory', icon: Package, roles: ['all'] },
      { to: '/app/facilities', label: 'Facilities', icon: Building2, roles: ['System Administrator', 'Facility Manager'] },
    ],
  },
  {
    heading: 'Intelligence',
    items: [
      { to: '/app/simulator', label: 'What-If Simulator', icon: Sliders, roles: ['all'] },
      { to: '/app/assistant', label: 'AI Assistant', icon: Bot, roles: ['all'] },
      { to: '/app/notifications', label: 'Alerts', icon: Bell, countKey: 'unread', roles: ['all'] },
    ],
  },
];

const ROUTE_META = {
  '/app/dashboard': {
    section: 'Command',
    title: 'Supply Overview',
    subtitle: 'Real-time network resilience, topology corridors, and shortage visibility',
  },
  '/app/redistribution': {
    section: 'Operations',
    title: 'Smart Redistribution',
    subtitle: 'FEFO-validated inter-facility transfers to stop stockouts and prevent expiry waste',
  },
  '/app/stockouts': {
    section: 'Command',
    title: 'Stockout Forecast',
    subtitle: 'Weighted burn-rate forecasting and 21-day projected depletion curves',
  },
  '/app/expiry': {
    section: 'Command',
    title: 'Expiry Monitor',
    subtitle: 'FEFO batch shelf-life auditing, quarantine guards, and wastage rescue',
  },
  '/app/inventory': {
    section: 'Operations',
    title: 'Medicine Inventory',
    subtitle: 'Batch-level stock tracking, adjustments, and safe CSV import/export',
  },
  '/app/facilities': {
    section: 'Operations',
    title: 'Healthcare Facilities',
    subtitle: 'Multi-site capacity, cold-chain readiness, and side-by-side comparison',
  },
  '/app/procurement': {
    section: 'Operations',
    title: 'Procurement Planner',
    subtitle: 'Redistribution-first supplier purchase orders aligned to lead times',
  },
  '/app/simulator': {
    section: 'Intelligence',
    title: 'What-If Stress Simulator',
    subtitle: 'Simulate demand spikes and supplier delays live across the network',
  },
  '/app/assistant': {
    section: 'Intelligence',
    title: 'AI Decision Assistant',
    subtitle: 'Role-aware, simulation-aware operational Q&A over live inventory data',
  },
  '/app/notifications': {
    section: 'Intelligence',
    title: 'Alerts & Notifications',
    subtitle: 'Actionable shortage, expiry quarantine, transfer, and procurement alerts',
  },
};

export function AppLayout() {
  const {
    user,
    analytics,
    simulation,
    isSimulationActive,
    logout,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const drawerRef = useRef(null);
  const menuRef = useRef(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const meta = ROUTE_META[location.pathname] || {
    section: 'MedMesh',
    title: 'Workspace',
    subtitle: 'Healthcare Medicine Supply Intelligence',
  };

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    else if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return undefined;
    const onClose = () => setDrawerOpen(false);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [userMenuOpen]);

  const canAccess = (roles) => {
    if (!roles || roles.includes('all')) return true;
    return user && roles.includes(user.role);
  };

  const getCount = (key) => {
    if (!key) return 0;
    if (key === 'proposals') return analytics.kpis.pendingRedistributions;
    if (key === 'critical') return analytics.kpis.criticalShortageCount;
    if (key === 'expiry') return analytics.kpis.approachingExpiryCount + analytics.kpis.expiredBatchCount;
    if (key === 'procurement') return analytics.kpis.procurementRequirements;
    if (key === 'unread') return analytics.kpis.unreadNotificationsCount;
    return 0;
  };

  const renderNavList = (navLabel = 'Primary') => (
    <nav aria-label={navLabel} className="dark-scroll flex-1 space-y-5 overflow-y-auto px-3.5 py-5">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => canAccess(item.roles));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.heading}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-400/80">
              {group.heading}
            </p>
            <ul className="space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const count = getCount(item.countKey);
                const badgeStyle =
                  item.countKey === 'critical'
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                    : item.countKey === 'proposals'
                      ? 'bg-teal-500/20 text-teal-200 border-teal-400/30'
                      : item.countKey === 'procurement'
                        ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                        : 'bg-white/10 text-slate-300 border-white/10';

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) =>
                        `group flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all ${
                          isActive
                            ? 'border-teal-400/30 bg-gradient-to-r from-teal-500/25 to-cyan-500/10 text-white shadow-[0_0_20px_-8px_rgba(20,184,166,0.6)]'
                            : 'border-transparent text-slate-300 hover:bg-white/6 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex min-w-0 items-center gap-3">
                            <Icon
                              className={`h-[18px] w-[18px] shrink-0 ${
                                isActive ? 'text-teal-300' : 'text-slate-400 group-hover:text-slate-200'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {count > 0 && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badgeStyle}`}
                            >
                              {count}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="space-y-3 border-t border-white/10 p-4">
      <button
        type="button"
        onClick={() => {
          setDrawerOpen(false);
          setAiDrawerOpen(true);
        }}
        className="group w-full rounded-xl border border-teal-400/25 bg-gradient-to-br from-teal-500/20 via-emerald-500/10 to-slate-800/40 p-3.5 text-left transition hover:border-teal-300/50"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200">
            <Sparkles className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            Ask MedMesh AI
          </span>
          <Bot className="h-4 w-4 text-teal-300/80 transition group-hover:text-white" aria-hidden="true" />
        </div>
        <p className="mt-1 text-xs leading-snug text-slate-300">
          Instant role-aware Q&amp;A over live shortages, expiry &amp; transfers.
        </p>
      </button>

      <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
          {analytics.kpis.totalFacilities} Hospitals Live
        </span>
        <span className="tabular-nums text-slate-400">{analytics.kpis.totalMedicinesTracked} SKUs</span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-xs font-bold text-teal-300">
            {user?.avatarInitials || 'MM'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user?.name || 'Operator'}</p>
            <p className="truncate text-[11px] text-slate-400">{user?.role || 'Administrator'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          aria-label="Sign out"
          title="Sign out"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F3F6FC]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Spacious Desktop Sidebar (256px) */}
      <aside className="hidden w-[256px] shrink-0 flex-col bg-gradient-to-b from-[#0B192C] via-[#0E2240] to-[#0B192C] text-white lg:fixed lg:inset-y-0 lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Link to="/app/dashboard" aria-label="MedMesh Overview">
            <BrandLogo dark />
          </Link>
        </div>
        {renderNavList('Primary')}
        {renderSidebarFooter()}
      </aside>

      {/* Mobile Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        aria-label="Navigation menu"
        className="mm-drawer lg:hidden"
        onClick={(e) => {
          if (e.target === drawerRef.current) setDrawerOpen(false);
        }}
      >
        <div className="flex h-full flex-col bg-gradient-to-b from-[#0B192C] via-[#0E2240] to-[#0B192C] text-white">
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
            <BrandLogo dark />
            <button
              type="button"
              autoFocus
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {renderNavList('Mobile')}
          {renderSidebarFooter()}
        </div>
      </dialog>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[256px]">
        {/* Crisp Elevated Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-5 py-3 backdrop-blur-md sm:px-8">
          <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={drawerOpen}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="hidden text-xs font-semibold uppercase tracking-wider text-teal-700 sm:inline">
                    {meta.section}
                  </span>
                  <span className="hidden text-slate-300 sm:inline">/</span>
                  <h1
                    id="main-content"
                    tabIndex={-1}
                    className="truncate text-lg font-bold tracking-tight text-navy-900 focus:outline-none"
                  >
                    {meta.title}
                  </h1>
                </div>
                <p className="hidden truncate text-xs text-slate-500 md:block">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {isSimulationActive && (
                <Link
                  to="/app/simulator"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  <span className="tabular-nums">
                    Sim {simulation.demandMultiplier.toFixed(1)}x
                    {simulation.supplierDelayDays > 0 ? ` · +${simulation.supplierDelayDays}d` : ''}
                  </span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-teal-700 hover:to-cyan-700"
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Ask AI</span>
              </button>

              <Link
                to="/app/notifications"
                aria-label={`Alerts (${analytics.kpis.unreadNotificationsCount} unread)`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-navy-900"
              >
                <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                {analytics.kpis.unreadNotificationsCount > 0 && (
                  <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </Link>

              {/* Account / Role / Reset Menu */}
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  aria-expanded={userMenuOpen}
                  className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white py-1.5 pl-2 pr-3 text-sm font-medium text-navy-900 transition hover:bg-slate-50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-teal-400">
                    {user?.avatarInitials || 'MM'}
                  </span>
                  <span className="hidden max-w-[120px] truncate sm:inline">{user?.name?.split(' ')[0] || 'User'}</span>
                  <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-elevated">
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="text-sm font-semibold text-navy-900">{user?.name}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                      <p className="mt-1 inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                        {user?.role}
                      </p>
                    </div>

                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          logout();
                          navigate('/login');
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace Container — stays mounted across routes for zero flash */}
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-5 py-7 sm:px-8 lg:px-10">
          <Outlet />
        </main>
      </div>

      <AskAIDrawer open={aiDrawerOpen} onClose={() => setAiDrawerOpen(false)} />
    </div>
  );
}
