import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import OnboardingPage from './pages/OnboardingPage';
import DashboardPage from './pages/DashboardPage';
import BillingPage from './pages/BillingPage';
import InventoryPage from './pages/InventoryPage';
import KhatabookPage from './pages/KhatabookPage';
import SitesPage from './pages/SitesPage';
import InvoicesPage from './pages/InvoicesPage';
import LearningPage from './pages/LearningPage';
import SettingsPage from './pages/SettingsPage';
import FloatingVoiceOrb from './components/FloatingVoiceOrb';
import HeroSculpture3D from './components/HeroSculpture3D';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F1EA] text-sm font-semibold text-[#77736B]">
        Loading VaaniFlow...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  return (
    <>
      <div aria-hidden="true" className="vf-ambient-3d">
        <HeroSculpture3D variant="ambient" className="h-full w-full" />
      </div>
      <Outlet />
      <FloatingVoiceOrb />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/khatabook" element={<KhatabookPage />} />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
