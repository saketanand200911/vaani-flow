import { useState } from 'react';
import { Mic, MicOff, Send, CheckCircle2, X, Sparkles } from 'lucide-react';
import type { SupportedLanguage, UserRole, VoiceParseResult } from '../../shared/types';
import { TRADE_PRESETS } from '../../shared/tradeConfig';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import { useAuth } from '../context/AuthContext';
import { UI_TEXT } from '../i18n/translations';

interface Props {
  role: UserRole;
  language: SupportedLanguage;
  onExecuted: (result: VoiceParseResult, response: Record<string, unknown>) => void;
}

export default function VoiceCommandBar({ role, language, onExecuted }: Props) {
  const { uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const [transcript, setTranscript] = useState('');
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [preview, setPreview] = useState<VoiceParseResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { listening, startListening, stopListening, speakText, error } = useSpeechInput(language);
  const examples = TRADE_PRESETS[role].voiceExamples;

  async function handleParse(inputText?: string, autoSave = false) {
    const text = (inputText ?? transcript).trim();
    if (!text) return;
    setParsing(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch<VoiceParseResult>('/api/voice/parse', {
        method: 'POST',
        body: JSON.stringify({ transcript: text, mode: 'workspace' }),
      });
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
      if (autoSave && (res.intent === 'bill' || res.intent === 'udhaar' || res.intent === 'inventory_add' || res.intent === 'site_material' || res.intent === 'field_invoice')) {
        const execRes = await apiFetch<Record<string, unknown>>('/api/voice/execute', {
          method: 'POST',
          body: JSON.stringify(res),
        });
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
      const execRes = await apiFetch<Record<string, unknown>>('/api/voice/execute', {
        method: 'POST',
        body: JSON.stringify(preview),
      });
      onExecuted(preview, execRes);
      setStatusMsg(`Saved: ${preview.englishSummary}`);
      setPreview(null);
      setTranscript('');
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setExecuting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() =>
            listening
              ? stopListening()
              : startListening((t) => setTranscript(t), {
                  onFinal: (finalText) => handleParse(finalText, true),
                })
          }
          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition ${
            listening ? 'voice-pulse bg-red-600' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {listening ? 'Listening...' : `${t.speakBtn} (${language})`}
        </button>

        <div className="flex flex-1 gap-2">
          <input
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleParse()}
            placeholder={t.tapToSpeak}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={parsing || !transcript.trim()}
            onClick={() => handleParse()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {parsing ? t.thinking : t.runBtn}
          </button>
        </div>
      </div>

      {/* Try saying chips */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
          <Sparkles className="h-3 w-3 text-blue-600" /> {t.trySaying}
        </span>
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setTranscript(ex);
              handleParse(ex);
            }}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50"
          >
            {ex}
          </button>
        ))}
      </div>

      {error && <p className="mt-2 text-xs text-amber-700">{error}</p>}
      {statusMsg && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          {statusMsg}
        </p>
      )}

      {/* Confirmation Preview Card */}
      {preview && (
        <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                  {preview.intent.replace('_', ' ')}
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  Engine: {preview.engine} {preview.model ? `(${preview.model})` : ''}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-slate-900">{preview.englishSummary}</p>
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {preview.data.calcResult !== undefined && (
            <div className="mt-2 rounded-lg bg-white p-3 text-lg font-extrabold text-blue-700">
              {preview.data.expression} = {preview.data.calcResult}
            </div>
          )}

          {preview.data.answer && (
            <div className="mt-2 rounded-lg bg-white p-3 text-sm text-slate-800">
              {preview.data.answer}
            </div>
          )}

          {preview.data.items && preview.data.items.length > 0 && (
            <ul className="mt-2.5 space-y-1 rounded-lg bg-white p-3 text-xs text-slate-700">
              {preview.data.items.map((item, idx) => (
                <li key={idx} className="flex justify-between">
                  <span>
                    {item.name} ({item.qty} {item.unit})
                  </span>
                  {item.amount > 0 && <span className="font-bold">₹{item.amount}</span>}
                </li>
              ))}
            </ul>
          )}

          {preview.intent !== 'calculate' && preview.intent !== 'staff_learn' && (
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={executing}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {executing ? 'Saving...' : t.confirmSave}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
