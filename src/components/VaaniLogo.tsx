import { useId } from 'react';

export default function VaaniLogo({ size = 36 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `vfSageBg-${uid}`;
  const waveId = `vfSageWave-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="VaaniFlow logo"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#294B38" />
          <stop offset="65%" stopColor="#3F6B52" />
          <stop offset="100%" stopColor="#668875" />
        </linearGradient>
        <linearGradient id={waveId} x1="16" y1="18" x2="48" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F1EA" />
          <stop offset="100%" stopColor="#DCE9DD" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} stroke="#B7A394" strokeOpacity="0.4" strokeWidth="1.5" />
      <path
        d="M18 22L28.5 43C29.6 45.2 32.4 45.2 33.5 43L44 22"
        stroke={`url(#${waveId})`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M31 18.5V30.5" stroke="#DCE9DD" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M13 28V35" stroke="#A7C4AE" strokeWidth="3.2" strokeLinecap="round" opacity="0.9" />
      <path d="M51 28V35" stroke="#A7C4AE" strokeWidth="3.2" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}
