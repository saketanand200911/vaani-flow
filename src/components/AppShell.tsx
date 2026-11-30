import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  ClipboardList,
  Cpu,
  FileText,
  GraduationCap,
  Home,
  Inbox,
  LogOut,
  MapPin,
  Menu,
  MoreHorizontal,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Sliders,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import VaaniLogo from './VaaniLogo';
import MicControlsBar from './MicControlsBar';
import { UI_TEXT } from '../i18n/translations';

interface AppShellProps {
  children: React.ReactNode;
  ollamaOnline?: boolean;
  ollamaModel?: string | null;
  backgroundSlot?: React.ReactNode;
}

export default function AppShell({
  children,
  ollamaOnline,
  ollamaModel,
  backgroundSlot,
}: AppShellProps) {
  const { user, logout, uiLang, voiceLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isField = user?.role === 'field_worker';
  const isWholesaler = user?.role === 'wholesaler';
  const isCustomer = user?.role === 'customer';

  const sidebarItems = isCustomer
    ? [
        { to: '/shop-local', label: 'Explore Shops', icon: Store },
        { to: '/onboarding', label: 'Customize', icon: Sliders },
        { to: '/settings', label: 'Settings', icon: Settings },
      ]
    : [
        { to: '/dashboard', label: 'Home', icon: Home },
        ...(isField
          ? [{ to: '/sites', label: 'Site Materials', icon: ClipboardList }]
          : isWholesaler
            ? [
                { to: '/wholesaler-requests', label: 'Shopkeeper Requests', icon: Inbox },
                { to: '/billing', label: 'Bulk Billing', icon: Receipt },
                { to: '/inventory', label: 'Wholesale Stock', icon: Package },
                { to: '/khatabook', label: 'Khatabook', icon: BookOpen },
              ]
            : [
                { to: '/billing', label: 'Billing & Calculator', icon: Receipt },
                { to: '/inventory', label: 'Inventory', icon: Package },
                { to: '/khatabook', label: 'Khatabook', icon: BookOpen },
                { to: '/customer-orders', label: 'Customer Orders', icon: ShoppingBag },
                { to: '/wholesaler-orders', label: 'Order List', icon: Truck },
                { to: '/wholesalers', label: 'Wholesalers', icon: MapPin },
              ]),
        { to: '/invoices', label: 'Invoices', icon: FileText },
        { to: '/learning', label: 'Staff Learning', icon: GraduationCap },
        { to: '/onboarding', label: 'Customize', icon: Sliders },
        { to: '/settings', label: 'Settings', icon: Settings },
      ];

  const bottomNavItems = isCustomer
    ? [
        { to: '/shop-local', label: 'Shops', icon: Store },
        { to: '/onboarding', label: 'Customize', icon: Sliders },
        { to: '/settings', label: 'Settings', icon: Settings },
      ]
    : isField
    ? [
        { to: '/dashboard', label: 'Home', icon: Home },
        { to: '/sites', label: 'Sites', icon: ClipboardList },
        { to: '/invoices', label: 'Invoices', icon: FileText },
        { to: '/learning', label: 'Reports', icon: GraduationCap },
      ]
    : isWholesaler
      ? [
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/wholesaler-requests', label: 'Requests', icon: Inbox },
          { to: '/billing', label: 'Billing', icon: Receipt },
          { to: '/inventory', label: 'Stock', icon: Package },
        ]
      : [
          { to: '/dashboard', label: 'Home', icon: Home },
          { to: '/billing', label: 'Billing', icon: Receipt },
          { to: '/wholesalers', label: 'Wholesalers', icon: MapPin },
          { to: '/wholesaler-orders', label: 'Order List', icon: Truck },
        ];

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function handleLogout() {
    setDrawerOpen(false);
    logout();
    navigate('/');
  }

  return (
    <div className="vf-shell">
      {/* Desktop / Laptop Sticky Espresso Sidebar (>1024px) */}
      <aside className="vf-sidebar border-r border-[#514033] bg-[#382820] px-3.5 py-5 text-[#F5F1EA] shadow-[4px_0_24px_-14px_rgba(41,40,32,0.45)]">
        <Link to="/dashboard" className="flex items-center gap-2.5 px-2 pb-5">
          <VaaniLogo size={34} />
          <div className="min-w-0">
            <div className="truncate text-base font-extrabold tracking-tight text-[#FFFFFF]">
              VaaniFlow
            </div>
            <div className="truncate text-[11px] font-medium text-[#CBBBA8]">
              Voice Business OS
            </div>
          </div>
        </Link>

        <nav aria-label="Primary sidebar" className="flex-1 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-h-[42px] items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-all duration-150 ${
                  active
                    ? 'border border-[#668875]/60 bg-[#294B38] text-[#FFFFFF] shadow-sm'
                    : 'border border-transparent text-[#EAE0D4] hover:bg-[#514033] hover:text-[#FFFFFF]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active ? 'text-[#DCE9DD]' : 'text-[#668875]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 border-t border-[#514033] pt-4">
          {user && (
            <div className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-[#514033] bg-[#514033]/55 px-3 py-2.5">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-8 w-8 shrink-0 rounded-lg object-cover border border-[#668875]"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#294B38] text-xs font-extrabold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#FFFFFF]">{user.businessName}</div>
                <div className="truncate text-[11px] text-[#D7C9BA]">
                  {user.name} • {user.subCategory}
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold text-[#EAE0D4] transition hover:bg-[#514033] hover:text-[#FFFFFF]"
          >
            <LogOut className="h-4 w-4 shrink-0 text-[#668875]" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="vf-main-wrap">
        {backgroundSlot}

        {/* Mobile & Tablet Espresso Header (<=1024px) */}
        <header className="vf-mobile-header sticky top-0 z-30 items-center justify-between gap-2 border-b border-[#514033] bg-[#382820] px-3.5 py-3 text-[#F5F1EA] shadow-sm sm:px-4">
          <Link to="/dashboard" className="flex min-w-0 flex-1 items-center gap-2.5">
            <VaaniLogo size={30} />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold tracking-tight text-[#FFFFFF]">
                VaaniFlow
              </span>
              {user && (
                <span className="block truncate text-[11px] font-medium text-[#D7C9BA]">
                  {user.businessName}
                </span>
              )}
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            {ollamaOnline !== undefined && (
              <span
                className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                  ollamaOnline
                    ? 'border-[#668875]/60 bg-[#294B38] text-[#DCE9DD]'
                    : 'border-[#514033] bg-[#514033] text-[#EAE0D4]'
                }`}
              >
                <Cpu className="h-3 w-3 text-[#668875]" />
                {ollamaOnline ? ollamaModel || 'Ollama' : 'Fallback'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#B7A394]/60 bg-[#514033] text-[#F5F1EA] transition hover:bg-[#668875]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Desktop Context Top Strip (>1024px) */}
        <div className="vf-desktop-strip border-b border-[#DFD4C7] bg-[#F5F1EA]/90 px-7 py-3 backdrop-blur-sm xl:px-10">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {user && (
                <>
                  <span className="rounded-full border border-[#B7A394] bg-[#FFFFFF] px-2.5 py-1 font-semibold text-[#294B38]">
                    {user.subCategory}
                  </span>
                  <span className="font-bold text-[#292820]">{user.businessName}</span>
                  <span className="text-[#B7A394]">•</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 font-medium text-[#77736B]">
                <Calendar className="h-3.5 w-3.5 text-[#668875]" />
                {todayLabel}
              </span>
              <span className="text-[#B7A394]">•</span>
              <span className="font-medium text-[#77736B]">Voice: {voiceLang}</span>
            </div>

            <div className="flex items-center gap-2.5">
              <MicControlsBar />
              {ollamaOnline !== undefined && (
                <div
                  title={ollamaOnline ? `Ollama (${ollamaModel})` : 'Fallback Engine'}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    ollamaOnline
                      ? 'border-[#668875]/60 bg-[#DCE9DD] text-[#294B38]'
                      : 'border-[#B7A394] bg-[#EAE0D4] text-[#77736B]'
                  }`}
                >
                  <Cpu className="h-3.5 w-3.5 text-[#294B38]" />
                  {ollamaOnline ? ollamaModel || 'Ollama' : 'Fallback'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Main Scrollable Content */}
        <main className="vf-main-content">{children}</main>

        {/* Mobile Bottom Navigation (<=767px) */}
        <nav
          aria-label="Mobile bottom navigation"
          className="vf-bottom-nav fixed inset-x-0 bottom-0 z-30 grid-cols-5 border-t border-[#B7A394] bg-[#FFFFFF]/95 px-1 py-1.5 backdrop-blur-sm"
        >
          {bottomNavItems.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition ${
                  active ? 'bg-[#294B38] text-[#FFFFFF]' : 'text-[#77736B] hover:text-[#292820]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#DCE9DD]' : 'text-[#668875]'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold text-[#77736B] hover:text-[#292820]"
          >
            <MoreHorizontal className="h-4 w-4 text-[#668875]" />
            <span>More</span>
          </button>
        </nav>
      </div>

      {/* Tablet / Mobile Espresso Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#292820]/40 backdrop-blur-[1px] min-[1025px]:hidden">
          <div className="flex h-full w-full max-w-xs flex-col border-l border-[#514033] bg-[#382820] p-5 text-[#F5F1EA] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#514033] pb-4">
              <div className="flex items-center gap-2.5">
                <VaaniLogo size={28} />
                <span className="text-base font-extrabold text-[#FFFFFF]">VaaniFlow</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#514033] bg-[#514033] text-[#F5F1EA] hover:bg-[#668875]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {user && (
              <div className="mt-4 rounded-xl border border-[#514033] bg-[#514033]/65 p-3 text-xs">
                <div className="font-bold text-[#FFFFFF]">{user.businessName}</div>
                <div className="mt-0.5 text-[#D7C9BA]">
                  {user.name} • {user.subCategory} • {voiceLang}
                </div>
              </div>
            )}

            <div className="mt-4">
              <MicControlsBar />
            </div>

            <nav className="mt-5 flex-1 space-y-1 overflow-y-auto">
              {sidebarItems.map((item) => {
                const active = location.pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'bg-[#294B38] text-[#FFFFFF]'
                        : 'text-[#EAE0D4] hover:bg-[#514033] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#DCE9DD]' : 'text-[#668875]'}`} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#514033] bg-[#514033] text-sm font-semibold text-[#F5F1EA] transition hover:bg-red-900/80"
            >
              <LogOut className="h-4 w-4" />
              {t.logout}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
