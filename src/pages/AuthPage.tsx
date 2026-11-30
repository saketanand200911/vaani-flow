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
        oauth2?: {
          initTokenClient: (opts: {
            client_id: string;
            scope: string;
            callback: (res: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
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
  const [tab, setTab] = useState<'login' | 'register' | 'otp'>(initialMode);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [staffType, setStaffType] = useState<'owner' | 'staff'>('owner');
  const [upiId, setUpiId] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [voiceCmd, setVoiceCmd] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [googleHighlighted, setGoogleHighlighted] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const { login, register, googleLogin, demoLogin, sendPhoneOtp, verifyPhoneOtp, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const { listening, startListening, stopListening, speakText } = useSpeechInput(voiceLang);
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('access_token=')) {
      const hashParams = new URLSearchParams(hash.slice(1));
      const accessToken = hashParams.get('access_token');
      if (accessToken) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setBusy(true);
        googleLogin(accessToken, true)
          .then((u) => navigate(u.onboarded ? '/dashboard' : '/onboarding'))
          .catch((err) => setError((err as Error).message))
          .finally(() => setBusy(false));
      }
    }
  }, [googleLogin, navigate]);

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
    const lower = spoken.toLowerCase().trim();

    if (/google|गूगल|gmail se login|google se/i.test(lower)) {
      setGoogleHighlighted(true);
      setVoiceStatus('Opening Google Email Picker — select your email to sign in.');
      speakText(
        voiceLang === 'Hindi'
          ? 'Google login khol raha hoon. Apni email ID chunein.'
          : 'Opening Google sign in. Select your email to continue.',
      );
      try {
        if (window.google?.accounts?.oauth2?.initTokenClient) {
          const client = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'openid email profile',
            callback: async (tokenRes) => {
              if (!tokenRes.access_token) return;
              setBusy(true);
              setError(null);
              try {
                const u = await googleLogin(tokenRes.access_token, true);
                navigate(u.onboarded ? '/dashboard' : '/onboarding');
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setBusy(false);
              }
            },
          });
          client.requestAccessToken({ prompt: 'select_account' });
          return;
        }
      } catch {
        // Fallback to direct OAuth redirect below
      }
      const redirectUri = `${window.location.origin}/auth`;
      window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
        GOOGLE_CLIENT_ID,
      )}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=openid%20email%20profile&prompt=select_account`;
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

    // Parse spoken email: "email saket at gmail dot com" or "saket@gmail.com"
    const normalizedEmail = lower
      .replace(/^(?:email|mail|id)\s*(?:is|hai)?\s*/i, '')
      .replace(/\s+at\s+/g, '@')
      .replace(/\s+dot\s+/g, '.')
      .replace(/\s+/g, '');
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(normalizedEmail)) {
      const extractedEmail = normalizedEmail.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)![0];
      setEmail(extractedEmail);
      setIdentifier(extractedEmail);
      setVoiceStatus(`Email filled: ${extractedEmail}`);
      speakText(`Email set to ${extractedEmail}`);
      return;
    }

    // Parse spoken phone number (8-12 digits, even with spaces)
    const digitsOnly = lower.replace(/[^\d]/g, '');
    if (/^\d{10,12}$/.test(digitsOnly) || (/^(?:number|phone|mobile|otp)\b/i.test(lower) && digitsOnly.length >= 4)) {
      if (digitsOnly.length >= 10) {
        const num = digitsOnly.slice(-10);
        setPhone(num);
        setIdentifier(num);
        setVoiceStatus(`Phone number filled: ${num}`);
        speakText(`Phone number ${num} filled.`);
        if (/otp|bhejo|send/i.test(lower)) {
          setTab('otp');
        }
        return;
      }
      if (/otp/i.test(lower) && digitsOnly.length >= 4 && digitsOnly.length <= 6) {
        setTab('otp');
        setOtpCode(digitsOnly);
        setVoiceStatus(`OTP code filled: ${digitsOnly}`);
        speakText(`OTP code ${digitsOnly} entered.`);
        return;
      }
    }

    // Parse spoken name / business / password
    const nameMatch = spoken.match(/(?:my name is|name is|naam|name)\s+([a-zA-Z\s]{2,35})/i);
    if (nameMatch) {
      const val = nameMatch[1].trim();
      setName(val);
      setTab('register');
      setVoiceStatus(`Name filled: ${val}`);
      speakText(`Name set to ${val}`);
      return;
    }

    const bizMatch = spoken.match(/(?:business|shop|dukaan|store)\s*(?:name|ka naam)?\s*(?:is|hai)?\s+([a-zA-Z0-9\s&]{2,45})/i);
    if (bizMatch) {
      const val = bizMatch[1].trim();
      setBusinessName(val);
      setTab('register');
      setVoiceStatus(`Business name filled: ${val}`);
      speakText(`Business name set to ${val}`);
      return;
    }

    const passMatch = spoken.match(/(?:password|pass)\s*(?:is|hai)?\s+([^\s]{4,30})/i);
    if (passMatch) {
      setPassword(passMatch[1].trim());
      setVoiceStatus('Password filled by voice.');
      speakText('Password entered.');
      return;
    }

    if (/otp\s*(?:bhejo|send|karo|login)/i.test(lower)) {
      setTab('otp');
      setVoiceStatus('Switched to Mobile OTP tab.');
      speakText('Mobile OTP tab opened. Speak your 10 digit phone number.');
      return;
    }

    if (/register|create|naya account|sign up/i.test(lower)) {
      setTab('register');
      setVoiceStatus('Switched to Create Account.');
      speakText('Create Account tab opened.');
      return;
    }

    if (/login|sign in/i.test(lower)) {
      setTab('login');
      setVoiceStatus('Switched to Sign In.');
      speakText('Sign In tab opened.');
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
      } else if (tab === 'otp') {
        if (!otpToken) {
          const res = await sendPhoneOtp(phone);
          setOtpToken(res.otpToken);
          setOtpInfo(
            res.devOtp
              ? `OTP sent (Demo/Dev code: ${res.devOtp})`
              : `OTP SMS sent to ${res.phone}. Enter the code below.`,
          );
        } else {
          const user = await verifyPhoneOtp({
            phone,
            code: otpCode,
            otpToken,
            name: name || undefined,
            businessName: businessName || undefined,
            staffType,
          });
          navigate(user.onboarded ? '/dashboard' : '/onboarding');
        }
      } else {
        const user = await register({
          name,
          phone: phone || undefined,
          email: email || undefined,
          password,
          businessName,
          staffType,
          upiId: upiId.trim() || undefined,
        });
        navigate(user.onboarded ? '/dashboard' : '/onboarding');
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
    <div className="flex min-h-screen flex-col justify-center bg-[#F5F1EA] px-4 py-10 text-[#292820]">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5">
            <VaaniLogo size={36} />
            <span className="text-xl font-extrabold tracking-tight text-[#292820]">VaaniFlow</span>
          </Link>
          <MicControlsBar />
        </div>

        {/* Voice Command Login Strip */}
        <div className="vf-card mb-4 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#294B38]">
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
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white transition ${
                listening ? 'voice-pulse bg-[#203D2D]' : 'bg-[#294B38] hover:bg-[#203D2D]'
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
              className="flex-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-1.5 text-xs text-[#292820] focus:border-[#294B38] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleVoiceAuthCommand('Google login')}
              className="rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-2.5 py-1.5 text-xs font-semibold text-[#294B38] hover:bg-[#EAE0D4]"
            >
              &ldquo;Google login&rdquo;
            </button>
          </div>
          {voiceStatus && (
            <p className="mt-2 rounded-lg bg-[#F5F1EA] px-2.5 py-1.5 text-xs font-semibold text-[#294B38]">
              {voiceStatus}
            </p>
          )}
        </div>

        <div className="vf-card p-6 sm:p-7">
          <div
            className={`mb-5 rounded-xl p-2 transition ${
              googleHighlighted ? 'bg-[#F5F1EA] ring-2 ring-[#668875]' : ''
            }`}
          >
            <div ref={googleBtnRef} className="flex justify-center" />
          </div>

          <div className="relative mb-5 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#DFD4C7]" />
            </div>
            <span className="relative bg-white px-3 text-xs font-medium text-[#77736B]">
              or continue with Phone / Email (Voice-Enabled)
            </span>
          </div>

          <div className="mb-5 grid grid-cols-3 rounded-xl bg-[#EAE0D4]/70 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                tab === 'login' ? 'bg-white text-[#292820] shadow-sm' : 'text-[#77736B]'
              }`}
            >
              {t.signIn}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('otp');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                tab === 'otp' ? 'bg-white text-[#292820] shadow-sm' : 'text-[#77736B]'
              }`}
            >
              Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                tab === 'register' ? 'bg-white text-[#292820] shadow-sm' : 'text-[#77736B]'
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
                  <label className="mb-1 block text-xs font-semibold text-[#292820]">Your Name</label>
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
                  <label className="mb-1 block text-xs font-semibold text-[#292820]">Account Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStaffType('owner')}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        staffType === 'owner'
                          ? 'border-[#294B38] bg-[#DCE9DD] text-[#294B38]'
                          : 'border-[#DFD4C7] bg-white text-[#77736B]'
                      }`}
                    >
                      Business Owner
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffType('staff')}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        staffType === 'staff'
                          ? 'border-[#294B38] bg-[#DCE9DD] text-[#294B38]'
                          : 'border-[#DFD4C7] bg-white text-[#77736B]'
                      }`}
                    >
                      Store Staff Member
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#292820]">
                    {staffType === 'staff' ? "Owner's Registered Business Name (to join store)" : 'Shop / Business / Work Name'}
                  </label>
                  <VoiceInput
                    type="text"
                    required={staffType === 'staff'}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    onVoiceValue={(v) => setBusinessName(v)}
                    leftIcon={<Building2 className="h-4 w-4" />}
                    placeholder={staffType === 'staff' ? 'e.g., Saket Anand Business' : 'e.g., Sharma Kirana Store'}
                  />
                </div>
                {staffType === 'owner' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#292820]">
                      UPI ID for Customer Payment QR (Optional)
                    </label>
                    <VoiceInput
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      onVoiceValue={(v) => setUpiId(v.replace(/\s+/g, '').toLowerCase())}
                      placeholder="e.g., dukaan@okaxis or 9876543210@ybl"
                    />
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#292820]">Phone Number</label>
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
                    <label className="mb-1 block text-xs font-semibold text-[#292820]">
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
            ) : tab === 'otp' ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#292820]">
                    Mobile Number (10 digits)
                  </label>
                  <VoiceInput
                    type="tel"
                    required
                    disabled={Boolean(otpToken)}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    onVoiceValue={(v) => setPhone(v.replace(/\D/g, ''))}
                    leftIcon={<Phone className="h-4 w-4" />}
                    placeholder="9876543210"
                  />
                </div>
                {otpInfo && (
                  <div className="rounded-xl border border-[#DCE9DD] bg-[#F5F1EA] px-3 py-2 text-xs font-semibold text-[#294B38]">
                    {otpInfo}
                  </div>
                )}
                {otpToken && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#292820]">Enter OTP Code</label>
                      <VoiceInput
                        type="text"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        onVoiceValue={(v) => setOtpCode(v.replace(/\D/g, ''))}
                        leftIcon={<Lock className="h-4 w-4" />}
                        placeholder="Enter SMS OTP"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpToken(null);
                        setOtpCode('');
                        setOtpInfo(null);
                      }}
                      className="text-xs font-semibold text-[#294B38] underline"
                    >
                      Change mobile number / Resend OTP
                    </button>
                  </>
                )}
              </>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#292820]">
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

            {tab !== 'otp' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#292820]">Password</label>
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
            )}

            {tab !== 'login' && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] p-3 text-xs text-[#292820]">
                <input
                  type="checkbox"
                  required
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#294B38]"
                />
                <span>
                  I confirm I am <strong>18+ years old</strong> and agree to the{' '}
                  <Link to="/privacy" className="font-bold text-[#294B38] underline">
                    Privacy Policy
                  </Link>{' '}
                  and{' '}
                  <Link to="/terms" className="font-bold text-[#294B38] underline">
                    Terms of Service
                  </Link>
                  .
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#294B38] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#203D2D] disabled:opacity-60"
            >
              {busy
                ? 'Please wait...'
                : tab === 'login'
                  ? 'Sign In'
                  : tab === 'otp'
                    ? otpToken
                      ? 'Verify OTP & Continue'
                      : 'Send OTP on SMS'
                    : 'Continue to Voice Setup'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 border-t border-[#DFD4C7] pt-4">
            <p className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#77736B]">
              <Sparkles className="h-3.5 w-3.5 text-[#668875]" /> {t.quickDemo}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('shopkeeper')}
                className="rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-2 text-xs font-semibold text-[#292820] hover:bg-[#EAE0D4]"
              >
                {t.demoShop}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDemo('field_worker')}
                className="rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-2 text-xs font-semibold text-[#292820] hover:bg-[#EAE0D4]"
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
