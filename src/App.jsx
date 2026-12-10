import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppLayout } from './layouts/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { InventoryPage } from './pages/InventoryPage';
import { StockoutsPage } from './pages/StockoutsPage';
import { ExpiryPage } from './pages/ExpiryPage';
import { RedistributionPage } from './pages/RedistributionPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { AssistantPage } from './pages/AssistantPage';
import { NotificationsPage } from './pages/NotificationsPage';

const PAGE_TITLES = {
  '/': 'MedMesh — Healthcare Medicine Supply Intelligence',
  '/login': 'Sign In | MedMesh',
  '/app/dashboard': 'Supply Overview | MedMesh',
  '/app/redistribution': 'Smart Redistribution | MedMesh',
  '/app/stockouts': 'Stockout Forecast | MedMesh',
  '/app/expiry': 'Expiry Monitor | MedMesh',
  '/app/inventory': 'Medicine Inventory | MedMesh',
  '/app/facilities': 'Healthcare Facilities | MedMesh',
  '/app/procurement': 'Procurement | MedMesh',
  '/app/simulator': 'What-If Simulator | MedMesh',
  '/app/assistant': 'AI Decision Assistant | MedMesh',
  '/app/notifications': 'Alerts & Notifications | MedMesh',
};

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = PAGE_TITLES[pathname] || 'MedMesh — Healthcare Medicine Supply Intelligence';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function ProtectedRoute({ children, allowedRoles = null }) {
  const { user, authLoading } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" aria-label="Loading workspace" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <>
      <RouteTitleSync />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route
            path="facilities"
            element={
              <ProtectedRoute allowedRoles={['System Administrator', 'Facility Manager']}>
                <FacilitiesPage />
              </ProtectedRoute>
            }
          />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="stockouts" element={<StockoutsPage />} />
          <Route path="expiry" element={<ExpiryPage />} />
          <Route path="redistribution" element={<RedistributionPage />} />
          <Route path="procurement" element={<ProcurementPage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
          <ToastContainer />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
