'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api, uploadVoice, VOICE_ERRORS } from '@/lib/api'
import AudioPlayer from './AudioPlayer'
import VoiceRecorder from './VoiceRecorder'
import { useFullScreen } from '@/lib/useFullScreen'
import Sticker, { CHAT_STICKERS, stickerOf, stickerToken } from './Stickers'
import SafetyActions from './SafetyActions'
import { ChatSkeleton } from './Skeleton'

const ERRORS = {
  not_configured: 'chatNotReady', auth: 'errRelogin', no_owner: 'chatNoOwner', too_many: 'errTooMany',
  blocked: 'chatBlocked', you_blocked: 'chatYouBlocked', banned: 'errBanned',
}

const when = (v) => {
  const d = new Date(v)
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
}

// Ички чат: суҳбатлар рўйхати ва харидор ↔ сотувчи ёзишмаси.
export default function ChatModal() {
  const { t, account, profile, chat, openChat, closeChat, inbox, refreshInbox, blockedSet, unblockPerson } = useStore()
  const panelRef = useRef(null)
  const bodyRef = useRef(null)
  const countRef = useRef(0)
  const [messages, setMessages] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [voice, setVoice] = useState(null)
  const [recording, setRecording] = useState(false)
  const [stickers, setStickers] = useState(false)
  const [activeMsg, setActiveMsg] = useState('')
  const [inboxLoaded, setInboxLoaded] = useState(false)
  const open = !!chat && !!account
  const listingId = chat?.listingId || ''
  const peer = chat?.peer || ''
  const inThread = !!listingId

  useFullScreen(panelRef, open)

  const load = useCallback(async () => {
    if (!listingId || !peer) return
    const r = await api(`/api/chat?listing=${encodeURIComponent(listingId)}&peer=${encodeURIComponent(peer)}`, { account })
    if (r.ok) { setMessages(r.messages); setError('') }
    else if (r.error !== 'network') setError(ERRORS[r.error] || 'chatError')
  }, [listingId, peer, account])

  useEffect(() => {
    if (!open) return
    setMessages(null)
    setText('')
    setVoice(null)
    setRecording(false)
    setStickers(false)
    setActiveMsg('')
    setError(inThread && !peer ? 'chatNoOwner' : '')
    countRef.current = 0
    if (!inThread) {
      refreshInbox().then((r) => { setInboxLoaded(true); if (r && !r.ok) setError(ERRORS[r.error] || 'chatError') })
      return
    }
    load().then(() => refreshInbox())
    const id = setInterval(() => { if (document.visibilityState === 'visible') load() }, 4000)
    return () => clearInterval(id)
  }, [open, listingId, peer]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const n = messages?.length || 0
    if (n !== countRef.current && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    countRef.current = n
  }, [messages])

  if (!open) return null

  const blockedPeer = inThread && !!peer && blockedSet.has(peer)

  const send = async (e, sticker) => {
    e?.preventDefault()
    const body = sticker ? stickerToken(sticker) : voice ? '' : text.trim()
    if ((!body && !voice) || busy || !peer) return
    setStickers(false)
    setBusy(true)
    setError('')
    let sound = {}
    if (voice) {
      const up = await uploadVoice(account, voice)
      if (!up.ok) {
        setBusy(false)
        setError(VOICE_ERRORS[up.error] || ERRORS[up.error] || 'voiceFailed')
        return
      }
      sound = { voiceUrl: up.voiceUrl, voiceSeconds: up.voiceSeconds }
    }
    const senderName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || account.name
    const r = await api('/api/chat', { account, method: 'POST', body: { listingId, peer, body, senderName, ...sound } })
    setBusy(false)
    if (!r.ok) { setError(ERRORS[r.error] || VOICE_ERRORS[r.error] || 'chatError'); return }
    if (sticker) { /* матн майдони ўзгармайди */ }
    else if (voice) setVoice(null)
    else setText('')
    await load()
    refreshInbox()
  }

  return (
    <div className="ai-panel chat-panel" ref={panelRef} role="dialog" aria-modal="true">
      <div className="ai-head chat-head">
        <button type="button" className="full-back" onClick={() => (inThread && chat.fromList ? openChat({}) : closeChat())}>← {t('back')}</button>
        <div className="chat-head-title">
          <strong>{inThread ? chat.peerName || t('chatSeller') : '💬 ' + t('myMessages')}</strong>
          {inThread && <span>{chat.title}</span>}
        </div>
        {inThread && peer && !blockedPeer && (
          <div className="chat-safety">
            <SafetyActions type="user" id={peer} ownerUid={peer} ownerName={chat.peerName} onBlocked={() => openChat({})} />
          </div>
        )}
        <button type="button" className="full-close" onClick={closeChat} aria-label={t('close')}>✕</button>
      </div>

      <div className="ai-body" ref={bodyRef}>
        {error && <p className="chat-note">{t(error)}</p>}
        {!inThread && !error && !inboxLoaded && inbox.threads.length === 0 && <ChatSkeleton />}
        {!inThread && !error && inboxLoaded && inbox.threads.length === 0 && <p className="chat-note">{t('chatEmpty')}</p>}
        {!inThread && inbox.threads.filter((th) => !blockedSet.has(th.peer)).map((th) => (
          <button
            key={th.listingId + th.peer}
            type="button"
            className="thread"
            onClick={() => openChat({ listingId: th.listingId, peer: th.peer, title: th.title, peerName: th.peerName, fromList: true })}
          >
            <span className="thread-main">
              <strong>{th.peerName || 'MIŞ'}</strong>
              <em>{th.title}</em>
              <span>{stickerOf(th.last) ? '🖼️ ' + t('stickerLabel') : th.last || '🎙️ ' + t('voiceMessage')}</span>
            </span>
            <span className="thread-side">
              <span>{when(th.at)}</span>
              {th.unread > 0 && <b className="count-badge">{th.unread}</b>}
            </span>
          </button>
        ))}
        {blockedPeer && (
          <div className="chat-note chat-blocked">
            <p>🚫 {t('chatYouBlocked')}</p>
            <button type="button" className="btn btn-ghost sm" onClick={() => unblockPerson(peer)}>{t('unblock')}</button>
          </div>
        )}
        {inThread && peer && !blockedPeer && messages === null && !error && <ChatSkeleton bubbles />}
        {inThread && peer && !blockedPeer && messages && messages.length === 0 && <p className="chat-note">{t('chatStart')}</p>}
        {inThread && !blockedPeer && (messages || []).map((m) => {
          const st = stickerOf(m.body)
          return (
            <div
              key={m.id}
              className={'msg ' + (m.mine ? 'user' : 'ai') + (st ? ' msg-sticker' : '') + (activeMsg === m.id ? ' active' : '')}
              onClick={() => !m.mine && setActiveMsg((v) => (v === m.id ? '' : m.id))}
            >
              {m.voiceUrl && <AudioPlayer src={m.voiceUrl} seconds={m.voiceSeconds} />}
              {st ? <Sticker name={st} size={112} /> : m.body}
              <small>{when(m.at)}{m.mine ? (m.read ? ' ✓✓' : ' ✓') : ''}</small>
              {!m.mine && activeMsg === m.id && (
                <span className="msg-actions" onClick={(e) => e.stopPropagation()}>
                  <SafetyActions type="message" id={m.id} ownerUid={peer} ownerName={chat.peerName} variant="mini" onBlocked={() => openChat({})} />
                </span>
              )}
            </div>
          )
        })}
      </div>

      {inThread && peer && !blockedPeer && (
        <>
          {messages && messages.length === 0 && (
            <div className="ai-quick">
              {[t('chatQuick1'), t('chatQuick2'), t('chatQuick3')].map((q) => (
                <button key={q} type="button" className="quick-btn" onClick={() => setText(q)}>{q}</button>
              ))}
            </div>
          )}
          {stickers && (
            <div className="sticker-tray" role="listbox" aria-label={t('stickerLabel')}>
              {CHAT_STICKERS.map((s) => (
                <button key={s} type="button" className="sticker-pick" onClick={() => send(null, s)} disabled={busy} aria-label={s}>
                  <Sticker name={s} size={64} />
                </button>
              ))}
            </div>
          )}
          <form className="ai-input" onSubmit={send}>
            {!recording && !voice && (
              <button type="button" className={'sticker-toggle' + (stickers ? ' on' : '')} onClick={() => setStickers((v) => !v)} aria-label={t('stickerLabel')} aria-expanded={stickers}>
                <Sticker name="hello" size={30} />
              </button>
            )}
            {!recording && !voice && (
              <input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setStickers(false)} maxLength={1500} placeholder={t('chatPlaceholder')} enterKeyHint="send" />
            )}
            <VoiceRecorder key={listingId + peer} compact value={voice} onChange={setVoice} onRecording={setRecording} />
            {!recording && <button type="submit" className="send-btn" disabled={busy} aria-label={t('aiSend')}>{busy ? '…' : '➤'}</button>}
          </form>
        </>
      )}
    </div>
  )
}
