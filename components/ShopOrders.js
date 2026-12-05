'use client'
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { Pager } from './Pagination'

// Дўкон эгаси: келган буюртмалар ва Telegram хабарномасини улаш.
export default function ShopOrders({ shop }) {
  const { t, account } = useStore()
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [link, setLink] = useState('')

  const load = useCallback(async () => {
    const r = await api(`/api/shops/${shop.slug}/order?page=${page}`, { account })
    if (r.ok) { setData(r); setError('') }
    else setError(r.error === 'v8_not_ready' ? 'v8NotReady' : 'loadError')
  }, [shop.slug, page, account])

  useEffect(() => { load() }, [load])

  const connect = async () => {
    const r = await api('/api/telegram/link', { account, method: 'POST' })
    if (r.ok) setLink(r.deepLink)
    else setError('errConfig')
  }

  return (
    <div className="orders card-soft">
      <h2 className="section-title">📦 {t('ordersTitle')}</h2>
      {data && (
        <p className="orders-tg">
          {t(data.telegramLinked ? 'ordersTgOk' : 'ordersTgOff')}
          {!data.telegramLinked && (link
            ? <a className="btn btn-primary sm" href={link} target="_blank" rel="noreferrer">@mish_authbot →</a>
            : <button type="button" className="btn btn-primary sm" onClick={connect}>{t('ordersTgConnect')}</button>)}
        </p>
      )}
      {error && <p className="form-error">{t(error)}</p>}
      {data?.orders.length === 0 && <p className="chat-note">{t('ordersEmpty')}</p>}
      {(data?.orders || []).map((o) => (
        <div className="order-row" key={o.id}>
          <strong>{o.name} · <a href={'tel:' + o.phone}>{o.phone}</a></strong>
          <span>📍 {o.address}</span>
          {o.items.map((i) => <span key={i.id}>• {i.title} × {i.qty}</span>)}
          {o.note && <span>💬 {o.note}</span>}
          <em>{o.total} · {new Date(o.at).toLocaleString()}</em>
        </div>
      ))}
      <Pager page={page} hasMore={data?.hasMore} onPage={setPage} />
    </div>
  )
}
