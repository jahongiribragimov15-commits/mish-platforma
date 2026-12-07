'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon, { BrandIcon } from './Icon'

// Профилдаги «Дўстингни таклиф қил» блоки.
export default function ReferralBox() {
  const { t, account } = useStore()
  const [info, setInfo] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    api('/api/referral', { account }).then((r) => { if (alive && r.ok) setInfo(r) })
    return () => { alive = false }
  }, [account?.uid, account?.authId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!info?.code) return null
  const link = `${window.location.origin}/?ref=${info.code}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return (
    <div className="ref-box">
      <strong className="ref-title"><Icon name="gift" size={18} /> {t('refTitle')}</strong>
      <p>{t('refText')}</p>
      <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label={t('refTitle')} />
      <div className="ref-actions">
        <button type="button" className="btn btn-ghost sm" onClick={copy}><Icon name={copied ? 'check' : 'link'} size={16} strokeWidth={2} /> {copied ? t('copied') : t('refCopy')}</button>
        <a className="btn btn-tg sm" target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('refShareText'))}`}><BrandIcon name="telegram" size={18} /> {t('refShare')}</a>
      </div>
      <p className="ref-stats">{t('refStats', { joined: info.joined, credits: info.credits })}</p>
    </div>
  )
}
