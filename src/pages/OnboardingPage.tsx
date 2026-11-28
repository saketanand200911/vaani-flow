import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, Sparkles, Check, ArrowRight, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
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

export default function OnboardingPage() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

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
  const [voiceInput, setVoiceInput] = useState('');
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { listening, startListening, stopListening, speakText, error: micError } =
    useSpeechInput(language);

  function handleRoleSelect(nextRole: UserRole) {
    setRole(nextRole);
    setSubCategory(TRADE_PRESETS[nextRole].subCategories[0]);
    setModules(TRADE_PRESETS[nextRole].defaultModules);
  }

  function toggleModule(id: ModuleId) {
    setModules((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }

  async function analyzeVoiceSetup(text: string) {
    if (!text.trim()) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  async function handleFinish() {
    setBusy(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          role,
          staffType,
          subCategory,
          modules,
          language,
          businessName: businessName || undefined,
        }),
      });
      updateUser(res.user);
      navigate('/dashboard');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 rounded-2xl bg-gradient-to-r from-slate-900 to-blue-900 p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" /> Voice-First Adaptive Setup
            </span>
            <button
              type="button"
              onClick={() =>
                speakText(
                  'Namaste! Tell me your work role, like shopkeeper, wholesaler, or field worker, and I will customize Vaani Flow for you.',
                )
              }
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-medium hover:bg-white/25"
            >
              <Volume2 className="h-3.5 w-3.5" /> Listen
            </button>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold">
            Namaste {user?.name || ''}! Speak or tap to customize your workspace
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            Example: &ldquo;Main Ramesh hoon, kirana ki dukaan hai, fast bill aur udhaar track karna hai&rdquo;
          </p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={voiceInput}
              onChange={(e) => setVoiceInput(e.target.value)}
              placeholder="Speak or type your profession & needs..."
              className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white placeholder-blue-200 focus:bg-white/15 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                listening
                  ? stopListening()
                  : startListening((t) => setVoiceInput(t), {
                      onFinal: (finalText) => {
                        if (/launch|done|aage|dashboard|shuru/i.test(finalText)) {
                          handleFinish();
                        } else {
                          analyzeVoiceSetup(finalText);
                        }
                      },
                    })
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                listening ? 'bg-red-500 text-white' : 'bg-white text-slate-900 hover:bg-blue-50'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? 'Stop' : 'Speak'}
            </button>
            <button
              type="button"
              disabled={busy || !voiceInput.trim()}
              onClick={() => analyzeVoiceSetup(voiceInput)}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              Auto-Configure
            </button>
          </div>
          {micError && <p className="mt-2 text-xs text-amber-200">{micError}</p>}
          {aiFeedback && (
            <p className="mt-2 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-100">
              {aiFeedback}
            </p>
          )}
        </div>

        {/* Clickable Fallback & Fine-Tuning */}
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-900">1. Select Your Role</label>
            <div className="grid gap-3 sm:grid-cols-3">
              {(['shopkeeper', 'wholesaler', 'field_worker'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleSelect(r)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    role === r
                      ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-600/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold">{TRADE_PRESETS[r].label}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {TRADE_PRESETS[r].subCategories.slice(0, 2).join(', ')}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-slate-900">2. Sub-Category</label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                {TRADE_PRESETS[role].subCategories.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-bold text-slate-900">
                3. Account Type &amp; Language
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={staffType}
                  onChange={(e) => setStaffType(e.target.value as StaffType)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="owner">Owner</option>
                  <option value="staff">New Staff / Worker</option>
                </select>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-slate-900">
              Business / Worker Name (for Invoices)
            </label>
            <VoiceInput
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              onVoiceValue={(v) => setBusinessName(v)}
              placeholder="Speak or type: Sharma Kirana Store or Patil AC Services"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-900">
              4. Customize Active Modules
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ALL_MODULES.map((m) => {
                const active = modules.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleModule(m.id)}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left text-sm ${
                      active ? 'border-blue-600 bg-blue-50/70' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded ${
                        active ? 'bg-blue-600 text-white' : 'border border-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{m.label}</div>
                      <div className="text-xs text-slate-500">{m.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleFinish}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-bold text-white shadow hover:bg-blue-700 disabled:opacity-60"
          >
            Launch My Custom Dashboard <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
