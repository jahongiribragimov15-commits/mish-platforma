'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { formatPrice } from '@/lib/format'
import { isValidPhone, normalizePhone } from '@/lib/validation'
import Icon from './Icon'

const MAX_QTY = 99

export const itemTitle = (l) => l.profession || [l.carBrand, l.carModel, l.carYear].filter(Boolean).join(' ') || l.name

// Ҳар бир дўконнинг ўз саватчаси (шу қурилмада сақланади).
export function useCart(shopId) {
  const [items, setItems] = useState([])
  const key = shopId ? 'mish_cart_' + shopId : ''

  useEffect(() => {
    if (!key) return
    try { setItems(JSON.parse(localStorage.getItem(key)) || []) } catch { setItems([]) }
  }, [key])

  const update = (fn) => setItems((current) => {
    const next = fn(current)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch {}
    return next
  })

  return {
    items,
    count: items.reduce((n, i) => n + i.qty, 0),
    add: (l) => update((list) => (list.some((i) => i.id === l.id)
      ? list.map((i) => (i.id === l.id ? { ...i, qty: Math.min(MAX_QTY, i.qty + 1) } : i))
      : [...list, { id: l.id, title: itemTitle(l), price: l.price, currency: l.currency, qty: 1 }])),
    ensure: (l) => update((list) => (list.some((i) => i.id === l.id) ? list : [...list, { id: l.id, title: itemTitle(l), price: l.price, currency: l.currency, qty: 1 }])),
    setQty: (id, qty) => update((list) => (qty < 1 ? list.filter((i) => i.id !== id) : list.map((i) => (i.id === id ? { ...i, qty: Math.min(MAX_QTY, qty) } : i)))),
    clear: () => update(() => []),
  }
}

export function cartTotal(items) {
  const sums = {}
  for (const i of items) sums[i.currency] = (sums[i.currency] || 0) + i.price * i.qty
  return Object.entries(sums).map(([currency, sum]) => formatPrice(sum, currency)).join(' + ')
}

export default function CartModal({ shop, cart, onClose }) {
  const { t, account, profile } = useStore()
  const [f, setF] = useState(() => ({
    name: [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || account?.name || '',
    phone: profile?.phone || account?.phone || '+998 ',
    address: [profile?.region, profile?.district].filter(Boolean).join(', '),
    note: '',
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    if (busy || !cart.items.length) return
    if (f.name.trim().length < 2 || f.address.trim().length < 5) { setError('errRequired'); return }
    if (!isValidPhone(f.phone)) { setError('errPhone'); return }
    setBusy(true)
    setError('')
    const r = await api(`/api/shops/${shop.slug}/order`, {
      account,
      method: 'POST',
      body: { ...f, phone: normalizePhone(f.phone).value, items: cart.items.map((i) => ({ id: i.id, qty: i.qty })) },
    })
    setBusy(false)
    if (r.ok) { cart.clear(); setDone(r.notified ? 'orderSentTg' : 'orderSaved') }
    else setError({ items_changed: 'orderChanged', too_many: 'errTooMany', network: 'errNetwork', not_configured: 'errConfig' }[r.error] || 'orderFailed')
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>🛒 {t('cartTitle')} · {shop.name}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>
        {done ? (
          <div className="modal-body sticker-done">
            <span className="done-badge green"><Icon name="check" size={46} strokeWidth={2.2} /></span>
            <p className="order-done">{t(done)}</p>
            <button type="button" className="btn btn-primary" onClick={onClose}>{t('close')}</button>
          </div>
        ) : (
          <form className="modal-body profile-form" onSubmit={submit}>
            {!cart.items.length && <p className="chat-note">{t('cartEmpty')}</p>}
            {cart.items.map((i) => (
              <div className="cart-row" key={i.id}>
                <span><strong>{i.title}</strong><em>{formatPrice(i.price, i.currency)}</em></span>
                <span className="cart-qty">
                  <button type="button" onClick={() => cart.setQty(i.id, i.qty - 1)} aria-label="-">−</button>
                  <b>{i.qty}</b>
                  <button type="button" onClick={() => cart.setQty(i.id, i.qty + 1)} aria-label="+">+</button>
                </span>
              </div>
            ))}
            {cart.items.length > 0 && <p className="cart-total">{t('cartTotal')}: <strong>{cartTotal(cart.items)}</strong></p>}
            <label className="field"><span className="field-label">{t('orderName')} *</span><input value={f.name} onChange={set('name')} maxLength={60} autoComplete="name" /></label>
            <label className="field"><span className="field-label">{t('phoneLabel')} *</span><input value={f.phone} onChange={set('phone')} inputMode="tel" maxLength={20} /></label>
            <label className="field"><span className="field-label">{t('orderAddress')} *</span><input value={f.address} onChange={set('address')} maxLength={200} /></label>
            <label className="field"><span className="field-label">{t('orderNote')}</span><textarea value={f.note} onChange={set('note')} rows={2} maxLength={300} /></label>
            {error && <p className="form-error">{t(error)}</p>}
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
              <button type="submit" className="btn btn-primary" disabled={busy || !cart.items.length}>📦 {busy ? '…' : t('orderSend')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
