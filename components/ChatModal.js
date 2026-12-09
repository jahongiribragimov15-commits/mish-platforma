'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api, uploadVoice, VOICE_ERRORS } from '@/lib/api'
import { uploadFile, UPLOAD_ERRORS, fileSize, limitFor } from '@/lib/upload'
import { compressImage } from '@/lib/image'
import AudioPlayer from './AudioPlayer'
import VoiceRecorder from './VoiceRecorder'
import MediaEditor from './MediaEditor'
import SocialLinks from './SocialLinks'
import { SafetySheet } from './SafetyActions'
import Icon, { VerifiedTick } from './Icon'
import { useFullScreen } from '@/lib/useFullScreen'
import { ChatSkeleton } from './Skeleton'
import { UsernameChip } from './UsernameField'

const ERRORS = {
  not_configured: 'chatNotReady', auth: 'errRelogin', no_owner: 'chatNoOwner', too_many: 'errTooMany',
  blocked: 'chatBlocked', you_blocked: 'chatYouBlocked', banned: 'errBanned', media_not_ready: 'mediaNotReady',
  saved_not_ready: 'savedNotReady', username_not_ready: 'usernameNotReady',
  ...UPLOAD_ERRORS,
}

// v17: «Saqlangan xabarlar» ва шахсий ёзишма (эълонсиз) — серверда ҳам шу номлар.
export const SAVED_ID = 'saved'
export const DIRECT_ID = 'dm'

const LEGACY_STICKER = /^\[\[sticker:[a-z]+\]\]$/
const BG_KEY = 'mish_chat_bg'
export const CHAT_BACKGROUNDS = ['default', 'aurora', 'night', 'mint', 'sand', 'pattern']
const DARK_BG = ['night']

const when = (v) => {
  const d = new Date(v)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
}
const time = (v) => new Date(v).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

function dayLabel(t, v) {
  const d = new Date(v)
  const today = new Date()
  const y = new Date(Date.now() - 86400000)
  if (d.toDateString() === today.toDateString()) return t('today')
  if (d.toDateString() === y.toDateString()) return t('yesterday')
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

const readBg = () => { try { return JSON.parse(localStorage.getItem(BG_KEY) || 'null') || { preset: 'default' } } catch { return { preset: 'default' } } }

// Исмдан барқарор градиент рангли аватар.
export function Avatar({ photo, name, size = 40 }) {
  if (photo) return <img loading="lazy" decoding="async" className="avatar" src={photo} alt="" style={{ width: size, height: size }} referrerPolicy="no-referrer" />
  const s = String(name || 'M')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return (
    <span className="avatar letter" style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${h} 70% 58%), hsl(${(h + 40) % 360} 72% 46%))` }}>
      {s.trim().charAt(0).toUpperCase() || 'M'}
    </span>
  )
}

// v17: «Saqlangan xabarlar» белгиси (Telegram'дагидек кўк доира ичида хатчўп).
export function SavedAvatar({ size = 40 }) {
  return (
    <span className="avatar saved-ava" style={{ width: size, height: size }}>
      <Icon name="bookmark" size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  )
}

function ChatVideo({ media, ratio }) {
  const trim = media.meta?.trim
  return (
    <div className="bubble-media video" style={ratio ? { aspectRatio: String(ratio) } : undefined} onClick={(e) => e.stopPropagation()}>
      <video
        src={media.url + (trim ? `#t=${trim[0]},${trim[1]}` : '')}
        controls
        playsInline
        preload="metadata"
        onTimeUpdate={(e) => { if (trim && e.currentTarget.currentTime > trim[1]) { e.currentTarget.pause(); e.currentTarget.currentTime = trim[0] } }}
      />
      {media.meta?.overlay && <img loading="lazy" decoding="async" className="video-overlay" src={media.meta.overlay} alt="" />}
    </div>
  )
}

