import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Save, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, setToken } from '../api/client';
import { ALL_MODULES, SUPPORTED_LANGUAGES, TRADE_PRESETS } from '../../shared/tradeConfig';
import type { ModuleId, SupportedLanguage, UserProfile, UserRole } from '../../shared/types';
import AppShell from '../components/AppShell';
import { VoiceInput } from '../components/VoiceInput';
import { UI_TEXT } from '../i18n/translations';

export default function SettingsPage() {
  const { user, updateUser, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const navigate = useNavigate();

  const [businessName, setBusinessName] = useState(user?.businessName ?? '');
  const [upiId, setUpiId] = useState(user?.upiId ?? '');
  const [bankAccount, setBankAccount] = useState(user?.bankAccount ?? '');
  const [ifscCode, setIfscCode] = useState(user?.ifscCode ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'shopkeeper');
  const [subCategory, setSubCategory] = useState(user?.subCategory ?? '');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? 'Hinglish');
  const [modules, setModules] = useState<ModuleId[]>(user?.modules ?? []);
  const [saved, setSaved] = useState(false);

  function toggleModule(id: ModuleId) {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ token?: string; user: UserProfile }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ businessName, role, subCategory, language, modules, upiId, bankAccount, ifscCode }),
    });
    if (res.token) setToken(res.token);
    updateUser(res.user);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-4">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#77736B] hover:text-[#292820]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {t.backToHome}
        </button>

        <form onSubmit={handleSave} className="vf-card space-y-6 p-5 sm:p-6">
          <h1 className="vf-page-title font-extrabold text-[#292820]">{t.customizeWorkspace}</h1>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#292820]">Business / Worker Name</label>
            <VoiceInput
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              onVoiceValue={(v) => setBusinessName(v)}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-[#DCE9DD] bg-[#F5F1EA]/70 p-4">
            <div className="text-xs font-bold text-[#294B38]">
              UPI / Bank Details (for Exact-Amount 5-Minute Customer Payment QR)
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#292820]">UPI ID</label>
              <VoiceInput
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                onVoiceValue={(v) => setUpiId(v.replace(/\s+/g, '').toLowerCase())}
                placeholder="e.g. dukaan@okaxis or 9876543210@ybl"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#292820]">Bank Account No. (Optional)</label>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  placeholder="Account number"
                  className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#292820]">IFSC Code (Optional)</label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SBIN0001234"
                  className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#292820]">Role</label>
              <select
                value={role}
                onChange={(e) => {
                  const next = e.target.value as UserRole;
                  setRole(next);
                  setSubCategory(TRADE_PRESETS[next].subCategories[0]);
                  setModules(TRADE_PRESETS[next].defaultModules);
                }}
                className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2.5 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
              >
                <option value="shopkeeper">Shopkeeper</option>
                <option value="wholesaler">Wholesaler</option>
                <option value="field_worker">Field Worker</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#292820]">Sub-Category</label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2.5 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
              >
                {TRADE_PRESETS[role].subCategories.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#292820]">Voice Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2.5 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-bold text-[#292820]">Active Modules</label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ALL_MODULES.map((m) => {
                const active = modules.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModule(m.id)}
                    className={`flex min-h-[56px] items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                      active
                        ? 'border-[#294B38] bg-[#F5F1EA]'
                        : 'border-[#DFD4C7] bg-white hover:border-[#B7A394]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                        active ? 'bg-[#294B38] text-white' : 'border border-[#B7A394]'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </div>
                    <div>
                      <div className="font-bold text-[#292820]">{m.label}</div>
                      <div className="text-[#77736B]">{m.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#294B38] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#203D2D]"
          >
            <Save className="h-4 w-4" />
            {saved ? t.saved : t.saveChanges}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
