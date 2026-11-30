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
  const { voiceLang, voiceName } = useAuth();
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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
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

  function selectNaturalVoice(targetLang: string, textToSpeak = ''): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    if (voiceName && voiceName !== 'auto') {
      const manual = voices.find((v) => v.name === voiceName);
      if (manual) return manual;
    }

    const langLower = targetLang.toLowerCase();
    const langPrefix = langLower.split('-')[0];
    const indianVoiceNames = [
      'Google हिन्दी',
      'Rishi',
      'Veena',
      'Isha',
      'Sangeeta',
      'Aman',
      'Tara',
      'Lekha',
      'Kiyara',
      'Neel',
      'Microsoft Neerja',
      'Microsoft Prabhat',
      'Microsoft Heera',
      'Microsoft Ravi',
      'Microsoft Swara',
      'Microsoft Madhur',
    ];

    const findIndianNamed = (pool: SpeechSynthesisVoice[]) => {
      for (const name of indianVoiceNames) {
        const match = pool.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
        if (match) return match;
      }
      return null;
    };

    // For Hinglish: Google हिन्दी / hi-IN pronounces Indian words & numbers most naturally,
    // followed by en-IN Indian voices (Rishi, Veena, Isha, Neerja, etc.).
    if (language === 'Hinglish') {
      const hasHindiOrDevanagari =
        /[\u0900-\u097F]|\b(rupaye|udhaar|khata|mein|daal|karo|kitne|hai|nahi|kilo|packet|saaman|becha|stock)\b/i.test(
          textToSpeak,
        );
      const hiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
      const enInVoices = voices.filter((v) => v.lang.toLowerCase() === 'en-in');

      if (hasHindiOrDevanagari && hiVoices.length) {
        return (
          hiVoices.find((v) => !v.localService) ||
          findIndianNamed(hiVoices) ||
          hiVoices[0]
        );
      }
      if (enInVoices.length) {
        return (
          findIndianNamed(enInVoices) ||
          enInVoices.find((v) => !v.localService) ||
          enInVoices[0]
        );
      }
      if (hiVoices.length) {
        return hiVoices.find((v) => !v.localService) || findIndianNamed(hiVoices) || hiVoices[0];
      }
    }

    // 1. Exact locale match (e.g., en-IN, hi-IN, mr-IN, ta-IN), preferring Indian-named & online voices
    const exactPool = voices.filter((v) => v.lang.toLowerCase() === langLower);
    if (exactPool.length) {
      return (
        findIndianNamed(exactPool) ||
        exactPool.find((v) => !v.localService) ||
        exactPool[0]
      );
    }

    // 2. For English, avoid jumping straight to en-US if any Indian (-IN) voice is available
    if (langPrefix === 'en') {
      const anyIndian = findIndianNamed(voices) || voices.find((v) => v.lang.toLowerCase().endsWith('-in'));
      if (anyIndian) return anyIndian;
      const enGb = voices.find((v) => v.lang.toLowerCase() === 'en-gb');
      if (enGb) return enGb;
    }

    // 3. Language prefix match (hi, mr, ta, te, bn, gu, pa, kn, en)
    const prefixPool = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (prefixPool.length) {
      return (
        findIndianNamed(prefixPool) ||
        prefixPool.find((v) => !v.localService) ||
        prefixPool[0]
      );
    }

    // 4. Final fallback: any Indian voice on the system
    return (
      findIndianNamed(voices) ||
      voices.find((v) => v.lang.toLowerCase().endsWith('-in')) ||
      voices[0]
    );
  }

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const targetLang = LOCALE_MAP[language] || 'en-IN';
    const utterance = new SpeechSynthesisUtterance(text);
    const chosenVoice = selectNaturalVoice(targetLang, text);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang || targetLang;
    } else {
      utterance.lang = targetLang;
    }
    utterance.pitch = 1.0;
    utterance.rate = 0.96;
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
