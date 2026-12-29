export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="zlink-ext-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0f172a" />
      <rect x="3" y="3" width="58" height="58" rx="14" fill="none" stroke="url(#zlink-ext-grad)" strokeWidth="3" />
      <path
        d="M19 20h26l-18 24h18"
        fill="none"
        stroke="url(#zlink-ext-grad)"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="46" cy="20" r="3.5" fill="#ffffff" />
    </svg>
  );
}
