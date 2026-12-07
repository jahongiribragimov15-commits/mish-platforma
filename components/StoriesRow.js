'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { uploadFile, UPLOAD_ERRORS } from '@/lib/upload'
import Icon, { VerifiedTick } from './Icon'
import StoryViewer, { ShopAvatar } from './StoryViewer'
import MediaEditor from './MediaEditor'
import { useFollows } from '@/lib/follows'

const SEEN_KEY = 'mish_seen_stories'
const FILTER_KEY = 'mish_stories_filter'
const MAX_VIDEO_SECONDS = 30

export const readSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')) } catch { return new Set() } }
const writeSeen = (set) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-400))) } catch {} }
export const rememberSeen = (id) => { const s = readSeen(); if (!s.has(id)) { s.add(id); writeSeen(s) } }

const STORY_ERRORS = { ...UPLOAD_ERRORS, stories_not_ready: 'storiesNotReady', story_limit: 'storyTooMany', profanity: 'errProfanity', bad_input: 'uploadFailed', db_error: 'uploadFailed' }

// 🔥 Дўконлар Историяси (24 соат) — фақат дўкон эгалари жойлайди, ҳамма кўради.
export default function StoriesRow({ onNeedLogin }) {
  const { t, account, myUid, hydrated, showNotice } = useStore()
  const [groups, setGroups] = useState(null)
  const [mine, setMine] = useState(null)
  const [seen, setSeen] = useState(() => new Set())
  const [open, setOpen] = useState(-1)
  const [frozen, setFrozen] = useState([]) // кўриш пайтида обуна ўзгарса ҳам рўйхат силжимайди
  const [draft, setDraft] = useState(null) // { file, kind }
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const follows = useFollows()
  const [choice, setChoice] = useState(null) // 'all' | 'subs' — фойдаланувчи танлови (сақланади)

  useEffect(() => { try { const v = localStorage.getItem(FILTER_KEY); if (v === 'all' || v === 'subs') setChoice(v) } catch {} }, [])
  const choose = (v) => {
    setChoice(v)
    setOpen(-1)
    try { localStorage.setItem(FILTER_KEY, v) } catch {}
  }

  const load = useCallback(async () => {
    const r = await api('/api/stories', { account })
    if (r.ok) { setGroups(r.shops || []); setMine(r.mine || null) } else setGroups([])
  }, [account])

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

  const pick = (file) => {
    if (!file) return
    setError('')
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : ''
    if (!kind) { showNotice(t('mediaBadFormat'), 'error'); return }
    setDraft({ file, kind })
  }

  const publish = async (out) => {
    setBusy(true)
    setError('')
    setProgress(0)
    const up = await uploadFile(account, out.blob, { purpose: 'story', name: out.name, onProgress: setProgress })
    if (!up.ok) { setBusy(false); setError(STORY_ERRORS[up.error] || 'uploadFailed'); return }
    let overlayUrl = ''
    if (out.overlay) {
      const ov = await uploadFile(account, out.overlay, { purpose: 'story', name: 'overlay.png' })
      if (ov.ok) overlayUrl = ov.url
    }
    const r = await api('/api/stories', {
      account,
      method: 'POST',
      body: { mediaUrl: up.url, mediaType: out.kind, overlayUrl, caption: out.caption, price: out.price, trim: out.trim, duration: out.duration },
    })
    setBusy(false)
    if (!r.ok) { setError(STORY_ERRORS[r.error] || 'uploadFailed'); return }
    setDraft(null)
    showNotice(t('storyPosted'), 'posted')
    load()
  }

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
        {mine && (
          <button type="button" className="story-bubble add" onClick={() => fileRef.current?.click()}>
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
          <button key={x.shopId} type="button" className="story-bubble" onClick={() => { setFrozen(list); setOpen(k) }}>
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

      <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />

      {open >= 0 && frozen[open] && (
        <StoryViewer groups={frozen} start={open} myUid={myUid} onSeen={markSeen} onDelete={remove} onClose={() => setOpen(-1)} onNeedLogin={() => { setOpen(-1); onNeedLogin?.() }} />
      )}
      {draft && (
        <MediaEditor
          file={draft.file}
          kind={draft.kind}
          maxSeconds={MAX_VIDEO_SECONDS}
          withPrice
          sendLabel={t('storyPost')}
          captionPlaceholder={t('storyCaption')}
          busy={busy}
          progress={progress}
          error={error}
          onCancel={() => { if (!busy) { setDraft(null); setError('') } }}
          onDone={publish}
        />
      )}
    </section>
  )
}
