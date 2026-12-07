'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { toAccount } from '@/lib/telegramLogin'
import Logo from '@/components/Logo'

// Telegram ички браузерида очиладиган ойна: Safari/Chrome'га қайтиш ёки шу ерда давом этиш.
export default function TelegramDone() {
  const { t, login } = useStore()
  const [handoff, setHandoff] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1)).get('h') || ''
    if (h) setHandoff(h)
  }, [])

  const stay = async () => {
    if (!handoff) { window.location.assign('/'); return }
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/auth/telegram/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handoff }),
      })
      const j = await res.json().catch(() => ({}))
      if (!j.ok) { setError('tgExpired'); setHandoff(''); setBusy(false); return }
      login(toAccount(j))
      // Аккаунт localStorage'га ёзилиб улгурсин.
      setTimeout(() => window.location.assign('/'), 400)
    } catch {
      setError('errNetwork')
      setBusy(false)
    }
  }

  return (
    <main className="tg-done">
      <div className="tg-done-card">
        <Logo size={64} />
        <h1>✅ {t('tgDoneTitle')}</h1>
        <p>{t('tgDoneText')}</p>
        {error && <p className="form-error">{t(error)}</p>}
        <button type="button" className="btn btn-primary" onClick={stay} disabled={busy}>{t('tgDoneStay')}</button>
      </div>
    </main>
  )
}
