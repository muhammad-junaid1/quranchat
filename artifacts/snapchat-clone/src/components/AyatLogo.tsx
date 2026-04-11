export default function AyatLogo({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
    >
      <defs>
        <linearGradient id="logoBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0c1f14" />
          <stop offset="100%" stopColor="#0f2a1a" />
        </linearGradient>
        <linearGradient id="logoGold" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c8961e" />
          <stop offset="100%" stopColor="#f2d060" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill="url(#logoBg)" />
      <rect width="100" height="100" rx="24" fill="none" stroke="#c8961e28" strokeWidth="1.5" />
      <circle cx="50" cy="36" r="17" fill="url(#logoGold)" opacity="0.95" />
      <circle cx="58.5" cy="30" r="13.5" fill="url(#logoBg)" />
      <circle cx="66" cy="21" r="2.8" fill="url(#logoGold)" />
      <text
        x="50"
        y="72"
        textAnchor="middle"
        fontFamily="'Amiri', 'Arabic Typesetting', serif"
        fontSize="21"
        fill="url(#logoGold)"
        letterSpacing="0.5"
      >
        آيات
      </text>
      <line x1="26" y1="79" x2="74" y2="79" stroke="#c8961e35" strokeWidth="0.7" />
    </svg>
  );
}
