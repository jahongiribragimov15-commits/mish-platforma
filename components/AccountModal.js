'use client'
import { useEffect, useRef, useState } from 'react'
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
  const tgRef = useRef(null)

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
  }, [open])

  // Telegram Login Widget ни юклаш
  useEffect(() => {
    if (step !== 'telegram' || !isSupabaseEnabled || !TELEGRAM_BOT_NAME) return
    window.onTelegramAuth = async (user) => {
      try {
        setBusy(true)
        const res = await fetch('/api/auth/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(user),
        })
        const j = await res.json()
        if (j.ok) {
          finish({
            provider: 'telegram',
            name: j.user.name || j.user.username || 'Telegram',
            telegram: j.user.username || '',
            photo: j.user.photo || '',
            phone: '',
          })
        } else {
          setMsg(t('authError'))
        }
      } catch {
        setMsg(t('authError'))
      } finally {
        setBusy(false)
      }
    }
    const el = tgRef.current
    if (el) {
      el.innerHTML = ''
      const s = document.createElement('script')
      s.src = 'https://telegram.org/js/telegram-widget.js?22'
      s.async = true
      s.setAttribute('data-telegram-login', TELEGRAM_BOT_NAME)
      s.setAttribute('data-size', 'large')
      s.setAttribute('data-onauth', 'onTelegramAuth(user)')
      s.setAttribute('data-request-access', 'write')
      el.appendChild(s)
    }
  }, [step])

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

  const openTelegram = () => {
    if (requireSupabase()) return
    if (!TELEGRAM_BOT_NAME) { setMsg(t('telegramNotConfigured')); return }
    setMsg('')
    setStep('telegram')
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
                  <button type="button" className="login-provider telegram" onClick={openTelegram}>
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
            <div className="tg-widget-wrap">
              <p className="modal-sub">{t('loginTelegram')}</p>
              <div ref={tgRef} className="tg-widget" />
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep('choose')}>{t('cancel')}</button>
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
