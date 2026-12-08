'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { useLike, compactNumber } from '@/lib/likes'
import Icon from './Icon'

const ERRORS = { likes_not_ready: 'likesNotReady', own_item: 'likeOwn', auth: 'errRelogin', too_many: 'errTooMany', not_found: 'loadError', network: 'errNetwork' }

// ❤️ Лайк тугмаси ва сони. variant: 'chip' (товар карточкаси), 'glass' (история).
// own — ўз товари: фақат сони кўринади (ўзига лайк босиб бўлмайди).
export default function LikeButton({ kind, id, count = 0, own = false, variant = 'chip', onNeedLogin }) {
  const { t, account, showNotice } = useStore()
  const like = useLike(kind, id, count)
  const [busy, setBusy] = useState(false)
  const [pop, setPop] = useState(false)

  useEffect(() => {
    if (!pop) return undefined
    const timer = setTimeout(() => setPop(false), 600)
    return () => clearTimeout(timer)
  }, [pop])

  const click = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (own) { showNotice(t('likeOwn')); return }
    if (!account) { if (onNeedLogin) onNeedLogin(); else showNotice(t('likeLogin'), 'error'); return }
    if (busy) return
    setBusy(true)
    if (!like.liked) setPop(true)
    const r = await like.toggle()
    setBusy(false)
    if (!r.ok) showNotice(t(ERRORS[r.error] || 'errProfileSave'), 'error')
  }

  const label = own ? t('likesMany', { n: like.count }) : like.liked ? t('likeRemove') : t('likeAdd')
  return (
    <button
      type="button"
      className={'like-btn like-' + variant + (like.liked ? ' on' : '') + (pop ? ' pop' : '') + (own ? ' own' : '')}
      onClick={click}
      aria-pressed={own ? undefined : like.liked}
      aria-label={label}
      title={label}
    >
      <span className="like-heart"><Icon name="heart" size={variant === 'glass' ? 24 : 19} strokeWidth={2} /></span>
      <span className="like-count">{compactNumber(like.count)}</span>
    </button>
  )
}

// «1 234 лайк» — тилга мос кўплик шакли.
export function likesText(t, lang, n) {
  const num = Number(n) || 0
  let form = 'Many'
  if (lang === 'en') form = num === 1 ? 'One' : 'Many'
  if (lang === 'ru') {
    const a = num % 10
    const b = num % 100
    form = a === 1 && b !== 11 ? 'One' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'Few' : 'Many'
  }
  return t('likes' + form, { n: compactNumber(num) })
}
