import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mic, MicOff, Phone, Mail, Lock, User, Building2, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { VoiceInput } from '../components/VoiceInput';
import MicControlsBar from '../components/MicControlsBar';
import { useSpeechInput } from '../voice/useSpeechInput';
import { UI_TEXT } from '../i18n/translations';
import VaaniLogo from '../components/VaaniLogo';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (opts: {
            client_id: string;
            callback: (res: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
          prompt: () => void;
        };
      };
    };
  }
}

const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_ID =
  envClientId && !envClientId.startsWith('your-google-client-id')
    ? envClientId
    : '601818746857-esd1auil2banj3sq8nmkeh6dhf3offau.apps.googleusercontent.com';

export default function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'register' ? 'register' : 'login';
  const [tab, setTab] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [voiceCmd, setVoiceCmd] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [googleHighlighted, setGoogleHighlighted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const { login, register, googleLogin, demoLogin, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const { listening, startListening, stopListening, speakText } = useSpeechInput(voiceLang);
  const navigate = useNavigate();

  useEffect(() => {
    let timer: number | undefined;
    function initGoogle() {
      if (!window.google?.accounts?.id || !googleBtnRef.current) {
        timer = window.setTimeout(initGoogle, 300);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          setBusy(true);
          setError(null);
          try {
            const user = await googleLogin(response.credential);
            navigate(user.onboarded ? '/dashboard' : '/onboarding');
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: 'continue_with',
      });
    }
    initGoogle();
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [googleLogin, navigate]);

  function handleVoiceAuthCommand(spoken: string) {
    setVoiceCmd(spoken);
    const lower = spoken.toLowerCase();

    if (/google|गूगल|gmail|email se login/i.test(lower)) {
      setGoogleHighlighted(true);
      setVoiceStatus('Google Login selected! Click your email ID in the Google popup or button below.');
      speakText(
        voiceLang === 'Hindi'
          ? 'Google login chuna gaya hai. Apni email ID par click karein.'
          : 'Google login selected. Please click your email ID to continue.',
      );
      try {
        window.google?.accounts?.id?.prompt();
      } catch {
        // Button is already highlighted for 1-click
      }
      return;
    }

    if (/demo.*field|field.*demo|electrician|mechanic/i.test(lower)) {
      setVoiceStatus('Opening Field Worker Demo...');
      handleDemo('field_worker');
      return;
    }

    if (/demo|kirana|shop/i.test(lower)) {
      setVoiceStatus('Opening Kirana Shop Demo...');
      handleDemo('shopkeeper');
      return;
    }

    if (/register|create|naya account|sign up/i.test(lower)) {
      setTab('register');
      setVoiceStatus('Switched to Create Account.');
      return;
    }

    if (/login|sign in/i.test(lower)) {
      setTab('login');
      setVoiceStatus('Switched to Sign In.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (tab === 'login') {
        const user = await login(identifier, password);
        navigate(user.onboarded ? '/dashboard' : '/onboarding');
      } else {
        await register({
          name,
          phone: phone || undefined,
          email: email || undefined,
          password,
          businessName,
        });
        navigate('/onboarding');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo(role: 'shopkeeper' | 'field_worker') {
    setBusy(true);
    setError(null);
    try {
      await demoLogin(role);
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2">
            <VaaniLogo size={36} />
            <span className="text-xl font-extrabold text-slate-900">Vaani Flow</span>
          </Link>
          <MicControlsBar />
        </div>

        {/* Voice Command Login Strip */}
        <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50/80 p-3.5 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900">
              {t.speakToLogin} ({voiceLang})
            </span>
            <button
              type="button"
              onClick={() =>
                listening
                  ? stopListening()
                  : startListening((t) => setVoiceCmd(t), {
                      onFinal: (finalText) => handleVoiceAuthCommand(finalText),
                    })
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white ${
                listening ? 'voice-pulse bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {listening ? 'Listening...' : 'Speak Command'}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={voiceCmd}
              onChange={(e) => setVoiceCmd(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleVoiceAuthCommand(voiceCmd)}
              placeholder='Try saying: "Google login" or "Demo shopkeeper"'
              className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleVoiceAuthCommand('Google login')}
              className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              &ldquo;Google login&rdquo;
            </button>
          </div>
          {voiceStatus && (
            <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
              {voiceStatus}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/50 sm:p-7">
          {/* Google One-Tap / Sign-In Section */}
          <div
            className={`mb-5 rounded-xl p-2 transition ${
              googleHighlighted ? 'bg-blue-50 ring-2 ring-blue-500' : ''
            }`}
          >
            <div ref={googleBtnRef} className="flex justify-center" />
          </div>

          <div className="relative mb-5 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <span className="relative bg-white px-3 text-xs font-medium text-slate-400">
              or continue with Phone / Email (Voice-Enabled)
            </span>
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                tab === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.signIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                tab === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.createAccount}
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === 'register' ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
                  <VoiceInput
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onVoiceValue={(v) => setName(v)}
                    leftIcon={<User className="h-4 w-4" />}
                    placeholder="Speak or type your name"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Shop / Business / Work Name
                  </label>
                  <VoiceInput
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    onVoiceValue={(v) => setBusinessName(v)}
                    leftIcon={<Building2 className="h-4 w-4" />}
                    placeholder="e.g., Sharma Kirana Store"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Phone Number</label>
                    <VoiceInput
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onVoiceValue={(v) => setPhone(v.replace(/\s+/g, ''))}
                      leftIcon={<Phone className="h-4 w-4" />}
                      placeholder="9876543210"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email (Optional)
                    </label>
                    <VoiceInput
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onVoiceValue={(v) => setEmail(v.replace(/\s+/g, '').toLowerCase())}
                      leftIcon={<Mail className="h-4 w-4" />}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone Number or Email
                </label>
                <VoiceInput
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  onVoiceValue={(v) => setIdentifier(v.replace(/\s+/g, ''))}
                  leftIcon={<Phone className="h-4 w-4" />}
                  placeholder="Speak phone or email..."
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
              <VoiceInput
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onVoiceValue={(v) => setPassword(v.replace(/\s+/g, ''))}
                leftIcon={<Lock className="h-4 w-4" />}
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {busy ? 'Please wait...' : tab === 'login' ? 'Sign In' : 'Continue to Voice Setup'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" /> {t.quickDemo}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('shopkeeper')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t.demoShop}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('field_worker')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {t.demoField}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
