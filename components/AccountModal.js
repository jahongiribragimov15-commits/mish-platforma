'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled, TELEGRAM_BOT_NAME } from '@/lib/supabase'
import { isValidPhone, normalizePhone } from '@/lib/validation'
import Logo from './Logo'

export default function AccountModal({ open, onClose }) {
  const { t, login } = useStore()
  const [step, setStep] = useState('choose')      // choose | otp | telegram
  const [phone, setPhone] = useState('+998 ')
  const [otpPhone, setOtpPhone] = useState('')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [tgCode, setTgCode] = useState('')
  const [tgLink, setTgLink] = useState('')

  const finish = (account) => {
    login(account)
    onClose()
  }

  useEffect(() => {
    if (!open) return
    setStep('choose')
    setPhone('+998 ')
    setOtpPhone('')
    setCode('')
    setMsg('')
    setBusy(false)
    setTgCode('')
    setTgLink('')
  }, [open])

  // Ботда тасдиқлашни текшириш — сайт орқа фонда ҳар 2 сонияда текшириб туради.
  useEffect(() => {
    if (!open || step !== 'telegram' || !tgCode) return
    let alive = true

    const check = async () => {
      try {
        const res = await fetch(`/api/telegram/poll?code=${encodeURIComponent(tgCode)}`, { cache: 'no-store' })
        const j = await res.json()
        if (!alive || !j.ok) return
        if (j.status === 'confirmed') {
          alive = false
          finish({
            provider: 'telegram',
            name: j.user?.name || j.user?.username || 'Telegram',
            telegram: j.user?.username || '',
            photo: j.user?.photo || '',
            phone: '',
          })
        }
      } catch {}
    }

    const id = setInterval(check, 2000)
    check()
    // Фойдаланувчи сайтга қайтган заҳоти дарҳол текширамиз.
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [open, step, tgCode])

  if (!open) return null

  const doGoogle = async () => {
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    try {
      setBusy(true)
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      })
    } catch {
      setMsg(t('authError'))
      setBusy(false)
    }
  }

  // Телефон рақамга 5 хонали код юбориш (Telegram Gateway / захира SMS).
  const sendCode = async (e) => {
    e.preventDefault()
    if (!isValidPhone(phone)) { setMsg(t('phoneInvalid')); return }
    const { value } = normalizePhone(phone)
    try {
      setBusy(true)
      setMsg('')
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: value }),
      })
      const j = await res.json().catch(() => ({}))
      if (!j.ok) { setMsg(t('authError')); return }
      setOtpPhone(value)
      setCode('')
      setStep('otp')
    } catch {
      setMsg(t('authError'))
    } finally {
      setBusy(false)
    }
  }

  // 5 хонали кодни тасдиқлаш.
  const verifyCode = async (e) => {
    e.preventDefault()
    if (code.trim().length !== 5) { setMsg(t('codeInvalid')); return }
    try {
      setBusy(true)
      setMsg('')
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: otpPhone || normalizePhone(phone).value, code: code.trim() }),
      })
      const j = await res.json().catch(() => ({}))
      if (!j.ok) { setMsg(t('codeInvalid')); return }
      const p = j.profile || {}
      finish({
        provider: 'phone',
        authId: p.authId || '',
        name: p.name || '',
        phone: p.phone || otpPhone || normalizePhone(phone).value,
        telegram: '',
        photo: p.photo_url || '',
      })
    } catch {
      setMsg(t('codeInvalid'))
    } finally {
      setBusy(false)
    }
  }

  // Тугма босилганда махсус код яратиб, тўғридан-тўғри @mish_authbot га йўналтирамиз.
  const openTelegram = async () => {
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    if (!TELEGRAM_BOT_NAME) { setMsg(t('telegramNotConfigured')); return }
    setMsg('')
    setBusy(true)
    try {
      const res = await fetch('/api/telegram/start', { method: 'POST' })
      const j = await res.json()
      if (!j.ok || !j.code) { setMsg(t('authError')); return }
      const link = j.deepLink || `https://t.me/${TELEGRAM_BOT_NAME}?start=login_${j.code}`
      setTgCode(j.code)
      setTgLink(link)
      setStep('telegram')
      // Ботни автоматик очишга уринамиз (мобилда Telegram иловаси очилади).
      try { window.open(link, '_blank', 'noopener') } catch {}
    } catch {
      setMsg(t('authError'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t('loginTitle')}</h2>
          <button className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>
        <div className="modal-body">
          <div className="auth-logo">
            <Logo size={54} className="auth-logo-mark" />
            <div className="auth-logo-text">
              <span className="auth-logo-name">MIŞ</span>
              <span className="auth-logo-sub">{t('brandTagline')}</span>
            </div>
          </div>
          <p className="modal-sub">{t('loginSubtitle')}</p>

          {step === 'choose' && (
            <>
              {/* Телефон рақам + «Код олиш» — энг юқорида. */}
              <form className="phone-form" onSubmit={sendCode}>
                <label className="field">
                  <span className="field-label">{t('phoneLabel')}</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('phonePlaceholder')}
                    inputMode="tel"
                  />
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  📩 {t('phoneCodeBtn')}
                </button>
              </form>

              <p className="auth-or"><span>{t('or')}</span></p>

              <div className="login-options">
                {TELEGRAM_BOT_NAME && (
                  <button type="button" className="login-provider telegram recommended" onClick={openTelegram} disabled={busy}>
                    <span className="provider-ic">✈</span>
                    <span className="provider-label">{t('loginTelegram')}</span>
                    <span className="rec-badge">⭐ {t('recommended')}</span>
                  </button>
                )}
                <button type="button" className="login-provider google" onClick={doGoogle} disabled={busy}>
                  <span className="provider-ic">G</span>
                  <span className="provider-label">{t('loginGoogle')}</span>
                </button>
              </div>
              {msg && <p className="form-error">{msg}</p>}
            </>
          )}

          {step === 'otp' && (
            <form onSubmit={verifyCode}>
              <p className="modal-sub">{t('phoneCodeSent')}</p>
              <label className="field">
                <span className="field-label">{t('codeLabel')}</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="00000"
                  autoFocus
                />
              </label>
              {msg && <p className="form-error">{msg}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { setStep('choose'); setCode(''); setMsg('') }}>{t('cancel')}</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{t('codeVerify')}</button>
              </div>
            </form>
          )}

          {step === 'telegram' && (
            <div className="tg-bot-wrap">
              <p className="modal-sub">{t('tgBotWaiting')}</p>
              <a
                className="btn btn-primary tg-open-btn"
                href={tgLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="provider-ic">✈</span> {t('tgBotOpen')}
              </a>
              <p className="field-note">{t('tgBotHint')}</p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => { setStep('choose'); setTgCode(''); setTgLink('') }}
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
