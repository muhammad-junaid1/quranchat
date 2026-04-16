export default function AyatLogo({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
    >
      {/* Solid green background */}
      <rect width="100" height="100" rx="22" fill="#0e7a4f" />
      {/* Chat bubble body */}
      <path
        d="M20 28 Q20 18 30 18 L70 18 Q80 18 80 28 L80 58 Q80 68 70 68 L46 68 L34 80 L34 68 L30 68 Q20 68 20 58 Z"
        fill="white"
      />
      {/* Crescent inside bubble */}
      <circle cx="50" cy="43" r="12" fill="#0e7a4f" />
      <circle cx="55" cy="38" r="9.5" fill="white" />
      {/* Small star dot */}
      <circle cx="65" cy="34" r="2.2" fill="#0e7a4f" />
    </svg>
  );
}
