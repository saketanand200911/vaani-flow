import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

const COOKIE_CONSENT_KEY = 'vf_cookie_consent';

export default function CookieConsentBanner() {
  const [choice, setChoice] = useState<string | null>(() => {
    if (typeof window === 'undefined') return 'essential';
    return localStorage.getItem(COOKIE_CONSENT_KEY);
  });

  if (choice) return null;

  function saveChoice(val: 'all' | 'essential') {
    localStorage.setItem(COOKIE_CONSENT_KEY, val);
    setChoice(val);
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie and storage consent"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-2xl border border-[#B7A394] bg-white p-4 shadow-2xl sm:bottom-5"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 text-xs text-[#292820]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#294B38]" />
          <p className="leading-relaxed">
            We use essential storage to keep you signed in &amp; enable offline mode. Read our{' '}
            <Link to="/cookies" className="font-bold text-[#294B38] underline">
              Cookie Policy
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className="font-bold text-[#294B38] underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => saveChoice('essential')}
            className="min-h-[38px] rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3.5 py-1.5 text-xs font-bold text-[#292820] hover:bg-[#EAE0D4]"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => saveChoice('all')}
            className="min-h-[38px] rounded-xl bg-[#294B38] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#203D2D]"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
}
