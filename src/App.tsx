import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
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
import WholesalerOrdersPage from './pages/WholesalerOrdersPage';
import NearbyWholesalersPage from './pages/NearbyWholesalersPage';
import WholesalerRequestsPage from './pages/WholesalerRequestsPage';
import CustomerPortalPage from './pages/CustomerPortalPage';
import CustomerOrdersPage from './pages/CustomerOrdersPage';
import LegalPage from './pages/LegalPage';
import CookieConsentBanner from './components/CookieConsentBanner';
import FloatingVoiceOrb from './components/FloatingVoiceOrb';
import HeroSculpture3D from './components/HeroSculpture3D';
import TruckLoader, { AppSplashOverlay } from './components/TruckLoader';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F1EA]">
        <TruckLoader label="Loading VaaniFlow..." />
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
  const [showSplash, setShowSplash] = React.useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 1150);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <AuthProvider>
      <AppSplashOverlay visible={showSplash} />
      <BrowserRouter>
        <RouteSeoManager />
        <CookieConsentBanner />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/privacy" element={<LegalPage doc="privacy" />} />
          <Route path="/terms" element={<LegalPage doc="terms" />} />
          <Route path="/refund-policy" element={<LegalPage doc="refund" />} />
          <Route path="/cookies" element={<LegalPage doc="cookies" />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/khatabook" element={<KhatabookPage />} />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/wholesaler-orders" element={<WholesalerOrdersPage />} />
            <Route path="/wholesalers" element={<NearbyWholesalersPage />} />
            <Route path="/wholesaler-requests" element={<WholesalerRequestsPage />} />
            <Route path="/shop-local" element={<CustomerPortalPage />} />
            <Route path="/customer-orders" element={<CustomerOrdersPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
