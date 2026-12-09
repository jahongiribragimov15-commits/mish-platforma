'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import Icon, { VerifiedTick } from './Icon'
import SocialLinks from './SocialLinks'
import FollowButton from './FollowButton'
import LikeButton from './LikeButton'
import { recordStoryView } from '@/lib/storyViews'
import { compactNumber } from '@/lib/likes'
import GuideSlide from './GuideSlide'

const IMAGE_MS = 6000

// «47 соат қолди» / «35 дақиқа қолди».
function timeLeft(t, expiresAt) {
  const m = Math.max(0, Math.round((Date.parse(expiresAt) - Date.now()) / 60000))
  return m < 60 ? t('storyLeftMin', { n: Math.max(1, m) }) : t('storyLeft', { n: Math.round(m / 60) })
}

export function ago(t, at) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000))
  if (m < 2) return t('storyNow')
  if (m < 60) return t('storyMinAgo', { n: m })
  return t('storyHourAgo', { n: Math.round(m / 60) })
}

export function ShopAvatar({ shop, size = 40 }) {
  return shop.logo
    ? <img loading="lazy" decoding="async" className="shop-ava" src={shop.logo} alt="" style={{ width: size, height: size }} />
    : <span className="shop-ava letter" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(shop.name || 'M').charAt(0).toUpperCase()}</span>
}

