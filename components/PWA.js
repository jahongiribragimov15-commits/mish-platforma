'use client'
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { useStore } from '@/lib/store'

const PWAContext = createContext(null)

// Ўрнатиш баннерини фақат 1 марта кўрсатамиз — ёпилгандан кейин localStorage'да сақланади.
const DISMISS_KEY = 'mish_install_dismissed'

export function PWAProvider({ children }) {
  const { t } = useStore()
  const [deferred, setDeferred] = useState(null)
  const [installed, setInstalled] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    if (typeof window === 'undefined') return false
    try { return localStorage.getItem(DISMISS_KEY) === '1' } catch { return false }
  })
  const [showBanner, setShowBanner] = useState(false)
  const deferredRef = useRef(null)

  useEffect(() => {
    // Service worker рўйхатдан ўтказиш
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    setInstalled(standalone)

    const ua = window.navigator.userAgent || ''
    const ios = /iPad|iPhone|iPod/.test(ua) && !window.MSStream
    setIsIOS(ios)

    const onPrompt = (e) => {
      e.preventDefault()
      deferredRef.current = e
      setDeferred(e)
      setShowBanner(true)
    }
    const onInstalled = () => {
      setInstalled(true)
      setShowBanner(false)
      setDeferred(null)
      deferredRef.current = null
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    // iOS учун йўриқномани кўрсатиш
    if (ios && !standalone) setShowBanner(true)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const showInstall = useCallback(async () => {
    const d = deferredRef.current
    if (d && d.prompt) {
      try {
        d.prompt()
        const res = await d.userChoice
        if (res?.outcome === 'accepted') setInstalled(true)
      } catch {}
      setShowBanner(false)
      return
    }
    setShowModal(true)
  }, [])

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true)
    try { localStorage.setItem(DISMISS_KEY, '1') } catch {}
  }, [])

  const value = { installed, showInstall, isIOS }

  return (
    <PWAContext.Provider value={value}>
      {children}

      {showBanner && !installed && !bannerDismissed && (
        <div className="install-banner">
          <span className="install-banner-ic">📲</span>
          <span className="install-banner-text">{t('installShort')}</span>
          <button className="btn btn-primary install-banner-btn" onClick={showInstall}>{t('install')}</button>
          <button className="install-banner-x" onClick={dismissBanner} aria-label="close">✕</button>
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
                {isIOS ? (
                  <>
                    <p>1. Safari&apos;да <b>Ulashish</b> (⬆️) tugmasini bosing.</p>
                    <p>2. <b>Bosh ekranga qo&apos;shish</b> (Add to Home Screen) ni tanlang.</p>
                    <p>3. <b>Qo&apos;shish</b> ni bosing — MIŞ ilovasi bosh ekranda paydo bo&apos;ladi.</p>
                  </>
                ) : (
                  <>
                    <p>1. Brauzer menyusini (⋮) oching.</p>
                    <p>2. <b>Ilovani o&apos;rnatish</b> yoki <b>Bosh ekranga qo&apos;shish</b> ni tanlang.</p>
                    <p>3. Tasdiqlang — MIŞ ilovasi bosh ekranda paydo bo&apos;ladi.</p>
                  </>
                )}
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
