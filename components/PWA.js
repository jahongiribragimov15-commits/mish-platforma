'use client'
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useStore } from '@/lib/store'

const PWAContext = createContext(null)

// Тугма ёпилса 3 кундан кейин яна таклиф қилинади.
const DISMISS_KEY = 'mish_install_hidden_until'

// Android «ўрнатиш» ҳодисаси бир марта келади — саҳифадан саҳифага ўтганда йўқолмаслиги учун модулда сақланади.
let promptEvent = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    promptEvent = e
  })
}

export function PWAProvider({ children }) {
  const { t } = useStore()
  const [installed, setInstalled] = useState(true) // аниқлангунча тугма кўрсатилмайди
  const [mobile, setMobile] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [hidden, setHidden] = useState(true)
  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
        // Илова фонга ўтиб қайтганда ҳам янги версия текширилади.
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}) })
      }).catch(() => {})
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

  const visible = mobile && !installed && !hidden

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
    <PWAContext.Provider value={{ installed, showInstall, isIOS }}>
      {children}

      {visible && (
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
