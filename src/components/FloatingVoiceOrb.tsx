import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, MicOff, X, Send, CheckCircle2, FileDown, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import type { FieldInvoice, KhataEntry, VoiceParseResult } from '../../shared/types';
import { downloadEnglishInvoicePdf, downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';
import VoiceSignatureOrb, { type VoiceOrbState } from './VoiceSignatureOrb';

function previewPublicVoiceCommand(text: string): {
  summary: string;
  calc?: string;
  navigateHref?: string;
} {
  const lower = text.toLowerCase();
  if (/feature|capabilit/i.test(lower)) {
    return { summary: 'Jumping to Features section.', navigateHref: '#features' };
  }
  if (/how it works|step/i.test(lower)) {
    return { summary: 'Showing How VaaniFlow Works.', navigateHref: '#how-it-works' };
  }
  if (/business|kirana|wholesal|field|plumber/i.test(lower) && !/\d/.test(lower)) {
    return { summary: 'Showing supported Business types.', navigateHref: '#businesses' };
  }
  const mathMatch = lower.match(/(\d+)\s*(?:into|x|\*)\s*(\d+)(?:\s*(?:plus|\+)\s*(\d+))?/i);
  if (mathMatch) {
    const a = Number(mathMatch[1]);
    const b = Number(mathMatch[2]);
    const c = Number(mathMatch[3] || 0);
    const total = a * b + c;
    return {
      summary: `Voice Calculator: ${a} × ${b}${c ? ` + ${c}` : ''} = ₹${total}`,
      calc: `${a} × ${b}${c ? ` + ${c}` : ''} = ₹${total}`,
    };
  }
  if (/udhaar|bill|aata|atta|jeera|kilo|maggi|stock/i.test(lower)) {
    return {
      summary: `Previewed command: "${text}". Sign in or start free to save live bills, stock, and khata entries.`,
    };
  }
  return {
    summary: `Heard "${text}". Start free with Voice AI to run live billing, inventory, and khatabook commands.`,
  };
}

export default function FloatingVoiceOrb({
  hasBottomNav = true,
}: {
  hasBottomNav?: boolean;
}) {
  const { user, voiceLang, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];

  const [open, setOpen] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<VoiceParseResult | null>(null);
  const [publicSummary, setPublicSummary] = useState<{ summary: string; calc?: string } | null>(null);
  const [savedBill, setSavedBill] = useState<KhataEntry | null>(null);
  const [savedInvoice, setSavedInvoice] = useState<FieldInvoice | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { listening, speaking, startListening, stopListening, speakText } =
    useSpeechInput(voiceLang);

  const orbState: VoiceOrbState = listening
    ? 'listening'
    : busy
      ? 'processing'
      : speaking
        ? 'speaking'
        : 'idle';

  async function runVoiceCommand(inputText?: string) {
    const text = (inputText ?? transcript).trim();
    if (!text) return;
    setBusy(true);
    setStatusMsg(null);
    setSavedBill(null);
    setSavedInvoice(null);
    setPublicSummary(null);

    if (!user) {
      const publicResult = previewPublicVoiceCommand(text);
      if (publicResult.navigateHref && typeof document !== 'undefined') {
        document.querySelector(publicResult.navigateHref)?.scrollIntoView({ behavior: 'smooth' });
      }
      setPublicSummary({ summary: publicResult.summary, calc: publicResult.calc });
      speakText(publicResult.summary);
      setBusy(false);
      return;
    }

    try {
      const parsed = await apiFetch<VoiceParseResult>('/api/voice/parse', {
        method: 'POST',
        body: JSON.stringify({ transcript: text, mode: 'workspace' }),
      });
      setPreview(parsed);
      if (parsed.intent === 'calculate' && parsed.data.calcResult !== undefined) {
        speakText(`Total is ${parsed.data.calcResult}`);
      } else if (parsed.intent === 'staff_learn' && parsed.data.answer) {
        speakText(parsed.data.answer);
      }
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmAndSave() {
    if (!preview || !user) return;
    setBusy(true);
    try {
      const res = await apiFetch<{
        executed: boolean;
        khataEntry?: KhataEntry;
        invoice?: FieldInvoice;
      }>('/api/voice/execute', {
        method: 'POST',
        body: JSON.stringify(preview),
      });
      if (res.khataEntry) setSavedBill(res.khataEntry);
      if (res.invoice) setSavedInvoice(res.invoice);
      setStatusMsg(`Saved: ${preview.englishSummary}`);
      setPreview(null);
      setTranscript('');
      window.dispatchEvent(new CustomEvent('vaani:data-updated'));
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function handleOrbClick() {
    if (!open) {
      setOpen(true);
      startListening((text) => setTranscript(text));
    } else {
      setOpen(false);
      if (listening) stopListening();
    }
  }

  return (
    <div
      className={`fixed right-4 z-50 flex flex-col items-end gap-3 md:bottom-6 md:right-6 ${
        hasBottomNav ? 'bottom-20' : 'bottom-5'
      }`}
    >
      {open && (
        <div className="w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#B7A394] bg-white p-4 shadow-[0_24px_48px_-16px_rgba(56,40,32,0.28)]">
          <div className="mb-3 flex items-center justify-between border-b border-[#DFD4C7] pb-2">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#668875]" />
              <span className="text-sm font-extrabold text-[#292820]">{t.voiceAssistant}</span>
              <span className="rounded-full bg-[#F5F1EA] px-2 py-0.5 text-[11px] font-semibold text-[#294B38]">
                {voiceLang}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                if (listening) stopListening();
              }}
              aria-label="Close voice assistant"
              className="rounded-lg p-1 text-[#77736B] hover:bg-[#F5F1EA] hover:text-[#292820]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => (listening ? stopListening() : startListening((txt) => setTranscript(txt)))}
              className={`min-h-[40px] shrink-0 rounded-xl px-3 py-2 text-white transition ${
                listening ? 'voice-pulse bg-[#203D2D]' : 'bg-[#294B38] hover:bg-[#203D2D]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runVoiceCommand()}
              placeholder={t.tapToSpeak}
              className="min-h-[40px] flex-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !transcript.trim()}
              onClick={() => runVoiceCommand()}
              className="min-h-[40px] rounded-xl bg-[#294B38] px-3 py-2 text-white hover:bg-[#203D2D] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 flex items-center gap-1 text-[11px] text-[#77736B]">
            <Sparkles className="h-3 w-3 text-[#668875]" />
            {user
              ? 'Speak hisab, bill, udhaar, stock, or site materials.'
              : 'Try saying "450 into 12 plus 300" or "Show features".'}
          </p>

          {publicSummary && (
            <div className="mt-3 space-y-2 rounded-xl border border-[#B7A394] bg-[#F5F1EA] p-3 text-xs">
              <div className="font-bold text-[#294B38]">{publicSummary.summary}</div>
              {publicSummary.calc && (
                <div className="rounded-lg border border-[#DFD4C7] bg-white p-2 text-sm font-extrabold text-[#292820]">
                  {publicSummary.calc}
                </div>
              )}
              <Link
                to="/auth?mode=register"
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] px-3 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
              >
                Open Full Voice Workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          {preview && (
            <div className="mt-3 rounded-xl border border-[#B7A394] bg-[#F5F1EA] p-3 text-xs">
              <div className="font-bold text-[#294B38]">{preview.englishSummary}</div>
              {preview.data.calcResult !== undefined && (
                <div className="mt-1.5 text-base font-extrabold text-[#294B38]">
                  {preview.data.expression} = {preview.data.calcResult}
                </div>
              )}
              {preview.data.answer && <p className="mt-1.5 text-[#292820]">{preview.data.answer}</p>}
              {preview.data.items && preview.data.items.length > 0 && (
                <ul className="mt-2 space-y-1 rounded-lg border border-[#DFD4C7] bg-white p-2">
                  {preview.data.items.map((item, i) => (
                    <li key={i} className="flex justify-between">
                      <span>
                        {item.name} ({item.qty} {item.unit})
                      </span>
                      {item.amount > 0 && <span className="font-bold">₹{item.amount}</span>}
                    </li>
                  ))}
                </ul>
              )}
              {preview.intent !== 'calculate' && preview.intent !== 'staff_learn' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirmAndSave}
                  className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t.confirmSave}
                </button>
              )}
            </div>
          )}

          {statusMsg && (
            <div className="mt-2.5 rounded-xl border border-[#668875]/40 bg-[#F5F1EA] p-2.5 text-xs font-semibold text-[#294B38]">
              {statusMsg}
            </div>
          )}

          {savedBill && user && (
            <button
              type="button"
              onClick={() => downloadKhataBillPdf(savedBill, user.businessName)}
              className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2.5 text-xs font-bold text-white hover:bg-[#203D2D]"
            >
              <FileDown className="h-4 w-4" /> {t.downloadBillPdf} (₹{savedBill.totalAmount})
            </button>
          )}

          {savedInvoice && user && (
            <button
              type="button"
              onClick={() => downloadEnglishInvoicePdf(savedInvoice, user.businessName)}
              className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2.5 text-xs font-bold text-white hover:bg-[#203D2D]"
            >
              <FileDown className="h-4 w-4" /> Download Invoice #{savedInvoice.invoiceNumber}
            </button>
          )}
        </div>
      )}

      <VoiceSignatureOrb
        state={orbState}
        size="sm"
        onClick={handleOrbClick}
        ariaLabel="Activate Voice Assistant"
      />
    </div>
  );
}
