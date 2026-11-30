import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Store,
  Truck,
  Volume2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, setToken } from '../api/client';
import { ALL_MODULES, SUPPORTED_LANGUAGES, TRADE_PRESETS } from '../../shared/tradeConfig';
import type {
  ModuleId,
  StaffType,
  SupportedLanguage,
  UserProfile,
  UserRole,
  VoiceParseResult,
} from '../../shared/types';
import { useSpeechInput } from '../voice/useSpeechInput';
import { VoiceInput } from '../components/VoiceInput';
import VaaniLogo from '../components/VaaniLogo';
import VoiceSignatureOrb, { type VoiceOrbState } from '../components/VoiceSignatureOrb';
import WorkspacePreviewCard from '../components/WorkspacePreviewCard';
import { InteractiveTiltCard } from '../components/InteractiveTiltCard';
import { MODULE_ICON_MAP } from '../components/moduleIcons';

type OnboardingStep = 1 | 2 | 3;

const STEPS: { id: OnboardingStep; shortLabel: string }[] = [
  { id: 1, shortLabel: 'Business' },
  { id: 2, shortLabel: 'Tools' },
  { id: 3, shortLabel: 'Preview' },
];

const ROLE_META: Record<UserRole, { icon: typeof Store; tagline: string }> = {
  shopkeeper: {
    icon: Store,
    tagline: 'Kirana, hardware, chemist & counter billing',
  },
  wholesaler: {
    icon: Truck,
    tagline: 'Bulk orders, godown stock & party khata',
  },
  field_worker: {
    icon: Wrench,
    tagline: 'Plumber, electrician, AC & site jobs',
  },
  customer: {
    icon: Store,
    tagline: 'Check local shop stock & place pickup/delivery orders',
  },
};

const EXAMPLE_PROMPTS = [
  'I run a kirana store and need fast billing & udhaar',
  "I'm a plumber tracking site materials & customer bills",
  'Wholesale distributor managing bulk stock & khata',
];