// Тўлиқ экранли история: тепада чизиқлар, чап/ўнг босиш — олдинги/кейинги, ушлаб туриш — пауза.
export default function StoryViewer({ groups, start = 0, myUid, onSeen, onDelete, onClose, onNeedLogin }) {
  const { t, account } = useStore()
  const [g, setG] = useState(start)
  const [i, setI] = useState(0)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(false)
  const videoRef = useRef(null)
  const timer = useRef({})
  const group = groups[g]
  const story = group?.stories[i]
  const official = !!group?.official
  const mine = !!group && !official && group.ownerKey === myUid
  const limit = official ? 60 : 30

  const next = () => {
    if (!group) return
    if (i < group.stories.length - 1) setI(i + 1)
    else if (g < groups.length - 1) { setG(g + 1); setI(0) }
    else onClose()
  }
  const prev = () => {
    if (i > 0) setI(i - 1)
    else if (g > 0) { setG(g - 1); setI(groups[g - 1].stories.length - 1) }
  }

  useEffect(() => {
    if (story) onSeen?.(story.id)
    // Кўрганлар сони: эгасининг ўзи кўргани ҳисобланмайди.
    if (story && !mine && !official) recordStoryView(story.id, account)
    setProgress(0)
  }, [story?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Расм: 6 сония таймер.
  useEffect(() => {
    if (!story || story.mediaType === 'video' || paused) return
    // v18: қўлланма слайдлари — ўз вақти (масалан 10 сония).
    const dur = story.ms || IMAGE_MS
    const began = performance.now() - progress * dur
    let raf
    const step = (now) => {
      const p = (now - began) / dur
      if (p >= 1) { next(); return }
      setProgress(p)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [story?.id, paused]) // eslint-disable-line react-hooks/exhaustive-deps

  // Видео: овоз билан бошлашга уринамиз, браузер рухсат бермаса — овозсиз.
  useEffect(() => {
    const v = videoRef.current
    if (!v || story?.mediaType !== 'video') return
    if (story.trim) v.currentTime = story.trim[0]
    v.muted = muted
    v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}) })
  }, [story?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (paused) v.pause()
    else v.play().catch(() => {})
  }, [paused])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); html.style.overflow = prevOverflow }
  })

  if (!group || !story) return null

  const onVideoTime = (e) => {
    const v = e.currentTarget
    const a = story.trim ? story.trim[0] : 0
    // Қайта ёзилган MP4'да давомийлик номаълум бўлиши мумкин — сақланган қиймат олинади.
    const b = story.trim ? story.trim[1] : Math.min(limit, Number.isFinite(v.duration) ? v.duration : story.duration || limit)
    const p = (v.currentTime - a) / Math.max(0.5, b - a)
    setProgress(Math.max(0, Math.min(1, p)))
    if (v.currentTime >= b - 0.05) next()
  }

  // Босиш: чап учдан бир — орқага, қолгани — олдинга. Ушлаб туриш — пауза.
  const down = () => {
    timer.current.at = Date.now()
    timer.current.hold = setTimeout(() => setPaused(true), 220)
  }
  const up = (e) => {
    clearTimeout(timer.current.hold)
    const held = Date.now() - (timer.current.at || 0) > 220
    setPaused(false)
    if (held) return
    const r = e.currentTarget.getBoundingClientRect()
    if (e.clientX - r.left < r.width / 3) prev()
    else next()
  }

  return createPortal(
    <div className="story-viewer" role="dialog" aria-modal="true" aria-label={group.name}>
      <div className="story-stage">
        {story.mediaType === 'video' ? (
          <video
            key={story.id}
            ref={videoRef}
            className="story-media"
            src={story.mediaUrl}
            playsInline
            autoPlay
            muted={muted}
            onTimeUpdate={onVideoTime}
            onEnded={next}
          />
        ) : story.mediaType === 'guide' ? (
          <GuideSlide key={story.id} story={story} t={t} />
        ) : story.mediaType === 'slide' ? (
          <div key={story.id} className="story-media story-slide">
            <span className="story-slide-ic"><Icon name={story.icon} size={42} strokeWidth={2} /></span>
            <h3>{t(story.title)}</h3>
            <p>{t(story.text)}</p>
          </div>
        ) : (
          <img key={story.id} className="story-media" src={story.mediaUrl} alt="" />
        )}
        {story.overlayUrl && <img className="story-media overlay" src={story.overlayUrl} alt="" />}
        <div className="story-shade top" />
        <div className="story-shade bottom" />

        <div
          className="story-tap"
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={() => { clearTimeout(timer.current.hold); setPaused(false) }}
          onContextMenu={(e) => e.preventDefault()}
        />

        <div className="story-top">
          <div className="story-bars">
            {group.stories.map((s, k) => (
              <span key={s.id}><i style={{ width: (k < i ? 100 : k === i ? progress * 100 : 0) + '%' }} /></span>
            ))}
          </div>
          <div className="story-head">
            <Link href={official ? '/' : '/shop/' + group.slug} className="story-who" onClick={onClose}>
              <ShopAvatar shop={group} size={36} />
              <span>
                <strong>{group.name}{group.verified && <VerifiedTick size={15} />}</strong>
                <em>{official ? t('officialTag') : ago(t, story.at)}</em>
              </span>
            </Link>
            {!mine && !official && <FollowButton shop={group} variant="glass" onNeedLogin={onNeedLogin} />}
            {story.mediaType === 'video' && (
              <button type="button" className="story-icon" onClick={() => { setMuted((m) => !m); if (videoRef.current) videoRef.current.muted = !muted }} aria-label="sound">
                <Icon name={muted ? 'mute' : 'volume'} size={21} />
              </button>
            )}
            {mine && (
              <button type="button" className="story-icon" onClick={() => onDelete?.(story, group)} aria-label={t('storyDelete')} title={t('storyDelete')}>
                <Icon name="trash" size={20} />
              </button>
            )}
            <button type="button" className="story-icon" onClick={onClose} aria-label={t('close')}><Icon name="close" size={22} /></button>
          </div>
        </div>

        <div className="story-foot">
          {story.price && <span className="story-price"><Icon name="tag" size={16} /> {story.price}</span>}
          {story.caption && <p className="story-caption">{story.caption}</p>}
          {official ? null : mine ? (
            // Дўкон эгаси: нечта одам кўрди, лайклар ва қолган вақт.
            <div className="story-stats" title={t('storyStatsHint')}>
              <span className="story-stat views"><Icon name="eye" size={20} /> <b>{t('storyViews', { n: compactNumber(story.views || 0) })}</b></span>
              <span className="story-stat"><Icon name="heart" size={18} strokeWidth={2} /> <b>{compactNumber(story.likes || 0)}</b></span>
              {story.expiresAt && <span className="story-stat left"><Icon name="clock" size={17} /> {timeLeft(t, story.expiresAt)}</span>}
            </div>
          ) : (
            <div className="story-actions">
              <Link href={'/shop/' + group.slug} className="story-cta" onClick={onClose}>
                <Icon name="store" size={19} /> {t('storyOpenShop')} <Icon name="arrowRight" size={18} strokeWidth={2.2} />
              </Link>
              <LikeButton key={story.id} kind="story" id={story.id} count={story.likes || 0} variant="glass" onNeedLogin={onNeedLogin} />
              <SocialLinks {...group.socials} size={36} />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
