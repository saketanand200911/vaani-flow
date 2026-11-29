import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Cpu, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MicControlsBar from './MicControlsBar';
import VaaniLogo from './VaaniLogo';
import { UI_TEXT } from '../i18n/translations';

export default function Navbar({
  ollamaOnline,
  ollamaModel,
}: {
  ollamaOnline?: boolean;
  ollamaModel?: string | null;
}) {
  const { user, logout, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks =
    user?.role === 'field_worker'
      ? [
          { to: '/dashboard', label: t.home },
          { to: '/sites', label: t.sites },
          { to: '/invoices', label: t.invoices },
          { to: '/learning', label: t.learning },
          { to: '/settings', label: t.settings },
        ]
      : [
          { to: '/dashboard', label: t.home },
          { to: '/billing', label: t.billing },
          { to: '/inventory', label: t.inventory },
          { to: '/khatabook', label: t.khatabook },
          { to: '/invoices', label: t.invoices },
          { to: '/learning', label: t.learning },
          { to: '/settings', label: t.settings },
        ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#514033] bg-[#382820]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <VaaniLogo size={32} />
            <span className="text-lg font-extrabold tracking-tight text-[#F5F1EA]">VaaniFlow</span>
          </Link>

          <nav className="ml-4 hidden items-center gap-1 lg:flex">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#294B38] text-[#F5F1EA]'
                      : 'text-[#EAE0D4]/80 hover:bg-[#514033] hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <MicControlsBar />
          {ollamaOnline !== undefined && (
            <div
              title={ollamaOnline ? `Ollama (${ollamaModel})` : 'Fallback Engine'}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                ollamaOnline
                  ? 'bg-[#294B38] text-[#DCE9DD]'
                  : 'bg-[#514033] text-[#EAE0D4]'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 text-[#668875]" />
              {ollamaOnline ? ollamaModel || 'Ollama' : 'Fallback'}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#EAE0D4]/85 transition hover:bg-[#514033] hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.logout}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle menu"
          className="inline-flex items-center justify-center rounded-xl border border-[#514033] bg-[#514033]/50 p-2 text-[#F5F1EA] hover:bg-[#514033] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#514033] bg-[#382820] px-4 py-4 lg:hidden">
          <div className="mb-4">
            <MicControlsBar />
          </div>
          <nav className="grid gap-1.5">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active ? 'bg-[#294B38] text-[#F5F1EA]' : 'text-[#EAE0D4] hover:bg-[#514033]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                logout();
                navigate('/');
              }}
              className="mt-2 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> {t.logout}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
