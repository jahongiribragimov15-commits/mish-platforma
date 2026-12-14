'use client'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { cached, remember, localOwner } from '@/lib/swr'
import { useFollows } from '@/lib/follows'
import StoryViewer, { ShopAvatar } from './StoryViewer'
import { readSeen, rememberSeen } from './StoriesRow'
import { VerifiedTick } from './Icon'

// v18: чатлар рўйхати тепасида — фақат фойдаланувчи обуна бўлган дўконларнинг фаол историялари.
// Кўрилмаганлари тилларанг-кўк ҳалқада, кўрилганлари кулранг ҳалқада ва қатор охирида.
export default function ChatStoriesBar() {
  const { t, account, myUid } = useStore()
  const follows = useFollows()
  const [groups, setGroups] = useState(() => cached('stories:' + (myUid || ''))?.shops || null)
  const [seen, setSeen] = useState(() => new Set())
  const [open, setOpen] = useState(-1)
  const [frozen, setFrozen] = useState([])

  useEffect(() => {
    let alive = true
    const key = 'stories:' + (myUid || '')
    const local = readSeen()
    setSeen(local)
    const by = localOwner()
    api('/api/stories', { account }).then((r) => {
      if (!alive || !r.ok) return
      remember(key, { shops: r.shops, mine: r.mine, official: r.official }, by)
      setGroups(r.shops || [])
      // Сервердаги «кўрилган» белгилари (бошқа қурилмада кўрилганлари ҳам).
      if (r.seen?.length) {
        r.seen.forEach(rememberSeen)
        setSeen(new Set([...local, ...r.seen]))
      }
    })
    return () => { alive = false }
  }, [myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  const unseen = (g) => g.stories.some((s) => !seen.has(s.id))
  const list = useMemo(() => {
    const subs = (groups || []).filter((g) => follows.ids.has(g.shopId) && g.ownerKey !== myUid)
    return [...subs.filter(unseen), ...subs.filter((g) => !unseen(g))]
  }, [groups, follows.ids, seen, myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!account || !follows.loaded || !list.length) return null

  const markSeen = (id) => {
    rememberSeen(id)
    setSeen((s) => (s.has(id) ? s : new Set([...s, id])))
  }

  return (
    <div className="chat-stories" role="list" aria-label={t('chatStoriesTitle')}>
      {list.map((g, k) => (
        <button key={g.shopId} type="button" role="listitem" className="cs-item" onClick={() => { setFrozen(list); setOpen(k) }}>
          <span className={'cs-ring' + (unseen(g) ? ' fresh' : ' seen')}>
            <ShopAvatar shop={g} size={54} />
          </span>
          <span className="cs-name">{g.name}{g.verified && <VerifiedTick size={11} />}</span>
        </button>
      ))}
      {open >= 0 && frozen[open] && (
        <StoryViewer groups={frozen} start={open} myUid={myUid} onSeen={markSeen} onClose={() => setOpen(-1)} onNeedLogin={() => setOpen(-1)} />
      )}
    </div>
  )
}
