'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import {
  useCall, attachCalls, accept, decline, hangup, toggleMute, toggleCam, switchCam, setMinimized, joinInvite, dismissInvite,
} from '@/lib/calls'
import { Avatar } from './ChatModal'
import Icon from './Icon'
import { clearNotes } from '@/lib/push'

const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return (h ? h + ':' : '') + mm + ':' + ss
}

// Масофадаги одамнинг овози/видеоси (srcObject React орқали берилмайди — ref билан).
function Media({ stream, video, muted = false, mirror = false, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.srcObject !== stream) el.srcObject = stream || null
    if (stream) el.play?.().catch(() => {})
  }, [stream])
  if (video) return <video ref={ref} className={className + (mirror ? ' mirror' : '')} autoPlay playsInline muted={muted} />
  return <audio ref={ref} autoPlay muted={muted} />
}

const hasVideo = (stream) => !!stream && stream.getVideoTracks().some((t) => t.readyState === 'live')

// v1.2: қўнғироқ ойнаси — кирувчи (жиринглаш), чиқувчи, фаол 1:1 аудио/видео ва гуруҳдаги ommaviy suhbat.
export default function CallLayer() {
  const { t, account, myUid } = useStore()
  const s = useCall()
  const [, tick] = useState(0)

  useEffect(() => { attachCalls(account, myUid) }, [account, myUid])
  // Қўнғироқ ойнаси очилди — экрандаги билдиришномаси кераксиз.
  useEffect(() => { if (s.phase !== 'idle' && s.phase !== 'ended') clearNotes((tag) => tag.startsWith('call|')) }, [s.phase])

  useEffect(() => {
    if (s.phase !== 'active') return undefined
    const id = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [s.phase])

  const invite = s.invite && s.phase === 'idle' ? (
    <div className="call-invite" role="alert">
      <span className="call-invite-ic">🎙️</span>
      <span className="call-invite-text">
        <strong>{s.invite.groupName}</strong>
        <em>{t('callInvite', { name: s.invite.name })}</em>
      </span>
      <button type="button" className="call-invite-join" onClick={joinInvite}>{t('callJoin')}</button>
      <button type="button" className="call-invite-x" onClick={dismissInvite} aria-label={t('close')}><Icon name="close" size={18} /></button>
    </div>
  ) : null

  if (s.phase === 'idle' || !s.call) return invite

  const c = s.call
  const group = c.scope === 'group'
  const video = c.kind === 'video'
  const title = group ? c.groupName : c.peer?.name
  const peers = s.peers
  const remote = !group ? peers[0] : null
  const status = s.phase === 'incoming' ? t(video ? 'callIncomingVideo' : 'callIncomingAudio')
    : s.phase === 'outgoing' ? t('callCalling')
      : s.phase === 'connecting' ? t('callConnecting')
        : s.phase === 'ended' ? t(s.reason || 'callEnded')
          : clock(Date.now() - s.startedAt)
  // Ойна кичрайтирилганда ҳам овоз ўйнаб туриши учун медиа элементлари доим мавжуд.
  const audioSinks = peers.filter((p) => p.stream && !(video && hasVideo(p.stream))).map((p) => <Media key={p.uid} stream={p.stream} />)

  if (s.minimized && s.phase !== 'incoming') {
    return (
      <>
        {invite}
        <button type="button" className={'call-pill' + (s.phase === 'active' ? ' live' : '')} onClick={() => setMinimized(false)}>
          <span className="call-pill-dot" />
          <span className="call-pill-text"><strong>{title}</strong><em>{status}</em></span>
          <Icon name={video ? 'video' : 'phone'} size={18} />
        </button>
        <div hidden>{peers.filter((p) => p.stream).map((p) => <Media key={p.uid} stream={p.stream} />)}</div>
      </>
    )
  }

  // v1.2.1: offer жиринглаш пайтида келади — масофадаги видео фақат уланиш ўрнатилгач кўрсатилади (қора экран эмас).
  const remoteVideo = !group && video && s.phase === 'active' && hasVideo(remote?.stream)
  return (
    <div className={'call-screen' + (video ? ' is-video' : '') + (group ? ' is-group' : '') + ' phase-' + s.phase} role="dialog" aria-modal="true" aria-label={title}>
      {remoteVideo && <Media stream={remote.stream} video className="call-remote-video" />}
      <div className="call-top">
        {s.phase !== 'incoming' && s.phase !== 'ended' && (
          <button type="button" className="call-round ghost" onClick={() => setMinimized(true)} aria-label={t('callMinimize')}><Icon name="chevron" size={22} className="rot90" /></button>
        )}
        <span className="call-badge">{group ? '🎙️ ' + t('voiceChatTitle') : video ? '📹 ' + t('callVideo') : '📞 ' + t('callAudio')}</span>
        <span className="call-lock" title={t('callP2P')}><Icon name="lock" size={14} strokeWidth={2.2} /> P2P</span>
      </div>

      {group ? (
        <div className="call-group">
          <h2>{title}</h2>
          <p className="call-status">{status} · {t('voiceChatCount', { n: peers.length + 1 })}</p>
          <div className="call-grid">
            <div className="call-tile me">
              {video && s.local && !s.camOff ? <Media stream={s.local} video muted mirror className="call-tile-video" /> : <Avatar name={t('replyYou')} size={64} />}
              <span className="call-tile-name">{t('replyYou')}{s.muted && ' 🔇'}</span>
            </div>
            {peers.map((p) => (
              <div key={p.uid} className={'call-tile' + (p.state === 'connected' ? ' on' : '')}>
                {video && hasVideo(p.stream) ? <Media stream={p.stream} video className="call-tile-video" /> : <Avatar name={p.name} size={64} />}
                <span className="call-tile-name">{p.name}{p.state !== 'connected' && <i className="call-dots" />}</span>
              </div>
            ))}
          </div>
          {peers.length === 0 && <p className="call-hint">{t('voiceChatWaiting')}</p>}
        </div>
      ) : !remoteVideo && (
        <div className="call-peer">
          <span className={'call-ava' + (s.phase === 'incoming' || s.phase === 'outgoing' ? ' ringing' : '')}>
            <Avatar photo={c.peer?.photo} name={c.peer?.name} size={112} />
          </span>
          <h2>{title}</h2>
          <p className="call-status">{status}</p>
        </div>
      )}
      {remoteVideo && <p className="call-status over">{title} · {status}</p>}

      {video && !group && s.local && s.phase !== 'incoming' && (
        <Media stream={s.local} video muted mirror className={'call-self' + (s.camOff ? ' off' : '')} />
      )}

      {audioSinks}

      <div className="call-actions">
        {s.phase === 'incoming' ? (
          <>
            <button type="button" className="call-btn decline" onClick={decline} aria-label={t('callDecline')}>
              <Icon name="phone" size={28} strokeWidth={2.2} /><em>{t('callDecline')}</em>
            </button>
            <button type="button" className="call-btn accept" onClick={accept} aria-label={t('callAccept')}>
              <Icon name={video ? 'video' : 'phone'} size={28} strokeWidth={2.2} /><em>{t('callAccept')}</em>
            </button>
          </>
        ) : s.phase !== 'ended' ? (
          <>
            <button type="button" className={'call-btn tool' + (s.muted ? ' on' : '')} onClick={toggleMute} aria-pressed={s.muted} aria-label={t('callMute')}>
              <Icon name={s.muted ? 'mute' : 'mic'} size={24} /><em>{t(s.muted ? 'callUnmute' : 'callMute')}</em>
            </button>
            {video && (
              <button type="button" className={'call-btn tool' + (s.camOff ? ' on' : '')} onClick={toggleCam} aria-pressed={s.camOff} aria-label={t('callCam')}>
                <Icon name={s.camOff ? 'eyeOff' : 'video'} size={24} /><em>{t(s.camOff ? 'callCamOn' : 'callCam')}</em>
              </button>
            )}
            {video && (
              <button type="button" className="call-btn tool" onClick={switchCam} aria-label={t('callFlip')}>
                <Icon name="rotate" size={24} /><em>{t('callFlip')}</em>
              </button>
            )}
            <button type="button" className="call-btn decline" onClick={() => hangup()} aria-label={t('callHangup')}>
              <Icon name="phone" size={28} strokeWidth={2.2} /><em>{t(group ? 'voiceChatLeave' : 'callHangup')}</em>
            </button>
          </>
        ) : null}
      </div>
    </div>
  )
}
