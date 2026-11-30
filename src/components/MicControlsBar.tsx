import { useEffect, useState } from 'react';
import { Mic, CheckCircle2, Languages, Volume2, AudioLines } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../../shared/tradeConfig';
import { UI_LANGUAGES, UI_TEXT, type UiLang } from '../i18n/translations';
import type { SupportedLanguage } from '../../shared/types';

export default function MicControlsBar() {
  const { micStatus, requestMicAccess, voiceLang, setVoiceLang, voiceName, setVoiceName, uiLang, setUiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const sorted = [...list].sort((a, b) => {
        const aIn = a.lang.toLowerCase().endsWith('-in') || /rishi|veena|isha|sangeeta|lekha|neerja|prabhat|हिन्दी/i.test(a.name);
        const bIn = b.lang.toLowerCase().endsWith('-in') || /rishi|veena|isha|sangeeta|lekha|neerja|prabhat|हिन्दी/i.test(b.name);
        if (aIn !== bIn) return aIn ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setVoices(sorted);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => requestMicAccess()}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
          micStatus === 'granted'
            ? 'border-[#668875] bg-[#DCE9DD] text-[#294B38]'
            : micStatus === 'denied'
              ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
              : 'border-[#B7A394] bg-[#FFFFFF] text-[#294B38] hover:bg-[#EAE0D4]'
        }`}
      >
        {micStatus === 'granted' ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5" /> {t.micEnabled}
          </>
        ) : (
          <>
            <Mic className="h-3.5 w-3.5 text-[#668875]" /> {t.enableMic}
          </>
        )}
      </button>

      <div
        title="Website Language"
        className="inline-flex items-center gap-1 rounded-full border border-[#B7A394] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#292820]"
      >
        <Languages className="h-3 w-3 text-[#668875]" />
        <select
          value={uiLang}
          onChange={(e) => setUiLang(e.target.value as UiLang)}
          className="bg-transparent text-xs font-semibold text-[#292820] focus:outline-none"
        >
          {UI_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div
        title="Voice Assistant Language"
        className="inline-flex items-center gap-1 rounded-full border border-[#B7A394] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#292820]"
      >
        <Volume2 className="h-3 w-3 text-[#294B38]" />
        <select
          value={voiceLang}
          onChange={(e) => setVoiceLang(e.target.value as SupportedLanguage)}
          className="bg-transparent text-xs font-semibold text-[#292820] focus:outline-none"
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </div>

      {voices.length > 0 && (
        <div
          title="Change Voice Speaker"
          className="inline-flex items-center gap-1 rounded-full border border-[#B7A394] bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold text-[#292820]"
        >
          <AudioLines className="h-3 w-3 text-[#294B38]" />
          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value)}
            className="max-w-[130px] truncate bg-transparent text-xs font-semibold text-[#292820] focus:outline-none"
          >
            <option value="auto">Voice: Auto (Indian)</option>
            {voices.map((v) => (
              <option key={`${v.name}-${v.lang}`} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
