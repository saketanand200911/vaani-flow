import VaaniLogo from './VaaniLogo';

export default function TruckLoader({ label = 'Loading VaaniFlow...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
      <div className="relative h-16 w-48 overflow-hidden rounded-2xl border border-[#DFD4C7] bg-[#F5F1EA] px-3 pt-2 shadow-inner">
        {/* Moving delivery truck */}
        <div className="vf-truck-drive inline-flex items-end">
          <svg
            width="64"
            height="36"
            viewBox="0 0 64 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Cargo box */}
            <rect x="4" y="6" width="34" height="20" rx="4" fill="#294B38" />
            <text x="11" y="19" fill="#DCE9DD" fontSize="8" fontWeight="bold" fontFamily="sans-serif">
              VF
            </text>
            {/* Cab */}
            <path d="M38 12H51L57 18V26H38V12Z" fill="#382820" />
            <path d="M41 14H49.5L53.5 18.5H41V14Z" fill="#DCE9DD" />
            {/* Headlight */}
            <circle cx="57" cy="22" r="2" fill="#FBBF24" />
            {/* Wheels */}
            <g className="vf-wheel-spin" style={{ transformOrigin: '16px 28px' }}>
              <circle cx="16" cy="28" r="5" fill="#292820" />
              <circle cx="16" cy="28" r="2" fill="#EAE0D4" />
            </g>
            <g className="vf-wheel-spin" style={{ transformOrigin: '48px 28px' }}>
              <circle cx="48" cy="28" r="5" fill="#292820" />
              <circle cx="48" cy="28" r="2" fill="#EAE0D4" />
            </g>
          </svg>
        </div>
        {/* Scrolling dashed road */}
        <div className="vf-road-scroll mt-1 h-1 w-[200%] border-t-2 border-dashed border-[#B7A394]" />
      </div>
      <div className="text-xs font-bold tracking-wide text-[#294B38]">{label}</div>
    </div>
  );
}

export function AppSplashOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <div
      aria-label="VaaniFlow opening animation"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F5F1EA] transition-opacity duration-500"
    >
      <div className="relative flex items-center justify-center">
        <div className="vf-splash-ring absolute h-28 w-28 rounded-full border-2 border-[#668875]/40" />
        <div className="vf-splash-ring-delay absolute h-36 w-36 rounded-full border border-[#294B38]/25" />
        <div className="vf-splash-logo rounded-3xl bg-[#294B38] p-4 shadow-2xl">
          <VaaniLogo size={56} />
        </div>
      </div>
      <div className="mt-5 text-2xl font-extrabold tracking-tight text-[#292820]">VaaniFlow</div>
      <div className="mt-1 text-xs font-semibold text-[#668875]">
        Voice-First Business OS • Offline Ready
      </div>
    </div>
  );
}
