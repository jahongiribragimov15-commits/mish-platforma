'use client'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api, VOICE_ERRORS } from '@/lib/api'
import { UPLOAD_ERRORS, fileSize, limitFor } from '@/lib/upload'
import { CHAT_TYPES, CHAT_ACCEPT, normalizeType } from '@/lib/fileTypes'
import { useOutbox, enqueue, retry, cancel, settle, previewOf, threadOf, uuid } from '@/lib/outbox'
import { compressImage } from '@/lib/image'
import AudioPlayer from './AudioPlayer'
import VoiceRecorder from './VoiceRecorder'
import MediaEditor from './MediaEditor'
import PeerProfile from './PeerProfile'
import { playSent } from '@/lib/sendSound'
import { readChat, keepChat, dropChat } from '@/lib/localdb'
import { useOffline, useOnline } from '@/lib/net'
import { SafetySheet } from './SafetyActions'
import Icon, { VerifiedTick } from './Icon'
import { useFullScreen } from '@/lib/useFullScreen'
import { ChatSkeleton } from './Skeleton'
import VaultLogo from './VaultLogo'
import PinFlow from './PinPad'
import ChatStoriesBar from './ChatStoriesBar'
import { usePWA } from './PWA'
import { clearNotes } from '@/lib/push'
import { useLongPress } from '@/lib/useLongPress'
import { lockVault, useVaultOpen, vaultToken } from '@/lib/vault'
import { REACTIONS, EMOJI_SET, firstEmoji } from '@/lib/reactions'
import { swipeHandlers } from '@/lib/swipeReply'
import { startCall, startGroupCall } from '@/lib/calls'
import { GroupCreateSheet, GroupInfoSheet } from './GroupSheets'
import { ComposeSheet, ContactSaveSheet } from './ContactSheets'
import { useContacts, loadContacts } from '@/lib/contacts'
import LocationPicker from './LocationPicker'
import { LocationCard, OfferCard, OfferSheet } from './ChatCards'

const ERRORS = {
  not_configured: 'chatNotReady', auth: 'errRelogin', no_owner: 'chatNoOwner', too_many: 'errTooMany',
  blocked: 'chatBlocked', you_blocked: 'chatYouBlocked', banned: 'errBanned', media_not_ready: 'mediaNotReady',
  saved_not_ready: 'savedNotReady', username_not_ready: 'usernameNotReady',
  // v18
  vault_locked: 'vaultLocked', vault_not_ready: 'vaultNotReady', flags_not_ready: 'flagsNotReady',
  reply_not_ready: 'replyNotReady', react_not_ready: 'reactNotReady', forward_not_ready: 'forwardNotReady',
  edit_not_ready: 'editNotReady', edit_expired: 'editExpired', pin_limit: 'chatPinLimit', not_found: 'chatError',
  // v1.2
  groups_not_ready: 'groupsNotReady', forbidden: 'chatError',
  // v1.4: нарх таклифи
  offer_closed: 'offerClosed', offer_unavailable: 'offerUnavailable',
  ...UPLOAD_ERRORS,
  ...VOICE_ERRORS,
}

// v17: «Shaxsiy seyf» (аввалги номи «Saqlangan xabarlar») ва шахсий ёзишма (эълонсиз) — серверда ҳам шу номлар.
export const SAVED_ID = 'saved'
export const DIRECT_ID = 'dm'
// v1.2: гуруҳ чати (peer — гуруҳ id) ва «🆘 Qo'llab-quvvatlash» (фойдаланувчи учун peer — MIŞ Support).
export const GROUP_ID = 'group'
export const SUPPORT_ID = 'support'
export const SUPPORT_UID = 'mish_support'
// v18: «Chatlar» сарлавҳасини шунча босиб турса — яширин чатлар очилади.
const HIDDEN_HOLD_MS = 4000
const EDIT_HOURS = 48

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

// v18: «Shaxsiy seyf» белгиси — MIŞ Олмос-Сейф (аввалги кўк доирадаги хатчўп ўрнига).
export function SavedAvatar({ size = 40, locked = false }) {
  return <VaultLogo size={size} locked={locked} className="avatar saved-ava" />
}

// v18: суҳбат қатори — босилса очилади, узоқ босилса (ёки ўнг тугма) — «Pin / Yashirish» менюси.
// v1.2: «🆘 Qo'llab-quvvatlash» белгиси.
export function SupportAvatar({ size = 40 }) {
  return <span className="avatar support-ava" style={{ width: size, height: size }}><Icon name="headset" size={Math.round(size * 0.52)} strokeWidth={2} /></span>
}

// Гуруҳ аватари: расм ёки исм ҳарфи + кичик «👥» белгиси.
export function GroupAvatar({ photo, name, size = 40 }) {
  return <span className="group-ava" style={{ width: size, height: size }}><Avatar photo={photo} name={name} size={size} /><i aria-hidden="true"><Icon name="users" size={Math.max(11, Math.round(size * 0.26))} strokeWidth={2.4} /></i></span>
}

const threadSub = (t, th) => (th.kind === 'group' ? '👥 ' + t('groupLabel') : th.support ? t('supportThread') : th.title || (th.listingId === DIRECT_ID ? t('chatDirect') : ''))

function ThreadRow({ th, t, onOpen, onMenu }) {
  const press = useLongPress(() => onMenu(th), { ms: 520, contextFires: true })
  return (
    <button
      type="button"
      className={'thread v14' + (th.pinned ? ' is-pinned' : '') + (th.support ? ' is-support' : '')}
      {...press.bind}
      onClick={() => { if (!press.fired()) onOpen(th) }}
    >
      {th.kind === 'group' ? <GroupAvatar photo={th.photo} name={th.peerName} size={48} /> : th.support && !th.admin ? <SupportAvatar size={48} /> : <Avatar name={th.peerName || 'MIŞ'} size={48} />}
      <span className="thread-main">
        <strong>{th.support && th.admin && <span className="sos-tag">🆘</span>}{th.peerName || 'MIŞ'}</strong>
        <em>{threadSub(t, th)}</em>
        <span className="thread-last">{lastLine(t, th)}</span>
      </span>
      <span className="thread-side">
        <span>{when(th.at)}</span>
        {th.unread > 0
          ? <b className="count-badge">{th.unread}</b>
          : th.pinned ? <Icon name="pinned" size={15} className="thread-pin" title={t('pinnedLabel')} /> : null}
      </span>
    </button>
  )
}

// v1.2: «Shaxsiy seyf» қатори — энди бошқа чатлар каби тартибланади; узоқ босилса — «Pin» менюси.
function SavedRow({ onOpen, onMenu, children }) {
  const press = useLongPress(onMenu, { ms: 520, contextFires: true })
  return (
    <button type="button" className="thread v14 saved-thread" {...press.bind} onClick={() => { if (!press.fired()) onOpen() }}>
      {children}
    </button>
  )
}

