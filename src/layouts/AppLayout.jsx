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
  RotateCcw,
  ShoppingCart,
  TrendingDown,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_USERS } from '../data/seedData';
import { BrandLogo } from '../components/BrandLogo';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['all'] },
  { to: '/app/redistribution', label: 'Redistribution', icon: ArrowLeftRight, countKey: 'proposals', roles: ['all'] },
  { to: '/app/stockouts', label: 'Stockouts', icon: TrendingDown, countKey: 'critical', roles: ['all'] },
  { to: '/app/expiry', label: 'Expiry', icon: CalendarClock, countKey: 'expiry', roles: ['all'] },
  { to: '/app/inventory', label: 'Inventory', icon: Package, roles: ['all'] },
  { to: '/app/facilities', label: 'Facilities', icon: Building2, roles: ['System Administrator', 'Facility Manager'] },
  { to: '/app/procurement', label: 'Procurement', icon: ShoppingCart, roles: ['all'] },
  { to: '/app/assistant', label: 'AI Assistant', icon: Bot, roles: ['all'] },
  { to: '/app/notifications', label: 'Alerts', icon: Bell, countKey: 'unread', roles: ['all'] },
];

const ROUTE_TITLES = {
  '/app/dashboard': 'Supply Overview',
  '/app/redistribution': 'Smart Redistribution',
  '/app/stockouts': 'Stockout Forecast',
  '/app/expiry': 'Expiry Monitor',
  '/app/inventory': 'Medicine Inventory',
  '/app/facilities': 'Healthcare Facilities',
  '/app/procurement': 'Procurement',
  '/app/assistant': 'AI Decision Assistant',
  '/app/notifications': 'Alerts & Notifications',
};

export function AppLayout() {
  const { user, analytics, logout, loginAsDemoRole, resetDemoData } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const drawerRef = useRef(null);
  const menuRef = useRef(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'MedMesh';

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
    if (key === 'unread') return analytics.kpis.unreadNotificationsCount;
    return 0;
  };

  const renderNavList = () => (
    <nav aria-label="Primary navigation" className="dark-scroll flex-1 overflow-y-auto px-3 py-4">
      <ul className="space-y-1">
        {NAV_ITEMS.filter((item) => canAccess(item.roles)).map((item) => {
          const Icon = item.icon;
          const count = getCount(item.countKey);
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `group flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                    isActive
                      ? 'bg-teal-500/15 text-white'
                      : 'text-slate-300/85 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {count > 0 && (
                      <span
                        className={`tabular-nums text-[11px] font-semibold ${
                          item.countKey === 'critical'
                            ? 'text-rose-300'
                            : item.countKey === 'proposals'
                              ? 'text-teal-300'
                              : 'text-slate-400'
                        }`}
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
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-500/20 text-[11px] font-bold text-teal-300">
            {user?.avatarInitials || 'MM'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user?.name || 'Demo User'}</p>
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
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F9FB]">
      {/* Compact Desktop Sidebar (228px per Stitch MedMesh Clinical spec) */}
      <aside className="hidden w-[228px] shrink-0 flex-col bg-[#0B192C] text-white lg:fixed lg:inset-y-0 lg:flex">
        <div className="flex h-14 items-center px-5">
          <Link to="/app/dashboard" aria-label="MedMesh Overview">
            <BrandLogo dark />
          </Link>
        </div>
        {renderNavList()}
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
        <div className="flex h-full flex-col bg-[#0B192C] text-white">
          <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
            <BrandLogo dark />
            <button
              type="button"
              autoFocus
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {renderNavList()}
          {renderSidebarFooter()}
        </div>
      </dialog>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[228px]">
        {/* Serene Minimal Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-navy-900">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
              Demo Network
            </span>

            <Link
              to="/app/notifications"
              aria-label={`Alerts (${analytics.kpis.unreadNotificationsCount} unread)`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-navy-900"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {analytics.kpis.unreadNotificationsCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              )}
            </Link>

            {/* Compact Account / Role / Reset Menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-expanded={userMenuOpen}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white py-1 pl-1.5 pr-2.5 text-xs font-medium text-navy-900 transition hover:bg-slate-50"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-navy-900 text-[10px] font-bold text-teal-400">
                  {user?.avatarInitials || 'MM'}
                </span>
                <span className="hidden max-w-[110px] truncate sm:inline">{user?.name?.split(' ')[0] || 'User'}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-elevated">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="text-xs font-semibold text-navy-900">{user?.name}</p>
                    <p className="text-[11px] text-slate-500">{user?.role}</p>
                  </div>

                  <div className="py-1">
                    <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Switch Demo Role
                    </p>
                    {DEMO_USERS.map((demo) => {
                      const active = user?.id === demo.id;
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => {
                            loginAsDemoRole(demo.id);
                            setUserMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs transition ${
                            active ? 'bg-teal-50 font-semibold text-teal-700' : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{demo.role}</span>
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setResetConfirmOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>Reset Demo Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        logout();
                        navigate('/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset demonstration data?"
        message="This restores the original 6 facilities, 18 medicines (including Medicine X/Y/Z and Norepinephrine), and clears custom edits, transfers, and orders."
        confirmLabel="Reset Demo Data"
        variant="danger"
      />
    </div>
  );
}
