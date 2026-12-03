// Расмий MIŞ логотипи: тилларанг (#B8924A) уйча ичида тўқ кўк (#0F1E3D) "M" ҳарфи.
export default function Logo({ size = 44, className = '', withBg = false }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="MIŞ"
    >
      {withBg && <rect width="512" height="512" fill="#0F1E3D" />}
      {/* Тилларанг уйча */}
      <path
        d="M256 70 L452 236 L452 424 Q452 448 428 448 L84 448 Q60 448 60 424 L60 236 Z"
        fill="#B8924A"
      />
      {/* Тўқ кўк "M" ҳарфи */}
      <path
        d="M170 388 V262 L256 348 L342 262 V388"
        fill="none"
        stroke="#0F1E3D"
        strokeWidth="42"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