function MessageMedia({ media, onOpen, t }) {
  const m = media.meta || {}
  const ratio = m.w && m.h ? Math.max(0.5, Math.min(2, m.w / m.h)) : 0
  if (media.kind === 'image') {
    return (
      <button type="button" className="bubble-media" style={ratio ? { aspectRatio: String(ratio) } : undefined} onClick={(e) => { e.stopPropagation(); onOpen(media.url) }}>
        <img src={media.url} alt="" loading="lazy" />
      </button>
    )
  }
  if (media.kind === 'video') return <ChatVideo media={media} ratio={ratio} />
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(media.name || '')?.[1] || 'file').toUpperCase()
  return (
    <a className="bubble-file" href={media.url + '?download=' + encodeURIComponent(media.name || 'file')} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
      <span className="file-ic"><Icon name="file" size={24} /><b>{ext}</b></span>
      <span className="file-text"><strong>{media.name || t('kindFile')}</strong><em>{fileSize(media.size)}</em></span>
      <Icon name="download" size={20} />
    </a>
  )
}

function lastLine(t, th) {
  if (LEGACY_STICKER.test(th.last || '')) return <><Icon name="sparkle" size={14} /> {t('stickerLabel')}</>
  const kind = th.lastKind
  const icon = { image: 'image', video: 'video', file: 'file', voice: 'mic', listing: 'tag' }[kind]
  const label = { image: 'kindPhoto', video: 'kindVideo', file: 'kindFile', voice: 'voiceMessage', listing: 'fwdListing' }[kind]
  if (icon && !th.last) return <><Icon name={icon} size={14} /> {t(label)}</>
  if (icon) return <><Icon name={icon} size={14} /> {th.last}</>
  return th.last || <><Icon name="mic" size={14} /> {t('voiceMessage')}</>
}

