// Хизмат тури плиткаси: рангли тўртбурчак ичида чизиқли иконка.
import { serviceKind } from '@/lib/services'

export function ServiceIcon({ kind, size = 20, strokeWidth = 1.8 }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={serviceKind(kind).path} />
    </svg>
  )
}

export default function ServiceTile({ kind, size = 44 }) {
  return (
    <span className={'svc-tile svc-' + serviceKind(kind).key} style={{ width: size, height: size }}>
      <ServiceIcon kind={kind} size={Math.round(size * 0.55)} />
    </span>
  )
}
