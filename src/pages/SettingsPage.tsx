import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, CreditCard, Save, Sliders, User as UserIcon } from 'lucide-react';
import type { ModuleId, StaffType, SupportedLanguage, UserProfile, UserRole } from '../../shared/types';
import { ALL_MODULES, SUPPORTED_LANGUAGES, TRADE_PRESETS } from '../../shared/tradeConfig';
import { apiFetch, setToken } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import { VoiceInput } from '../components/VoiceInput';
import { UI_TEXT } from '../i18n/translations';

type SettingsTab = 'profile' | 'payments' | 'workspace';

export default function SettingsPage() {
  const { user, updateUser, logout, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const navigate = useNavigate();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [businessName, setBusinessName] = useState(user?.businessName ?? '');
  const [upiId, setUpiId] = useState(user?.upiId ?? '');
  const [bankAccount, setBankAccount] = useState(user?.bankAccount ?? '');
  const [ifscCode, setIfscCode] = useState(user?.ifscCode ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'shopkeeper');
  const [staffType, setStaffType] = useState<StaffType>(user?.staffType ?? 'owner');
  const [subCategory, setSubCategory] = useState(user?.subCategory ?? '');
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? 'Hinglish');
  const [modules, setModules] = useState<ModuleId[]>(user?.modules ?? []);
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatarUrl ?? '');
  const [discoverable, setDiscoverable] = useState<boolean>(user?.discoverable !== false);
  const [saved, setSaved] = useState(false);

  function handleAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          ctx.drawImage(img, sx, sy, size, size, 0, 0, 200, 200);
          setAvatarUrl(canvas.toDataURL('image/jpeg', 0.82));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function toggleModule(id: ModuleId) {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiFetch<{ token?: string; user: UserProfile }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        name,
        phone,
        email,
        businessName,
        role,
        staffType,
        subCategory,
        language,
        modules,
        upiId,
        bankAccount,
        ifscCode,
      }),
    });
    if (res.token) setToken(res.token);
    const profRes = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        name,
        phone,
        email,
        businessName,
        avatarUrl: avatarUrl || null,
        discoverable,
      }),
    });
    updateUser(profRes.user);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#77736B] hover:text-[#292820]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t.backToHome}
          </button>
          <span className="rounded-full bg-[#DCE9DD] px-3 py-1 text-xs font-bold text-[#294B38]">
            {user?.staffType === 'staff' ? 'Store Staff Account' : 'Business Owner Account'}
          </span>
        </div>

        <div className="vf-card p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E8E2] pb-5">
            <div>
              <h1 className="vf-page-title font-extrabold text-[#292820]">Account &amp; Workspace</h1>
              <p className="mt-1 text-xs text-[#77736B]">
                Manage your personal profile, UPI payment details, and active store tools.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === 'profile'
                    ? 'bg-[#294B38] text-white'
                    : 'border border-[#DFD4C7] bg-[#F5F1EA] text-[#292820] hover:bg-white'
                }`}
              >
                <UserIcon className="h-3.5 w-3.5" /> Profile
              </button>
              <button
                type="button"
                onClick={() => setTab('payments')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === 'payments'
                    ? 'bg-[#294B38] text-white'
                    : 'border border-[#DFD4C7] bg-[#F5F1EA] text-[#292820] hover:bg-white'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" /> UPI &amp; Payments
              </button>
              <button
                type="button"
                onClick={() => setTab('workspace')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === 'workspace'
                    ? 'bg-[#294B38] text-white'
                    : 'border border-[#DFD4C7] bg-[#F5F1EA] text-[#292820] hover:bg-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" /> Workspace
              </button>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            {tab === 'profile' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE9DD] bg-[#F5F1EA]/70 p-4">
                  <div className="flex items-center gap-4">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={name || user?.name || 'Profile'}
                        className="h-14 w-14 rounded-2xl object-cover border border-[#B7A394]"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#294B38] text-lg font-extrabold text-white">
                        {(name || user?.name || 'V').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="text-base font-extrabold text-[#292820]">{name || user?.name}</div>
                      <div className="text-xs text-[#77736B]">
                        {businessName || user?.businessName} · {user?.subCategory}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer rounded-xl border border-[#294B38] bg-white px-3 py-1.5 text-xs font-bold text-[#294B38] hover:bg-[#DCE9DD]/40">
                      Upload PFP
                      <input type="file" accept="image/*" onChange={handleAvatarFile} className="hidden" />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="rounded-xl border border-[#DFD4C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-4 py-3 text-xs font-semibold text-[#292820]">
                  <input
                    type="checkbox"
                    checked={discoverable}
                    onChange={(e) => setDiscoverable(e.target.checked)}
                    className="h-4 w-4 accent-[#294B38]"
                  />
                  Allow nearby shopkeepers / wholesalers (3 km network) to see my shop &amp; send contact requests
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Full Name</label>
                    <VoiceInput
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onVoiceValue={(v) => setName(v)}
                      placeholder="Your full name"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Business / Store Name</label>
                    <VoiceInput
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      onVoiceValue={(v) => setBusinessName(v)}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Mobile Number</label>
                    <VoiceInput
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onVoiceValue={(v) => setPhone(v.replace(/\D/g, ''))}
                      placeholder="10-digit mobile number"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Email Address</label>
                    <VoiceInput
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onVoiceValue={(v) => setEmail(v.replace(/\s+/g, '').toLowerCase())}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'payments' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#DCE9DD] bg-[#F5F1EA]/70 p-5 space-y-4">
                  <div>
                    <div className="text-sm font-extrabold text-[#294B38]">Customer UPI Payment QR</div>
                    <p className="mt-0.5 text-xs text-[#77736B]">
                      Customers scan this to pay the exact bill amount directly to your UPI or Bank account.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">UPI ID (Recommended)</label>
                    <VoiceInput
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      onVoiceValue={(v) => setUpiId(v.replace(/\s+/g, '').toLowerCase())}
                      placeholder="e.g. dukaan@okaxis or 9876543210@ybl"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#292820]">Bank Account No. (Optional)</label>
                      <input
                        type="text"
                        value={bankAccount}
                        onChange={(e) => setBankAccount(e.target.value)}
                        placeholder="Account number"
                        className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[#292820]">IFSC Code (Optional)</label>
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
              </div>
            )}

            {tab === 'workspace' && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Account Type</label>
                    <select
                      value={staffType}
                      onChange={(e) => setStaffType(e.target.value as StaffType)}
                      className="min-h-[42px] w-full rounded-xl border border-[#B7A394] bg-white px-3 py-2.5 text-sm text-[#292820] focus:border-[#294B38] focus:outline-none"
                    >
                      <option value="owner">Business Owner</option>
                      <option value="staff">Store Staff</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Role</label>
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
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Sub-Category</label>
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
                    <label className="mb-1.5 block text-xs font-bold text-[#292820]">Voice Language</label>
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
                  <div className="grid gap-3 sm:grid-cols-2">
                    {ALL_MODULES.map((m) => {
                      const active = modules.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleModule(m.id)}
                          className={`flex min-h-[58px] items-start gap-2.5 rounded-xl border p-3.5 text-left text-xs transition ${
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
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E8E2] pt-4">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#294B38] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#203D2D]"
              >
                <Save className="h-4 w-4" />
                {saved ? t.saved : t.saveChanges}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (
                    !window.confirm(
                      'Permanently delete your VaaniFlow account and all your stored data? This action cannot be undone.',
                    )
                  ) {
                    return;
                  }
                  await apiFetch('/api/auth/account', { method: 'DELETE' });
                  logout();
                  navigate('/');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                Delete My Account &amp; Data
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