// Ички чат: суҳбатлар рўйхати ва харидор ↔ сотувчи ёзишмаси.
export default function ChatModal() {
  const { t, account, profile, chat, openChat, closeChat, inbox, refreshInbox, blockedSet, unblockPerson, showNotice } = useStore()
  const panelRef = useRef(null)
  const bodyRef = useRef(null)
  const inputRef = useRef(null)
  const cameraRef = useRef(null)
  const galleryRef = useRef(null)
  const fileRef = useRef(null)
  const countRef = useRef(0)
  const [messages, setMessages] = useState(null)
  const [peerData, setPeerData] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [activeMsg, setActiveMsg] = useState('')
  const [inboxLoaded, setInboxLoaded] = useState(false)
  const [menu, setMenu] = useState(false)
  const [sheet, setSheet] = useState('') // '' | 'bg' | 'peer'
  const [safety, setSafety] = useState(null)
  const [bg, setBg] = useState({ preset: 'default' })
  const [draft, setDraft] = useState(null)
  const [draftError, setDraftError] = useState('')
  const [progress, setProgress] = useState(0)
  const [pending, setPending] = useState(null)
  const [lightbox, setLightbox] = useState('')
  const [toolsOpen, setToolsOpen] = useState(false)
  // v17: чат бўлимидаги қидирув (@username ёки исм).
  const [query, setQuery] = useState('')
  const [found, setFound] = useState({ q: '', results: [], loading: false, warn: '' })
  const open = !!chat && !!account
  const listingId = chat?.listingId || ''
  const peer = chat?.peer || ''
  const inThread = !!listingId
  const isSaved = listingId === SAVED_ID
  const qClean = query.trim()

  useFullScreen(panelRef, open)

  useEffect(() => { setBg(readBg()) }, [])

  const load = useCallback(async (withInfo) => {
    if (!listingId || !peer) return
    if (listingId === SAVED_ID) {
      const r = await api('/api/saved', { account })
      if (r.ok) { setMessages(r.messages); setError('') }
      else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
      return
    }
    const r = await api(`/api/chat?listing=${encodeURIComponent(listingId)}&peer=${encodeURIComponent(peer)}${withInfo ? '&info=1' : ''}`, { account })
    if (r.ok) {
      setMessages(r.messages)
      if (withInfo) setPeerData(r.peer || null)
      setError('')
    } else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
  }, [listingId, peer, account])

  useEffect(() => {
    if (!open) return
    setMessages(null)
    setPeerData(null)
    setText('')
    setRecording(false)
    setActiveMsg('')
    setMenu(false)
    setSheet('')
    setSafety(null)
    setDraft(null)
    setPending(null)
    setError(inThread && !peer ? 'chatNoOwner' : '')
    setQuery(inThread ? '' : chat?.search || '')
    countRef.current = 0
    if (!inThread) {
      refreshInbox().then((r) => { setInboxLoaded(true); if (r && !r.ok) setError(ERRORS[r.error] || 'chatError') })
      return
    }
    // «Saqlangan xabarlar»ни фақат шу қурилма ўзгартиради — тез-тез сўраш шарт эмас.
    if (listingId === SAVED_ID) { load(); return }
    load(true).then(() => refreshInbox())
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 4000)
    return () => clearInterval(id)
  }, [open, listingId, peer]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const n = (messages?.length || 0) + (pending ? 1 : 0)
    if (n !== countRef.current && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    countRef.current = n
  }, [messages, pending])

  // Матн майдони ўзи кенгаяди (5 қаторгача).
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(124, el.scrollHeight) + 'px'
  }, [text, open])

  // v17: сервердаги қидирув — одамлар @username бўйича, дўконлар номи бўйича ҳам.
  useEffect(() => {
    if (!open || inThread) return undefined
    if (qClean.replace(/^@+/, '').length < 2) { setFound({ q: '', results: [], loading: false, warn: '' }); return undefined }
    setFound((f) => ({ ...f, loading: true }))
    let alive = true
    const id = setTimeout(async () => {
      const r = await api('/api/username?q=' + encodeURIComponent(qClean), { account })
      if (!alive) return
      setFound({ q: qClean, results: r.ok ? r.results || [] : [], loading: false, warn: r.ok ? r.warn || '' : '' })
    }, 350)
    return () => { alive = false; clearTimeout(id) }
  }, [qClean, open, inThread]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null

  const blockedPeer = inThread && !!peer && blockedSet.has(peer)
  const peerName = isSaved ? t('savedMessages') : peerData?.name || chat.peerName || t('chatSeller')
  const canWrite = inThread && peer && !blockedPeer
  const peerSub = chat.title || (peerData?.username ? '@' + peerData.username : listingId === DIRECT_ID ? t('chatDirect') : '')

  // Қидирув: мавжуд суҳбатлар (шу ерда) + сервердан топилганлар.
  const searching = !inThread && qClean.length > 0
  const needle = qClean.replace(/^@+/, '').toLowerCase()
  const visibleThreads = inbox.threads.filter((th) => !blockedSet.has(th.peer))
  const localHits = searching ? visibleThreads.filter((th) => `${th.peerName} ${th.title}`.toLowerCase().includes(needle)) : []
  const savedHit = searching && !!needle && [t('savedMessages'), 'saved', 'saqlangan'].some((s) => s.toLowerCase().includes(needle))
  const globalHits = found.results.filter((x) => !blockedSet.has(x.peer))

  const startWith = (x) => {
    setQuery('')
    if (x.kind === 'shop') openChat({ listingId: 'shop-' + x.shopId, peer: x.peer, title: x.name, peerName: x.name, fromList: true })
    else openChat({ listingId: DIRECT_ID, peer: x.peer, title: '', peerName: x.name, fromList: true })
  }
  const openSaved = () => openChat({ listingId: SAVED_ID, peer: 'me', title: '', peerName: t('savedMessages'), fromList: true })

  // Хабар амаллари: «Saqlangan xabarlarga yuborish», нусхалаш, ўчириш.
  const toSaved = async (m) => {
    setActiveMsg('')
    const r = await api('/api/saved', { account, method: 'POST', body: { fromMessage: m.id } })
    if (r.ok) { showNotice(t('savedDone')); refreshInbox() } else showNotice(t(ERRORS[r.error] || 'chatError'), 'error')
  }
  const removeSaved = async (m) => {
    setActiveMsg('')
    if (!window.confirm(t('savedDeleteAsk'))) return
    const r = await api('/api/saved?id=' + encodeURIComponent(m.id), { account, method: 'DELETE' })
    if (r.ok) { setMessages((list) => (list || []).filter((x) => x.id !== m.id)); refreshInbox() } else showNotice(t(ERRORS[r.error] || 'chatError'), 'error')
  }
  const copyText = async (m) => {
    setActiveMsg('')
    try { await navigator.clipboard.writeText(m.body); showNotice(t('copied')) } catch { /* нусхалаш имконсиз */ }
  }

  const renderThread = (th) => (
    <button
      key={th.listingId + th.peer}
      type="button"
      className="thread v14"
      onClick={() => openChat({ listingId: th.listingId, peer: th.peer, title: th.title, peerName: th.peerName, fromList: true })}
    >
      <Avatar name={th.peerName || 'MIŞ'} size={48} />
      <span className="thread-main">
        <strong>{th.peerName || 'MIŞ'}</strong>
        <em>{th.title || (th.listingId === DIRECT_ID ? t('chatDirect') : '')}</em>
        <span className="thread-last">{lastLine(t, th)}</span>
      </span>
      <span className="thread-side">
        <span>{when(th.at)}</span>
        {th.unread > 0 && <b className="count-badge">{th.unread}</b>}
      </span>
    </button>
  )

  const savedRow = (
    <button type="button" className="thread v14 saved-thread" onClick={openSaved}>
      <SavedAvatar size={48} />
      <span className="thread-main">
        <strong>{t('savedMessages')}</strong>
        <span className="thread-last">{inbox.saved?.at ? lastLine(t, inbox.saved) : t('savedSub')}</span>
      </span>
      <span className="thread-side">
        {inbox.saved?.at && <span>{when(inbox.saved.at)}</span>}
        <Icon name="pinned" size={15} className="thread-pin" title={t('pinnedLabel')} />
      </span>
    </button>
  )

  const post = async (payload) => {
    if (isSaved) {
      const r = await api('/api/saved', { account, method: 'POST', body: payload })
      if (!r.ok) { setError(ERRORS[r.error] || VOICE_ERRORS[r.error] || 'chatError'); return false }
      setError('')
      await load()
      refreshInbox()
      return true
    }
    const senderName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || account.name
    const r = await api('/api/chat', { account, method: 'POST', body: { listingId, peer, senderName, body: '', ...payload } })
    if (!r.ok) { setError(ERRORS[r.error] || VOICE_ERRORS[r.error] || 'chatError'); return false }
    setError('')
    await load()
    refreshInbox()
    return true
  }

  const sendText = async (e) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || busy || !peer) return
    setBusy(true)
    const ok = await post({ body })
    setBusy(false)
    if (ok) { setText(''); setToolsOpen(false) }
  }

  const sendVoice = async (voice) => {
    setBusy(true)
    setError('')
    const up = await uploadVoice(account, voice)
    if (!up.ok) {
      setBusy(false)
      setError(VOICE_ERRORS[up.error] || ERRORS[up.error] || 'voiceFailed')
      return false
    }
    const ok = await post({ voiceUrl: up.voiceUrl, voiceSeconds: up.voiceSeconds, voicePeaks: voice.peaks })
    setBusy(false)
    return ok
  }

  // 📷 / 🖼️: расм ёки видео → муҳаррир.  GIF анимацияси бузилмаслиги учун тўғридан-тўғри кетади.
  const pickMedia = (file) => {
    if (!file) return
    setError('')
    if (file.size > limitFor(file.type)) { setError('fileTooBig'); return }
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : ''
    if (!kind) { sendFile(file); return }
    if (file.type === 'image/gif') { sendFile(file, 'image'); return }
    setDraftError('')
    setDraft({ file, kind })
  }

  const sendEdited = async (out) => {
    setBusy(true)
    setDraftError('')
    setProgress(0)
    const up = await uploadFile(account, out.blob, { purpose: 'chat', name: out.name, onProgress: setProgress })
    if (!up.ok) { setBusy(false); setDraftError(ERRORS[up.error] || 'uploadFailed'); return }
    let overlay = ''
    if (out.overlay) {
      const ov = await uploadFile(account, out.overlay, { purpose: 'chat', name: 'overlay.png' })
      if (ov.ok) overlay = ov.url
    }
    const ok = await post({
      body: out.caption,
      media: { url: up.url, kind: out.kind, name: out.name, size: out.blob.size, mime: out.blob.type, overlay, trim: out.trim, w: out.w, h: out.h },
    })
    setBusy(false)
    if (ok) setDraft(null)
    else setDraftError('uploadFailed')
  }

  // 📎: исталган файл (25 МБ, видео 50 МБ гача) — ҳужжат сифатида, асл ҳолида.
  const sendFile = async (file, kind = 'file') => {
    if (!file) return
    if (file.size > limitFor(file.type)) { setError('fileTooBig'); return }
    setError('')
    setPending({ name: file.name, size: file.size, progress: 0 })
    const up = await uploadFile(account, file, { purpose: 'chat', name: file.name, onProgress: (p) => setPending((v) => v && { ...v, progress: p }) })
    if (!up.ok) { setPending(null); setError(ERRORS[up.error] || 'uploadFailed'); return }
    await post({ media: { url: up.url, kind, name: file.name, size: file.size, mime: file.type } })
    setPending(null)
  }

  const chooseBg = async (preset, file) => {
    let next = { preset }
    if (file) {
      try {
        next = { preset: 'custom', custom: await compressImage(file, { maxSide: 1280, maxBytes: 360 * 1024, quality: 0.78 }) }
      } catch { showNotice(t('photoError'), 'error'); return }
    }
    try { localStorage.setItem(BG_KEY, JSON.stringify(next)) } catch { if (file) { showNotice(t('chatBgTooBig'), 'error'); return } }
    setBg(next)
  }

  const back = () => (inThread && chat.fromList ? openChat({}) : closeChat())
  const bgClass = 'chat-bg-' + (bg.preset || 'default') + (DARK_BG.includes(bg.preset) || bg.preset === 'custom' ? ' on-dark' : '')

  let lastDay = ''

  return (
    <div className="ai-panel chat-panel chat-v14" ref={panelRef} role="dialog" aria-modal="true">
      <div className="chat-bar">
        <button type="button" className="bar-btn" onClick={back} aria-label={t('back')}><Icon name="back" size={25} strokeWidth={2.1} /></button>
        {isSaved ? (
          <div className="chat-peer">
            <SavedAvatar size={38} />
            <span className="chat-peer-text">
              <strong><span>{t('savedMessages')}</span></strong>
              <em>{t('savedSub')}</em>
            </span>
          </div>
        ) : inThread ? (
          <button type="button" className="chat-peer" onClick={() => setSheet('peer')}>
            <Avatar photo={peerData?.photo} name={peerName} size={38} />
            <span className="chat-peer-text">
              <strong><span>{peerName}</span>{peerData?.verified && <VerifiedTick size={15} />}</strong>
              <em>{peerSub}</em>
            </span>
          </button>
        ) : (
          <div className="chat-peer static"><strong>{t('myMessages')}</strong>{inbox.unread > 0 && <em>{inbox.unread} {t('chatUnread')}</em>}</div>
        )}
        {inThread && peer && !isSaved ? (
          <button type="button" className={'bar-btn' + (menu ? ' on' : '')} onClick={() => setMenu((v) => !v)} aria-label={t('chatMenu')} aria-expanded={menu}><Icon name="more" size={22} /></button>
        ) : (
          <button type="button" className="bar-btn" onClick={() => setSheet('bg')} aria-label={t('chatBg')}><Icon name="palette" size={21} /></button>
        )}
      </div>

      {!inThread && (
        <div className="chat-search">
          <label className="chat-search-box">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('chatSearchPh')}
              aria-label={t('chatSearchPh')}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={40}
            />
            {query && <button type="button" className="chat-search-clear" onClick={() => setQuery('')} aria-label={t('close')}><Icon name="close" size={15} strokeWidth={2.2} /></button>}
          </label>
        </div>
      )}

      {menu && (
        <>
          <div className="pop-scrim" onClick={() => setMenu(false)} />
          <div className="pop-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('bg') }}><Icon name="palette" size={20} /> {t('chatBg')}</button>
            {!blockedPeer && <button type="button" role="menuitem" onClick={() => { setMenu(false); setSafety({ mode: 'report', type: 'user', id: peer }) }}><Icon name="flag" size={20} /> {t('reportBtn')}</button>}
            {blockedPeer ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(false); unblockPerson(peer) }}><Icon name="block" size={20} /> {t('unblock')}</button>
            ) : (
              <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); setSafety({ mode: 'block', type: 'user', id: peer }) }}><Icon name="block" size={20} /> {t('blockBtn')}</button>
            )}
          </div>
        </>
      )}

      <div className={'ai-body chat-body ' + bgClass} ref={bodyRef} style={bg.preset === 'custom' && bg.custom ? { backgroundImage: `url(${bg.custom})` } : undefined}>
        {error && <p className="chat-note">{t(error)}</p>}
        {/* v17: «Saqlangan xabarlar» — доим 1-ўринда, мустаҳкамланган. */}
        {!inThread && !searching && savedRow}
        {!inThread && !searching && !error && !inboxLoaded && inbox.threads.length === 0 && <ChatSkeleton />}
        {!inThread && !searching && !error && inboxLoaded && inbox.threads.length === 0 && (
          <div className="chat-empty"><span className="chat-empty-ic"><Icon name="chat" size={30} /></span><p>{t('chatEmpty')}</p></div>
        )}
        {!inThread && !searching && visibleThreads.map(renderThread)}

        {searching && (
          <div className="chat-found">
            {(savedHit || localHits.length > 0) && <h4 className="chat-sec-title">{t('chatSearchChats')}</h4>}
            {savedHit && savedRow}
            {localHits.map(renderThread)}
            {(globalHits.length > 0 || found.loading) && (
              <h4 className="chat-sec-title">{t('chatSearchGlobal')}{found.loading && <span className="spin" />}</h4>
            )}
            {globalHits.map((x) => (
              <button key={x.kind + (x.shopId || x.peer)} type="button" className="thread v14 found-item" onClick={() => startWith(x)}>
                <Avatar photo={x.photo} name={x.name} size={48} />
                <span className="thread-main">
                  <strong className="found-name"><span>{x.name}</span>{x.verified && <VerifiedTick size={14} />}</strong>
                  {x.username && <em className="found-handle">@{x.username}</em>}
                  <span className="thread-last">
                    <Icon name={x.kind === 'shop' ? 'store' : 'user'} size={14} /> {t(x.kind === 'shop' ? 'chatKindShop' : 'chatKindUser')}
                  </span>
                </span>
                <span className="thread-side found-go"><Icon name="chat" size={20} /></span>
              </button>
            ))}
            {!found.loading && found.q === qClean && !savedHit && localHits.length === 0 && globalHits.length === 0 && (
              <div className="chat-empty found-none">
                <span className="chat-empty-ic"><Icon name="search" size={28} /></span>
                <p>{t('chatSearchNone')}</p>
                <small>{t('chatSearchHint')}</small>
              </div>
            )}
            {qClean.replace(/^@+/, '').length < 2 && !savedHit && localHits.length === 0 && <p className="chat-note">{t('chatSearchHint')}</p>}
            {found.warn && <p className="chat-note">{t('usernameNotReady')}</p>}
          </div>
        )}
        {blockedPeer && (
          <div className="chat-note chat-blocked">
            <span className="chat-empty-ic"><Icon name="block" size={28} /></span>
            <p>{t('chatYouBlocked')}</p>
            <button type="button" className="btn btn-ghost sm" onClick={() => unblockPerson(peer)}>{t('unblock')}</button>
          </div>
        )}
        {canWrite && messages === null && !error && <ChatSkeleton bubbles />}
        {canWrite && messages && messages.length === 0 && (isSaved ? (
          <div className="chat-empty saved-empty"><SavedAvatar size={72} /><strong>{t('savedMessages')}</strong><p>{t('savedEmpty')}</p></div>
        ) : (
          <div className="chat-empty"><Avatar photo={peerData?.photo} name={peerName} size={64} /><p>{t('chatStart')}</p></div>
        ))}
        {inThread && !blockedPeer && (messages || []).map((m) => {
          const day = dayLabel(t, m.at)
          const showDay = day !== lastDay
          lastDay = day
          const visual = m.media && (m.media.kind === 'image' || m.media.kind === 'video')
          const legacy = LEGACY_STICKER.test(m.body || '')
          const active = activeMsg === m.id
          return (
            <div key={m.id} className={'msg-row' + (m.mine ? ' mine' : '')}>
              {showDay && <div className="day-chip"><span>{day}</span></div>}
              <div
                className={'bubble ' + (m.mine ? 'out' : 'in') + (visual ? ' has-media' : '') + (visual && !m.body && !m.fwd ? ' bare' : '') + (active ? ' active' : '')}
                onClick={() => setActiveMsg((v) => (v === m.id ? '' : m.id))}
              >
                {m.fwd && <span className="bubble-fwd"><Icon name="forward" size={13} strokeWidth={2.2} /> {t('fwdFrom', { name: m.fwd.name })}</span>}
                {m.listing && (
                  <Link className="bubble-listing" href={'/listing/' + m.listing.id} onClick={(e) => { e.stopPropagation(); closeChat() }}>
                    {m.listing.image ? <img src={m.listing.image} alt="" loading="lazy" decoding="async" /> : <span className="bubble-listing-ph"><Icon name="tag" size={22} /></span>}
                    <span className="bubble-listing-text"><em>{t('fwdListing')}</em><strong>{m.listing.title}</strong></span>
                  </Link>
                )}
                {m.media && <MessageMedia media={m.media} onOpen={setLightbox} t={t} />}
                {m.voiceUrl && <AudioPlayer src={m.voiceUrl} seconds={m.voiceSeconds} peaks={m.voicePeaks} mine={m.mine} />}
                {legacy ? <span className="bubble-text legacy"><Icon name="sparkle" size={15} /> {t('stickerLabel')}</span> : m.body && <span className="bubble-text">{m.body}</span>}
                <small className="bubble-meta">{time(m.at)}{m.mine && !isSaved && <Icon name={m.read ? 'checks' : 'check'} size={15} className={m.read ? 'read' : ''} />}</small>
              </div>
              {active && (
                <div className="msg-actions">
                  {isSaved ? (
                    <>
                      {m.body && <button type="button" className="msg-act" onClick={() => copyText(m)}><Icon name="copy" size={15} /> {t('copyText')}</button>}
                      <button type="button" className="msg-act danger" onClick={() => removeSaved(m)}><Icon name="trash" size={15} /> {t('delete')}</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="msg-act" onClick={() => toSaved(m)}><Icon name="bookmark" size={15} /> {t('savedForward')}</button>
                      {!m.mine && <button type="button" className="msg-act danger" onClick={() => setSafety({ mode: 'report', type: 'message', id: m.id })}><Icon name="flag" size={15} /> {t('reportBtn')}</button>}
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {pending && (
          <div className="msg-row">
            <div className="bubble out uploading">
              <span className="bubble-file">
                <span className="file-ic progress" style={{ '--p': Math.round(pending.progress * 100) + '%' }}><b>{Math.round(pending.progress * 100)}%</b></span>
                <span className="file-text"><strong>{pending.name}</strong><em>{t('uploading')} · {fileSize(pending.size)}</em></span>
              </span>
            </div>
          </div>
        )}
      </div>

      {canWrite && (
        <>
          {messages && messages.length === 0 && !recording && !isSaved && (
            <div className="ai-quick chat-quick">
              {[t('chatQuick1'), t('chatQuick2'), t('chatQuick3')].map((q) => (
                <button key={q} type="button" className="quick-btn" onClick={() => setText(q)}>{q}</button>
              ))}
            </div>
          )}
          <form className={'chat-composer' + (recording ? ' rec' : '')} onSubmit={sendText}>
            {!recording && (
              <>
                {!text.trim() || toolsOpen ? (
                  <div className="chat-tools">
                    <button type="button" className="chat-tool" onClick={() => cameraRef.current?.click()} aria-label={t('chatCamera')} title={t('chatCamera')}><Icon name="camera" size={22} /></button>
                    <button type="button" className="chat-tool" onClick={() => galleryRef.current?.click()} aria-label={t('chatGallery')} title={t('chatGallery')}><Icon name="image" size={22} /></button>
                    <button type="button" className="chat-tool" onClick={() => fileRef.current?.click()} aria-label={t('chatFile')} title={t('chatFile')}><Icon name="clip" size={22} /></button>
                  </div>
                ) : (
                  <button type="button" className="chat-tool more" onClick={() => setToolsOpen(true)} aria-label={t('chatAttach')}><Icon name="plus" size={22} /></button>
                )}
                <div className="chat-field">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={text}
                    onChange={(e) => { setText(e.target.value); if (toolsOpen && e.target.value) setToolsOpen(false) }}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) sendText(e) }}
                    maxLength={1500}
                    placeholder={t('chatPlaceholder')}
                    enterKeyHint="send"
                  />
                </div>
              </>
            )}
            {text.trim() && !recording ? (
              <button type="submit" className="chat-send" disabled={busy} aria-label={t('aiSend')}>
                {busy ? <span className="spin light" /> : <Icon name="send" size={21} strokeWidth={2.4} />}
              </button>
            ) : (
              <VoiceRecorder key={listingId + peer} compact onRecording={setRecording} onSend={sendVoice} busy={busy} />
            )}
          </form>
          <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment" hidden onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={galleryRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={fileRef} type="file" hidden onChange={(e) => { sendFile(e.target.files?.[0]); e.target.value = '' }} />
        </>
      )}

      {sheet === 'bg' && (
        <div className="modal-overlay sheet-overlay" onClick={() => setSheet('')}>
          <div className="modal modal-small sheet chat-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="modal-head"><h2>{t('chatBgTitle')}</h2><button type="button" className="modal-close" onClick={() => setSheet('')} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
            <div className="modal-body">
              <div className="bg-grid">
                {CHAT_BACKGROUNDS.map((p) => (
                  <button key={p} type="button" className={'bg-swatch chat-bg-' + p + (bg.preset === p ? ' on' : '')} onClick={() => chooseBg(p)}>
                    <span className="bg-demo"><i /><i /></span>
                    <em>{t('bg_' + p)}</em>
                  </button>
                ))}
                <label className={'bg-swatch gallery' + (bg.preset === 'custom' ? ' on' : '')} style={bg.custom ? { backgroundImage: `url(${bg.custom})` } : undefined}>
                  <span className="bg-demo"><Icon name="image" size={26} /></span>
                  <em>{t('chatBgGallery')}</em>
                  <input type="file" accept="image/*" hidden onChange={(e) => { chooseBg('custom', e.target.files?.[0]); e.target.value = '' }} />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {sheet === 'peer' && (
        <div className="modal-overlay sheet-overlay" onClick={() => setSheet('')}>
          <div className="modal modal-small sheet chat-sheet peer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="modal-body">
              <Avatar photo={peerData?.photo} name={peerName} size={86} />
              <h2>{peerName}{peerData?.verified && <VerifiedTick size={20} />}</h2>
              {peerData?.username && <UsernameChip username={peerData.username} />}
              {chat.title && <p className="modal-sub">{chat.title}</p>}
              {peerData?.socials && <SocialLinks {...peerData.socials} size={40} labels />}
              {peerData?.kind === 'shop' && peerData.slug && (
                <Link className="btn btn-primary" href={'/shop/' + peerData.slug} onClick={closeChat}><Icon name="store" size={18} /> {t('storyOpenShop')}</Link>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setSheet('')}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {safety && (
        <SafetySheet
          mode={safety.mode}
          type={safety.type}
          id={safety.id}
          ownerUid={peer}
          ownerName={peerName}
          onClose={() => setSafety(null)}
          onBlocked={() => openChat({})}
        />
      )}

      {draft && (
        <MediaEditor
          file={draft.file}
          kind={draft.kind}
          busy={busy}
          progress={progress}
          error={draftError}
          onCancel={() => { if (!busy) setDraft(null) }}
          onDone={sendEdited}
        />
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox('')} role="dialog" aria-modal="true">
          <img loading="lazy" decoding="async" src={lightbox} alt="" />
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <a className="story-icon" href={lightbox + '?download=photo.jpg'} target="_blank" rel="noopener noreferrer" aria-label="download"><Icon name="download" size={21} /></a>
            <button type="button" className="story-icon" onClick={() => setLightbox('')} aria-label={t('close')}><Icon name="close" size={22} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
