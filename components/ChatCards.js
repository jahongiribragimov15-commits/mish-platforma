'use client'
// Чатдаги махсус карточкалар: локация (мини-харита), нарх таклифи ва таклиф киритиш ойнаси.
import { useState } from 'react'
import { useStore } from '@/lib/store'
import { formatPrice } from '@/lib/format'
import { yandexUrl, googleUrl } from '@/lib/geo'
import StaticMap from './StaticMap'
import MapCredit from './MapCredit'
import Icon from './Icon'

// Пуфак босилганда очиладиган амаллар менюси карточка тугмаларидан очилиб кетмасин.
const stop = (e) => e.stopPropagation()

export function LocationCard({ card }) {
  const { t } = useStore()
  return (
    <div className="loc-card" onClick={stop}>
      <a className="loc-map" href={yandexUrl(card)} target="_blank" rel="noopener noreferrer" aria-label={t('locLabel')}>
        <StaticMap lat={card.lat} lng={card.lng} />
      </a>
      <span className="loc-top"><strong className="loc-title">📍 {t('locLabel')}</strong><MapCredit /></span>
      {card.label && <span className="loc-note">🧭 {card.label}</span>}
      <span className="loc-links">
        <a href={yandexUrl(card)} target="_blank" rel="noopener noreferrer">Yandex Maps</a>
        <a href={googleUrl(card)} target="_blank" rel="noopener noreferrer">Google Maps</a>
      </span>
    </div>
  )
}

// answer — шу таклифга берилган жавоб тури: 'offer_ok' (рози), 'offer' (бошқа нарх) ёки йўқ.
export function OfferCard({ card, mine, answer, canAnswer, busy, onAccept, onCounter, onSendAddress }) {
  const { t } = useStore()
  const ok = card.type === 'offer_ok'
  return (
    <div className={'offer-card' + (ok ? ' ok' : '')} onClick={stop}>
      <span className="offer-cap">{ok ? '✅ ' + t('offerAgreed') : '💰 ' + t(card.ref ? 'offerCounterCap' : 'offerCap')}</span>
      <strong className="offer-sum">{formatPrice(card.amount, card.currency)}</strong>
      {!ok && answer && <span className="offer-state">{t(answer === 'offer_ok' ? 'offerWasAccepted' : 'offerWasCountered')}</span>}
      {!ok && !answer && mine && <span className="offer-state">{t('offerWaiting')}</span>}
      {!ok && !answer && !mine && canAnswer && (
        <span className="offer-btns">
          <button type="button" className="offer-yes" onClick={onAccept} disabled={busy}>✅ {t('offerAccept')}</button>
          <button type="button" onClick={onCounter} disabled={busy}>🔄 {t('offerOther')}</button>
        </span>
      )}
      {ok && card.iSell && onSendAddress && (
        <button type="button" className="offer-addr" onClick={onSendAddress}>📍 {t('offerSendAddress')}</button>
      )}
    </div>
  )
}

// Яхлит сон: катта суммалар минггача.
const nice = (n) => (n >= 10000 ? Math.round(n / 1000) * 1000 : Math.round(n))

// price — эълондаги нарх; offered — жавоб берилаётган таклиф суммаси (бўлса — қарши нарх).
export function OfferSheet({ price, offered, currency, busy, onSend, onClose }) {
  const { t } = useStore()
  const [value, setValue] = useState('')
  const amount = Number(value.replace(/\D/g, ''))
  const presets = price > 0
    ? offered
      ? [nice((price + offered) / 2), price].map((v) => ({ v, tag: '' }))
      : [5, 10, 15].map((p) => ({ v: nice((price * (100 - p)) / 100), tag: `−${p}%` }))
    : []
  return (
    <div className="modal-overlay sheet-overlay" onClick={onClose}>
      <div className="modal modal-small sheet chat-sheet offer-sheet" onClick={stop}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head"><h2>{t(offered ? 'offerOther' : 'offerTitle')}</h2><button type="button" className="modal-close" onClick={onClose} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
        <div className="modal-body">
          {price > 0 && <p className="modal-sub">{t('offerListPrice', { price: formatPrice(price, currency) })}</p>}
          {offered > 0 && <p className="modal-sub">{t('offerTheirs', { price: formatPrice(offered, currency) })}</p>}
          {presets.length > 0 && (
            <div className="offer-presets">
              {presets.map((p) => (
                <button key={p.v + p.tag} type="button" disabled={busy || !p.v} onClick={() => onSend(p.v)}>
                  <strong>{formatPrice(p.v, currency)}</strong>
                  {p.tag && <em>{p.tag}</em>}
                </button>
              ))}
            </div>
          )}
          <form className="offer-form" onSubmit={(e) => { e.preventDefault(); if (amount > 0 && !busy) onSend(amount) }}>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 12).replace(/\B(?=(\d{3})+(?!\d))/g, ' '))}
              inputMode="numeric"
              placeholder={t('offerInputPh')}
              aria-label={t('offerInputPh')}
            />
            <span>{currency === '$' ? '$' : "so'm"}</span>
            <button type="submit" className="btn btn-primary sm" disabled={busy || !(amount > 0)}>{t('aiSend')}</button>
          </form>
        </div>
      </div>
    </div>
  )
}
