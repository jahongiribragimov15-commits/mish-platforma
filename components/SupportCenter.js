'use client'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '@/lib/store'
import { supportLinks } from '@/lib/support'
import Icon, { BrandIcon } from './Icon'

const TITLES = { phone: 'supportCall', telegram: 'supportTelegram', instagram: 'supportInstagram' }

// Қўллаб-қувватлаш маркази: телефон, Telegram ва Instagram — бевосита алоқа.
// v1.2: «💬 Qo'llab-quvvatlashga yozish (Ilova ichida)» — ёзишма админнинг чатлар рўйхатига «🆘» белгиси билан тушади.
export function SupportCard({ compact = false, onWrite, noWrite = false }) {
  const { t, openChat } = useStore()
  const write = () => {
    onWrite?.()
    // Кирмаган бўлса, App кириш ойнасини очади ва «Avval kiring» дейди.
    openChat({ listingId: 'support', peer: 'mish_support', title: "🆘 Qo'llab-quvvatlash", peerName: 'MIŞ Support', fromList: false })
  }
  return (
    <div className={'support-card' + (compact ? ' compact' : '')}>
      <div className="support-hero">
        <span className="support-orb"><Icon name="headset" size={30} strokeWidth={1.9} /></span>
        <div>
          <h3>{t('supportTitle')}</h3>
          <p>{t('supportSub')}</p>
        </div>
      </div>
      {!noWrite && <button type="button" className="support-write" onClick={write}>
        <span className="support-write-ic">🆘</span>
        <span className="support-text">
          <strong>{t('supportWrite')}</strong>
          <em>{t('supportWriteSub')}</em>
        </span>
        <Icon name="chevron" size={18} className="support-chev" />
      </button>}
      <div className="support-list">
        {supportLinks().map((x) => (
          <a
            key={x.key}
            className={'support-row ' + x.key}
            href={x.href}
            target={x.key === 'phone' ? undefined : '_blank'}
            rel={x.key === 'phone' ? undefined : 'noopener noreferrer'}
          >
            {x.key === 'phone'
              ? <span className="support-ic phone"><Icon name="phone" size={21} strokeWidth={2} /></span>
              : <BrandIcon name={x.key} size={40} />}
            <span className="support-text">
              <strong>{t(TITLES[x.key])}</strong>
              <em>{x.label}</em>
            </span>
            <Icon name="chevron" size={18} className="support-chev" />
          </a>
        ))}
      </div>
    </div>
  )
}

export default function SupportModal({ open, onClose }) {
  const { t } = useStore()
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="sheet-overlay" onClick={onClose}>
      <div className="share-sheet support-sheet" role="dialog" aria-modal="true" aria-label={t('supportTitle')} onClick={(e) => e.stopPropagation()}>
        <span className="sheet-grip" aria-hidden="true" />
        <button type="button" className="sheet-x floating" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button>
        <SupportCard onWrite={onClose} />
      </div>
    </div>,
    document.body
  )
}
