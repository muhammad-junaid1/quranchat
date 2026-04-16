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
        <linearGradient id="qcg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0a6640" />
          <stop offset="100%" stopColor="#0f8454" />
        </linearGradient>
      </defs>
      {/* Background */}
      <rect width="100" height="100" rx="22" fill="url(#qcg)" />
      {/* Left page — outer corners rounded, inner edge square */}
      <path d="M47 18 L24 18 Q15 18 15 27 L15 65 Q15 74 24 74 L47 74 Z" fill="white" />
      {/* Right page — outer corners rounded, inner edge square */}
      <path d="M53 18 L76 18 Q85 18 85 27 L85 65 Q85 74 76 74 L53 74 Z" fill="white" />
      {/* Book binding arc at top — shows the spine/hinge */}
      <path d="M47 18 Q50 13 53 18" fill="none" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
      {/* Speech bubble tail from spine bottom — the book speaks */}
      <path d="M43 74 L50 87 L57 74 Z" fill="white" />
    </svg>
  );
}