function ModuleOptionCard({
  module,
  active,
  onToggle,
}: {
  module: { id: ModuleId; label: string; description: string };
  active: boolean;
  onToggle: (id: ModuleId) => void;
}) {
  const Icon = MODULE_ICON_MAP[module.id];
  return (
    <InteractiveTiltCard maxTilt={3.5}>
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onToggle(module.id)}
        className={`flex h-full w-full items-start gap-3 rounded-xl border p-3.5 text-left transition duration-200 ${
          active
            ? 'border-[#294B38] bg-[#DCE9DD]/45 shadow-sm ring-2 ring-[#668875]/25'
            : 'border-[#B7A394] bg-white hover:border-[#294B38] hover:shadow-sm'
        }`}
      >
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            active
              ? 'bg-[#294B38] text-[#F5F1EA]'
              : 'bg-[#F5F1EA] text-[#294B38] ring-1 ring-[#DFD4C7]'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#292820]">{module.label}</span>
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                active ? 'bg-[#294B38] text-white' : 'border border-[#B7A394] bg-[#F5F1EA]'
              }`}
            >
              {active && <Check className="h-3 w-3" />}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#77736B]">{module.description}</p>
        </div>
      </button>
    </InteractiveTiltCard>
  );
}

export default function OnboardingPage() {
  const { user, updateUser, setVoiceLang } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [role, setRole] = useState<UserRole>(user?.role ?? 'shopkeeper');
  const [staffType, setStaffType] = useState<StaffType>(user?.staffType ?? 'owner');
  const [subCategory, setSubCategory] = useState(
    user?.subCategory ?? TRADE_PRESETS.shopkeeper.subCategories[0],
  );
  const [modules, setModules] = useState<ModuleId[]>(
    user?.modules ?? TRADE_PRESETS.shopkeeper.defaultModules,
  );
  const [language, setLanguage] = useState<SupportedLanguage>(user?.language ?? 'Hinglish');
  const [businessName, setBusinessName] = useState(user?.businessName ?? '');
  const [upiId, setUpiId] = useState(user?.upiId ?? '');
  const [bankAccount, setBankAccount] = useState(user?.bankAccount ?? '');
  const [ifscCode, setIfscCode] = useState(user?.ifscCode ?? '');
  const [voiceInput, setVoiceInput] = useState('');
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);

  const { listening, speaking, supported, startListening, stopListening, speakText, error: micError } =
    useSpeechInput(language);

  function handleRoleSelect(nextRole: UserRole) {
    setRole(nextRole);
    setSubCategory(TRADE_PRESETS[nextRole].subCategories[0]);
    setModules(TRADE_PRESETS[nextRole].defaultModules);
  }

  function handleLanguageChange(nextLang: SupportedLanguage) {
    setLanguage(nextLang);
    setVoiceLang(nextLang);
  }

  function toggleModule(id: ModuleId) {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  function handleMicToggle() {
    if (listening) stopListening();
    else startListening((transcript) => setVoiceInput(transcript));
  }

  async function analyzeVoiceSetup(text: string) {
    if (!text.trim()) return;
    if (listening) stopListening();
    setAnalyzing(true);
    setAiFeedback(null);
    try {
      const parsed = await apiFetch<VoiceParseResult>('/api/voice/parse', {
        method: 'POST',
        body: JSON.stringify({ transcript: text, mode: 'onboarding' }),
      });
      const ob = parsed.data.onboarding;
      if (ob?.role) handleRoleSelect(ob.role);
      if (ob?.staffType) setStaffType(ob.staffType);
      if (ob?.subCategory) setSubCategory(ob.subCategory);
      if (ob?.modules && ob.modules.length > 0) setModules(ob.modules);
      const msg = `Configured via ${parsed.engine.toUpperCase()}: ${parsed.englishSummary}`;
      setAiFeedback(msg);
      speakText(msg);
    } catch (err) {
      setAiFeedback((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleFinish() {
    setSaving(true);
    setFinishError(null);
    try {
      const res = await apiFetch<{ token?: string; user: UserProfile }>('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          role,
          staffType,
          subCategory,
          modules,
          language,
          businessName: businessName || undefined,
          upiId: upiId || undefined,
          bankAccount: bankAccount || undefined,
          ifscCode: ifscCode || undefined,
        }),
      });
      if (res.token) setToken(res.token);
      updateUser(res.user);
      navigate(role === 'customer' ? '/shop-local' : '/dashboard');
    } catch (err) {
      setFinishError((err as Error).message || 'Could not save your workspace. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const recommendedIds = TRADE_PRESETS[role].defaultModules;
  const recommendedModules = ALL_MODULES.filter((m) => recommendedIds.includes(m.id));
  const optionalModules = ALL_MODULES.filter((m) => !recommendedIds.includes(m.id));
  const orbState: VoiceOrbState = listening
    ? 'listening'
    : analyzing
      ? 'processing'
      : speaking
        ? 'speaking'
        : 'idle';

  return (
    <div className="min-h-screen text-[#292820]">
      {/* Espresso Top Bar */}
      <header className="relative z-20 border-b border-[#514033] bg-[#382820] text-[#F5F1EA]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <VaaniLogo size={32} />
            <div>
              <span className="text-base font-extrabold tracking-tight text-white">
                VaaniFlow
              </span>
              <span className="ml-2 hidden rounded-full border border-[#668875]/40 bg-[#514033] px-2.5 py-0.5 text-[11px] font-semibold text-[#DCE9DD] sm:inline-block">
                Workspace Setup
              </span>
            </div>
          </div>

          {/* Stepper */}
          <nav
            aria-label="Setup steps"
            className="order-3 flex w-full items-center justify-between gap-1.5 pt-1 sm:order-2 sm:w-auto sm:pt-0"
          >
            {STEPS.map((s) => {
              const isActive = step === s.id;
              const isCompleted = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                    isActive
                      ? 'border border-[#668875]/60 bg-[#294B38] text-white shadow-sm'
                      : isCompleted
                        ? 'bg-[#294B38]/60 text-[#DCE9DD] hover:bg-[#294B38]'
                        : 'bg-[#514033] text-[#EAE0D4]/85 hover:bg-[#5D4A3B] hover:text-white'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                      isActive
                        ? 'bg-[#F5F1EA] text-[#294B38]'
                        : isCompleted
                          ? 'bg-[#668875] text-white'
                          : 'bg-[#382820] text-[#EAE0D4]'
                    }`}
                  >
                    {isCompleted ? <Check className="h-2.5 w-2.5" /> : s.id}
                  </span>
                  <span>{s.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          <div className="order-2 flex items-center gap-2.5 sm:order-3">
            <span className="text-xs font-semibold text-[#EAE0D4]/85">Step {step} of 3</span>
            <button
              type="button"
              onClick={() =>
                speakText(
                  'Namaste! Describe your shop or trade, and VaaniFlow will configure your workspace.',
                )
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#B7A394]/45 bg-[#514033] px-3 py-1.5 text-xs font-semibold text-[#F5F1EA] transition hover:bg-[#5D4A3B]"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#668875]" />
              <span className="hidden sm:inline">Listen</span>
            </button>
          </div>
        </div>
      </header>

      {/* Warm Ivory + Linen Tonal Hero */}
      <section className="relative z-10 border-b border-[#B7A394]/50 bg-[#EAE0D4]/45 px-4 pb-10 pt-8 sm:px-6 sm:pb-12 sm:pt-10">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:gap-7 sm:text-left">
            <VoiceSignatureOrb
              state={orbState}
              size="lg"
              onClick={handleMicToggle}
              ariaLabel={listening ? 'Stop voice recording' : 'Start voice setup'}
            />

            <div className="flex-1">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#B7A394] bg-white px-3 py-1 text-xs font-semibold text-[#294B38]">
                <span className="h-2 w-2 rounded-full bg-[#668875]" />
                Voice-First Onboarding Studio
              </div>
              <h1 className="vf-page-title mt-3 font-extrabold text-[#292820]">
                Build your business workspace by voice.
              </h1>
              <p className="mt-2 text-sm text-[#77736B] sm:text-base">
                Namaste {user?.name || 'there'} — speak naturally in {language}, or customize step by step below.
              </p>
            </div>
          </div>

          {/* Describe Your Business Prompt */}
          <div className="vf-card mt-7 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="describe-business-input"
                className="flex items-center gap-2 text-sm font-bold text-[#292820]"
              >
                <Sparkles className="h-4 w-4 text-[#668875]" />
                Describe your business
              </label>

              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#B7A394]/70 bg-[#F5F1EA] px-2.5 py-0.5 text-xs font-semibold text-[#294B38]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#668875]" />
                {listening
                  ? `Listening in ${language}… speak now`
                  : analyzing
                    ? 'Configuring tools…'
                    : supported
                      ? `Mic ready (${language}) or type below`
                      : 'Type or tap an example below'}
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
              <button
                type="button"
                onClick={handleMicToggle}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition ${
                  listening
                    ? 'voice-pulse bg-[#203D2D]'
                    : 'bg-[#294B38] shadow-sm hover:bg-[#203D2D]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {listening ? 'Stop Listening' : 'Speak'}
              </button>

              <input
                id="describe-business-input"
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && voiceInput.trim() && !analyzing) {
                    analyzeVoiceSetup(voiceInput);
                  }
                }}
                placeholder="e.g. I run a kirana store, need fast billing and udhaar tracking"
                className="flex-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-4 py-3 text-sm text-[#292820] placeholder-[#77736B] focus:border-[#294B38] focus:bg-white focus:outline-none"
              />

              <button
                type="button"
                disabled={analyzing || !voiceInput.trim()}
                onClick={() => analyzeVoiceSetup(voiceInput)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#B7A394] bg-[#DCE9DD] px-4 py-3 text-sm font-bold text-[#294B38] transition hover:bg-[#C9DEC9] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Configuring
                  </>
                ) : (
                  'Auto-Configure'
                )}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#77736B]">
                Try example:
              </span>
              {EXAMPLE_PROMPTS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={analyzing}
                  onClick={() => {
                    setVoiceInput(example);
                    analyzeVoiceSetup(example);
                  }}
                  className="rounded-lg border border-[#DFD4C7] bg-[#F5F1EA] px-2.5 py-1 text-left text-xs font-medium text-[#292820] transition hover:border-[#294B38] hover:bg-white disabled:opacity-50"
                >
                  &ldquo;{example}&rdquo;
                </button>
              ))}
            </div>

            {micError && (
              <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                {micError}
              </p>
            )}

            {aiFeedback && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#668875]/45 bg-[#DCE9DD]/45 px-3.5 py-2 text-xs font-medium text-[#294B38]">
                <span>{aiFeedback}</span>
                {step !== 3 && (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="font-bold text-[#294B38] underline underline-offset-2"
                  >
                    Jump to preview →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Warm Ivory Guided Studio Body */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {step < 3 ? (
          <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <div className="vf-card p-5 sm:p-7">
                {step === 1 && (
                  <div className="space-y-6">
                    <div className="border-b border-[#DFD4C7] pb-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#668875]">
                        Step 1 of 3
                      </span>
                      <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#292820]">
                        Tell us about your business
                      </h2>
                      <p className="mt-1 text-sm text-[#77736B]">
                        Pick your role and trade to tailor your bills, ledger, and voice commands.
                      </p>
                    </div>

                    <div>
                      <label className="mb-2.5 block text-sm font-bold text-[#292820]">
                        Business Type
                      </label>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {(['shopkeeper', 'wholesaler', 'field_worker'] as UserRole[]).map((r) => {
                          const Icon = ROLE_META[r].icon;
                          const selected = role === r;
                          return (
                            <InteractiveTiltCard key={r} maxTilt={3.5}>
                              <button
                                type="button"
                                onClick={() => handleRoleSelect(r)}
                                className={`h-full w-full rounded-xl border p-4 text-left transition ${
                                  selected
                                    ? 'border-[#294B38] bg-[#DCE9DD]/45 shadow-sm ring-2 ring-[#668875]/25'
                                    : 'border-[#B7A394] bg-white hover:border-[#294B38] hover:shadow-sm'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                                      selected
                                        ? 'bg-[#294B38] text-[#F5F1EA]'
                                        : 'bg-[#F5F1EA] text-[#294B38] ring-1 ring-[#DFD4C7]'
                                    }`}
                                  >
                                    <Icon className="h-4 w-4" />
                                  </span>
                                  {selected && (
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#294B38] text-white">
                                      <Check className="h-3 w-3" />
                                    </span>
                                  )}
                                </div>
                                <div className="mt-3 text-sm font-bold text-[#292820]">
                                  {TRADE_PRESETS[r].label}
                                </div>
                                <div className="mt-1 text-xs leading-relaxed text-[#77736B]">
                                  {ROLE_META[r].tagline}
                                </div>
                              </button>
                            </InteractiveTiltCard>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2.5 block text-sm font-bold text-[#292820]">
                        Specific Trade
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {TRADE_PRESETS[role].subCategories.map((sub) => {
                          const active = subCategory === sub;
                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => setSubCategory(sub)}
                              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                                active
                                  ? 'border-[#294B38] bg-[#294B38] text-white shadow-sm'
                                  : 'border-[#DFD4C7] bg-[#F5F1EA] text-[#292820] hover:border-[#294B38] hover:bg-white'
                              }`}
                            >
                              {sub}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="business-name-input"
                          className="mb-1.5 block text-sm font-bold text-[#292820]"
                        >
                          Business / Worker Name{' '}
                          <span className="font-normal text-[#77736B]">(shown on invoices)</span>
                        </label>
                        <VoiceInput
                          id="business-name-input"
                          type="text"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          onVoiceValue={(v) => setBusinessName(v)}
                          placeholder="e.g. Sharma Kirana Store or Patil Plumbing"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="staff-type-select"
                          className="mb-1.5 block text-sm font-bold text-[#292820]"
                        >
                          Account Role
                        </label>
                        <select
                          id="staff-type-select"
                          value={staffType}
                          onChange={(e) => setStaffType(e.target.value as StaffType)}
                          className="w-full rounded-xl border border-[#B7A394] bg-white px-3.5 py-2.5 text-sm font-medium text-[#292820] focus:border-[#294B38] focus:outline-none"
                        >
                          <option value="owner">Business Owner</option>
                          <option value="staff">Staff / Field Worker</option>
                        </select>
                      </div>

                      {staffType === 'owner' && (
                        <div className="space-y-3 rounded-xl border border-[#DCE9DD] bg-[#F5F1EA]/70 p-3.5">
                          <div className="text-xs font-bold text-[#294B38]">
                            UPI / Bank Details for 5-Min Customer Payment QR (Optional)
                          </div>
                          <div>
                            <label htmlFor="onb-upi-input" className="mb-1 block text-xs font-semibold text-[#292820]">
                              UPI ID (Recommended)
                            </label>
                            <VoiceInput
                              id="onb-upi-input"
                              type="text"
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              onVoiceValue={(v) => setUpiId(v.replace(/\s+/g, '').toLowerCase())}
                              placeholder="e.g. dukaan@okaxis or 9876543210@ybl"
                            />
                          </div>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              type="text"
                              value={bankAccount}
                              onChange={(e) => setBankAccount(e.target.value)}
                              placeholder="Bank Account No. (optional)"
                              className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={ifscCode}
                              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                              placeholder="IFSC Code (e.g. SBIN0001234)"
                              className="rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="language-select"
                          className="mb-1.5 block text-sm font-bold text-[#292820]"
                        >
                          Preferred Voice Language
                        </label>
                        <select
                          id="language-select"
                          value={language}
                          onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
                          className="w-full rounded-xl border border-[#B7A394] bg-white px-3.5 py-2.5 text-sm font-medium text-[#292820] focus:border-[#294B38] focus:outline-none"
                        >
                          {SUPPORTED_LANGUAGES.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-end border-t border-[#DFD4C7] pt-5">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#294B38] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#203D2D] sm:w-auto"
                      >
                        Continue to Choose Tools <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFD4C7] pb-4">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-[#668875]">
                          Step 2 of 3
                        </span>
                        <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#292820]">
                          Choose your tools
                        </h2>
                        <p className="mt-1 text-sm text-[#77736B]">
                          Recommended modules are pre-selected for{' '}
                          <span className="font-semibold text-[#292820]">{subCategory}</span>.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setModules(TRADE_PRESETS[role].defaultModules)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#B7A394] bg-[#F5F1EA] px-3 py-1.5 text-xs font-semibold text-[#294B38] transition hover:bg-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reset Recommended
                      </button>
                    </div>

                    <div>
                      <div className="mb-2.5 flex items-center gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#292820]">
                          Recommended for {TRADE_PRESETS[role].label}
                        </h3>
                        <span className="rounded-full bg-[#DCE9DD] px-2 py-0.5 text-[10px] font-bold text-[#294B38]">
                          Best Fit
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {recommendedModules.map((m) => (
                          <ModuleOptionCard
                            key={m.id}
                            module={m}
                            active={modules.includes(m.id)}
                            onToggle={toggleModule}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#77736B]">
                        Optional Add-ons
                      </h3>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {optionalModules.map((m) => (
                          <ModuleOptionCard
                            key={m.id}
                            module={m}
                            active={modules.includes(m.id)}
                            onToggle={toggleModule}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col-reverse gap-3 border-t border-[#DFD4C7] pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-4 py-3 text-sm font-semibold text-[#292820] transition hover:bg-white"
                      >
                        <ArrowLeft className="h-4 w-4" /> Back
                      </button>

                      <button
                        type="button"
                        disabled={modules.length === 0}
                        onClick={() => setStep(3)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#294B38] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#203D2D] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Continue to Preview <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <aside className="lg:sticky lg:top-6 lg:col-span-5">
              <div className="mb-2.5 flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#77736B]">
                  Workspace Preview
                </span>
                <span className="text-xs font-medium text-[#668875]">Updates live</span>
              </div>
              <WorkspacePreviewCard
                role={role}
                subCategory={subCategory}
                businessName={businessName}
                language={language}
                staffType={staffType}
                modules={modules}
              />
            </aside>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <div className="vf-card p-5 sm:p-7">
                <span className="text-xs font-bold uppercase tracking-wider text-[#668875]">
                  Step 3 of 3
                </span>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#292820]">
                  Preview your workspace
                </h2>
                <p className="mt-1 text-sm text-[#77736B]">
                  Everything is tuned for your trade. You can always adjust tools or language later in Settings.
                </p>

                <dl className="mt-6 space-y-3 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#77736B]">Business Name</dt>
                    <dd className="font-bold text-[#292820]">
                      {businessName.trim() || `${TRADE_PRESETS[role].label} Workspace`}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#DFD4C7] pt-2.5">
                    <dt className="text-[#77736B]">Role &amp; Trade</dt>
                    <dd className="font-bold text-[#292820]">
                      {TRADE_PRESETS[role].label} • {subCategory}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#DFD4C7] pt-2.5">
                    <dt className="text-[#77736B]">Voice Language</dt>
                    <dd className="font-bold text-[#292820]">{language}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#DFD4C7] pt-2.5">
                    <dt className="text-[#77736B]">Account View</dt>
                    <dd className="font-bold text-[#292820]">
                      {staffType === 'owner' ? 'Business Owner' : 'Staff / Worker'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#DFD4C7] pt-2.5">
                    <dt className="text-[#77736B]">Selected Tools</dt>
                    <dd className="font-bold text-[#294B38]">{modules.length} active</dd>
                  </div>
                </dl>

                <div className="mt-4 flex gap-3 text-xs font-semibold text-[#294B38]">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="underline underline-offset-2 hover:text-[#203D2D]"
                  >
                    Edit business details
                  </button>
                  <span className="text-[#B7A394]">•</span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="underline underline-offset-2 hover:text-[#203D2D]"
                  >
                    Edit tools
                  </button>
                </div>

                {finishError && (
                  <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {finishError}
                  </p>
                )}

                <div className="mt-6 space-y-2.5 border-t border-[#DFD4C7] pt-5">
                  <button
                    type="button"
                    disabled={saving || modules.length === 0}
                    onClick={handleFinish}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#294B38] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#203D2D] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating your workspace...
                      </>
                    ) : (
                      <>
                        Create my workspace <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#B7A394] bg-[#F5F1EA] py-2.5 text-sm font-semibold text-[#292820] transition hover:bg-white"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to Tools
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <WorkspacePreviewCard
                role={role}
                subCategory={subCategory}
                businessName={businessName}
                language={language}
                staffType={staffType}
                modules={modules}
                expanded
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
