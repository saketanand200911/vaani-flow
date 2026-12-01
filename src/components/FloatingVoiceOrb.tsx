import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mic, MicOff, X, Send, CheckCircle2, FileDown, QrCode, Sparkles, ArrowRight, Zap, Trash2 } from 'lucide-react';
import UpiPaymentQr from './UpiPaymentQr';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import type { FieldInvoice, KhataEntry, VoiceParseResult } from '../../shared/types';
import { downloadEnglishInvoicePdf, downloadKhataBillPdf } from '../utils/pdfGenerator';
import { applyVoiceEditToPreview, recalculatePreviewTotals } from '../utils/voicePreviewEditor';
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
  const { user, voiceLang, uiLang, setUiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [autoExecute, setAutoExecute] = useState(false);
  const [alwaysOnMic, setAlwaysOnMic] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<VoiceParseResult | null>(null);
  const [publicSummary, setPublicSummary] = useState<{ summary: string; calc?: string } | null>(null);
  const [savedBill, setSavedBill] = useState<KhataEntry | null>(null);
  const [savedInvoice, setSavedInvoice] = useState<FieldInvoice | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showBillQr, setShowBillQr] = useState(false);
  const [orbPaymentChoice, setOrbPaymentChoice] = useState<'cash' | 'upi' | null>(null);
  const [invDraft, setInvDraft] = useState<{ name: string; qty: string; unit: string; sellPrice: string } | null>(null);

  const { listening, speaking, error: micError, startListening, stopListening, speakText } =
    useSpeechInput(voiceLang);

  const orbState: VoiceOrbState = listening
    ? 'listening'
    : busy
      ? 'processing'
      : speaking
        ? 'speaking'
        : 'idle';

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

      if (parsed.intent === 'inventory_add' && parsed.data.needsMoreInfo) {
        const item = parsed.data.inventoryItem;
        setInvDraft({
          name: item?.name || '',
          qty: String(item?.qty || 1),
          unit: item?.unit || 'pcs',
          sellPrice: item?.sellPrice ? String(item.sellPrice) : '',
        });
        setPreview(parsed);
        speakText(parsed.data.promptQuestion || parsed.englishSummary);
        return;
      }

      setBusy(true);
      try {
        const res = await apiFetch<{
          executed: boolean;
          khataEntry?: KhataEntry;
          invoice?: FieldInvoice;
          wholesalerOrder?: import('../../shared/types').WholesalerOrderList;
        }>('/api/voice/execute', {
          method: 'POST',
          body: JSON.stringify(parsed),
        });
        if (res.khataEntry) {
          if (res.khataEntry.type === 'udhaar') {
            setSavedBill(null);
            setStatusMsg(
              `Udhaar saved ✓ (₹${res.khataEntry.totalAmount} for ${res.khataEntry.customerName})`,
            );
          } else {
            setSavedBill(res.khataEntry);
            setOrbPaymentChoice(null);
            setShowBillQr(false);
            setStatusMsg(`Done: ${parsed.englishSummary}`);
          }
        } else {
          setStatusMsg(`Done: ${parsed.englishSummary}`);
        }
        if (res.invoice) setSavedInvoice(res.invoice);
        if (res.wholesalerOrder) {
          const { downloadWholesalerOrderPdf } = await import('../utils/pdfGenerator');
          downloadWholesalerOrderPdf(res.wholesalerOrder, user.businessName);
        }
        speakText(`Done. ${parsed.englishSummary}`);
        setPreview(null);
        setTranscript('');
        window.dispatchEvent(new CustomEvent('vaani:data-updated'));
      } catch (err) {
        setStatusMsg((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [navigate, savedBill, savedInvoice, setUiLang, speakText, user],
  );

  const runVoiceCommand = useCallback(
    async (inputText?: string, isHandsFree = false) => {
      const text = (inputText ?? transcript).trim();
      if (!text) return;

      if (user && preview) {
        const edit = applyVoiceEditToPreview(text, preview);
        if (edit) {
          if (edit.confirmNow) {
            await executeResult(preview);
            return;
          }
          setPreview(edit.updated);
          setStatusMsg(edit.message);
          speakText(edit.message);
          setTranscript('');
          return;
        }
      }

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
          body: JSON.stringify({
            transcript: text,
            mode: 'workspace',
            language: voiceLang,
            role: user.role,
            subCategory: user.subCategory,
          }),
        });

        if (
          (isHandsFree && autoExecute) ||
          parsed.intent === 'navigate' ||
          parsed.intent === 'set_language' ||
          parsed.intent === 'download_pdf'
        ) {
          await executeResult(parsed);
        } else {
          setPreview(parsed);
          if (parsed.intent === 'calculate' && parsed.data.calcResult !== undefined) {
            speakText(`Total is ${parsed.data.calcResult}`);
          } else if (parsed.intent === 'staff_learn' && parsed.data.answer) {
            speakText(parsed.data.answer);
          } else if (parsed.intent === 'inventory_add' && parsed.data.needsMoreInfo) {
            const item = parsed.data.inventoryItem;
            setInvDraft({
              name: item?.name || '',
              qty: String(item?.qty || 1),
              unit: item?.unit || 'pcs',
              sellPrice: item?.sellPrice ? String(item.sellPrice) : '',
            });
            speakText(parsed.data.promptQuestion || parsed.englishSummary);
          }
        }
      } catch (err) {
        setStatusMsg((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [autoExecute, executeResult, speakText, transcript, user],
  );

  const triggerOrbListen = useCallback(() => {
    setOpen(true);
    if (listening) {
      stopListening();
    } else {
      startListening((txt) => setTranscript(txt), {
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

  return (
    <div
      className={`fixed right-3 z-50 flex flex-col items-end gap-3 md:bottom-6 md:right-6 ${
        hasBottomNav ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))]'
      }`}
    >
      {open && (
        <div className="max-h-[75dvh] w-[340px] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-[#B7A394] bg-white p-4 shadow-[0_24px_48px_-16px_rgba(56,40,32,0.28)]">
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
              onClick={triggerOrbListen}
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
              onKeyDown={(e) => e.key === 'Enter' && runVoiceCommand(undefined, true)}
              placeholder={t.tapToSpeak}
              className="min-h-[40px] flex-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !transcript.trim()}
              onClick={() => runVoiceCommand(undefined, true)}
              className="min-h-[40px] rounded-xl bg-[#294B38] px-3 py-2 text-white hover:bg-[#203D2D] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 flex items-center gap-1 text-[11px] text-[#77736B]">
            <Sparkles className="h-3 w-3 text-[#668875]" />
            {user
              ? 'Alt+V • Speak hisab, bill, udhaar, or "Khatabook kholo".'
              : 'Try saying "450 into 12 plus 300" or "Show features".'}
          </p>

          {user && (
            <div className="mt-2 flex items-center justify-between rounded-xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 py-1.5 text-[11px]">
              <span className="font-semibold text-[#292820]">App Background Mic (Always Ready)</span>
              <button
                type="button"
                onClick={async () => {
                  const next = !alwaysOnMic;
                  if (next && navigator.mediaDevices?.getUserMedia) {
                    try {
                      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                      stream.getTracks().forEach((tr) => tr.stop());
                    } catch {
                      setStatusMsg('Allow microphone permission in browser settings.');
                      return;
                    }
                  }
                  setAlwaysOnMic(next);
                  if (next) triggerOrbListen();
                }}
                className={`rounded-lg px-2.5 py-0.5 font-bold transition ${
                  alwaysOnMic ? 'bg-[#294B38] text-white' : 'bg-white text-[#294B38] border border-[#B7A394]'
                }`}
              >
                {alwaysOnMic ? 'ON' : 'OFF'}
              </button>
            </div>
          )}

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
                <ul className="mt-2 space-y-1.5 rounded-lg border border-[#DFD4C7] bg-white p-2">
                  {preview.data.items.map((item, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="truncate font-medium text-[#292820]">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0.25}
                          step="any"
                          aria-label={`Quantity for ${item.name}`}
                          value={item.qty}
                          onChange={(e) => {
                            const q = Math.max(0.25, Number(e.target.value) || 1);
                            const unitRate = item.rate > 0 ? item.rate : item.qty > 0 ? item.amount / item.qty : 0;
                            const nextItems = (preview.data.items || []).map((it, idx2) =>
                              idx2 === i
                                ? { ...it, qty: q, rate: Math.round(unitRate * 100) / 100, amount: Math.round(unitRate * q * 100) / 100 }
                                : it,
                            );
                            setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                          }}
                          className="w-12 rounded border border-[#DFD4C7] bg-[#F5F1EA] px-1 py-0.5 text-[11px] font-semibold"
                        />
                        <input
                          type="number"
                          min={0}
                          step="any"
                          aria-label={`Amount for ${item.name}`}
                          value={item.amount || ''}
                          placeholder="₹"
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            const nextItems = (preview.data.items || []).map((it, idx2) =>
                              idx2 === i
                                ? { ...it, amount: val, rate: Math.round((val / (it.qty || 1)) * 100) / 100 }
                                : it,
                            );
                            setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                          }}
                          className={`w-16 rounded border px-1.5 py-0.5 text-[11px] font-bold text-[#294B38] ${
                            item.amount > 0 ? 'border-[#DFD4C7] bg-white' : 'border-amber-400 bg-amber-50'
                          }`}
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => {
                            const nextItems = (preview.data.items || []).filter((_, idx2) => idx2 !== i);
                            setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                          }}
                          className="rounded p-0.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {preview.intent === 'inventory_add' && preview.data.needsMoreInfo && invDraft && (
                <div className="mt-2.5 space-y-2 rounded-lg border border-[#DCE9DD] bg-white p-2.5">
                  <input
                    type="text"
                    placeholder="Product name (e.g. Maggi, Tata Salt)"
                    value={invDraft.name}
                    onChange={(e) => setInvDraft({ ...invDraft, name: e.target.value })}
                    className="w-full rounded-lg border border-[#DFD4C7] px-2.5 py-1.5 text-xs text-[#292820]"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      placeholder="Qty"
                      value={invDraft.qty}
                      onChange={(e) => setInvDraft({ ...invDraft, qty: e.target.value })}
                      className="rounded-lg border border-[#DFD4C7] px-2 py-1.5 text-xs text-[#292820]"
                    />
                    <select
                      value={invDraft.unit}
                      onChange={(e) => setInvDraft({ ...invDraft, unit: e.target.value })}
                      className="rounded-lg border border-[#DFD4C7] px-2 py-1.5 text-xs text-[#292820]"
                    >
                      <option value="pcs">pcs</option>
                      <option value="kg">kg</option>
                      <option value="gm">gm</option>
                      <option value="packet">packet</option>
                      <option value="litre">litre</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Price ₹"
                      value={invDraft.sellPrice}
                      onChange={(e) => setInvDraft({ ...invDraft, sellPrice: e.target.value })}
                      className="rounded-lg border border-[#DFD4C7] px-2 py-1.5 text-xs text-[#292820]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || !invDraft.name.trim()}
                    onClick={async () => {
                      const qtyNum = Number(invDraft.qty) || 1;
                      const priceNum = Number(invDraft.sellPrice) || 0;
                      const summary = `Adding ${qtyNum} ${invDraft.unit} of ${invDraft.name.trim()} at ₹${priceNum}`;
                      const completed: VoiceParseResult = {
                        ...preview,
                        englishSummary: summary,
                        data: {
                          inventoryItem: {
                            name: invDraft.name.trim(),
                            qty: qtyNum,
                            unit: invDraft.unit,
                            sellPrice: priceNum,
                          },
                        },
                      };
                      setInvDraft(null);
                      await executeResult(completed);
                    }}
                    className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-1.5 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Repeat &amp; Add Product
                  </button>
                </div>
              )}
              {preview.intent !== 'calculate' &&
                preview.intent !== 'staff_learn' &&
                !(preview.intent === 'inventory_add' && preview.data.needsMoreInfo) && (
                <button
                  type="button"
                  disabled={
                    busy ||
                    ((preview.intent === 'bill' || preview.intent === 'udhaar') &&
                      ((preview.data.totalAmount ?? 0) <= 0 ||
                        !preview.data.items ||
                        preview.data.items.length === 0 ||
                        preview.data.items.some((i) => i.amount <= 0)))
                  }
                  onClick={() => executeResult(preview)}
                  className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> {t.confirmSave}
                </button>
              )}
            </div>
          )}

          {micError && (
            <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700">
              {micError}
            </div>
          )}

          {statusMsg && (
            <div className="mt-2.5 rounded-xl border border-[#668875]/40 bg-[#F5F1EA] p-2.5 text-xs font-semibold text-[#294B38]">
              {statusMsg}
            </div>
          )}

          {savedBill && user && (
            <div className="mt-2 space-y-2">
              <div className="rounded-xl border border-[#DCE9DD] bg-[#F5F1EA] p-2.5">
                <div className="mb-1.5 text-[11px] font-bold text-[#294B38]">
                  Payment Method (₹{savedBill.totalAmount}):
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#B7A394] bg-white px-2.5 py-1 text-xs font-bold text-[#292820]">
                    <input
                      type="checkbox"
                      checked={orbPaymentChoice === 'cash'}
                      onChange={async (e) => {
                        if (!e.target.checked) {
                          setOrbPaymentChoice(null);
                          return;
                        }
                        setOrbPaymentChoice('cash');
                        setShowBillQr(false);
                        await apiFetch('/api/payments/confirm', {
                          method: 'POST',
                          body: JSON.stringify({ entryId: savedBill.id, method: 'cash' }),
                        });
                        setStatusMsg(`₹${savedBill.totalAmount} marked Paid via Cash ✓`);
                        window.dispatchEvent(new CustomEvent('vaani:data-updated'));
                      }}
                      className="h-3.5 w-3.5 accent-[#294B38]"
                    />
                    Cash
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#294B38] bg-white px-2.5 py-1 text-xs font-bold text-[#294B38]">
                    <input
                      type="checkbox"
                      checked={orbPaymentChoice === 'upi'}
                      onChange={(e) => {
                        if (!e.target.checked) {
                          setOrbPaymentChoice(null);
                          setShowBillQr(false);
                          return;
                        }
                        setOrbPaymentChoice('upi');
                        setShowBillQr(true);
                      }}
                      className="h-3.5 w-3.5 accent-[#294B38]"
                    />
                    UPI (QR)
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadKhataBillPdf(savedBill, user.businessName)}
                  className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#294B38] py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
                >
                  <FileDown className="h-4 w-4" /> {t.downloadBillPdf} (₹{savedBill.totalAmount})
                </button>
                <button
                  type="button"
                  onClick={() => setShowBillQr((prev) => !prev)}
                  className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#294B38] bg-[#DCE9DD] px-3 py-2 text-xs font-bold text-[#294B38] hover:bg-[#c8decb]"
                >
                  <QrCode className="h-4 w-4" /> UPI QR
                </button>
              </div>
              {showBillQr && (
                <UpiPaymentQr
                  user={user}
                  entryId={savedBill.id}
                  amount={savedBill.totalAmount}
                  customerName={savedBill.customerName}
                  onClose={() => setShowBillQr(false)}
                  onPaymentDetected={() => {
                    setStatusMsg(`₹${savedBill.totalAmount} UPI payment verified & marked Paid ✓`);
                  }}
                />
              )}
            </div>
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
        onClick={triggerOrbListen}
        ariaLabel="Activate Voice Assistant (Alt+V)"
      />
    </div>
  );
}
