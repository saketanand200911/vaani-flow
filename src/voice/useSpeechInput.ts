import { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '../../shared/types';
import { useAuth } from '../context/AuthContext';

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  Hinglish: 'en-IN',
  Hindi: 'hi-IN',
  English: 'en-IN',
  Marathi: 'mr-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Bengali: 'bn-IN',
  Gujarati: 'gu-IN',
  Punjabi: 'pa-IN',
  Kannada: 'kn-IN',
};

interface SpeechResultItem {
  isFinal?: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<SpeechResultItem> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useSpeechInput(overrideLanguage?: SupportedLanguage) {
  const { voiceLang } = useAuth();
  const language = overrideLanguage ?? voiceLang;
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestTranscriptRef = useRef('');
  const finalDispatchedRef = useRef(false);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
      : null;

  const supported = Boolean(SpeechRecognitionCtor);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  function startListening(
    onTranscript: (text: string) => void,
    options?: { onFinal?: (finalText: string) => void; continuous?: boolean },
  ) {
    setError(null);
    if (!SpeechRecognitionCtor) {
      setError('Live mic works in Chrome on Android or Safari on iOS. You can type or use quick chips anytime.');
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }

    if (recRef.current) {
      try {
        recRef.current.onresult = null;
        recRef.current.onerror = null;
        recRef.current.onend = null;
        recRef.current.stop();
      } catch {
        // ignore previous instance
      }
      recRef.current = null;
    }

    latestTranscriptRef.current = '';
    finalDispatchedRef.current = false;

    try {
      const rec = new (SpeechRecognitionCtor as new () => SpeechRecognitionInstance)();
      rec.lang = LOCALE_MAP[language] || 'en-IN';
      rec.interimResults = true;
      rec.continuous = Boolean(options?.continuous);

      rec.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) hasFinal = true;
        }
        const trimmed = combined.trim();
        latestTranscriptRef.current = trimmed;
        onTranscript(trimmed);

        if (hasFinal && trimmed && options?.onFinal && !options.continuous && !finalDispatchedRef.current) {
          finalDispatchedRef.current = true;
          options.onFinal(trimmed);
        }
      };

      rec.onerror = (e) => {
        if (e.error === 'aborted') {
          setListening(false);
          return;
        }
        if (e.error === 'network') {
          setError('Speech service blocked or offline (Brave blocks browser speech servers). Use Chrome/Edge or type below.');
        } else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setError('Microphone permission denied. Allow mic access in browser site settings.');
        } else if (e.error === 'no-speech') {
          setError('No speech detected. Tap mic and speak clearly.');
        } else if (e.error === 'audio-capture') {
          setError('No working microphone found. Check system mic settings.');
        } else {
          setError(`Mic error: ${e.error}`);
        }
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
        const finalTxt = latestTranscriptRef.current.trim();
        if (finalTxt && options?.onFinal && !finalDispatchedRef.current) {
          finalDispatchedRef.current = true;
          options.onFinal(finalTxt);
        }
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setError('Could not start microphone.');
      setListening(false);
    }
  }

  function stopListening() {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    } finally {
      setListening(false);
    }
  }

  function selectNaturalVoice(targetLang: string): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const langLower = targetLang.toLowerCase();
    const langPrefix = langLower.split('-')[0];

    // 1. Always match the user's selected language first!
    const exactOnline = voices.find((v) => v.lang.toLowerCase() === langLower && !v.localService);
    if (exactOnline) return exactOnline;
    const exactAny = voices.find((v) => v.lang.toLowerCase() === langLower);
    if (exactAny) return exactAny;
    const prefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (prefixMatch) return prefixMatch;

    // 2. Fallback to natural Indian/English voices only if exact language isn't installed
    const preferredNames = ['Rishi', 'Veena', 'Lekha', 'Google हिन्दी', 'Microsoft Neerja', 'Daniel'];
    for (const name of preferredNames) {
      const match = voices.find((v) => v.name.includes(name));
      if (match) return match;
    }

    return voices.find((v) => v.lang.toLowerCase() === 'en-in') || voices[0];
  }

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const targetLang = LOCALE_MAP[language] || 'en-IN';
    const utterance = new SpeechSynthesisUtterance(text);
    const chosenVoice = selectNaturalVoice(targetLang);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang || targetLang;
    } else {
      utterance.lang = targetLang;
    }
    utterance.pitch = 0.96;
    utterance.rate = 0.98;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  return {
    supported,
    listening,
    speaking,
    error,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
