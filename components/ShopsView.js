'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { SHOP_CATEGORIES } from '@/lib/shops'
import ShopCard from './ShopCard'
import ShopGlyph from './ShopGlyph'
import Icon from './Icon'
import { CategoryTile } from './CategoryIcons'
import { cached, remember } from '@/lib/swr'
import PageShell from './PageShell'
import ShopEditor from './ShopEditor'
import { Pager } from './Pagination'
import { ShopSkeleton } from './Skeleton'

const ERRORS = { shops_not_ready: 'shopsNotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

function Shops({ openAccount }) {
  const { t, account, hydrated, myUid, blockedSet } = useStore()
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
    const url = `/api/shops?page=${page}&category=${category}&q=${encodeURIComponent(q.trim())}`
    const apply = (r) => { setList(r.shops); setHasMore(r.hasMore); setError('') }
    const hit = cached(url)
    if (hit) apply(hit)
    const timer = setTimeout(async () => {
      const r = await api(url)
      if (r.ok) remember(url, { shops: r.shops, hasMore: r.hasMore })
      if (!alive) return
      if (r.ok) apply(r)
      else if (!hit) { setList([]); setHasMore(false); setError(ERRORS[r.error] || 'shopLoadError') }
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
      <div className="shops-head">
        <div className="shops-head-title">
          <CategoryTile name="shops" size={48} glyph={28} />
          <div>
            <h1>{t('shopsTitle')}</h1>
            <p>{t('shopsSub')}</p>
          </div>
        </div>
        <div className="shops-actions">
          <button type="button" className="pill-btn solid" onClick={manage}>
            <Icon name={mine ? 'cog' : 'plus'} size={17} strokeWidth={2.2} /> {t(mine ? 'shopManage' : 'shopOpen')}
          </button>
          {mine && (
            <Link className="pill-btn" href={'/shop/' + mine.slug}>
              <Icon name="store" size={17} strokeWidth={2} /> {t('shopView')}
            </Link>
          )}
        </div>
      </div>

      <label className="shop-search">
        <Icon name="search" size={18} strokeWidth={2} />
        <input type="search" value={q} maxLength={40} placeholder={t('shopSearch')} aria-label={t('shopSearch')} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
      </label>
      <div className="chip-scroll no-scrollbar">
        {[{ key: '' }, ...SHOP_CATEGORIES].map((c) => (
          <button key={c.key} type="button" className={'cat-chip' + (category === c.key ? ' on' : '')} aria-pressed={category === c.key} onClick={() => { setCategory(c.key); setPage(1) }}>
            <ShopGlyph category={c.key || 'all'} size={16} />
            {t(c.key ? 'shopCat_' + c.key : 'filterAll')}
          </button>
        ))}
      </div>

      {error && <p className="form-error">{t(error)}</p>}
      {list === null && !error && <ShopSkeleton count={6} />}
      {list?.length === 0 && !error && <div className="empty"><div className="empty-emoji"><CategoryTile name="shops" size={72} glyph={42} /></div><h3>{t('shopsEmpty')}</h3></div>}
      <div className="shop-grid">
        {(list || []).filter((s) => !blockedSet.has(s.ownerKey)).map((s) => <ShopCard key={s.id} shop={s} onNeedLogin={openAccount} />)}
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
