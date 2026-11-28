import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, X, Send, CheckCircle2, FileDown, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import type { FieldInvoice, KhataEntry, VoiceParseResult } from '../../shared/types';
import { downloadEnglishInvoicePdf, downloadKhataBillPdf } from '../utils/pdfGenerator';
import { UI_TEXT } from '../i18n/translations';

export default function FloatingVoiceOrb() {
  const { user, voiceLang, uiLang, setUiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [autoExecute, setAutoExecute] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<VoiceParseResult | null>(null);
  const [savedBill, setSavedBill] = useState<KhataEntry | null>(null);
  const [savedInvoice, setSavedInvoice] = useState<FieldInvoice | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { listening, startListening, stopListening, speakText } = useSpeechInput(voiceLang);

  const executeResult = useCallback(
    async (parsed: VoiceParseResult) => {
      if (!user) return;
      if (parsed.intent === 'navigate' && parsed.data.route) {
        navigate(parsed.data.route);
        setStatusMsg(parsed.englishSummary);
        speakText(parsed.englishSummary);
        return;
      }

      if (parsed.intent === 'set_language' && parsed.data.uiLangCode) {
        setUiLang(parsed.data.uiLangCode);
        setStatusMsg(parsed.englishSummary);
        speakText(parsed.englishSummary);
        return;
      }

      if (parsed.intent === 'download_pdf') {
        if (savedBill) {
          downloadKhataBillPdf(savedBill, user.businessName);
        } else if (savedInvoice) {
          downloadEnglishInvoicePdf(savedInvoice, user.businessName);
        } else {
          const res = await apiFetch<{ entries: KhataEntry[] }>('/api/khata');
          if (res.entries[0]) downloadKhataBillPdf(res.entries[0], user.businessName);
        }
        setStatusMsg('Downloaded detailed PDF invoice.');
        speakText('Detailed bill PDF downloaded.');
        return;
      }

      if (parsed.intent === 'calculate' && parsed.data.calcResult !== undefined) {
        setPreview(parsed);
        speakText(`Total is ${parsed.data.calcResult}`);
        return;
      }

      if (parsed.intent === 'staff_learn' && parsed.data.answer) {
        setPreview(parsed);
        speakText(parsed.data.answer);
        return;
      }

      const res = await apiFetch<{
        executed: boolean;
        khataEntry?: KhataEntry;
        invoice?: FieldInvoice;
      }>('/api/voice/execute', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      if (res.khataEntry) setSavedBill(res.khataEntry);
      if (res.invoice) setSavedInvoice(res.invoice);
      setStatusMsg(`Done: ${parsed.englishSummary}`);
      speakText(`Done. ${parsed.englishSummary}`);
      setPreview(null);
      setTranscript('');
      window.dispatchEvent(new CustomEvent('vaani:data-updated'));
    },
    [navigate, savedBill, savedInvoice, setUiLang, speakText, user],
  );

  const runVoiceCommand = useCallback(
    async (inputText?: string, isHandsFree = false) => {
      const text = (inputText ?? transcript).trim();
      if (!text) return;
      setBusy(true);
      setStatusMsg(null);
      setSavedBill(null);
      setSavedInvoice(null);
      try {
        const parsed = await apiFetch<VoiceParseResult>('/api/voice/parse', {
          method: 'POST',
          body: JSON.stringify({ transcript: text, mode: 'workspace' }),
        });

        if (isHandsFree && autoExecute) {
          await executeResult(parsed);
        } else {
          setPreview(parsed);
          if (parsed.intent === 'calculate' && parsed.data.calcResult !== undefined) {
            speakText(`Total is ${parsed.data.calcResult}`);
          } else if (parsed.intent === 'staff_learn' && parsed.data.answer) {
            speakText(parsed.data.answer);
          }
        }
      } catch (err) {
        setStatusMsg((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [autoExecute, executeResult, speakText, transcript],
  );

  const triggerOrbListen = useCallback(() => {
    setOpen(true);
    if (listening) {
      stopListening();
    } else {
      startListening((t) => setTranscript(t), {
        onFinal: (finalText) => runVoiceCommand(finalText, true),
      });
    }
  }, [listening, runVoiceCommand, startListening, stopListening]);

  // Global Wispr-Flow-style hotkey: Alt+V or Ctrl+Shift+V
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.altKey && e.key.toLowerCase() === 'v') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'v')) {
        e.preventDefault();
        triggerOrbListen();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerOrbListen]);

  if (!user) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="w-[350px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${listening ? 'bg-red-500' : 'bg-emerald-500'}`} />
              <span className="text-sm font-extrabold text-slate-900">{t.voiceAssistant}</span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {voiceLang}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoExecute((p) => !p)}
                title="Auto-Execute hands-free without clicking Confirm"
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  autoExecute ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Zap className="h-3 w-3" /> {autoExecute ? 'Auto ON' : 'Manual'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (listening) stopListening();
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={triggerOrbListen}
              className={`shrink-0 rounded-xl px-3 py-2 text-white ${
                listening ? 'voice-pulse bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runVoiceCommand(undefined, true)}
              placeholder={t.tapToSpeak}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !transcript.trim()}
              onClick={() => runVoiceCommand(undefined, true)}
              className="rounded-xl bg-slate-900 px-3 py-2 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
            <Sparkles className="h-3 w-3 text-blue-600" />
            Shortcut: <strong>Alt+V</strong> • Say &ldquo;Khatabook kholo&rdquo;, &ldquo;2 Hide &amp; Seek&rdquo;, or &ldquo;PDF download karo&rdquo;
          </p>

          {preview && (
            <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs">
              <div className="font-bold text-blue-900">{preview.englishSummary}</div>
              {preview.data.calcResult !== undefined && (
                <div className="mt-1.5 text-base font-extrabold text-blue-700">
                  {preview.data.expression} = {preview.data.calcResult}
                </div>
              )}
              {preview.data.answer && <p className="mt-1.5 text-slate-700">{preview.data.answer}</p>}
              {preview.data.items && preview.data.items.length > 0 && (
                <ul className="mt-2 space-y-1 rounded-lg bg-white p-2">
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
                  onClick={() => executeResult(preview)}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t.confirmSave}
                </button>
              )}
            </div>
          )}

          {statusMsg && (
            <div className="mt-2.5 rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-700">
              {statusMsg}
            </div>
          )}

          {savedBill && (
            <button
              type="button"
              onClick={() => downloadKhataBillPdf(savedBill, user.businessName)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              <FileDown className="h-4 w-4" /> {t.downloadBillPdf} (₹{savedBill.totalAmount})
            </button>
          )}

          {savedInvoice && (
            <button
              type="button"
              onClick={() => downloadEnglishInvoicePdf(savedInvoice, user.businessName)}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
            >
              <FileDown className="h-4 w-4" /> Download Invoice #{savedInvoice.invoiceNumber}
            </button>
          )}
        </div>
      )}

      {/* Gol (Circular) Voice Assistant Button */}
      <button
        type="button"
        onClick={triggerOrbListen}
        title="Activate Hands-Free Voice Assistant (Alt+V)"
        className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-2xl transition hover:scale-105 ${
          listening ? 'voice-pulse bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
        }`}
      >
        {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
      </button>
    </div>
  );
}
