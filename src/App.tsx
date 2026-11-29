import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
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

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm font-semibold text-[#777F77]">
        Loading VaaniFlow...
      </div>
    );
  }
  if (!user) return <Navigate to="/auth?mode=login" replace />;
  return (
    <>
      {children}
      <FloatingVoiceOrb />
    </>
  );
}

const SITE_ORIGIN = 'https://vaani-flow-theta.vercel.app';

const ROUTE_SEO: Record<string, { title: string; description: string; robots: string }> = {
  '/': {
    title: 'VaaniFlow — Voice-First Business OS for Indian Shops & Field Teams',
    description:
      'Run your kirana store, wholesale shop, or field service business hands-free by voice in Hinglish, Hindi, and 9 Indian languages.',
    robots: 'index, follow',
  },
  '/auth': {
    title: 'Sign In or Get Started — VaaniFlow',
    description: 'Sign in or create your free VaaniFlow voice-first business workspace.',
    robots: 'index, follow',
  },
  '/onboarding': {
    title: 'Customize Workspace — VaaniFlow',
    description: 'Customize your VaaniFlow trade, voice language, and workspace tools.',
    robots: 'noindex, nofollow',
  },
  '/dashboard': {
    title: 'Dashboard — VaaniFlow',
    description: 'VaaniFlow business overview and voice command center.',
    robots: 'noindex, nofollow',
  },
  '/billing': {
    title: 'Voice Billing & Calculator — VaaniFlow',
    description: 'Create GST bills and calculate totals by voice.',
    robots: 'noindex, nofollow',
  },
  '/inventory': {
    title: 'Inventory Management — VaaniFlow',
    description: 'Manage shop stock and grocery catalog items.',
    robots: 'noindex, nofollow',
  },
  '/khatabook': {
    title: 'Khatabook & Udhaar — VaaniFlow',
    description: 'Track customer udhaar and payments.',
    robots: 'noindex, nofollow',
  },
  '/sites': {
    title: 'Field Sites & Materials — VaaniFlow',
    description: 'Track field worker site materials and invoices.',
    robots: 'noindex, nofollow',
  },
  '/invoices': {
    title: 'GST PDF Invoices — VaaniFlow',
    description: 'View and download GST PDF invoices.',
    robots: 'noindex, nofollow',
  },
  '/learning': {
    title: 'Staff Learning & SOPs — VaaniFlow',
    description: 'Voice-guided staff onboarding and shop SOPs.',
    robots: 'noindex, nofollow',
  },
  '/settings': {
    title: 'Settings — VaaniFlow',
    description: 'Configure VaaniFlow language and workspace settings.',
    robots: 'noindex, nofollow',
  },
};

function RouteSeoManager() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = ROUTE_SEO[pathname] || ROUTE_SEO['/'];
    document.title = meta.title;

    const updateMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    updateMeta('description', meta.description);
    updateMeta('robots', meta.robots);

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute('href', `${SITE_ORIGIN}${pathname === '/' ? '/' : pathname}`);
    }
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteSeoManager />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/billing"
            element={
              <ProtectedRoute>
                <BillingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <ProtectedRoute>
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/khatabook"
            element={
              <ProtectedRoute>
                <KhatabookPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/sites"
            element={
              <ProtectedRoute>
                <SitesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/invoices"
            element={
              <ProtectedRoute>
                <InvoicesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/learning"
            element={
              <ProtectedRoute>
                <LearningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
