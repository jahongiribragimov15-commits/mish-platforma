'use client'
import { useStore } from '@/lib/store'
import Icon from './Icon'

// Билдиришнома тури → иконка (эски «стикер» номлари ҳам қабул қилинади).
const KIND = { block: ['block', 'red'], error: ['close', 'red'], report: ['flag', 'amber'] }

// Пастдан чиқадиган қисқа билдиришнома.
export default function Notice({ text, sticker }) {
  const { notice } = useStore()
  const n = text ? { text, sticker } : notice
  if (!n) return null
  const [icon, tone] = KIND[n.sticker] || ['check', 'green']
  return (
    <div className="toast toast-v14" role="status" aria-live="polite">
      <span className={'toast-ic ' + tone}><Icon name={icon} size={16} strokeWidth={2.4} /></span>
      <span>{n.text}</span>
    </div>
  )
}
