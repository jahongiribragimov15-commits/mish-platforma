'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled, TELEGRAM_BOT_NAME, SMS_ENABLED } from '@/lib/supabase'
import { isValidPhone, normalizePhone } from '@/lib/validation'

export default function AccountModal({ open, onClose }) {
  const { t, login } = useStore()
  const [step, setStep] = useState('choose')      // choose | telegram | phone | otp
  const [phone, setPhone] = useState('+998 ')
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

  // Supabase уланмаган бўлса — сохта киришга йўл қўймаймиз.
  const requireSupabase = () => {
    if (isSupabaseEnabled) return false
    setMsg(t('authError'))
    return true
  }

  const doGoogle = async () => {
    if (requireSupabase()) return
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

  // Тугма босилганда махсус код яратиб, тўғридан-тўғри @mish_authbot га йўналтирамиз.
  const openTelegram = async () => {
    if (requireSupabase()) return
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

  const openPhone = () => {
    if (requireSupabase()) return
    setMsg('')
    setStep('phone')
  }

  const sendOtp = async (e) => {
    e.preventDefault()
    if (requireSupabase()) return
    if (!isValidPhone(phone)) { setMsg(t('phoneInvalid')); return }
    const { value } = normalizePhone(phone)
    try {
      setBusy(true)
      setMsg('')
      const { error } = await supabase.auth.signInWithOtp({ phone: value })
      if (error) { setMsg(t('authError')); return }
      setStep('otp')
      setMsg(t('otpSent'))
    } catch {
      setMsg(t('authError'))
    } finally {
      setBusy(false)
    }
  }

  const verifyOtp = async (e) => {
    e.preventDefault()
    if (requireSupabase()) return
    if (code.trim().length !== 6) { setMsg(t('otpInvalid')); return }
    const { value } = normalizePhone(phone)
    try {
      setBusy(true)
      setMsg('')
      const { data, error } = await supabase.auth.verifyOtp({ phone: value, token: code.trim(), type: 'sms' })
      if (error) { setMsg(t('otpInvalid')); return }
      const u = data?.user
      finish({ provider: 'phone', name: u?.user_metadata?.name || '', phone: value, telegram: '', authId: u?.id })
    } catch {
      setMsg(t('otpInvalid'))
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
          <p className="modal-sub">{t('loginSubtitle')}</p>

          {step === 'choose' && (
            <>
              <div className="login-options">
                <button type="button" className="login-provider google" onClick={doGoogle} disabled={busy}>
                  <span className="provider-ic">G</span> {t('loginGoogle')}
                </button>
                {TELEGRAM_BOT_NAME && (
                  <button type="button" className="login-provider telegram" onClick={openTelegram} disabled={busy}>
                    <span className="provider-ic">✈</span> {t('loginTelegram')}
                  </button>
                )}
                {SMS_ENABLED && (
                  <button type="button" className="login-provider phone" onClick={openPhone}>
                    <span className="provider-ic">📱</span> {t('loginPhone')}
                  </button>
                )}
              </div>
              {msg && <p className="form-error">{msg}</p>}
            </>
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

          {step === 'phone' && (
            <form onSubmit={sendOtp}>
              <label className="field">
                <span className="field-label">{t('phoneLabel')}</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phonePlaceholder')} inputMode="tel" autoFocus />
              </label>
              <p className="field-note">{t('otpSend')}</p>
              {msg && <p className="form-error">{msg}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep('choose')}>{t('cancel')}</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{t('otpSend')}</button>
              </div>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={verifyOtp}>
              <label className="field">
                <span className="field-label">{t('otpLabel')}</span>
                <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={6} placeholder="000000" autoFocus />
              </label>
              {msg && <p className="field-note">{msg}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep('phone')}>{t('cancel')}</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{t('otpVerify')}</button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  )
}
