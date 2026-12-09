import { useId } from 'react'

// v18: «Shaxsiy seyf» белгиси — MIŞ Олмос-Сейф: кўк доира ичида тилларанг олмос ва сейф қулфи (дастаги).
// Олдинги оддий хатчўп (Telegram'га ўхшаш) ўрнига — MIŞ'нинг ўз белгиси.
export default function VaultLogo({ size = 40, className = '', locked = false }) {
  const id = useId().replace(/:/g, '')
  const bg = 'vb' + id
  const gold = 'vg' + id
  const shine = 'vs' + id
  return (
    <span className={'vault-logo ' + className} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 48 48" width={size} height={size}>
        <defs>
          <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1e40af" />
            <stop offset=".55" stopColor="#2563eb" />
            <stop offset="1" stopColor="#0ea5e9" />
          </linearGradient>
          <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fde68a" />
            <stop offset=".45" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#d97706" />
          </linearGradient>
          <radialGradient id={shine} cx=".3" cy=".2" r=".9">
            <stop offset="0" stopColor="#fff" stopOpacity=".35" />
            <stop offset=".6" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="24" fill={`url(#${bg})`} />
        <circle cx="24" cy="24" r="24" fill={`url(#${shine})`} />
        <circle cx="24" cy="24" r="19.5" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="1.2" strokeDasharray="2 3.1" />
        {/* Олмос: тепа (crown) ва паст (pavilion) қирралари */}
        <path d="M14.5 17.2L19.6 11h8.8l5.1 6.2L24 37.6z" fill={`url(#${gold})`} stroke="#92400e" strokeOpacity=".35" strokeWidth=".8" strokeLinejoin="round" />
        <path d="M14.5 17.2h19M19.6 11l2.4 6.2L24 37.6l2-20.4 2.4-6.2M22 17.2L24 11l2 6.2" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".9" strokeLinejoin="round" />
        {/* Сейф дастаги */}
        <circle cx="24" cy="23.6" r="4.4" fill="#1e3a8a" stroke="#fff" strokeWidth="1.5" />
        <path d="M24 20.6v1.4M24 25.2v1.4M21 23.6h1.4M25.6 23.6H27" stroke="#fde68a" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="24" cy="23.6" r="1.1" fill="#fde68a" />
      </svg>
      {locked && (
        <span className="vault-logo-lock">
          <svg viewBox="0 0 24 24" width={Math.max(10, Math.round(size * 0.3))} height={Math.max(10, Math.round(size * 0.3))} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 017 0v3" />
          </svg>
        </span>
      )}
    </span>
  )
}
