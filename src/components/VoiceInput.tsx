import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useSpeechInput } from '../voice/useSpeechInput';

interface VoiceInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onVoiceValue: (val: string) => void;
  leftIcon?: React.ReactNode;
}

export function VoiceInput({
  onVoiceValue,
  leftIcon,
  className = '',
  ...props
}: VoiceInputProps) {
  const { listening, error, startListening, stopListening } = useSpeechInput();

  return (
    <div>
      <div className="relative flex items-center">
        {leftIcon && <div className="pointer-events-none absolute left-3 text-[#777F77]">{leftIcon}</div>}
        <input
          {...props}
          className={`w-full rounded-xl border border-[#DCE9DD] bg-white py-2.5 pr-10 text-sm text-[#202820] placeholder-[#777F77]/70 focus:border-[#668875] focus:outline-none ${
            leftIcon ? 'pl-9' : 'pl-3.5'
          } ${className}`}
        />
        <button
          type="button"
          title={listening ? 'Stop listening' : 'Speak to fill'}
          onClick={() => (listening ? stopListening() : startListening((t) => onVoiceValue(t)))}
          className={`absolute right-2 rounded-lg p-1.5 transition ${
            listening
              ? 'voice-pulse bg-[#294B38] text-white'
              : 'text-[#777F77] hover:bg-[#F4F7F2] hover:text-[#294B38]'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-amber-800">{error}</p>}
    </div>
  );
}

interface VoiceTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  onVoiceValue: (val: string) => void;
}

export function VoiceTextarea({
  onVoiceValue,
  className = '',
  ...props
}: VoiceTextareaProps) {
  const { listening, error, startListening, stopListening } = useSpeechInput();

  return (
    <div>
      <div className="relative">
        <textarea
          {...props}
          className={`w-full rounded-xl border border-[#DCE9DD] bg-white px-3.5 py-2.5 pr-10 text-sm text-[#202820] placeholder-[#777F77]/70 focus:border-[#668875] focus:outline-none ${className}`}
        />
        <button
          type="button"
          title={listening ? 'Stop listening' : 'Speak to fill'}
          onClick={() => (listening ? stopListening() : startListening((t) => onVoiceValue(t)))}
          className={`absolute right-2 top-2 rounded-lg p-1.5 transition ${
            listening
              ? 'voice-pulse bg-[#294B38] text-white'
              : 'text-[#777F77] hover:bg-[#F4F7F2] hover:text-[#294B38]'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
      </div>
      {error && <p className="mt-1 text-[11px] text-amber-800">{error}</p>}
    </div>
  );
}
