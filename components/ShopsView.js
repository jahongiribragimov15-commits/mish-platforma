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
import { cached, remember, localOwner } from '@/lib/swr'
import { useOnline } from '@/lib/net'
import { keepPage } from '@/lib/localdb'
import PageShell from './PageShell'
import ShopEditor from './ShopEditor'
import { Pager } from './Pagination'
import { ShopSkeleton } from './Skeleton'
import RegionSelect from './RegionSelect'
import FilterSheet, { SheetGroup, useFilters } from './FilterSheet'

// Дўконлар фильтри: йўналиш, вилоят/туман ва фақат тасдиқланганлар (қидирув сатри алоҳида).
const START = { q: '', category: '', region: '', district: '', verified: false }

const ERRORS = { shops_not_ready: 'shopsNotReady', not_configured: 'errConfig', network: 'errNetwork', auth: 'errRelogin' }

function Shops({ openAccount }) {
  const { t, account, hydrated, myUid, blockedSet } = useStore()
  const [list, setList] = useState(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const fl = useFilters(START)
  const { q, category, region, district, verified } = fl.f
  const { d, setD } = fl
  const [error, setError] = useState('')
  const [mine, setMine] = useState(undefined) // undefined — ҳали номаълум
  const [editor, setEditor] = useState(false)
  const [wantManage, setWantManage] = useState(false)
  const [version, setVersion] = useState(0)

  // «Qo'llash» ва «Barchasi»: рўйхат биринчи саҳифадан бошланади.
  const apply = () => { fl.apply(); setPage(1) }
  const showAll = () => { fl.reset(); setPage(1) }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('manage')) setWantManage(true)
  }, [])

  useEffect(() => { keepPage('/shops') }, [])
  useOnline(() => setVersion((v) => v + 1))

  useEffect(() => {
    if (!hydrated) return undefined // аввал телефонда сақлангани хотирага олинади
    let alive = true
    const params = new URLSearchParams({ page: String(page), category, q: q.trim(), region, district, ...(verified ? { verified: '1' } : {}) })
    const url = '/api/shops?' + params.toString()
    const apply = (r) => { setList(r.shops); setHasMore(r.hasMore); setError('') }
    const hit = cached(url)
    if (hit) apply(hit)
    const timer = setTimeout(async () => {
      const by = localOwner()
      const r = await api(url)
      if (r.ok) remember(url, { shops: r.shops, hasMore: r.hasMore }, by)
      if (!alive) return
      if (r.ok) apply(r)
      else if (!hit) { setList([]); setHasMore(false); setError(ERRORS[r.error] || 'shopLoadError') }
    }, q ? 350 : 0)
    return () => { alive = false; clearTimeout(timer) }
  }, [page, category, q, region, district, verified, version, hydrated])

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
        <input type="search" value={q} maxLength={40} placeholder={t('shopSearch')} aria-label={t('shopSearch')} onChange={(e) => { fl.setQ(e.target.value); setPage(1) }} />
      </label>
      {/* Узун чиплар қатори ўрнига иккита ихчам тугма: «Barchasi» ва «Filtr (n)». */}
      <div className="shops-fbar">
        <button type="button" className={'cat-chip' + (fl.active ? '' : ' on')} aria-pressed={!fl.active} onClick={showAll}>
          <ShopGlyph category="all" size={16} /> {t('filterAll')}
        </button>
        <button type="button" className={'fbar-btn' + (fl.active ? ' on' : '')} onClick={fl.open} aria-haspopup="dialog">
          <Icon name="sliders" size={18} strokeWidth={2} />
          <span>{t('filterBtn')}{fl.active ? ` (${fl.active})` : ''}</span>
        </button>
      </div>

      <FilterSheet filters={{ ...fl, apply }}>
        <SheetGroup title={t('shopsDirection')}>
          <div className="fsheet-chips shop-cats">
            {[{ key: '' }, ...SHOP_CATEGORIES].map((c) => (
              <button key={c.key} type="button" className={'cat-chip' + (d.category === c.key ? ' on' : '')} aria-pressed={d.category === c.key} onClick={() => setD({ category: c.key })}>
                <ShopGlyph category={c.key || 'all'} size={16} />
                {t(c.key ? 'shopCat_' + c.key : 'filterAll')}
              </button>
            ))}
          </div>
        </SheetGroup>
        <SheetGroup title={t('filterPlace')}>
          <div className="fsheet-two">
            <RegionSelect region={d.region} district={d.district} onChange={(r, dist) => setD({ region: r, district: dist })} />
          </div>
        </SheetGroup>
        <SheetGroup>
          <div className="fsheet-chips">
            <button type="button" className={'cat-chip' + (d.verified ? ' on' : '')} aria-pressed={d.verified} onClick={fl.flip('verified')}>
              <Icon name="check" size={15} strokeWidth={2.4} /> {t('shopsVerifiedOnly')}
            </button>
          </div>
        </SheetGroup>
      </FilterSheet>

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
