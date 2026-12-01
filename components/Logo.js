export default function Logo({ size = 44, className = '' }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="MISH"
    >
      <defs>
        <linearGradient id="mishGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect x="36" y="36" width="440" height="440" rx="126" fill="url(#mishGrad)" />
      <g
        stroke="#ffffff"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* "M" ҳарфи */}
        <path d="M146 348 V164 L256 300 L366 164 V348" />
        {/* "I" ҳарфи — M нинг марказий ўқи билан уйғун */}
        <path d="M256 176 V352" />
      </g>
    </svg>
  )
}
