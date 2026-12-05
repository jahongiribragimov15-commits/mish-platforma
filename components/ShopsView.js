'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { SHOP_CATEGORIES, shopIcon } from '@/lib/shops'
import PageShell from './PageShell'
import ShopEditor from './ShopEditor'
import { Pager } from './Pagination'

const ERRORS = { shops_not_ready: 'shopsNotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

function Shops({ openAccount }) {
  const { t, account, hydrated, myUid } = useStore()
  const [list, setList] = useState(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [mine, setMine] = useState(undefined) // undefined — ҳали номаълум
  const [editor, setEditor] = useState(false)
  const [wantManage, setWantManage] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('manage')) setWantManage(true)
  }, [])

  useEffect(() => {
    let alive = true
    const timer = setTimeout(async () => {
      const r = await api(`/api/shops?page=${page}&category=${category}&q=${encodeURIComponent(q.trim())}`)
      if (!alive) return
      if (r.ok) { setList(r.shops); setHasMore(r.hasMore); setError('') }
      else { setList([]); setHasMore(false); setError(ERRORS[r.error] || 'shopLoadError') }
    }, q ? 350 : 0)
    return () => { alive = false; clearTimeout(timer) }
  }, [page, category, q, version])

  // Ўз дўконим. Юклашда хато бўлса undefined қолади — бўш форма мавжуд дўкон устига ёзилмайди.
  const loadMine = useCallback(async () => {
    if (!account) return { ok: true, shop: null }
    const r = await api('/api/shops?mine=1', { account })
    if (r.ok) setMine(r.shop)
    return r
  }, [account])

  useEffect(() => {
    setMine(undefined)
    if (hydrated && account) loadMine()
  }, [hydrated, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  const manage = async () => {
    if (!account) { openAccount(); return }
    if (mine === undefined) {
      const r = await loadMine()
      if (!r.ok) { setError(ERRORS[r.error] || 'shopLoadError'); return }
    }
    setEditor(true)
  }

  useEffect(() => {
    if (!wantManage || !hydrated) return
    setWantManage(false)
    manage()
  }, [wantManage, hydrated]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="section">
      <div className="shops-hero">
        <h1>🏪 {t('shopsTitle')}</h1>
        <p>{t('shopsSub')}</p>
        <div className="shops-hero-actions">
          <button type="button" className="btn btn-primary" onClick={manage}>🏪 {t(mine ? 'shopManage' : 'shopOpen')}</button>
          {mine && <Link className="btn btn-ghost" href={'/shop/' + mine.slug}>👀 {t('shopView')}</Link>}
        </div>
      </div>

      <div className="filters card-soft">
        <label className="field search-field">
          <span className="field-label">🔍 {t('search')}</span>
          <input type="search" value={q} maxLength={40} placeholder={t('shopSearch')} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
        </label>
        <div className="filter-row chips-row">
          {[{ key: '', icon: '' }, ...SHOP_CATEGORIES].map((c) => (
            <button key={c.key} type="button" className={'chip' + (category === c.key ? ' on' : '')} onClick={() => { setCategory(c.key); setPage(1) }}>
              {c.icon} {t(c.key ? 'shopCat_' + c.key : 'filterAll')}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="form-error">{t(error)}</p>}
      {list === null && <p className="chat-note">⏳</p>}
      {list?.length === 0 && !error && <div className="empty"><div className="empty-emoji">🏪</div><h3>{t('shopsEmpty')}</h3></div>}
      <div className="grid">
        {(list || []).map((s) => (
          <Link key={s.id} className="shop-card" href={'/shop/' + s.slug}>
            {s.logo ? <img className="shop-logo" src={s.logo} alt="" loading="lazy" /> : <span className="shop-logo">{shopIcon(s.category)}</span>}
            <span className="shop-card-main">
              <strong>{s.name}</strong>
              {s.verified && <span className="verified-chip">✓ {t('shopVerified')}</span>}
              <span>{shopIcon(s.category)} {t('shopCat_' + s.category)}{s.hours ? ' · 🕘 ' + s.hours : ''}</span>
              {s.address && <span>📍 {s.address}</span>}
            </span>
          </Link>
        ))}
      </div>
      <Pager page={page} hasMore={hasMore} onPage={setPage} />

      {editor && (
        <ShopEditor
          shop={mine}
          onClose={() => setEditor(false)}
          onSaved={(s) => { setEditor(false); setMine(s); setVersion((v) => v + 1) }}
        />
      )}
    </section>
  )
}

export default function ShopsView() {
  return <PageShell>{(p) => <Shops {...p} />}</PageShell>
}
