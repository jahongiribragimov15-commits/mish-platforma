'use client'
import { useStore } from '@/lib/store'
import Sticker from './Stickers'

// Пастдан чиқадиган қисқа билдиришнома (стикер билан).
export default function Notice({ text, sticker }) {
  const { notice } = useStore()
  const n = text ? { text, sticker } : notice
  if (!n) return null
  return (
    <div className={'toast' + (n.sticker ? ' toast-sticker' : '')} role="status" aria-live="polite">
      {n.sticker ? <Sticker name={n.sticker} size={56} /> : '✅'}
      <span>{n.text}</span>
    </div>
  )
}
