'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon, { VerifiedTick } from './Icon'
import StoryViewer, { ShopAvatar } from './StoryViewer'
import { useStoryComposer } from './StoryComposer'
import { useFollows } from '@/lib/follows'
import { cached, remember, localOwner } from '@/lib/swr'
import { officialGroup } from '@/lib/officialStory'

const SEEN_KEY = 'mish_seen_stories'
const FILTER_KEY = 'mish_stories_filter'

export const readSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')) } catch { return new Set() } }
const writeSeen = (set) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-400))) } catch {} }
export const rememberSeen = (id) => { const s = readSeen(); if (!s.has(id)) { s.add(id); writeSeen(s) } }

// 🔥 Дўконлар Историяси (24–72 соат) — фақат дўкон эгалари жойлайди, ҳамма кўради.
export default function StoriesRow({ onNeedLogin }) {
  const { t, account, myUid, hydrated, showNotice } = useStore()
  const [groups, setGroups] = useState(null)
  const [mine, setMine] = useState(null)
  const [official, setOfficial] = useState([])
  const [seen, setSeen] = useState(() => new Set())
  const [open, setOpen] = useState(-1)
  const [frozen, setFrozen] = useState([]) // кўриш пайтида обуна ўзгарса ҳам рўйхат силжимайди
  const follows = useFollows()
  const [choice, setChoice] = useState(null) // 'all' | 'subs' — фойдаланувчи танлови (сақланади)

  useEffect(() => { try { const v = localStorage.getItem(FILTER_KEY); if (v === 'all' || v === 'subs') setChoice(v) } catch {} }, [])
  const choose = (v) => {
    setChoice(v)
    setOpen(-1)
    try { localStorage.setItem(FILTER_KEY, v) } catch {}
  }

  const load = useCallback(async () => {
    const key = 'stories:' + (myUid || '')
    const apply = (r) => { setGroups(r.shops || []); setMine(r.mine || null); setOfficial(r.official || []) }
    const hit = cached(key)
    if (hit) apply(hit)
    const by = localOwner()
    const r = await api('/api/stories', { account })
    if (r.ok) {
      remember(key, { shops: r.shops, mine: r.mine, official: r.official }, by)
      apply(r)
      // v18: бошқа қурилмада кўрилган историялар ҳам кулранг ҳалқада чиқади.
      if (r.seen?.length) { r.seen.forEach(rememberSeen); setSeen(readSeen()) }
    } else if (!hit) setGroups([])
  }, [account, myUid])

  useEffect(() => { setSeen(readSeen()) }, [])
  useEffect(() => { if (hydrated) load() }, [hydrated, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  const markSeen = (id) => {
    setSeen((s) => {
      if (s.has(id)) return s
      const n = new Set(s)
      n.add(id)
      writeSeen(n)
      return n
    })
  }

  const composer = useStoryComposer(() => load())

  const remove = async (story) => {
    if (!window.confirm(t('storyDeleteAsk'))) return
    const r = await api('/api/stories?id=' + encodeURIComponent(story.id), { account, method: 'DELETE' })
    if (r.ok) { setOpen(-1); showNotice(t('storyDeleted')); load() }
  }

  const all = groups || []
  // Ҳали ҳеч кимга обуна бўлмаган бўлса — стандарт «Ҳаммаси».
  const canFilter = !!account && follows.loaded
  const mode = canFilter ? choice || (follows.ids.size ? 'subs' : 'all') : 'all'
  const list = mode === 'subs' ? all.filter((x) => follows.ids.has(x.shopId) || x.shopId === mine?.shopId) : all
  const myGroup = mine ? list.findIndex((x) => x.shopId === mine.shopId) : -1
  const unseen = (x) => x.stories.some((s) => !seen.has(s.id))
  const pinned = officialGroup(t, official)
  // Расмий MIŞ доим 1-ўринда; ундан кейин дўконлар давом этади.
  const openAt = (k) => { setFrozen([pinned, ...list]); setOpen(k) }

  return (
    <section className="stories" aria-label={t('storiesTitle')}>
      <div className="stories-head">
        <h2><span className="flame"><Icon name="flame" size={16} /></span>{t('storiesTitle')}</h2>
        <span className="chip-24">{t('stories24h')}</span>
      </div>
      {canFilter && (
        <div className="seg stories-filter" role="radiogroup" aria-label={t('storiesFilter')}>
          {['all', 'subs'].map((v) => (
            <button key={v} type="button" role="radio" aria-checked={mode === v} className={mode === v ? 'on' : ''} onClick={() => choose(v)}>
              {v === 'subs' && <Icon name="bell" size={14} strokeWidth={2} />}
              {t(v === 'all' ? 'storiesAll' : 'storiesFollowing')}
              {v === 'subs' && follows.ids.size > 0 && <b>{follows.ids.size}</b>}
            </button>
          ))}
        </div>
      )}

      <div className="stories-strip">
        <button type="button" className="story-bubble official" onClick={() => openAt(0)}>
          <span className={'story-ring gold pinned' + (unseen(pinned) ? '' : ' seen')}>
            <span className="official-ava"><img src="/logo.svg" alt="" width="60" height="60" /></span>
          </span>
          <span className="story-name">{pinned.name}<VerifiedTick size={12} /></span>
        </button>
        {mine && (
          <button type="button" className="story-bubble add" onClick={composer.pick}>
            <span className={'story-ring' + (myGroup >= 0 ? ' own' : ' none')}>
              <ShopAvatar shop={mine} size={60} />
              <b className="story-plus"><Icon name="plus" size={15} strokeWidth={2.6} /></b>
            </span>
            <span className="story-name">{t('storyYours')}</span>
          </button>
        )}
        {groups === null && [0, 1, 2, 3, 4].map((k) => (
          <span key={k} className="story-bubble skel-bubble"><span className="skel story-skel" /><span className="skel story-skel-line" /></span>
        ))}
        {list.map((x, k) => (
          <button key={x.shopId} type="button" className="story-bubble" onClick={() => openAt(k + 1)}>
            <span className={'story-ring' + (unseen(x) ? '' : ' seen') + (x.verified ? ' gold' : '')}>
              <ShopAvatar shop={x} size={60} />
            </span>
            <span className="story-name">{x.name}{x.verified && <VerifiedTick size={12} />}</span>
          </button>
        ))}
        {groups && mode === 'subs' && !list.length && (
          <div className="stories-empty">
            <p>{t(follows.ids.size ? 'storiesFollowEmpty' : 'storiesFollowNone')}</p>
            <button type="button" onClick={() => choose('all')}>{t('storiesShowAll')} →</button>
          </div>
        )}
        {groups && mode === 'all' && !list.length && !mine && (
          <div className="stories-empty">
            <p>{t('storyEmpty')}</p>
            {account ? <Link href="/shops?manage=1">{t('shopOpen')} →</Link> : <button type="button" onClick={onNeedLogin}>{t('shopOpen')} →</button>}
          </div>
        )}
        {groups && mode === 'all' && !list.length && mine && <p className="stories-hint">{t('storyFirst')}</p>}
      </div>

      {composer.node}

      {open >= 0 && frozen[open] && (
        <StoryViewer groups={frozen} start={open} myUid={myUid} onSeen={markSeen} onDelete={remove} onClose={() => setOpen(-1)} onNeedLogin={() => { setOpen(-1); onNeedLogin?.() }} />
      )}
    </section>
  )
}
