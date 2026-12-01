import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, Send, CheckCircle2, X, Sparkles, Trash2 } from 'lucide-react';
import type { KhataEntry, SupportedLanguage, UserRole, VoiceParseResult, WholesalerOrderList } from '../../shared/types';
import UpiPaymentQr from './UpiPaymentQr';
import { downloadWholesalerOrderPdf } from '../utils/pdfGenerator';
import { applyVoiceEditToPreview, recalculatePreviewTotals } from '../utils/voicePreviewEditor';
import { getVoiceExamplesForTrade } from '../../shared/tradeConfig';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import { useAuth } from '../context/AuthContext';
import { UI_TEXT } from '../i18n/translations';
import VoiceSignatureOrb, { type VoiceOrbState } from './VoiceSignatureOrb';

interface Props {
  role: UserRole;
  language: SupportedLanguage;
  onExecuted: (result: VoiceParseResult, response: Record<string, unknown>) => void;
  showOrb?: boolean;
}

export default function VoiceCommandBar({
  role,
  language,
  onExecuted,
  showOrb = false,
}: Props) {
  const { user, uiLang, setUiLang } = useAuth();
  const navigate = useNavigate();
  const t = UI_TEXT[uiLang];
  const [transcript, setTranscript] = useState('');
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [preview, setPreview] = useState<VoiceParseResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savedBill, setSavedBill] = useState<KhataEntry | null>(null);
  const [paymentChoice, setPaymentChoice] = useState<'cash' | 'upi' | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);

  const { listening, speaking, startListening, stopListening, speakText, error } =
    useSpeechInput(language);
  const examples = getVoiceExamplesForTrade(role, user?.subCategory);

  const orbState: VoiceOrbState = listening
    ? 'listening'
    : parsing || executing
      ? 'processing'
      : speaking
        ? 'speaking'
        : 'idle';

  async function handleParse(inputText?: string, autoSave = false) {
    const text = (inputText ?? transcript).trim();
    if (!text) return;

    if (preview) {
      const edit = applyVoiceEditToPreview(text, preview);
      if (edit) {
        if (edit.confirmNow) {
          await handleConfirm();
          return;
        }
        setPreview(edit.updated);
        setStatusMsg(edit.message);
        speakText(edit.message);
        setTranscript('');
        return;
      }
    }

    setParsing(true);
    setStatusMsg(null);
    setSavedBill(null);
    try {
      const res = await apiFetch<VoiceParseResult>('/api/voice/parse', {
        method: 'POST',
        body: JSON.stringify({
          transcript: text,
          mode: 'workspace',
          language,
          role,
          subCategory: user?.subCategory,
        }),
      });
      if (res.intent === 'navigate' && res.data.route) {
        setStatusMsg(res.englishSummary);
        speakText(res.englishSummary);
        navigate(res.data.route);
        setPreview(null);
        setTranscript('');
        return;
      }
      if (res.intent === 'set_language' && res.data.uiLangCode) {
        setUiLang(res.data.uiLangCode);
        setStatusMsg(res.englishSummary);
        speakText(res.englishSummary);
        setPreview(null);
        setTranscript('');
        return;
      }
      if (res.intent === 'calculate' && res.data.calcResult !== undefined) {
        setPreview(res);
        speakText(`Total is ${res.data.calcResult}`);
        return;
      }
      if (res.intent === 'staff_learn' && res.data.answer) {
        setPreview(res);
        speakText(res.data.answer);
        return;
      }
      if (res.intent === 'inventory_add' && res.data.needsMoreInfo) {
        setPreview(res);
        speakText(res.data.promptQuestion || res.englishSummary);
        return;
      }
      if (autoSave && (res.intent === 'bill' || res.intent === 'udhaar' || res.intent === 'inventory_add' || res.intent === 'site_material' || res.intent === 'field_invoice')) {
        const execRes = await apiFetch<{ khataEntry?: KhataEntry } & Record<string, unknown>>('/api/voice/execute', {
          method: 'POST',
          body: JSON.stringify(res),
        });
        if (execRes.khataEntry) {
          setSavedBill(execRes.khataEntry);
          setPaymentChoice(null);
          setShowQrModal(false);
        }
        onExecuted(res, execRes);
        setStatusMsg(`Auto-Saved: ${res.englishSummary}`);
        speakText(`Saved. ${res.englishSummary}`);
        setPreview(null);
        setTranscript('');
        return;
      }
      setPreview(res);
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setParsing(false);
    }
  }

  async function handleConfirm() {
    if (!preview) return;
    setExecuting(true);
    try {
      const execRes = await apiFetch<
        { khataEntry?: KhataEntry; wholesalerOrder?: WholesalerOrderList } & Record<string, unknown>
      >('/api/voice/execute', {
        method: 'POST',
        body: JSON.stringify(preview),
      });
      if (execRes.khataEntry) {
        if (execRes.khataEntry.type === 'udhaar') {
          setSavedBill(null);
          setStatusMsg(
            `Udhaar saved in Khatabook ✓ (₹${execRes.khataEntry.totalAmount} for ${execRes.khataEntry.customerName})`,
          );
        } else {
          setSavedBill(execRes.khataEntry);
          setPaymentChoice(null);
          setShowQrModal(false);
          setStatusMsg(`Saved: ${preview.englishSummary}`);
        }
      } else {
        setStatusMsg(`Saved: ${preview.englishSummary}`);
      }
      if (execRes.wholesalerOrder && user) {
        downloadWholesalerOrderPdf(execRes.wholesalerOrder, user.businessName);
      }
      onExecuted(preview, execRes);
      setPreview(null);
      setTranscript('');
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setExecuting(false);
    }
  }

  function handleMicToggle() {
    if (listening) {
      stopListening();
    } else {
      startListening((spoken) => setTranscript(spoken), {
        onFinal: (finalText) => handleParse(finalText, true),
      });
    }
  }

  return (
    <div className="vf-card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {showOrb && (
          <div className="flex items-center gap-3.5">
            <VoiceSignatureOrb
              state={orbState}
              size="md"
              onClick={handleMicToggle}
              ariaLabel={listening ? 'Stop voice command' : 'Start voice command'}
            />
            <div className="sm:hidden">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#294B38]">
                <span className="h-2 w-2 rounded-full bg-[#668875]" />
                {orbState}
              </div>
              <div className="mt-0.5 text-xs text-[#77736B]">Language: {language}</div>
            </div>
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleMicToggle}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition active:scale-[0.98] ${
                listening
                  ? 'voice-pulse bg-[#203D2D]'
                  : 'bg-[#294B38] hover:bg-[#203D2D]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {listening ? 'Listening...' : `${t.speakBtn} (${language})`}
            </button>

            <div className="flex min-w-0 flex-1 gap-2">
              <input
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleParse()}
                placeholder={t.tapToSpeak}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#B7A394] bg-[#F5F1EA] px-3.5 py-2.5 text-sm text-[#292820] placeholder-[#77736B] focus:border-[#294B38] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={parsing || !transcript.trim()}
                onClick={() => handleParse()}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#203D2D] active:scale-[0.98] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                {parsing ? t.thinking : t.runBtn}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#77736B]">
              <Sparkles className="h-3 w-3 text-[#668875]" /> {t.trySaying}
            </span>
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setTranscript(ex);
                  handleParse(ex);
                }}
                className="inline-flex min-h-[36px] max-w-full items-center rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-3.5 py-1.5 text-left text-xs font-medium text-[#292820] transition hover:border-[#B7A394] hover:bg-[#EAE0D4]"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="mt-2.5 text-xs text-amber-800">{error}</p>}
      {statusMsg && (
        <p className="mt-2.5 rounded-xl border border-[#668875]/40 bg-[#F5F1EA] px-3 py-2 text-xs font-semibold text-[#294B38]">
          {statusMsg}
        </p>
      )}

      {preview && (
        <div className="mt-4 rounded-xl border border-[#B7A394] bg-[#F5F1EA] p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#294B38] px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                  {preview.intent.replace('_', ' ')}
                </span>
                <span className="text-xs font-semibold text-[#77736B]">
                  Engine: {preview.engine} {preview.model ? `(${preview.model})` : ''}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-[#292820]">{preview.englishSummary}</p>
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="rounded-lg p-1 text-[#77736B] hover:bg-white hover:text-[#292820]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {preview.data.calcResult !== undefined && (
            <div className="mt-2 rounded-lg border border-[#DFD4C7] bg-white p-3 text-lg font-extrabold text-[#294B38]">
              {preview.data.expression} = {preview.data.calcResult}
            </div>
          )}

          {preview.data.answer && (
            <div className="mt-2 rounded-lg border border-[#DFD4C7] bg-white p-3 text-sm text-[#292820]">
              {preview.data.answer}
            </div>
          )}

          {preview.data.items && preview.data.items.length > 0 && (
            <ul className="mt-2.5 space-y-1.5 rounded-lg border border-[#DFD4C7] bg-white p-3 text-xs text-[#292820]">
              {preview.data.items.map((item, idx) => (
                <li key={idx} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#292820]">{item.name}</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0.25}
                      step="any"
                      aria-label={`Quantity for ${item.name}`}
                      value={item.qty}
                      onChange={(e) => {
                        const q = Math.max(0.25, Number(e.target.value) || 1);
                        const unitRate = item.rate > 0 ? item.rate : item.qty > 0 ? item.amount / item.qty : 0;
                        const nextItems = (preview.data.items || []).map((it, i) =>
                          i === idx
                            ? { ...it, qty: q, rate: Math.round(unitRate * 100) / 100, amount: Math.round(unitRate * q * 100) / 100 }
                            : it,
                        );
                        setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                      }}
                      className="w-16 rounded-lg border border-[#DFD4C7] bg-[#F5F1EA] px-2 py-1 text-xs font-semibold text-[#292820]"
                    />
                    <span className="text-[11px] text-[#59554E]">{item.unit}</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`Amount for ${item.name}`}
                      value={item.amount || ''}
                      placeholder="₹"
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        const nextItems = (preview.data.items || []).map((it, i) =>
                          i === idx
                            ? { ...it, amount: val, rate: Math.round((val / (it.qty || 1)) * 100) / 100 }
                            : it,
                        );
                        setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                      }}
                      className={`w-20 rounded-lg border px-2 py-1 text-xs font-bold text-[#294B38] ${
                        item.amount > 0 ? 'border-[#DFD4C7] bg-white' : 'border-amber-400 bg-amber-50'
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => {
                        const nextItems = (preview.data.items || []).filter((_, i) => i !== idx);
                        setPreview(recalculatePreviewTotals({ ...preview, data: { ...preview.data, items: nextItems } }));
                      }}
                      className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {preview.intent !== 'calculate' && preview.intent !== 'staff_learn' && (
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={
                  executing ||
                  ((preview.intent === 'bill' || preview.intent === 'udhaar') &&
                    ((preview.data.totalAmount ?? 0) <= 0 ||
                      !preview.data.items ||
                      preview.data.items.length === 0 ||
                      preview.data.items.some((i) => i.amount <= 0)))
                }
                onClick={handleConfirm}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {executing ? 'Saving...' : t.confirmSave}
              </button>
            </div>
          )}
        </div>
      )}

      {savedBill && user && (
        <div className="mt-4 rounded-2xl border border-[#294B38]/30 bg-[#DCE9DD]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#294B38]">
                Bill Saved · ₹{savedBill.totalAmount} ({savedBill.customerName || 'Customer'})
              </div>
              <div className="mt-0.5 text-xs text-[#292820]">Select payment method:</div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#B7A394] bg-white px-3.5 py-2 text-xs font-bold text-[#292820]">
                <input
                  type="checkbox"
                  checked={paymentChoice === 'cash'}
                  onChange={async (e) => {
                    if (!e.target.checked) {
                      setPaymentChoice(null);
                      return;
                    }
                    setPaymentChoice('cash');
                    setShowQrModal(false);
                    await apiFetch('/api/payments/confirm', {
                      method: 'POST',
                      body: JSON.stringify({ entryId: savedBill.id, method: 'cash' }),
                    });
                    setStatusMsg(`₹${savedBill.totalAmount} marked Paid via Cash ✓`);
                    window.dispatchEvent(new CustomEvent('vaani:data-updated'));
                  }}
                  className="h-4 w-4 accent-[#294B38]"
                />
                Cash
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#294B38] bg-white px-3.5 py-2 text-xs font-bold text-[#294B38]">
                <input
                  type="checkbox"
                  checked={paymentChoice === 'upi'}
                  onChange={(e) => {
                    if (!e.target.checked) {
                      setPaymentChoice(null);
                      setShowQrModal(false);
                      return;
                    }
                    setPaymentChoice('upi');
                    setShowQrModal(true);
                  }}
                  className="h-4 w-4 accent-[#294B38]"
                />
                UPI (Auto QR)
              </label>
            </div>
          </div>
        </div>
      )}

      {showQrModal && savedBill && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm">
            <UpiPaymentQr
              user={user}
              entryId={savedBill.id}
              amount={savedBill.totalAmount}
              customerName={savedBill.customerName}
              onClose={() => setShowQrModal(false)}
              onPaymentDetected={() => {
                setStatusMsg(`₹${savedBill.totalAmount} UPI payment verified & marked Paid ✓`);
                onExecuted(
                  {
                    intent: savedBill.type === 'udhaar' ? 'udhaar' : 'bill',
                    engine: 'fallback',
                    transcript: '',
                    englishSummary: savedBill.description,
                    confidence: 1,
                    data: {},
                  },
                  { khataEntry: savedBill },
                );
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
