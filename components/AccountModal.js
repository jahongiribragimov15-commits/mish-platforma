'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled, TELEGRAM_BOT_NAME } from '@/lib/supabase'
import { isValidPhone, normalizePhone } from '@/lib/validation'
import Logo from './Logo'

const TG_SESSION_KEY = 'mish_tg_session'

export default function AccountModal({ open, onClose }) {
  const { t, login } = useStore()
  const [step, setStep] = useState('choose')      // choose | otp | email | telegram
  const [email, setEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [phone, setPhone] = useState('+998 ')
  const [otpPhone, setOtpPhone] = useState('')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [tgCode, setTgCode] = useState('')
  const [tgLink, setTgLink] = useState('')
  const [freeCta, setFreeCta] = useState(false)   // Gateway баланси етмаганда чиқади
  const doneRef = useRef(false)

  // Ҳеч қачон crash бўлмаслиги учун хавфсиз киритиш.
  const finish = (account) => {
    if (doneRef.current) return
    doneRef.current = true
    try {
      localStorage.removeItem(TG_SESSION_KEY)
    } catch {}
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has('tg_session')) {
        url.searchParams.delete('tg_session')
        window.history.replaceState(null, '', url.pathname + url.search + url.hash)
      }
    } catch {}
    try {
      login(account)
    } catch {}
    try {
      onClose()
    } catch {}
  }

  useEffect(() => {
    if (!open) return
    doneRef.current = false
    setStep('choose')
    setEmail('')
    setEmailCode('')
    setPhone('+998 ')
    setOtpPhone('')
    setCode('')
    setMsg('')
    setBusy(false)
    setTgCode('')
    setTgLink('')
    setFreeCta(false)
  }, [open])

  // Ботда тасдиқлашни текшириш — ҳар 1.5 сонияда + браузерга қайтган заҳоти дарҳол.
  useEffect(() => {
    if (!open || step !== 'telegram' || !tgCode) return
    let alive = true

    const check = async () => {
      if (!alive || doneRef.current) return
      try {
        const res = await fetch(`/api/telegram/poll?code=${encodeURIComponent(tgCode)}`, { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (!alive || !j || !j.ok) return
        if (j.status === 'confirmed') {
          finish({
            provider: 'telegram',
            uid: j.uid || '',
            session: j.session || '',
            name: j.user?.name || j.user?.username || 'Telegram',
            telegram: j.user?.username || '',
            photo: j.user?.photo || '',
            phone: '',
          })
        }
      } catch {}
    }

    const id = setInterval(check, 1500)
    check()
    // Фойдаланувчи Telegram'дан браузерга қайтган заҳоти дарҳол текширамиз.
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    const onFocus = () => check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onFocus)
    return () => {
      alive = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onFocus)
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
      setFreeCta(false)
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: value }),
      })
      const j = await res.json().catch(() => ({}))
      if (!j.ok) {
        // Gateway баланси етмаса — қизил хато ўрнига Telegram ботга йўналтирамиз.
        if (j.error === 'gateway_no_balance') { setFreeCta(true); return }
        setMsg(t('authError'))
        return
      }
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
        ownerProof: j.ownerProof || '',
        uid: j.uid || '',
        session: j.session || '',
      })
    } catch {
      setMsg(t('codeInvalid'))
    } finally {
      setBusy(false)
    }
  }

  // Email (Gmail) манзилга 6 хонали код юбориш.
  const sendEmailCode = async (e) => {
    e?.preventDefault()
    const value = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) { setMsg(t('emailInvalid')); return }
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    try {
      setBusy(true)
      setMsg('')
      const { error } = await supabase.auth.signInWithOtp({
        email: value,
        options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
      })
      if (error) { setMsg(t(error.status === 429 ? 'emailTooMany' : 'authError')); return }
      setEmail(value)
      setEmailCode('')
      setStep('email')
    } catch {
      setMsg(t('authError'))
    } finally {
      setBusy(false)
    }
  }

  // 6 хонали email кодини тасдиқлаш.
  const verifyEmailCode = async (e) => {
    e.preventDefault()
    if (emailCode.length !== 6) { setMsg(t('codeInvalid')); return }
    try {
      setBusy(true)
      setMsg('')
      const { data, error } = await supabase.auth.verifyOtp({ email, token: emailCode, type: 'email' })
      const u = data?.user
      if (error || !u) { setMsg(t('codeInvalid')); return }
      const meta = u.user_metadata || {}
      finish({
        provider: 'email',
        authId: u.id,
        name: meta.full_name || meta.name || u.email,
        email: u.email || email,
        phone: '',
        telegram: '',
        photo: meta.avatar_url || '',
      })
    } catch {
      setMsg(t('codeInvalid'))
    } finally {
      setBusy(false)
    }
  }

  // Тугма босилганда session_id яратамиз: localStorage га сақлаймиз ва ?tg_session=... ни URL га ёзамиз.
  // window.open ИШЛАТИЛМАЙДИ (iPhone Safari'да оппоқ ойна очилишига сабаб бўлади) —
  // балки фойдаланувчи қўлда босадиган ҳақиқий ҳавола кўрсатилади.
  const openTelegram = async () => {
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    if (!TELEGRAM_BOT_NAME) { setMsg(t('telegramNotConfigured')); return }
    setMsg('')
    setFreeCta(false)
    setBusy(true)
    try {
      const res = await fetch('/api/telegram/start', { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!j.ok || !j.code) { setMsg(t('authError')); return }
      const link = j.deepLink || `https://t.me/${TELEGRAM_BOT_NAME}?start=login_${j.code}`
      try { localStorage.setItem(TG_SESSION_KEY, j.code) } catch {}
      // Манзилга ?tg_session=... қўшамиз — қайтганда сайт шу параметрни ўқиб киритади.
      try {
        const url = new URL(window.location.href)
        url.searchParams.set('tg_session', j.code)
        window.history.replaceState(null, '', url.pathname + url.search + url.hash)
      } catch {}
      setTgCode(j.code)
      setTgLink(link)
      setStep('telegram')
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
              {/* Gmail манзилга 6 хонали код */}
              <form className="phone-form" onSubmit={sendEmailCode} noValidate>
                <label className="field">
                  <span className="field-label">{t('emailLabel')}</span>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="example@gmail.com"
                  />
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy}>✉️ {t('emailCodeBtn')}</button>
              </form>

              <p className="auth-or"><span>{t('or')}</span></p>

              {/* 1) Telegram — энг юқорида, яшил «Тавсия этилади ⭐» белгиси билан. */}
              <div className="login-options">
                {TELEGRAM_BOT_NAME && (
                  <button type="button" className="login-provider telegram recommended" onClick={openTelegram} disabled={busy}>
                    <span className="provider-ic">✈</span>
                    <span className="provider-label">{t('loginTelegram')}</span>
                    <span className="rec-badge">⭐ {t('recommended')}</span>
                  </button>
                )}
                {/* 2) Google (Gmail) */}
                <button type="button" className="login-provider google" onClick={doGoogle} disabled={busy}>
                  <span className="provider-ic">G</span>
                  <span className="provider-label">{t('loginGoogle')}</span>
                </button>
              </div>

              {freeCta && (
                <div className="free-cta">
                  <p className="free-cta-text">{t('tgFreeHint')}</p>
                  <button type="button" className="btn btn-primary" onClick={openTelegram} disabled={busy}>
                    ✈ {t('loginTelegram')}
                  </button>
                </div>
              )}

              <p className="auth-or"><span>{t('or')}</span></p>

              {/* 3) Телефон рақам + «Код олиш» */}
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

          {step === 'email' && (
            <form className="phone-form" onSubmit={verifyEmailCode}>
              <p className="modal-sub">{t('emailCodeSent', { email })}</p>
              <label className="field">
                <span className="field-label">{t('emailCodeLabel')}</span>
                <input
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  autoFocus
                />
              </label>
              {msg && <p className="form-error">{msg}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { setStep('choose'); setMsg('') }}>{t('cancel')}</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{t('codeVerify')}</button>
              </div>
              <button type="button" className="btn-link" onClick={() => sendEmailCode()} disabled={busy}>↻ {t('resendCode')}</button>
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
              <p className="field-note">{t('tgBotBack')}</p>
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
