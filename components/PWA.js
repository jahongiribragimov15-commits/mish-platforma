'use client'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useStore } from '@/lib/store'
import { pushState, pushKey, enablePush, disablePush } from '@/lib/push'
import { useOffline } from '@/lib/net'
import { keepPage } from '@/lib/localdb'
import Icon from './Icon'

const PWAContext = createContext(null)

// Тугма ёпилса 3 кундан кейин яна таклиф қилинади.
const DISMISS_KEY = 'mish_install_hidden_until'
// Билдиришнома баннери ёпилса — 7 кундан кейин яна.
const PUSH_HIDE_KEY = 'mish_push_hidden_until'

// Android «ўрнатиш» ҳодисаси бир марта келади — саҳифадан саҳифага ўтганда йўқолмаслиги учун модулда сақланади.
let promptEvent = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e
  })
}

export function PWAProvider({ children }) {
  const { t, lang, account, myUid, showNotice } = useStore()
  const offline = useOffline()
  const [push, setPush] = useState('none')
  const [pushBar, setPushBar] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [installed, setInstalled] = useState(true) // аниқлангунча тугма кўрсатилмайди
  const [mobile, setMobile] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [hidden, setHidden] = useState(true)
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      // Ишлаб чиқиш серверида (npm run dev) файллар номи ўзгармайди — у ерда кэш ўчирилган.
      navigator.serviceWorker.register(process.env.NODE_ENV === 'production' ? '/sw.js' : '/sw.js?dev', { updateViaCache: 'none' }).then((reg) => {
        // Илова фонга ўтиб қайтганда ҳам янги версия текширилади.
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}) })
      }).catch(() => {})
      // Бош саҳифа қобиғи: кейинги сафар телефон хотирасидан очилади.
      keepPage('/')
    }
    const ua = window.navigator.userAgent || ''
    // iPad (iPadOS 13+) ўзини Mac деб танитади.
    const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    setIsIOS(ios)
    setMobile(ios || /Android|Mobile/i.test(ua))
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)
    try { setHidden(Number(localStorage.getItem(DISMISS_KEY)) > Date.now()) } catch { setHidden(false) }

    const onInstalled = () => { promptEvent = null; setInstalled(true) }
    window.addEventListener('appinstalled', onInstalled)
    return () => window.removeEventListener('appinstalled', onInstalled)
  }, [])

  // v1.6: билдиришномага рухсат баннери — фақат кирган фойдаланувчига, сервер тайёр ва рухсат ҳали сўралмаган бўлса.
  useEffect(() => {
    const state = pushState()
    setPush(state)
    setPushBar(false)
    if (!myUid || state !== 'ask') return undefined
    try { if (Number(localStorage.getItem(PUSH_HIDE_KEY)) > Date.now()) return undefined } catch {}
    let alive = true
    const id = setTimeout(() => { pushKey(account).then((r) => { if (alive && r.ok) setPushBar(true) }) }, 2500)
    return () => { alive = false; clearTimeout(id) }
  }, [myUid]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onState = () => setPush(pushState())
    window.addEventListener('mish-push-state', onState)
    return () => window.removeEventListener('mish-push-state', onState)
  }, [])

  const turnPushOn = async () => {
    if (pushBusy) return
    if (push === 'install') { showInstall(); return }
    if (push === 'none') { showNotice(t('pushNoSupport'), 'error'); return }
    setPushBusy(true)
    const r = await enablePush(account, myUid, lang)
    setPushBusy(false)
    setPush(pushState())
    if (r.ok) { setPushBar(false); showNotice(t('pushDone')); return }
    if (r.error === 'denied') setPushBar(false)
    if (r.error !== 'dismissed') showNotice(t(r.error === 'denied' ? 'pushDenied' : r.error === 'push_not_ready' ? 'pushNotReady' : 'pushFailed'), 'error')
  }
  const turnPushOff = () => {
    setPush('off')
    disablePush(account, true)
    showNotice(t('pushOffDone'))
  }
  const hidePush = () => {
    setPushBar(false)
    try { localStorage.setItem(PUSH_HIDE_KEY, String(Date.now() + 7 * 86400000)) } catch {}
  }

  // Бир вақтда битта баннер: билдиришнома муҳимроқ.
  const installBar = mobile && !installed && !hidden && !pushBar
  const visible = installBar || pushBar

  // Пастдаги бошқа тугмалар (AI, +, саватча) устма-уст тушмаслиги учун.
  useEffect(() => {
    document.body.classList.toggle('has-install', visible)
    return () => document.body.classList.remove('has-install')
  }, [visible])

  // Android: 1 босишда ўрнатиш. Имкони бўлмаса (iPhone) — қисқа кўрсатма.
  const showInstall = useCallback(async () => {
    const event = promptEvent
    if (!event) { setShowModal(true); return }
    promptEvent = null
    try {
      await event.prompt()
      const res = await event.userChoice
      if (res?.outcome === 'accepted') setInstalled(true)
    } catch {
      setShowModal(true)
    }
  }, [])

  const dismiss = () => {
    setHidden(true)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 3 * 86400000)) } catch {}
  }

  const steps = isIOS ? ['installIos1', 'installIos2', 'installIos3'] : ['installAnd1', 'installAnd2', 'installAnd3']

  return (
    <PWAContext.Provider value={{ installed, showInstall, isIOS, push: { state: push, bar: pushBar, busy: pushBusy, on: turnPushOn, off: turnPushOff, hide: hidePush } }}>
      {children}

      {offline && <div className="off-badge" role="status"><i aria-hidden="true" />{t('offlineBadge')}</div>}

      {pushBar && (
        <div className="install-bar push-bar" role="region" aria-label={t('pushTitle')}>
          <span className="push-ic"><Icon name="bell" size={21} /></span>
          <span className="push-text"><strong>{t('pushTitle')}</strong><small>{t('pushSub')}</small></span>
          <button type="button" className="push-on" onClick={turnPushOn} disabled={pushBusy}>{t('pushOn')}</button>
          <button type="button" className="install-bar-x" onClick={hidePush} aria-label={t('close')}>✕</button>
        </div>
      )}

      {installBar && (
        <div className="install-bar">
          <button type="button" className="install-bar-btn" onClick={showInstall}>📲 {t('installApp')}</button>
          <button type="button" className="install-bar-x" onClick={dismiss} aria-label="close">✕</button>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{t('installTitle')}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)} aria-label="close">×</button>
            </div>
            <div className="modal-body">
              <div className="install-steps">
                {steps.map((key, i) => <p key={key}>{i + 1}. {t(key)}</p>)}
              </div>
              <div className="modal-actions">
                <button className="btn btn-primary" onClick={() => setShowModal(false)}>{t('installLater')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PWAContext.Provider>
  )
}

export function usePWA() {
  const ctx = useContext(PWAContext)
  if (!ctx) throw new Error('usePWA must be used within PWAProvider')
  return ctx
}
