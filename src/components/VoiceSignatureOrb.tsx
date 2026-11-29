export type VoiceOrbState = 'idle' | 'listening' | 'processing' | 'speaking';

interface VoiceSignatureOrbProps {
  state: VoiceOrbState;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  ariaLabel?: string;
}

const WAVE_BARS = [
  { idle: 'h-3', active: 'h-4', delay: '0ms' },
  { idle: 'h-4', active: 'h-7', delay: '120ms' },
  { idle: 'h-6', active: 'h-9', delay: '240ms' },
  { idle: 'h-4', active: 'h-7', delay: '360ms' },
  { idle: 'h-3', active: 'h-4', delay: '480ms' },
];

const SIZE_CLASSES = {
  sm: {
    wrap: 'h-14 w-14',
    sphere: 'h-12 w-12',
    barScale: 'scale-75',
  },
  md: {
    wrap: 'h-20 w-20 sm:h-24 sm:w-24',
    sphere: 'h-16 w-16 sm:h-20 sm:w-20',
    barScale: 'scale-90',
  },
  lg: {
    wrap: 'h-28 w-28 sm:h-32 sm:w-32',
    sphere: 'h-24 w-24 sm:h-28 sm:w-28',
    barScale: 'scale-100',
  },
};

/**
 * Signature translucent glass voice orb with sage-green studio lighting and
 * explicit visual states: idle, listening, processing, and speaking.
 */
export default function VoiceSignatureOrb({
  state,
  size = 'md',
  onClick,
  ariaLabel = 'Toggle voice assistant',
}: VoiceSignatureOrbProps) {
  const dims = SIZE_CLASSES[size];
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isSpeaking = state === 'speaking';
  const isActive = isListening || isProcessing || isSpeaking;

  const sphereBackground = isListening
    ? 'radial-gradient(circle at 30% 26%, #FFFDF8 0%, #DCE9DD 34%, #668875 68%, #294B38 100%)'
    : isProcessing
      ? 'radial-gradient(circle at 30% 26%, #FFFDF8 0%, #EAE0D4 30%, #7D9C8A 66%, #294B38 100%)'
      : isSpeaking
        ? 'radial-gradient(circle at 30% 26%, #FFFDF8 0%, #CFE4D2 30%, #4E7660 66%, #294B38 100%)'
        : 'radial-gradient(circle at 30% 26%, #FFFDF8 0%, #EAE0D4 34%, #A5BEAC 70%, #668875 100%)';

  const content = (
    <>
      {/* Soft sage ambient glow */}
      <span
        aria-hidden="true"
        className={`orb-halo-idle pointer-events-none absolute -inset-3 rounded-full blur-xl transition-all duration-500 ${
          isListening
            ? 'bg-[#668875]/45'
            : isSpeaking
              ? 'bg-[#294B38]/35'
              : isProcessing
                ? 'bg-[#DCE9DD]/90'
                : 'bg-[#DCE9DD]/75'
        }`}
      />

      {/* Concentric listening / speaking pulse rings */}
      {(isListening || isSpeaking) && (
        <>
          <span
            aria-hidden="true"
            className="orb-listen-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#668875]/60"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: '0.55s' }}
            className="orb-listen-ring pointer-events-none absolute inset-0 rounded-full border border-[#294B38]/40"
          />
        </>
      )}

      {/* Rotating orbital particle ring while processing */}
      {isProcessing && (
        <span
          aria-hidden="true"
          className="orb-process-spin pointer-events-none absolute -inset-1.5 rounded-full border border-dashed border-[#294B38]/65"
        >
          <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#294B38]" />
          <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#668875]" />
        </span>
      )}

      {/* Subtle glass orbit */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-0.5 rounded-full border transition-colors duration-300 ${
          isActive
            ? 'border-[#294B38]/35'
            : 'border-[#668875]/25'
        }`}
      />

      {/* Translucent 3D Glass Core */}
      <span
        style={{ background: sphereBackground }}
        className={`orb-breathe relative flex ${dims.sphere} items-center justify-center overflow-hidden rounded-full border border-[#EAE0D4] shadow-[0_18px_38px_-12px_rgba(56,40,32,0.34),inset_0_3px_10px_rgba(255,253,248,0.88),inset_0_-8px_16px_rgba(41,75,56,0.22)] transition-transform duration-300`}
      >
        {/* Top-left translucent glass highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-2 h-1/4 w-2/5 -rotate-12 rounded-full bg-white/75 blur-[1.5px]"
        />

        {/* Animated Sound Wave */}
        <span className={`relative z-10 flex items-center gap-1 ${dims.barScale}`} aria-hidden="true">
          {WAVE_BARS.map((bar, idx) => (
            <span
              key={idx}
              style={{ animationDelay: bar.delay }}
              className={`w-1 rounded-full transition-all duration-200 ${
                isListening || isSpeaking ? bar.active : bar.idle
              } ${
                isListening || isSpeaking
                  ? 'orb-wave-bar bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]'
                  : isProcessing
                    ? 'orb-wave-bar bg-[#294B38]/85'
                    : 'bg-[#294B38]/75'
              }`}
            />
          ))}
        </span>
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        aria-pressed={isListening}
        className={`group relative flex ${dims.wrap} shrink-0 items-center justify-center rounded-full transition-transform hover:scale-[1.03] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#668875] focus-visible:ring-offset-2`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`relative flex ${dims.wrap} shrink-0 items-center justify-center rounded-full`}
    >
      {content}
    </div>
  );
}
