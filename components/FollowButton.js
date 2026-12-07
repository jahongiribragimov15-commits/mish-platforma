'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { useFollows, followersText } from '@/lib/follows'
import Icon from './Icon'

const ERRORS = { subs_not_ready: 'subsNotReady', auth: 'errRelogin', too_many: 'errTooMany', not_found: 'shopNotFound', network: 'errNetwork' }

// Обуначилар сони: «128 обуначи».
export function FollowersCount({ count, className = '' }) {
  const { t, lang } = useStore()
  return <span className={'follow-count ' + className}><Icon name="users" size={15} /> {followersText(t, lang, count)}</span>
}

// «Обуна бўлиш» / «Обуна бўлинган». variant: 'pill' (дўкон саҳифаси), 'mini' (карточка), 'glass' (история).
export default function FollowButton({ shop, variant = 'pill', onCount, onNeedLogin }) {
  const { t, account, myUid, profile, showNotice } = useStore()
  const { isFollowing, toggle, loaded } = useFollows()
  const [busy, setBusy] = useState(false)
  const [pop, setPop] = useState(false)
  const id = shop?.shopId || shop?.id
  const on = !!id && isFollowing(id)

  useEffect(() => {
    if (!pop) return undefined
    const timer = setTimeout(() => setPop(false), 450)
    return () => clearTimeout(timer)
  }, [pop])

  if (!shop || (myUid && shop.ownerKey === myUid)) return null

  const click = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!account) { if (onNeedLogin) onNeedLogin(); else showNotice(t('followLogin'), 'error'); return }
    if (busy) return
    setBusy(true)
    const r = await toggle(id)
    setBusy(false)
    if (!r.ok) { showNotice(t(ERRORS[r.error] || 'errProfileSave'), 'error'); return }
    if (typeof r.count === 'number') onCount?.(r.count)
    if (r.following) {
      setPop(true)
      showNotice(t(profile?.telegramLinked ? 'followOnTg' : 'followOn'), 'posted')
    } else {
      showNotice(t('followOff'))
    }
  }

  const label = on ? t('following') : t('follow')
  return (
    <button
      type="button"
      className={'follow-btn ' + variant + (on ? ' on' : '') + (pop ? ' pop' : '')}
      onClick={click}
      disabled={busy || (!!account && !loaded)}
      aria-pressed={on}
      aria-label={label + ' — ' + (shop.name || '')}
      title={label}
    >
      <Icon name={on ? 'check' : 'bell'} size={variant === 'mini' ? 16 : 18} strokeWidth={on ? 2.4 : 2} />
      <span>{label}</span>
    </button>
  )
}