// Гуруҳдаги тизим хабарлари: «created», «added:Ali, Vali», «left», «voice:audio».
function systemText(t, m) {
  const [tag, rest] = String(m.body || '').split(/:(.*)/s)
  const name = m.senderName || 'MIŞ'
  if (tag === 'created') return t('grpSysCreated', { name })
  if (tag === 'added') return t('grpSysAdded', { name, who: rest || '' })
  if (tag === 'left') return t('grpSysLeft', { name })
  if (tag === 'voice') return t(rest === 'video' ? 'grpSysVideo' : 'grpSysVoice', { name })
  return m.body
}
const senderColor = (uid) => {
  let h = 0
  for (const ch of String(uid || '')) h = (h * 31 + ch.charCodeAt(0)) % 360
  return `hsl(${h} 62% 45%)`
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

function MessageMedia({ media, local, onOpen, t }) {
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
  // v1.6: ҳали юборилмаган файл — ҳавола эмас, юкланиш фоизи билан.
  if (local) {
    const p = Math.round(local.progress * 100) + '%'
    return (
      <span className="bubble-file">
        <span className="file-ic progress" style={{ '--p': p }}><b>{p}</b></span>
        <span className="file-text"><strong>{media.name || t('kindFile')}</strong><em>{fileSize(media.size)}</em></span>
      </span>
    )
  }
  return (
    <a className="bubble-file" href={media.url + (media.url.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(media.name || 'file')} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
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
  // Локация хабарида ҳавола ўрнига қисқа белги.
  if (/(^|: )📍 Lokatsiya: https:/.test(th.last || '')) return '📍 ' + t('locLabel')
  return th.last || <><Icon name="mic" size={14} /> {t('voiceMessage')}</>
}

// Ички чат: суҳбатлар рўйхати ва харидор ↔ сотувчи ёзишмаси.
export default function ChatModal() {
  const { t, lang, myUid, account, profile, chat, openChat, closeChat, inbox, refreshInbox, blockedSet, unblockPerson, showNotice } = useStore()
  const { push: pushCtl } = usePWA()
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
  const [lightbox, setLightbox] = useState('')
  // v1.2: композердаги ягона «+» тугмаси менюси (Mediateka / Kamera / Fayl).
  const [attachOpen, setAttachOpen] = useState(false)
  const [aiTyping, setAiTyping] = useState(false)
  // v1.4: эълон чатидаги савдо маълумоти, локация танлаш ва нарх таклифи ойналари.
  const [deal, setDeal] = useState(null)
  const [locPick, setLocPick] = useState(null) // { initial }
  const [offer, setOffer] = useState(null) // { replyTo, offered, currency }
  // v17: чат бўлимидаги қидирув (@username ёки исм).
  const [query, setQuery] = useState('')
  const [found, setFound] = useState({ q: '', results: [], loading: false, warn: '' })
  // v18: яширин чатлар, қатор менюси, PIN ойнаси, хабарни таҳрирлаш.
  const [view, setView] = useState('') // '' | 'hidden'
  const [hiddenThreads, setHiddenThreads] = useState(null)
  const [rowMenu, setRowMenu] = useState(null)
  const [pinFlow, setPinFlow] = useState(null) // { mode, purpose, then, id }
  // Ҳар сўров — янги PIN ойнаси (аввалгисининг ҳолати қолмаслиги учун id).
  const askPin = (flow) => setPinFlow({ ...flow, id: Date.now() })
  const [editing, setEditing] = useState(null)
  // v19.1: узатиш ойнаси ва иккиланган босиш (❤️).
  const [fwdMsg, setFwdMsg] = useState(null)
  const [fwdBusy, setFwdBusy] = useState(false)
  const tapRef = useRef({ id: '', at: 0 })
  // v19.2: жавоб (иқтибос), ўнгга суриш ва «+» эмодзи танлагич.
  const [replyTo, setReplyTo] = useState(null)
  const [emojiFor, setEmojiFor] = useState(null)
  const [emojiText, setEmojiText] = useState('')
  const swipeRef = useRef({ cur: null, swipedAt: 0 })
  const vaultOpen = useVaultOpen()
  const contacts = useContacts()
  const hiddenRef = useRef(null)
  const loadHiddenRef = useRef(null)
  const titlePress = useLongPress(() => hiddenRef.current?.(), { ms: HIDDEN_HOLD_MS, track: true })
  const open = !!chat && !!account
  const listingId = chat?.listingId || ''
  const peer = chat?.peer || ''
  // v1.6: хабар навбати — юборилаётган хабарлар сервер рўйхатига қўшиб кўрсатилади.
  const thread = listingId ? threadOf(listingId, peer) : ''
  const threadRef = useRef('')
  threadRef.current = open ? thread : ''
  const loadSeq = useRef({ last: 0, shown: 0 })
  const loadedAt = useRef(0)
  const infoRef = useRef(null) // { thread, peer, deal } — телефонда сақлаш учун
  const offline = useOffline()
  const goneRef = useRef(new Set()) // ўчирилган хабарлар: кеч келган эски рўйхат уларни қайтармасин
  const aiTimer = useRef(0)
  const dealRef = useRef({ key: '', id: '' })
  const outbox = useOutbox()
  const shown = useMemo(() => {
    const mine = outbox.filter((x) => x.thread === thread)
    // Seyf қулфланган (рўйхат йўқ) — навбатдаги ёзувлар ҳам кўринмайди.
    if (!mine.length || (listingId === SAVED_ID && !messages)) return messages
    const have = new Set((messages || []).map((m) => m.id))
    const fresh = mine.filter((x) => !have.has(x.id))
    const sent = fresh.filter((x) => x.status === 'sent').map((x) => x.message)
    const list = sent.length ? [...(messages || []), ...sent].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) : messages || []
    return [...list, ...fresh.filter((x) => x.status !== 'sent').map((x) => ({ ...x.message, local: { status: x.status, progress: x.progress, error: x.error, posting: !!x.posting } }))]
  }, [messages, outbox, thread])
  const inThread = !!listingId
  const isSaved = listingId === SAVED_ID
  const savedAt = useRef(0)
  const loadRef = useRef(null)
  const isGroup = listingId === GROUP_ID
  const isSupport = listingId === SUPPORT_ID
  // Админ фойдаланувчининг қўллаб-қувватлаш ёзишмасини очган (MIŞ Support номидан жавоб беради).
  const supportAdmin = isSupport && peer !== SUPPORT_UID
  const qClean = query.trim()

  useFullScreen(panelRef, open)

  // v1.2.1: «Kontaktlarim» — сақланган исмлар чат рўйхатида ва сарлавҳада дарҳол кўринади.
  useEffect(() => { if (open) loadContacts(account, myUid) }, [open, account, myUid])

  useEffect(() => { setBg(readBg()) }, [])

  const load = useCallback(async (withInfo) => {
    if (!listingId || !peer) return
    // Кеч келган жавоб (бошқа чатники ёки эскироғи) экрандагини бузмасин.
    const seq = ++loadSeq.current.last
    const startedAt = Date.now()
    const away = () => threadRef.current !== threadOf(listingId, peer)
    const show = (list) => {
      if (seq < loadSeq.current.shown) return
      loadSeq.current.shown = seq
      loadedAt.current = startedAt
      const next = goneRef.current.size ? list.filter((m) => !goneRef.current.has(m.id)) : list
      setMessages(next)
      return next
    }
    // v1.7: телефон хотирасига (seyf, яширин чат ва админ ёзишмаси сақланмайди).
    const keep = (list, info) => {
      const key = threadOf(listingId, peer)
      if (info) infoRef.current = { thread: key, ...info }
      if (!list || chat?.fromHidden || infoRef.current?.thread !== key || (listingId === SUPPORT_ID && peer !== SUPPORT_UID)) return
      keepChat(myUid, key, { messages: list, peer: infoRef.current.peer, deal: infoRef.current.deal })
    }
    if (listingId === SAVED_ID) {
      const r = await api('/api/saved', { account })
      if (away()) return
      if (r.ok) { show(r.messages); setError(''); savedAt.current = Date.now() }
      // v18: PIN қўйилган, seyf ёпиқ — PIN ойнаси.
      else if (r.error === 'vault_locked') { setMessages(null); askPin({ mode: 'unlock', purpose: 'saved', then: 'reload' }) }
      else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
      return
    }
    if (listingId === GROUP_ID) {
      // v1.2: гуруҳ хабарлари; ovozli suhbat ҳолати ҳар сўровда янгиланади.
      const r = await api(`/api/groups/messages?id=${encodeURIComponent(peer)}${withInfo ? '&info=1' : '&call=1'}`, { account })
      if (away()) return
      if (r.ok) {
        keep(show(r.messages), withInfo && { peer: r.group ? { ...r.group, call: null } : null, deal: null })
        if (withInfo) setPeerData(r.group || null)
        else if (r.group) setPeerData((d) => (d ? { ...d, call: r.group.call || null } : d))
        setError('')
      } else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
      return
    }
    const r = await api(`/api/chat?listing=${encodeURIComponent(listingId)}&peer=${encodeURIComponent(peer)}${withInfo ? '&info=1' : ''}`, { account })
    if (away()) return
    if (r.ok) {
      if (r.blocked) { show(r.messages); dropChat(myUid, threadOf(listingId, peer)) }
      else keep(show(r.messages), withInfo && { peer: r.peer || null, deal: r.deal || null })
      if (withInfo) { setPeerData(r.peer || null); setDeal(r.deal || null) }
      setError('')
    } else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
  }, [listingId, peer, account, chat?.fromHidden])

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
    setError(inThread && !peer ? 'chatNoOwner' : '')
    setQuery(inThread ? '' : chat?.search || '')
    setEditing(null)
    setReplyTo(null)
    setEmojiFor(null)
    setRowMenu(null)
    setAttachOpen(false)
    setAiTyping(false)
    setDeal(null)
    setLocPick(null)
    setOffer(null)
    countRef.current = 0
    loadedAt.current = 0
    if (!inThread) {
      // Яширин чатдан орқага қайтилса — яна «Yashirin chatlar» рўйхати.
      const back = chat?.view === 'hidden'
      setView(back ? 'hidden' : '')
      if (back) loadHiddenRef.current?.()
      // Интернетсиз сақланган рўйхат кўринаверади (тепада «Offlayn rejim» белгиси бор).
      refreshInbox().then((r) => { setInboxLoaded(true); if (r && !r.ok && !(r.error === 'network' && inbox.threads.length)) setError(ERRORS[r.error] || 'chatError') })
      return
    }
    // «Saqlangan xabarlar»ни фақат шу қурилма ўзгартиради — тез-тез сўраш шарт эмас.
    if (listingId === SAVED_ID) { load(); return }
    // Аввал телефонда сақлангани, кейин сервердаги янгиси.
    const key = threadOf(listingId, peer)
    if (!chat?.fromHidden) {
      readChat(myUid, key).then((old) => {
        if (!old?.messages || threadRef.current !== key || loadedAt.current) return
        infoRef.current = { thread: key, peer: old.peer, deal: old.deal }
        setMessages((now) => now || old.messages.filter((m) => !goneRef.current.has(m.id)))
        setPeerData((now) => now || old.peer || null)
        setDeal((now) => now || old.deal || null)
      })
    }
    load(true).then(() => refreshInbox())
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 4000)
    return () => clearInterval(id)
  }, [open, listingId, peer]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Юборилмай қолган хабар остида тугмалар чиқади — улар ҳам кўриниши керак.
    const n = (shown?.length || 0) + (shown || []).filter((m) => m.local?.status === 'failed').length
    if (n > countRef.current && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    countRef.current = n
  }, [shown])

  // Очилган меню экран остида қолиб кетмасин.
  useEffect(() => {
    if (activeMsg) document.getElementById('msg-' + activeMsg)?.querySelector('.msg-actions')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [activeMsg])

  // Сервер рўйхатида пайдо бўлган хабар навбатдан олинади.
  useEffect(() => {
    if (messages && thread) settle(thread, new Set(messages.map((m) => m.id)), loadedAt.current)
  }, [messages, thread])

  // Навбатдаги хабар кетди (✓) — рўйхат ва инбокс янгиланади (кетма-кет хабарлар учун бир марта).
  const sentKey = outbox.filter((x) => x.thread === thread && x.status === 'sent').map((x) => x.id).join()
  useEffect(() => {
    if (!open || !sentKey) return undefined
    const id = setTimeout(() => { load(); refreshInbox() }, 350)
    return () => clearTimeout(id)
  }, [sentKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Чат очилди — унинг билдиришномаси экрандан олинади.
  useEffect(() => {
    if (!open || !thread) return undefined
    const clear = () => { if (document.visibilityState === 'visible') clearNotes((tag) => tag.startsWith('chat|' + thread + '|')) }
    clear()
    document.addEventListener('visibilitychange', clear)
    return () => document.removeEventListener('visibilitychange', clear)
  }, [open, thread])

  // Интернет қайтди — чат дарҳол янгиланади (суҳбатдош маълумоти билан).
  useOnline(() => { if (open && inThread && peer && !isSaved) load(true) })
  // v1.8.5: seyf файлларининг вақтинчалик ҳаволалари 15 дақиқада эскиради — seyf очиқ турганда
  // 12 дақиқада бир (ва илова қайта очилганда) рўйхат янгиланади.
  loadRef.current = load
  useEffect(() => {
    if (!open || !isSaved) return undefined
    const fresh = () => { if (savedAt.current && Date.now() - savedAt.current > 12 * 60000) loadRef.current?.() }
    const timer = setInterval(fresh, 60000)
    const wake = () => { if (document.visibilityState === 'visible') fresh() }
    document.addEventListener('visibilitychange', wake)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake) }
  }, [open, isSaved])

  // v1.6: push келди — очиқ чат 4 сония кутмасдан янгиланади.
  useEffect(() => {
    if (!open || !thread || listingId === SAVED_ID) return undefined
    const onPush = () => load()
    window.addEventListener('mish-push', onPush)
    return () => window.removeEventListener('mish-push', onPush)
  }, [open, load]) // eslint-disable-line react-hooks/exhaustive-deps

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

  // v18: чат ёпилса — seyf ва яширин чатлар яна қулфланади.
  useEffect(() => {
    if (open) return
    lockVault()
    setView('')
    setHiddenThreads(null)
    setPinFlow(null)
  }, [open])

  if (!open) return null

  const blockedPeer = inThread && !!peer && !isGroup && blockedSet.has(peer)
  // v1.2.1: шахсий ва эълон чатларидаги одамни контактга сақлаш мумкин (гуруҳ, seyf, дўкон ва қўллаб-қувватлашдан ташқари).
  const contactable = inThread && !!peer && !isSaved && !isGroup && !isSupport && !listingId.startsWith('shop-') && peerData?.kind !== 'shop'
  const contact = contactable ? contacts.byUid[peer] || null : null
  const peerName = isSaved ? t('savedMessages') : contact?.name || peerData?.name || chat.peerName || (isSupport ? 'MIŞ Support' : t('chatSeller'))
  const canWrite = inThread && peer && !blockedPeer
  const canLocate = canWrite && !isSupport
  // Нарх таклифи — фақат эълон чатида ва фақат харидорга.
  const canOffer = canWrite && !!deal && !deal.mine
  // Қайси таклифга жавоб берилган: { таклиф id: жавоб тури }.
  const answered = new Map((messages || []).filter((m) => m.card?.ref).map((m) => [m.card.ref, m.card.type]))
  const peerSub = isGroup
    ? (peerData?.members ? t('groupMembersN', { n: peerData.members.length }) : '👥 ' + t('groupLabel'))
    : isSupport ? (supportAdmin ? '🆘 ' + t('supportThread') : t('supportPeerSub'))
      : chat.title || (peerData?.username ? '@' + peerData.username : listingId === DIRECT_ID ? t('chatDirect') : '')
  // v1.2: 📞 / 📹 — шахсий чатлар ва гуруҳларда (seyf ва қўллаб-қувватлашда эмас).
  const canCall = canWrite && !isSaved && !isSupport
  const call = (kind) => {
    setMenu(false)
    if (isGroup) startGroupCall({ groupId: peer, groupName: peerName, kind })
    else startCall({ peer, name: peerName, photo: peerData?.photo || '', kind })
  }
  // v18: seyf PIN ҳолати (сервердан, инбокс билан бирга келади).
  const vaultPin = !!inbox.vault?.pin
  const savedLocked = vaultPin && !vaultOpen
  // Амал пайтида — жорий ҳолат (render'даги қиймат эскирган бўлиши мумкин: PIN ҳозиргина терилган).
  const lockedNow = () => vaultPin && !vaultToken()
  const inHidden = !inThread && view === 'hidden'

  // Қидирув: мавжуд суҳбатлар (шу ерда) + сервердан топилганлар.
  const searching = !inThread && !inHidden && qClean.length > 0
  const needle = qClean.replace(/^@+/, '').toLowerCase()
  // v1.2.1: контактга сақланган одам — рўйхатда сақланган исми билан.
  const named = (th) => {
    const c = th.kind !== 'group' && !th.support && !String(th.listingId || '').startsWith('shop-') ? contacts.byUid[th.peer] : null
    return c ? { ...th, peerName: c.name } : th
  }
  const visibleThreads = inbox.threads.filter((th) => th.kind === 'group' || !blockedSet.has(th.peer)).map(named)
  // v1.2: «Shaxsiy seyf» ҳам рўйхатда бошқалар каби: мустаҳкамланганлар тепада, қолгани — охирги хабар вақти бўйича.
  const savedItem = { saved: true, pinned: inbox.saved?.pinned || '', at: inbox.saved?.at || '' }
  const byRecent = (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (a.pinned && b.pinned ? Date.parse(b.pinned) - Date.parse(a.pinned) : (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
  const listItems = [savedItem, ...visibleThreads].sort(byRecent)
  const localHits = searching ? visibleThreads.filter((th) => `${th.peerName} ${th.title}`.toLowerCase().includes(needle)) : []
  const savedHit = searching && !!needle && [t('savedMessages'), 'saved', 'saqlangan', 'seyf', 'shaxsiy'].some((s) => s.toLowerCase().includes(needle))
  const globalHits = found.results.filter((x) => !blockedSet.has(x.peer))
  // Ичидаги суҳбат рўйхатда қандай белгиланган (мустаҳкам / яширин).
  const thisThread = inThread && !isSaved
    ? inbox.threads.find((th) => th.listingId === listingId && th.peer === peer) || (hiddenThreads || []).find((th) => th.listingId === listingId && th.peer === peer) || null
    : null

  // Узатиш рўйхати: гуруҳ ва қўллаб-қувватлаш ёзишмалари бундан мустасно.
  const fwdTargets = visibleThreads.filter((th) => th.kind !== 'group' && !th.support)

  const startWith = (x) => {
    setQuery('')
    if (x.kind === 'shop') openChat({ listingId: 'shop-' + x.shopId, peer: x.peer, title: x.name, peerName: x.name, fromList: true })
    else openChat({ listingId: DIRECT_ID, peer: x.peer, title: '', peerName: x.name, fromList: true })
  }
  const enterSaved = () => openChat({ listingId: SAVED_ID, peer: 'me', title: '', peerName: t('savedMessages'), fromList: true })
  // PIN қўйилган бўлса — аввал замонавий PIN ойнаси.
  const openSaved = () => {
    if (lockedNow()) { askPin({ mode: 'unlock', purpose: 'saved', then: 'saved' }); return }
    enterSaved()
  }
  const openThread = (th) => openChat({ listingId: th.listingId, peer: th.peer, title: th.title, peerName: th.peerName, fromList: true, fromHidden: !!th.hidden })
  // v1.2: янги гуруҳ очилгач — дарҳол ичига кирамиз.
  const groupCreated = (g) => {
    setSheet('')
    refreshInbox()
    openChat({ listingId: GROUP_ID, peer: g.id, title: '', peerName: g.name, fromList: true })
  }
  const groupLeft = () => {
    setSheet('')
    refreshInbox()
    openChat({})
  }

  // v18: яширин чатлар — «Chatlar» сарлавҳасини 4 сония босиб туриш (PIN бўлса — аввал PIN).
  const loadHidden = async () => {
    const r = await api('/api/chat?hidden=1', { account })
    if (r.ok) { setHiddenThreads(r.threads || []); return true }
    if (r.error === 'vault_locked') askPin({ mode: 'unlock', purpose: 'hidden', then: 'hidden' })
    else showNotice(t(ERRORS[r.error] || 'chatError'), 'error')
    return false
  }
  const showHidden = async () => {
    if (lockedNow()) { askPin({ mode: 'unlock', purpose: 'hidden', then: 'hidden' }); return }
    setQuery('')
    setHiddenThreads(null)
    setView('hidden')
    if (!(await loadHidden())) setView('')
  }
  hiddenRef.current = showHidden
  loadHiddenRef.current = loadHidden

  const pinDone = (result) => {
    const flow = pinFlow || {}
    setPinFlow(null)
    refreshInbox()
    if (result?.reset) showNotice(t('pinResetDone'), 'shield')
    else if (flow.mode === 'set') showNotice(t('pinSetDone'), 'shield')
    else if (flow.mode === 'change') showNotice(t('pinChangedDone'), 'shield')
    else if (flow.mode === 'remove') showNotice(t('pinRemovedDone'))
    if (flow.then === 'saved') enterSaved()
    else if (flow.then === 'hidden') showHidden()
    else if (flow.then === 'reload') load()
  }
  const pinCancel = () => {
    const flow = pinFlow || {}
    setPinFlow(null)
    // Seyf ичида PIN сўралиб, бекор қилинса — рўйхатга қайтамиз.
    if (flow.then === 'reload' && isSaved) openChat({})
  }
  const pinAction = (mode) => {
    setMenu(false)
    if (inbox.vault && inbox.vault.ready === false) { showNotice(t('vaultNotReady'), 'error'); return }
    askPin({ mode, purpose: 'saved', then: '' })
  }

  // v18: чатни юқорига мустаҳкамлаш / яшириш.
  const flag = async (th, action) => {
    setRowMenu(null)
    setMenu(false)
    const r = await api('/api/chat/flags', { account, method: 'POST', body: { listingId: th.listingId, peer: th.peer || 'me', action } })
    if (!r.ok) { showNotice(t(ERRORS[r.error] || 'chatError', { n: r.limit || 5 }), 'error'); return }
    showNotice(t({ pin: 'chatPinnedDone', unpin: 'chatUnpinnedDone', hide: 'chatHiddenDone', unhide: 'chatUnhiddenDone' }[action]), action === 'hide' ? 'shield' : undefined)
    await refreshInbox()
    if (view === 'hidden') loadHidden()
    // Ичидан яширилса — рўйхатга қайтамиз (чат энди у ерда кўринмайди).
    if (inThread && action === 'hide') openChat({})
  }

  // Хабар амаллари: «Shaxsiy seyf'ga saqlash», нусхалаш, таҳрирлаш, ўчириш.
  const toSaved = async (m) => {
    setActiveMsg('')
    const r = await api('/api/saved', { account, method: 'POST', body: { fromMessage: m.id } })
    if (r.ok) { showNotice(t('savedDone'), 'shield'); refreshInbox() } else showNotice(t(ERRORS[r.error] || 'chatError'), 'error')
  }
  // v19.1: реакция — аввал дарҳол кўрсатилади, сўнг сервер жавоби билан тенглаштирилади (бир одам — бир реакция).
  const withReaction = (list, emoji) => {
    const mineNow = (list || []).find((r) => r.mine)?.emoji
    let next = (list || []).map((r) => (r.mine ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0)
    if (mineNow !== emoji) {
      const hit = next.find((r) => r.emoji === emoji)
      next = hit ? next.map((r) => (r === hit ? { ...r, count: r.count + 1, mine: true } : r)) : [...next, { emoji, count: 1, mine: true }]
    }
    return next
  }
  const react = async (m, emoji) => {
    setActiveMsg('')
    const before = m.reactions || []
    const setR = (reactions) => setMessages((list) => (list || []).map((x) => (x.id === m.id ? { ...x, reactions } : x)))
    setR(withReaction(before, emoji))
    const r = await api('/api/chat/react', { account, method: 'POST', body: { id: m.id, emoji } })
    if (r.ok) setR(r.reactions)
    else { setR(before); showNotice(t(ERRORS[r.error] || 'chatError'), 'error') }
  }
  // Хабарни исталган чатга (ёки Shaxsiy seyf'га) узатиш: қабул қилувчида «Uzatildi: @username» белгиси билан.
  const forwardTo = async (m, target) => {
    if (fwdBusy) return
    setFwdBusy(true)
    const r = target === 'saved'
      ? await api('/api/saved', { account, method: 'POST', body: { fromMessage: m.id } })
      : await api('/api/chat', { account, method: 'POST', body: { listingId: target.listingId, peer: target.peer, forward: m.id } })
    setFwdBusy(false)
    if (!r.ok) { showNotice(t(ERRORS[r.error] || 'chatError'), 'error'); return }
    setFwdMsg(null)
    showNotice(t(target === 'saved' ? 'savedDone' : 'fwdDone', { name: target === 'saved' ? '' : target.peerName || 'MIŞ' }), target === 'saved' ? 'shield' : undefined)
    if (target !== 'saved' && target.listingId === listingId && target.peer === peer) load()
    refreshInbox()
  }
  const startReply = (m) => {
    setActiveMsg('')
    if (editing) cancelEdit()
    setReplyTo(m)
    setAttachOpen(false)
    setTimeout(() => inputRef.current?.focus(), 60)
  }
  // Иқтибосга босилса — асл хабарга ўтиб, қисқа вақт ажратиб кўрсатилади.
  const jumpTo = (id) => {
    const el = document.getElementById('msg-' + id)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.remove('flash')
    void el.offsetWidth
    el.classList.add('flash')
    setTimeout(() => el.classList.remove('flash'), 1600)
  }
  const quoteLabel = (q) => q.body || t({ image: 'kindPhoto', video: 'kindVideo', voice: 'voiceMessage' }[q.kind] || 'kindFile')
  const bubbleTap = (m) => {
    const now = Date.now()
    if (now - swipeRef.current.swipedAt < 450) return // сурилгандан кейинги тасодифий «click»
    if (m.local) { setActiveMsg((v) => (v === m.id ? '' : m.id)); return }
    // Тез иккинчи босиш — ❤️ (меню очилмайди). Гуруҳ ва қўллаб-қувватлашда реакция йўқ.
    if (!isSaved && !isGroup && !isSupport && !m.system && tapRef.current.id === m.id && now - tapRef.current.at < 320) {
      tapRef.current = { id: '', at: 0 }
      setActiveMsg('')
      const mine = (m.reactions || []).find((r) => r.mine)?.emoji
      if (mine !== REACTIONS[0]) react(m, REACTIONS[0])
      return
    }
    tapRef.current = { id: m.id, at: now }
    setActiveMsg((v) => (v === m.id ? '' : m.id))
  }
  // v1.7: ўз хабарини 1 босишда икки томондан ўчириш. Экрандан дарҳол олинади, хатода қайтади.
  const canRemove = (m) => m.mine && !m.system && !isSupport && (!m.card || m.card.type === 'location')
  const removeMsg = async (m) => {
    setActiveMsg('')
    if (replyTo?.id === m.id) setReplyTo(null)
    if (editing?.id === m.id) cancelEdit()
    goneRef.current.add(m.id)
    cancel(m.id)
    setMessages((list) => (list || []).filter((x) => x.id !== m.id).map((x) => (x.reply?.id === m.id ? { ...x, reply: null } : x)))
    const r = await api((isGroup ? '/api/groups/messages?id=' : '/api/chat?id=') + encodeURIComponent(m.id), { account, method: 'DELETE', timeout: 25000 })
    if (!r.ok) { goneRef.current.delete(m.id); showNotice(t(ERRORS[r.error] || 'msgDeleteFailed'), 'error') }
    load()
    refreshInbox()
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
  // Ўзи юборган хабар: овозли хабар ва бошқадан узатилгани таҳрирланмайди; чатда — 48 соат ичида.
  const canEdit = (m) => {
    if (isGroup || isSupport) return false
    if (!m.mine || m.fwd || m.card || LEGACY_STICKER.test(m.body || '') || (m.voiceUrl && !m.body)) return false
    if (isSaved) return !!(m.body || m.media || m.listing)
    return !!(m.body || m.media) && Date.now() - Date.parse(m.at) < EDIT_HOURS * 3600000
  }
  const startEdit = (m) => {
    setActiveMsg('')
    setEditing(m)
    setText(m.body || '')
    setAttachOpen(false)
    setTimeout(() => inputRef.current?.focus(), 60)
  }
  const cancelEdit = () => { setEditing(null); setText('') }
  const saveEdit = async () => {
    const body = text.trim()
    if (!editing || busy || (!body && !editing.media && !editing.listing)) return
    if (body === (editing.body || '')) { cancelEdit(); return }
    setBusy(true)
    const r = await api(isSaved ? '/api/saved' : '/api/chat', { account, method: 'PATCH', body: { id: editing.id, body } })
    setBusy(false)
    if (!r.ok) {
      if (r.error === 'vault_locked') askPin({ mode: 'unlock', purpose: 'saved', then: '' })
      else setError(ERRORS[r.error] || 'chatError')
      return
    }
    setError('')
    setMessages((list) => (list || []).map((x) => (x.id === editing.id ? { ...x, ...r.message, mine: true } : x)))
    cancelEdit()
    refreshInbox()
  }

  const renderThread = (th) => <ThreadRow key={th.listingId + th.peer} th={th} t={t} onOpen={openThread} onMenu={setRowMenu} />

  const savedRow = (
    <SavedRow key="saved" onOpen={openSaved} onMenu={() => setRowMenu({ saved: true, listingId: SAVED_ID, peer: 'me', peerName: t('savedMessages'), pinned: inbox.saved?.pinned || '' })}>
      <SavedAvatar size={48} />
      <span className="thread-main">
        <strong className="saved-name">
          <span>{t('savedMessages')}</span>
          {vaultPin && <Icon name={savedLocked ? 'lock' : 'unlock'} size={15} strokeWidth={2.2} className={'saved-lock' + (savedLocked ? '' : ' open')} title={t(savedLocked ? 'vaultLockedLine' : 'vaultOpenLine')} />}
        </strong>
        <span className="thread-last">
          {savedLocked || inbox.saved?.locked
            ? <><Icon name="lock" size={13} /> {t('vaultLockedLine')}</>
            : inbox.saved?.at && 'last' in inbox.saved ? lastLine(t, inbox.saved) : t('savedSub')}
        </span>
      </span>
      <span className="thread-side">
        {inbox.saved?.at && <span>{when(inbox.saved.at)}</span>}
        {inbox.saved?.pinned && <Icon name="pinned" size={15} className="thread-pin" title={t('pinnedLabel')} />}
      </span>
    </SavedRow>
  )

  const senderName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || account.name
  // Нарх таклифи ва розилик: қоидани сервер текширади, шунинг учун жавоби кутилади.
  const postDeal = async (payload) => {
    // Жавоб йўлда йўқолиб, шу таклиф қайта босилса — id ўша-ўша, такрорланмайди.
    const key = thread + JSON.stringify(payload)
    if (dealRef.current.key !== key) dealRef.current = { key, id: uuid() }
    const r = await api('/api/chat', { account, method: 'POST', body: { clientId: dealRef.current.id, listingId, peer, senderName, body: '', ...payload } })
    if (r.error !== 'network') dealRef.current = { key: '', id: '' }
    if (!r.ok) { setError(ERRORS[r.error] || 'chatError'); return false }
    setError('')
    await load()
    refreshInbox()
    return true
  }

  // v1.2: оператор жавоб бергунча MIŞ AI хушмуомала жавоб беради (оддий саволларга — дарҳол йўриқнома).
  // Кетма-кет ёзилган хабарларга битта жавоб — охиргисидан кейин.
  const askSupportAi = () => {
    clearTimeout(aiTimer.current)
    const here = () => threadRef.current === threadOf(SUPPORT_ID, SUPPORT_UID)
    aiTimer.current = setTimeout(async () => {
      if (here()) setAiTyping(true)
      const x = await api('/api/support', { account, method: 'POST', body: { action: 'ai', lang } })
      if (!here()) return
      if (x.ok && x.replied) await load()
      setAiTyping(false)
    }, 900)
  }

  // v1.6: хабар дарҳол экранда (🕒), юклаш ва ёзиш — lib/outbox.js'да, орқа фонда (✓).
  const push = (message, rest) => {
    const quote = replyTo && !isSaved && !isSupport ? replyTo : null
    enqueue({
      listingId, peer, senderName,
      replyTo: quote?.id,
      message: {
        ...message,
        ...(quote ? { reply: { id: quote.id, mine: quote.mine, name: quote.senderName || '', body: String(quote.body || '').slice(0, 140), kind: quote.media?.kind || (quote.voiceUrl ? 'voice' : '') } } : {}),
      },
      onSent: isSupport ? (r) => { if (r.ai) askSupportAi() } : undefined,
      ...rest,
    })
    playSent()
    setReplyTo(null)
    setError('')
    setAttachOpen(false)
  }

  const sendText = (e) => {
    e?.preventDefault()
    if (editing) { saveEdit(); return }
    const body = text.trim()
    if (!body || !peer) return
    push({ body }, { payload: { body } })
    setText('')
  }

  const sendVoice = (voice) => push({}, { voice })

  // v1.4: локация юбориш.
  const sendLocation = (point) => {
    setLocPick(null)
    const label = String(point.landmark || '').trim().slice(0, 120)
    push({ card: { type: 'location', lat: point.lat, lng: point.lng, label } }, { payload: { location: { lat: point.lat, lng: point.lng, label } } })
  }
  const openLocation = (initial = null) => { setAttachOpen(false); setActiveMsg(''); setLocPick({ initial }) }
  // v1.4: нарх таклифи, қарши нарх ва розилик.
  const openOffer = (from) => { setAttachOpen(false); setActiveMsg(''); setOffer(from ? { replyTo: from.id, offered: from.card.amount, currency: from.card.currency } : { replyTo: '', offered: 0, currency: deal?.currency }) }
  const sendOffer = async (amount) => {
    if (busy) return
    setBusy(true)
    const ok = await postDeal({ offer: { amount, ...(offer.replyTo ? { replyTo: offer.replyTo } : {}) } })
    setBusy(false)
    if (ok) setOffer(null)
    else { setOffer(null); load() }
  }
  const acceptOffer = async (m) => {
    if (busy) return
    setBusy(true)
    const ok = await postDeal({ accept: m.id })
    setBusy(false)
    if (!ok) load()
  }

  // 📷 / 🖼️: расм ёки видео → муҳаррир.  GIF анимацияси бузилмаслиги учун тўғридан-тўғри кетади.
  const pickMedia = (file) => {
    if (!file) return
    setError('')
    if (file.size > limitFor(file.type)) { setError('fileTooBig'); return }
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : ''
    if (!kind) { sendFile(file); return }
    if (file.type === 'image/gif') { sendFile(file, 'image'); return }
    setDraft({ file, kind })
  }

  const sendEdited = (out) => {
    setDraft(null)
    push(
      { body: out.caption, media: { url: out.preview, kind: out.kind, name: out.name, size: out.size, meta: { w: out.w, h: out.h, ...(out.trim ? { trim: out.trim } : {}) } } },
      { media: { kind: out.kind, preview: out.preview, work: out.work } },
    )
  }

  // 📎: расм, видео, аудио ёки PDF (25 МБ, видео 50 МБ гача) — ҳужжат сифатида, асл ҳолида.
  const sendFile = (file, kind = 'file') => {
    if (!file) return
    // v1.8.3: чатда фақат расм, видео, аудио ва PDF.
    if (!CHAT_TYPES[normalizeType(file.type, file.name)]) { setError('fileNotAllowed'); return }
    if (file.size > limitFor(file.type)) { setError('fileTooBig'); return }
    const preview = kind === 'image' ? URL.createObjectURL(file) : ''
    push(
      { media: { url: preview, kind, name: file.name, size: file.size, meta: {} } },
      { media: { kind, preview, blob: file, name: file.name } },
    )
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

  const back = () => {
    if (inHidden) { setView(''); setHiddenThreads(null); return }
    if (inThread && chat.fromList) openChat(chat.fromHidden ? { view: 'hidden' } : {})
    else closeChat()
  }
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
              <strong><span>{t('savedMessages')}</span>{vaultPin && <Icon name="lock" size={14} strokeWidth={2.3} className="saved-lock" />}</strong>
              <em>{t(vaultPin ? 'vaultProtected' : 'savedSub')}</em>
            </span>
          </div>
        ) : inThread ? (
          <button type="button" className="chat-peer" onClick={() => setSheet(isGroup ? 'group-info' : 'peer')}>
            {isGroup ? <GroupAvatar photo={peerData?.photo} name={peerName} size={38} /> : isSupport && !supportAdmin ? <SupportAvatar size={38} /> : <Avatar photo={peerData?.photo} name={peerName} size={38} />}
            <span className="chat-peer-text">
              <strong><span>{peerName}</span>{peerData?.verified && <VerifiedTick size={15} />}</strong>
              <em>{peerSub}</em>
            </span>
          </button>
        ) : (
          inHidden ? (
            <div className="chat-peer static hidden-title">
              <strong><Icon name="eyeOff" size={18} strokeWidth={2} /> {t('hiddenChats')}</strong>
              <em>{t('hiddenChatsSub')}</em>
            </div>
          ) : (
            // v18: «Chatlar» сарлавҳасини 4 сония босиб турса — яширин чатлар (силлиқ прогресс чизиғи билан).
            <div className={'chat-peer static chat-title-press' + (titlePress.pressing ? ' pressing' : '')} {...titlePress.bind}>
              <strong>{t('chatsTitle')}<Icon name="lock" size={15} strokeWidth={2.2} className="title-lock" /></strong>
              {inbox.unread > 0 && <em>{inbox.unread} {t('chatUnread')}</em>}
              <span className="title-progress" aria-hidden="true"><i /></span>
            </div>
          )
        )}
        {inThread && peer ? (
          <span className="bar-group">
            {canCall && <button type="button" className="bar-btn call" onClick={() => call('audio')} aria-label={t('callAudio')} title={t('callAudio')}><Icon name="phone" size={20} strokeWidth={2} /></button>}
            {canCall && <button type="button" className="bar-btn call" onClick={() => call('video')} aria-label={t('callVideo')} title={t('callVideo')}><Icon name="video" size={22} strokeWidth={1.9} /></button>}
            <button type="button" className={'bar-btn' + (menu ? ' on' : '')} onClick={() => setMenu((v) => !v)} aria-label={t('chatMenu')} aria-expanded={menu}><Icon name="more" size={22} /></button>
          </span>
        ) : inHidden ? (
          <span className="bar-btn ghost" aria-hidden="true" />
        ) : (
          <button type="button" className="bar-btn" onClick={() => setSheet('bg')} aria-label={t('chatBg')}><Icon name="palette" size={21} /></button>
        )}
      </div>

      {/* v1.2: гуруҳ ичида — «🎙️ Ommaviy ovozli suhbat (Voice Chat)». */}
      {isGroup && canWrite && (
        <button type="button" className={'voice-pill' + (peerData?.call ? ' live' : '')} onClick={() => call(peerData?.call?.kind || 'audio')}>
          <span className="voice-pill-ic">🎙️</span>
          <span className="voice-pill-text">
            <strong>{t('voiceChatBtn')}</strong>
            <em>{peerData?.call ? t('voiceChatLive', { n: peerData.call.count }) + ' · ' + peerData.call.names.join(', ') : t('voiceChatSub')}</em>
          </span>
          <span className="voice-pill-go">{t(peerData?.call ? 'callJoin' : 'voiceChatStart')}</span>
        </button>
      )}

      {!inThread && !inHidden && (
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
            {isSaved ? (
              <>
                {/* v18: «Shaxsiy seyf» PIN-коди: ихтиёрий 4 рақам */}
                {!vaultPin ? (
                  <button type="button" role="menuitem" onClick={() => pinAction('set')}><Icon name="lock" size={20} /> {t('pinSet')}</button>
                ) : (
                  <>
                    <button type="button" role="menuitem" onClick={() => pinAction('change')}><Icon name="key" size={20} /> {t('pinChange')}</button>
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); lockVault(); openChat({}) }}><Icon name="lock" size={20} /> {t('vaultLockNow')}</button>
                    <button type="button" role="menuitem" className="danger" onClick={() => pinAction('remove')}><Icon name="unlock" size={20} /> {t('pinRemove')}</button>
                  </>
                )}
                {/* v1.2: seyf'ни ўзи мустаҳкамлаши мумкин. */}
                <button type="button" role="menuitem" onClick={() => flag({ listingId: SAVED_ID, peer: 'me' }, inbox.saved?.pinned ? 'unpin' : 'pin')}><Icon name={inbox.saved?.pinned ? 'unpin' : 'pinned'} size={20} /> {t(inbox.saved?.pinned ? 'chatUnpin' : 'chatPin')}</button>
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('bg') }}><Icon name="palette" size={20} /> {t('chatBg')}</button>
              </>
            ) : isGroup ? (
              <>
                <button type="button" role="menuitem" onClick={() => call('audio')}><span className="menu-emoji">🎙️</span> {t('voiceChatBtn')}</button>
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('group-info') }}><Icon name="users" size={20} /> {t('groupInfo')}</button>
                {thisThread && !thisThread.hidden && (
                  <button type="button" role="menuitem" onClick={() => flag(thisThread, thisThread.pinned ? 'unpin' : 'pin')}><Icon name={thisThread.pinned ? 'unpin' : 'pinned'} size={20} /> {t(thisThread.pinned ? 'chatUnpin' : 'chatPin')}</button>
                )}
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('bg') }}><Icon name="palette" size={20} /> {t('chatBg')}</button>
                <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); setSheet('group-info') }}><Icon name="logout" size={20} /> {t('groupLeave')}</button>
              </>
            ) : isSupport ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('bg') }}><Icon name="palette" size={20} /> {t('chatBg')}</button>
            ) : (
            <>
            {thisThread && !thisThread.hidden && (
              <button type="button" role="menuitem" onClick={() => flag(thisThread, thisThread.pinned ? 'unpin' : 'pin')}><Icon name={thisThread.pinned ? 'unpin' : 'pinned'} size={20} /> {t(thisThread.pinned ? 'chatUnpin' : 'chatPin')}</button>
            )}
            {thisThread && (
              <button type="button" role="menuitem" onClick={() => flag(thisThread, thisThread.hidden ? 'unhide' : 'hide')}><Icon name={thisThread.hidden ? 'eye' : 'eyeOff'} size={20} /> {t(thisThread.hidden ? 'chatUnhide' : 'chatHide')}</button>
            )}
            {contactable && (
              <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('contact') }}><Icon name={contact ? 'pen' : 'user'} size={20} /> {t(contact ? 'contactEdit' : 'contactSave')}</button>
            )}
            <button type="button" role="menuitem" onClick={() => { setMenu(false); setSheet('bg') }}><Icon name="palette" size={20} /> {t('chatBg')}</button>
            {!blockedPeer && <button type="button" role="menuitem" onClick={() => { setMenu(false); setSafety({ mode: 'report', type: 'user', id: peer }) }}><Icon name="flag" size={20} /> {t('reportBtn')}</button>}
            {blockedPeer ? (
              <button type="button" role="menuitem" onClick={() => { setMenu(false); unblockPerson(peer) }}><Icon name="block" size={20} /> {t('unblock')}</button>
            ) : (
              <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(false); setSafety({ mode: 'block', type: 'user', id: peer }) }}><Icon name="block" size={20} /> {t('blockBtn')}</button>
            )}
            </>
            )}
          </div>
        </>
      )}

      <div className={'ai-body chat-body ' + bgClass + (!inThread && !inHidden ? ' has-fab' : '')} ref={bodyRef} style={bg.preset === 'custom' && bg.custom ? { backgroundImage: `url(${bg.custom})` } : undefined}>
        {error && <p className="chat-note">{t(error)}</p>}
        {/* v18: обуна бўлган дўконларнинг фаол историялари (фақат шулар). */}
        {!inThread && !inHidden && !searching && <ChatStoriesBar />}
        {/* v1.6: билдиришномаларни ёқиш таклифи */}
        {!inThread && !inHidden && !searching && pushCtl.bar && (
          <div className="push-card">
            <span className="push-ic"><Icon name="bell" size={21} /></span>
            <span className="push-text"><strong>{t('pushTitle')}</strong><small>{t('pushSub')}</small></span>
            <button type="button" className="push-on" onClick={pushCtl.on} disabled={pushCtl.busy}>{t('pushOn')}</button>
            <button type="button" className="push-x" onClick={pushCtl.hide} aria-label={t('close')}><Icon name="close" size={16} /></button>
          </div>
        )}
        {/* v1.2: «Shaxsiy seyf» энди бошқа чатлар каби тартибланади (1-ўринга мажбуран қўйилмайди). */}
        {!inThread && !inHidden && !searching && listItems.map((x) => (x.saved ? savedRow : renderThread(x)))}
        {!inThread && !inHidden && !searching && !error && !inboxLoaded && inbox.threads.length === 0 && <ChatSkeleton />}
        {!inThread && !inHidden && !searching && !error && inboxLoaded && inbox.threads.length === 0 && (
          <div className="chat-empty"><span className="chat-empty-ic"><Icon name="chat" size={30} /></span><p>{t('chatEmpty')}</p></div>
        )}

        {/* v18: «Yashirin chatlar» — асосий рўйхатда умуман кўринмайди. */}
        {inHidden && (
          <div className="hidden-list">
            <p className="hidden-note"><Icon name="shield" size={16} /> {t(vaultPin ? 'hiddenNotePin' : 'hiddenNote')}</p>
            {hiddenThreads === null && <ChatSkeleton />}
            {hiddenThreads && hiddenThreads.length === 0 && (
              <div className="chat-empty"><span className="chat-empty-ic"><Icon name="eyeOff" size={30} /></span><p>{t('hiddenEmpty')}</p></div>
            )}
            {(hiddenThreads || []).filter((th) => !blockedSet.has(th.peer)).map(named).map(renderThread)}
          </div>
        )}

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
        {canWrite && shown === null && !error && (offline ? <div className="chat-empty"><span className="chat-empty-ic"><Icon name="chat" size={28} /></span><p>{t('offlineNoData')}</p></div> : <ChatSkeleton bubbles />)}
        {canWrite && shown && shown.length === 0 && (isSaved ? (
          <div className="chat-empty saved-empty"><SavedAvatar size={72} /><strong>{t('savedMessages')}</strong><p>{t('savedEmpty')}</p></div>
        ) : (
          <div className="chat-empty">
            {isGroup ? <GroupAvatar photo={peerData?.photo} name={peerName} size={64} /> : isSupport && !supportAdmin ? <SupportAvatar size={64} /> : <Avatar photo={peerData?.photo} name={peerName} size={64} />}
            <p>{t(isGroup ? 'groupStart' : isSupport ? 'supportStart' : 'chatStart')}</p>
          </div>
        ))}
        {inThread && !blockedPeer && (shown || []).map((raw) => {
          // Расм ва овоз ўзимники бўлса, қурилмадаги нусхаси кўрсатилади (серверники қайта юкланмайди).
          const near = raw.mine && !raw.local ? previewOf(raw.id) : ''
          const m = !near ? raw : raw.voiceUrl ? { ...raw, voiceUrl: near } : raw.media?.kind === 'image' ? { ...raw, media: { ...raw.media, url: near } } : raw
          const local = m.local
          const day = dayLabel(t, m.at)
          const showDay = day !== lastDay
          lastDay = day
          const visual = m.media && (m.media.kind === 'image' || m.media.kind === 'video')
          const legacy = LEGACY_STICKER.test(m.body || '')
          const active = activeMsg === m.id
          if (m.system) {
            return (
              <div key={m.id} id={'msg-' + m.id} className="msg-row sys">
                {showDay && <div className="day-chip"><span>{day}</span></div>}
                <div className="sys-chip">{systemText(t, m)}</div>
              </div>
            )
          }
          return (
            <div key={m.id} id={'msg-' + m.id} className={'msg-row' + (m.mine ? ' mine' : '')}>
              {showDay && <div className="day-chip"><span>{day}</span></div>}
              <div
                className={'bubble ' + (m.mine ? 'out' : 'in') + (visual ? ' has-media' : '') + (visual && !m.body && !m.fwd ? ' bare' : '') + (active ? ' active' : '') + (local ? ' ' + local.status : '')}
                onClick={() => bubbleTap(raw)}
                {...(isSaved || isSupport || local ? {} : swipeHandlers(swipeRef.current, () => startReply(m)))}
              >
                {isGroup && !m.mine && <span className="bubble-sender" style={{ color: senderColor(m.sender) }}>{m.senderName || 'MIŞ'}</span>}
                {m.via && <span className={'bubble-via ' + m.via}>{m.via === 'ai' ? '🤖 ' + t('supportAiTag') : '👤 ' + t('supportOperatorTag')}</span>}
                {m.fwd && <span className="bubble-fwd"><Icon name="forward" size={13} strokeWidth={2.2} /> {t('fwdFrom', { name: m.fwd.name })}</span>}
                {m.reply && (
                  <button type="button" className="bubble-reply" onClick={(e) => { e.stopPropagation(); jumpTo(m.reply.id) }}>
                    <strong>{m.reply.mine ? t('replyYou') : m.reply.name || peerName}</strong>
                    <span>{quoteLabel(m.reply)}</span>
                  </button>
                )}
                {m.listing && (
                  <Link className="bubble-listing" href={'/listing/' + m.listing.id} onClick={(e) => { e.stopPropagation(); closeChat() }}>
                    {m.listing.image ? <img src={m.listing.image} alt="" loading="lazy" decoding="async" /> : <span className="bubble-listing-ph"><Icon name="tag" size={22} /></span>}
                    <span className="bubble-listing-text"><em>{t('fwdListing')}</em><strong>{m.listing.title}</strong></span>
                  </Link>
                )}
                {m.media && <MessageMedia media={m.media} local={local} onOpen={setLightbox} t={t} />}
                                {m.voiceUrl && <AudioPlayer src={m.voiceUrl} seconds={m.voiceSeconds} peaks={m.voicePeaks} mine={m.mine} decode />}
                {m.card?.type === 'location' && <LocationCard card={m.card} />}
                {(m.card?.type === 'offer' || m.card?.type === 'offer_ok') && (
                  <OfferCard
                    card={m.card}
                    mine={m.mine}
                    answer={answered.get(m.id)}
                    canAnswer={canWrite}
                    busy={busy}
                    onAccept={() => acceptOffer(m)}
                    onCounter={() => openOffer(m)}
                    onSendAddress={canLocate ? () => openLocation(deal?.point || null) : null}
                  />
                )}
                {legacy ? <span className="bubble-text legacy"><Icon name="sparkle" size={15} /> {t('stickerLabel')}</span> : !m.card && m.body && <span className="bubble-text">{m.body}</span>}
                <small className="bubble-meta">{m.edited && <span className="bubble-edited">{t('editedTag')}</span>}{time(m.at)}
                  {local?.status === 'failed' ? <span className="msg-mark bad" role="img" aria-label={t('msgFailed')}>⚠️</span>
                    : m.mine && !isSaved && <Icon name={!isGroup && m.read ? 'checks' : 'check'} size={15} className={!isGroup && m.read ? 'read' : ''} />}</small>
              </div>
              {local?.status === 'failed' && (
                <div className="msg-failed">
                  <span>{t(ERRORS[local.error] || 'msgFailed')}</span>
                  <button type="button" onClick={() => { setActiveMsg(''); retry(m.id) }}>{t('msgRetry')}</button>
                  <button type="button" onClick={() => { setActiveMsg(''); cancel(m.id) }}>{t('delete')}</button>
                </div>
              )}
              {local?.status === 'sending' && !local.posting && active && (
                <div className="msg-actions">
                  <button type="button" className="msg-act danger" onClick={() => { setActiveMsg(''); cancel(m.id) }}><Icon name="trash" size={15} /> {t('delete')}</button>
                </div>
              )}
              {!isSaved && !isGroup && m.reactions?.length > 0 && (
                <div className="react-pills">
                  {m.reactions.map((r) => (
                    <button key={r.emoji} type="button" className={'react-pill' + (r.mine ? ' mine' : '')} onClick={() => react(m, r.emoji)} aria-pressed={r.mine}>
                      <span>{r.emoji}</span>{r.count > 0 && <b>{r.count}</b>}
                    </button>
                  ))}
                </div>
              )}
              {active && !local && (
                <div className="msg-actions grid">
                  {isGroup || isSupport ? (
                    <>
                      {isGroup && <button type="button" className="msg-act reply" onClick={() => startReply(m)}><Icon name="undo" size={15} strokeWidth={2.2} /> {t('replyBtn')}</button>}
                      {m.body && <button type="button" className="msg-act" onClick={() => copyText(m)}><Icon name="copy" size={15} /> {t('copyText')}</button>}
                      {canRemove(m) && <button type="button" className="msg-act danger" onClick={() => removeMsg(m)}><Icon name="trash" size={16} /> {t('delete')}</button>}
                      {m.via === 'ai' && !supportAdmin && m.body && <button type="button" className="msg-act danger" onClick={() => { setActiveMsg(''); setSafety({ mode: 'report', type: 'ai', id: m.id, context: { place: 'support', question: (shown || []).slice(0, shown.indexOf(raw)).filter((x) => x.mine).pop()?.body || '', answer: m.body } }) }}><Icon name="flag" size={15} /> {t('reportBtn')}</button>}
                    </>
                  ) : isSaved ? (
                    <>
                      {m.body && <button type="button" className="msg-act" onClick={() => copyText(m)}><Icon name="copy" size={15} /> {t('copyText')}</button>}
                      {canEdit(m) && <button type="button" className="msg-act" onClick={() => startEdit(m)}><Icon name="pen" size={15} /> {t('editMsg')}</button>}
                      <button type="button" className="msg-act danger" onClick={() => removeSaved(m)}><Icon name="trash" size={15} /> {t('delete')}</button>
                    </>
                  ) : (
                    <>
                      {/* v19.1: тезкор реакциялар */}
                      <div className="react-bar" role="group" aria-label={t('reactLabel')}>
                        {REACTIONS.map((e) => (
                          <button key={e} type="button" className={'react-btn' + ((m.reactions || []).some((r) => r.mine && r.emoji === e) ? ' on' : '')} onClick={() => react(m, e)}>{e}</button>
                        ))}
                        {/* v19.2: ўз танлаган бошқа эмодзим бўлса — шу ерда кўринади */}
                        {(m.reactions || []).filter((r) => r.mine && !REACTIONS.includes(r.emoji)).map((r) => (
                          <button key={r.emoji} type="button" className="react-btn on" onClick={() => react(m, r.emoji)}>{r.emoji}</button>
                        ))}
                        <button type="button" className="react-btn plus" aria-label={t('emojiMore')} onClick={() => { setActiveMsg(''); setEmojiText(''); setEmojiFor(m) }}><Icon name="plus" size={20} strokeWidth={2.4} /></button>
                      </div>
                      <button type="button" className="msg-act reply" onClick={() => startReply(m)}><Icon name="undo" size={15} strokeWidth={2.2} /> {t('replyBtn')}</button>
                      <button type="button" className="msg-act fwd" onClick={() => { setActiveMsg(''); setFwdMsg(m) }}><Icon name="forward" size={15} strokeWidth={2.1} /> {t('fwdBtn')}</button>
                      {/* v18: 1 босишда «Shaxsiy seyf»га — кимдан олингани билан. */}
                      <button type="button" className="msg-act vault" onClick={() => toSaved(m)}><Icon name="lock" size={15} strokeWidth={2.1} /> {t('savedForward')}</button>
                      {m.body && <button type="button" className="msg-act" onClick={() => copyText(m)}><Icon name="copy" size={15} /> {t('copyText')}</button>}
                      {canEdit(m) && <button type="button" className="msg-act" onClick={() => startEdit(m)}><Icon name="pen" size={15} /> {t('editMsg')}</button>}
                      {canRemove(m) && <button type="button" className="msg-act danger" onClick={() => removeMsg(m)}><Icon name="trash" size={16} /> {t('delete')}</button>}
                      {!m.mine && <button type="button" className="msg-act danger" onClick={() => setSafety({ mode: 'report', type: 'message', id: m.id })}><Icon name="flag" size={15} /> {t('reportBtn')}</button>}
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {aiTyping && (
          <div className="msg-row">
            <div className="bubble in ai-typing"><span className="bubble-via ai">🤖 {t('supportAiTag')}</span><span className="typing-dots"><i /><i /><i /></span></div>
          </div>
        )}
      </div>

      {canWrite && (
        <>
          {shown && shown.length === 0 && !recording && !isSaved && !isGroup && !isSupport && (
            <div className="ai-quick chat-quick">
              {[t('chatQuick1'), t('chatQuick2'), t('chatQuick3')].map((q) => (
                <button key={q} type="button" className="quick-btn" onClick={() => setText(q)}>{q}</button>
              ))}
            </div>
          )}
          {canOffer && !recording && !editing && (
            <div className="deal-bar">
              <button type="button" onClick={() => openOffer(null)}>💰 {t('offerTitle')}</button>
              <button type="button" onClick={() => openLocation()}>📍 {t('locLabel')}</button>
            </div>
          )}
          {/* v18: таҳрирлаш режими — эски матн тепада, ✕ билан бекор қилинади. */}
          {replyTo && !editing && (
            <div className="edit-bar reply-bar">
              <Icon name="undo" size={18} className="edit-bar-ic" />
              <span className="edit-bar-text"><strong>{t('replyingTo', { name: replyTo.mine ? t('replyYou') : (isGroup && replyTo.senderName) || peerName })}</strong><em>{quoteLabel({ body: replyTo.body, kind: replyTo.media?.kind || (replyTo.voiceUrl ? 'voice' : '') })}</em></span>
              <button type="button" className="edit-bar-x" onClick={() => setReplyTo(null)} aria-label={t('cancel')}><Icon name="close" size={18} /></button>
            </div>
          )}
          {editing && (
            <div className="edit-bar">
              <Icon name="pen" size={18} className="edit-bar-ic" />
              <span className="edit-bar-text"><strong>{t('editMsg')}</strong><em>{editing.body || t(editing.media ? 'kindPhoto' : 'fwdListing')}</em></span>
              <button type="button" className="edit-bar-x" onClick={cancelEdit} aria-label={t('cancel')}><Icon name="close" size={18} /></button>
            </div>
          )}
          <form className={'chat-composer' + (recording ? ' rec' : '') + (editing ? ' editing' : '')} onSubmit={sendText}>
            {!recording && (
              <>
                {/* v1.2: бир дона «+» тугмаси — Mediateka / Kamera / Fayl (такрорланган белгилар олиб ташланди). */}
                {!editing && (
                  <span className="attach-wrap">
                    <button type="button" className={'chat-tool more' + (attachOpen ? ' on' : '')} onClick={() => setAttachOpen((v) => !v)} aria-label={t('chatAttach')} aria-expanded={attachOpen} aria-haspopup="menu"><Icon name="plus" size={24} strokeWidth={2.2} /></button>
                    {attachOpen && (
                      <>
                        <span className="attach-scrim" onClick={() => setAttachOpen(false)} />
                        <span className="attach-menu" role="menu">
                          <button type="button" role="menuitem" onClick={() => { setAttachOpen(false); galleryRef.current?.click() }}><span className="att-ic gallery"><Icon name="image" size={20} /></span>{t('attachGallery')}</button>
                          <button type="button" role="menuitem" onClick={() => { setAttachOpen(false); cameraRef.current?.click() }}><span className="att-ic camera"><Icon name="camera" size={20} /></span>{t('attachCamera')}</button>
                          <button type="button" role="menuitem" onClick={() => { setAttachOpen(false); fileRef.current?.click() }}><span className="att-ic file"><Icon name="file" size={20} /></span>{t('attachFile')}</button>
                          {canLocate && <button type="button" role="menuitem" onClick={() => openLocation()}><span className="att-ic place"><Icon name="pin" size={20} /></span>{t('locLabel')}</button>}
                          {canOffer && <button type="button" role="menuitem" onClick={() => openOffer(null)}><span className="att-ic offer"><Icon name="tag" size={20} /></span>{t('offerTitle')}</button>}
                        </span>
                      </>
                    )}
                  </span>
                )}
                <div className="chat-field">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={text}
                    onChange={(e) => { setText(e.target.value); if (attachOpen) setAttachOpen(false) }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && editing) { e.preventDefault(); cancelEdit(); return }
                      if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) sendText(e)
                    }}
                    maxLength={1500}
                    placeholder={t('chatPlaceholder')}
                    enterKeyHint="send"
                  />
                </div>
              </>
            )}
            {(text.trim() || editing) && !recording ? (
              <button type="submit" className="chat-send" disabled={!!editing && (busy || (!text.trim() && !editing.media && !editing.listing))} aria-label={t(editing ? 'editSave' : 'aiSend')}>
                {editing && busy ? <span className="spin light" /> : <Icon name={editing ? 'check' : 'send'} size={21} strokeWidth={2.4} />}
              </button>
            ) : (
              <VoiceRecorder key={listingId + peer} compact onRecording={setRecording} onSend={sendVoice} />
            )}
          </form>
          <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment" hidden onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={galleryRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { pickMedia(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={fileRef} type="file" accept={CHAT_ACCEPT} hidden onChange={(e) => { sendFile(e.target.files?.[0]); e.target.value = '' }} />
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

      {emojiFor && (() => {
        const picked = firstEmoji(emojiText)
        const pick = (e) => { const cur = (messages || []).find((x) => x.id === emojiFor.id) || emojiFor; setEmojiFor(null); react(cur, e) }
        return (
          <div className="modal-overlay sheet-overlay" onClick={() => setEmojiFor(null)}>
            <div className="modal modal-small sheet chat-sheet emoji-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sheet-grip" aria-hidden="true" />
              <div className="modal-head"><h2>{t('emojiTitle')}</h2><button type="button" className="modal-close" onClick={() => setEmojiFor(null)} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
              <div className="modal-body">
                <form className="emoji-input" onSubmit={(e) => { e.preventDefault(); if (picked) pick(picked) }}>
                  <input value={emojiText} onChange={(e) => setEmojiText(e.target.value)} placeholder={t('emojiInputPh')} maxLength={24} autoComplete="off" />
                  <button type="submit" className="btn btn-primary sm" disabled={!picked}>{picked ? <span className="emoji-picked">{picked}</span> : null} {t('emojiGo')}</button>
                </form>
                <div className="emoji-grid">
                  {EMOJI_SET.map((e, i) => <button key={e + i} type="button" onClick={() => pick(e)}>{e}</button>)}
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {fwdMsg && (
        <div className="modal-overlay sheet-overlay" onClick={() => setFwdMsg(null)}>
          <div className="modal modal-small sheet chat-sheet fwd-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="modal-head"><h2>{t('fwdTitle')}</h2><button type="button" className="modal-close" onClick={() => setFwdMsg(null)} aria-label={t('close')}><Icon name="close" size={20} /></button></div>
            <div className="modal-body">
              <p className="fwd-preview"><Icon name="forward" size={14} strokeWidth={2.2} /> {fwdMsg.body || t(fwdMsg.media ? 'kindFile' : fwdMsg.voiceUrl ? 'voiceMessage' : 'chatError')}</p>
              <div className="fwd-list">
                <button type="button" className="thread v14 saved-thread" disabled={fwdBusy} onClick={() => forwardTo(fwdMsg, 'saved')}>
                  <SavedAvatar size={44} />
                  <span className="thread-main"><strong>{t('savedMessages')}</strong><em>{t('savedForwardSub')}</em></span>
                </button>
                {fwdTargets.map((th) => (
                  <button key={th.listingId + th.peer} type="button" className="thread v14" disabled={fwdBusy} onClick={() => forwardTo(fwdMsg, th)}>
                    <Avatar name={th.peerName || 'MIŞ'} size={44} />
                    <span className="thread-main"><strong>{th.peerName || 'MIŞ'}</strong><em>{th.title || (th.listingId === DIRECT_ID ? t('chatDirect') : '')}</em></span>
                  </button>
                ))}
                {fwdTargets.length === 0 && <p className="chat-note">{t('fwdNoChats')}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {sheet === 'peer' && !isGroup && !isSupport && (
        <PeerProfile
          listingId={listingId}
          peer={peer}
          name={peerName}
          data={peerData}
          title={chat.title}
          contactable={contactable}
          messages={messages}
          blocked={blockedPeer}
          onCall={(kind) => { setSheet(''); call(kind) }}
          onSafety={(mode) => { setSheet(''); setSafety({ mode, type: 'user', id: peer }) }}
          onUnblock={() => unblockPerson(peer)}
          onOpenImage={setLightbox}
          onJump={(id) => { setSheet(''); setTimeout(() => jumpTo(id), 80) }}
          onLeave={closeChat}
          onClose={() => setSheet('')}
        />
      )}
      {sheet === 'peer' && isSupport && (
        <div className="modal-overlay sheet-overlay" onClick={() => setSheet('')}>
          <div className="modal modal-small sheet chat-sheet peer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="modal-body">
              {supportAdmin ? <Avatar photo={peerData?.photo} name={peerName} size={86} /> : <SupportAvatar size={86} />}
              <h2>{peerName}{peerData?.verified && <VerifiedTick size={20} />}</h2>
              <p className="modal-sub">{peerSub}</p>
              <button type="button" className="btn btn-ghost" onClick={() => setSheet('')}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* v18: суҳбат қатори менюси — мустаҳкамлаш ва яшириш. */}
      {rowMenu && (
        <div className="modal-overlay sheet-overlay" onClick={() => setRowMenu(null)}>
          <div className="modal modal-small sheet chat-sheet row-sheet" role="dialog" aria-modal="true" aria-label={rowMenu.peerName || 'MIŞ'} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="row-sheet-head">
              {rowMenu.saved ? <SavedAvatar size={44} /> : rowMenu.kind === 'group' ? <GroupAvatar photo={rowMenu.photo} name={rowMenu.peerName} size={44} /> : <Avatar name={rowMenu.peerName || 'MIŞ'} size={44} />}
              <span><strong>{rowMenu.peerName || 'MIŞ'}</strong><em>{rowMenu.saved ? t('savedSub') : threadSub(t, rowMenu)}</em></span>
            </div>
            <div className="row-sheet-list">
              {!rowMenu.hidden && !rowMenu.admin && (
                <button type="button" onClick={() => flag(rowMenu, rowMenu.pinned ? 'unpin' : 'pin')}>
                  <span className="row-ic blue"><Icon name={rowMenu.pinned ? 'unpin' : 'pinned'} size={19} /></span>
                  {t(rowMenu.pinned ? 'chatUnpin' : 'chatPin')}
                </button>
              )}
              {!rowMenu.saved && !rowMenu.admin && <button type="button" onClick={() => flag(rowMenu, rowMenu.hidden ? 'unhide' : 'hide')}>
                <span className="row-ic violet"><Icon name={rowMenu.hidden ? 'eye' : 'eyeOff'} size={19} /></span>
                <span className="row-text">{t(rowMenu.hidden ? 'chatUnhide' : 'chatHide')}{!rowMenu.hidden && <small>{t('chatHideHint')}</small>}</span>
              </button>}
              <button type="button" className="row-cancel" onClick={() => setRowMenu(null)}>{t('cancel')}</button>
            </div>
          </div>
        </div>
      )}

      {/* v1.2.1: ✎ — янги суҳбат: Guruh ochish, Kontaktlarim ва @username қидируви (катта банер ўрнига). */}
      {!inThread && !inHidden && !searching && (
        <button type="button" className="compose-fab" onClick={() => setSheet('compose')} aria-label={t('composeTitle')} title={t('composeTitle')}>
          <Icon name="pen" size={24} strokeWidth={2.1} />
        </button>
      )}
      {sheet === 'compose' && (
        <ComposeSheet onClose={() => setSheet('')} onGroup={() => setSheet('group-new')} onStart={(x) => { setSheet(''); startWith(x) }} />
      )}
      {sheet === 'contact' && contactable && (
        <ContactSaveSheet
          person={{ uid: peer, name: peerData?.name || chat.peerName || '', realName: peerData?.name || chat.peerName || '', photo: peerData?.photo || '', username: peerData?.username || '', verified: !!peerData?.verified }}
          onClose={() => setSheet('')}
        />
      )}
      {sheet === 'group-new' && <GroupCreateSheet onClose={() => setSheet('')} onCreated={groupCreated} />}
      {sheet === 'group-info' && isGroup && peerData && (
        <GroupInfoSheet
          group={peerData}
          myUid={myUid}
          onClose={() => setSheet('')}
          onChanged={() => load(true).then(() => refreshInbox())}
          onLeft={groupLeft}
          onVoice={() => { setSheet(''); call('audio') }}
        />
      )}

      {locPick && (
        <LocationPicker
          initial={locPick.initial}
          landmark={locPick.initial?.landmark || ''}
          withLandmark
          title={t('locSendTitle')}
          doneLabel={t('aiSend')}
          onClose={() => setLocPick(null)}
          onDone={sendLocation}
        />
      )}
      {offer && (
        <OfferSheet price={deal?.price || 0} offered={offer.offered} currency={offer.currency} busy={busy} onSend={sendOffer} onClose={() => setOffer(null)} />
      )}

      {pinFlow && <PinFlow key={pinFlow.id} mode={pinFlow.mode} purpose={pinFlow.purpose} onDone={pinDone} onCancel={pinCancel} />}

      {safety && (
        <SafetySheet
          mode={safety.mode}
          type={safety.type}
          id={safety.id}
          context={safety.context}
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
          instant
          onCancel={() => setDraft(null)}
          onDone={sendEdited}
        />
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox('')} role="dialog" aria-modal="true">
          <img loading="lazy" decoding="async" src={lightbox} alt="" />
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <a className="story-icon" href={lightbox.startsWith('blob:') ? lightbox : lightbox + (lightbox.includes('?') ? '&' : '?') + 'download=photo.jpg'} download="photo.jpg" target="_blank" rel="noopener noreferrer" aria-label="download"><Icon name="download" size={21} /></a>
            <button type="button" className="story-icon" onClick={() => setLightbox('')} aria-label={t('close')}><Icon name="close" size={22} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
