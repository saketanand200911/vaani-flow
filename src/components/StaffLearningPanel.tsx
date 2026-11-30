import { useState } from 'react';
import { GraduationCap, Mic, MicOff, Volume2, Plus, Send } from 'lucide-react';
import type { StaffSop, SupportedLanguage, VoiceParseResult } from '../../shared/types';
import { apiFetch } from '../api/client';
import { useSpeechInput } from '../voice/useSpeechInput';
import { VoiceInput, VoiceTextarea } from './VoiceInput';
import { useAuth } from '../context/AuthContext';
import { UI_TEXT } from '../i18n/translations';

interface Props {
  language: SupportedLanguage;
  sops: StaffSop[];
  onRefresh: () => void;
}

export default function StaffLearningPanel({ language, sops, onRefresh }: Props) {
  const { user, uiLang } = useAuth();
  const t = UI_TEXT[uiLang];
  const isStaff = user?.staffType === 'staff';
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('SOP / Training');
  const [content, setContent] = useState('');

  const { listening, startListening, stopListening, speakText } = useSpeechInput(language);

  async function askCoach(q?: string) {
    const query = (q ?? question).trim();
    if (!query) return;
    setBusy(true);
    try {
      const res = await apiFetch<VoiceParseResult>('/api/voice/parse', {
        method: 'POST',
        body: JSON.stringify({ transcript: query, mode: 'staff_learn', language }),
      });
      const reply = res.data.answer || res.englishSummary;
      setAnswer(reply);
      speakText(reply);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSop(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    await apiFetch('/api/sops', {
      method: 'POST',
      body: JSON.stringify({ title, category, content }),
    });
    setTitle('');
    setContent('');
    onRefresh();
  }

  return (
    <div className="vf-card p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#292820]">
          <GraduationCap className="h-5 w-5 text-[#294B38]" /> {t.staffTitle}
        </h3>
        <span className="rounded-full border border-[#DFD4C7] bg-[#F5F1EA] px-2.5 py-0.5 text-xs font-semibold text-[#294B38]">
          For New Staff &amp; Workers
        </span>
      </div>

      <div className={`grid gap-6 ${isStaff ? '' : 'lg:grid-cols-2'}`}>
        <div className="rounded-2xl border border-[#B7A394] bg-[#F5F1EA] p-4">
          <p className="mb-2 text-xs font-semibold text-[#294B38]">
            New staff? Ask any question about rates, safety, or how to log work:
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                listening
                  ? stopListening()
                  : startListening((t) => setQuestion(t), {
                      onFinal: (finalText) => askCoach(finalText),
                    })
              }
              className={`rounded-xl px-3 py-2 text-white ${
                listening ? 'voice-pulse bg-[#203D2D]' : 'bg-[#294B38] hover:bg-[#203D2D]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && askCoach()}
              placeholder={t.askCoachPlaceholder}
              className="flex-1 rounded-xl border border-[#B7A394] bg-white px-3 py-2 text-xs text-[#292820] focus:border-[#294B38] focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !question.trim()}
              onClick={() => askCoach()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#294B38] px-3 py-2 text-xs font-semibold text-white hover:bg-[#203D2D] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {t.askBtn}
            </button>
          </div>

          {answer && (
            <div className="mt-3 rounded-xl border border-[#B7A394] bg-white p-3 text-xs text-[#292820] shadow-sm">
              <div className="mb-1 flex items-center justify-between font-bold text-[#294B38]">
                <span>Voice Coach Guidance</span>
                <button
                  type="button"
                  onClick={() => speakText(answer)}
                  className="inline-flex items-center gap-1 text-[11px] hover:underline"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Replay
                </button>
              </div>
              <p>{answer}</p>
            </div>
          )}

          <div className="mt-4 space-y-2">
            <div className="text-xs font-bold text-[#292820]">Saved SOPs &amp; Trade Guides ({sops.length})</div>
            {sops.map((s) => (
              <div key={s.id} className="rounded-lg border border-[#DFD4C7] bg-white p-2.5 text-xs">
                <div className="font-bold text-[#292820]">{s.title}</div>
                <div className="mt-0.5 text-[#77736B]">{s.content}</div>
              </div>
            ))}
          </div>
        </div>

        {!isStaff && (
          <form onSubmit={handleAddSop} className="space-y-3 rounded-2xl border border-[#B7A394] bg-[#F5F1EA] p-4">
            <div className="text-xs font-bold text-[#292820]">{t.addSopTitle}</div>
            <VoiceInput
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onVoiceValue={(v) => setTitle(v)}
              placeholder="Title (e.g., Standard AC Service Rates)"
              className="bg-white py-2 text-xs"
            />
            <VoiceInput
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              onVoiceValue={(v) => setCategory(v)}
              placeholder="Category"
              className="bg-white py-2 text-xs"
            />
            <VoiceTextarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onVoiceValue={(v) => setContent(v)}
              placeholder="Speak or type step-by-step instructions, rates, or safety checklist..."
              className="bg-white py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#294B38] px-4 py-2 text-xs font-bold text-white hover:bg-[#203D2D]"
            >
              <Plus className="h-3.5 w-3.5" /> {t.saveSopBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
