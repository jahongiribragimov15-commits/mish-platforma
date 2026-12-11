'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { supabase, isSupabaseEnabled, TELEGRAM_BOT_NAME } from '@/lib/supabase'
import Link from 'next/link'
import Logo from './Logo'
import PasswordAuth from './PasswordAuth'
import PhoneOtp from './PhoneOtp'
import { saveToken, clearToken, finishTelegramLogin } from '@/lib/telegramLogin'
import Icon, { AppleLogo, GoogleLogo } from './Icon'

const NO_OAUTH = { google: false, apple: false }

// Supabase'да қайси OAuth провайдерлари ёқилган (очиқ /auth/v1/settings, битта сўров).
// Аниқлаб бўлмаса — null.
async function oauthProviders() {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anon) return NO_OAUTH
    const r = await fetch(url + '/auth/v1/settings', { headers: { apikey: anon }, cache: 'no-store' })
    if (!r.ok) return null
    const j = await r.json()
    if (!j?.external) return null
    return { google: !!j.external.google, apple: !!j.external.apple }
  } catch {
    return null
  }
}

// v18.1: провайдер ёқилмаган (ёки текшириб бўлмаган) бўлса — унинг тугмаси умуман кўрсатилмайди.
// Google ҳам шу текширувдан ўтади: серверда (api.mish.uz) Google ёқилса, тугма ўзи қайтади.
let oauthCache = null

export default function AccountModal({ open, onClose }) {
  const { t, login } = useStore()
  const [step, setStep] = useState('choose')      // choose | telegram
  const [otpOpen, setOtpOpen] = useState(false)   // v19: телефон рақамга Telegram/WhatsApp коди
  const [oauth, setOauth] = useState(oauthCache || NO_OAUTH)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [tgToken, setTgToken] = useState('')
  const [tgCode, setTgCode] = useState('')       // ботдан келган 6 хонали код
  const [tgScanned, setTgScanned] = useState(false)
  const [tgLink, setTgLink] = useState('')
  const [appleMsg, setAppleMsg] = useState('')    // v17: Apple тугмаси остидаги хабар
  const doneRef = useRef(false)

  // Ҳеч қачон crash бўлмаслиги учун хавфсиз киритиш.
  const finish = (account) => {
    if (doneRef.current) return
    doneRef.current = true
    clearToken()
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
    setOtpOpen(false)
    setMsg('')
    setBusy(false)
    setTgToken('')
    setTgCode('')
    setTgScanned(false)
    setTgLink('')
    setAppleMsg('')
  }, [open])

  useEffect(() => {
    if (!open || oauthCache !== null) return
    let alive = true
    oauthProviders().then((r) => {
      if (r !== null) oauthCache = r
      if (alive) setOauth(r || NO_OAUTH)
    })
    return () => { alive = false }
  }, [open])

  // Текширувни useAuthSync бажаради — ойна фақат натижани эшитади.
  useEffect(() => {
    if (!open) return
    const onLogin = () => onClose()
    const onScanned = () => setTgScanned(true)
    const onExpired = () => { setStep('choose'); setTgToken(''); setMsg(t('tgExpired')) }
    window.addEventListener('mish:tg-login', onLogin)
    window.addEventListener('mish:tg-scanned', onScanned)
    window.addEventListener('mish:tg-expired', onExpired)
    return () => {
      window.removeEventListener('mish:tg-login', onLogin)
      window.removeEventListener('mish:tg-scanned', onScanned)
      window.removeEventListener('mish:tg-expired', onExpired)
    }
  }, [open, onClose, t])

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

  // v17: Apple (iCloud) орқали кириш — Supabase OAuth «apple» провайдери ва /auth/callback.
  // Провайдер Supabase'да ёқилмаган бўлса, хом JSON хато саҳифаси ўрнига тушунарли хабар чиқади.
  const doApple = async () => {
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    setBusy(true)
    setMsg('')
    setAppleMsg('')
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'apple',
        options: { redirectTo: window.location.origin + '/auth/callback', scopes: 'name email' },
      })
      if (error) { setAppleMsg(t(/provider|enabled/i.test(error.message || '') ? 'appleNotConfigured' : 'authError')); setBusy(false) }
    } catch {
      setAppleMsg(t('authError'))
      setBusy(false)
    }
  }

  // Тугма босилганда ноёб session_token олинади ва шу браузерда сақланади.
  // window.open ИШЛАТИЛМАЙДИ (iPhone Safari'да оппоқ ойна очилишига сабаб бўлади) —
  // балки фойдаланувчи қўлда босадиган ҳақиқий ҳавола кўрсатилади.
  const openTelegram = async () => {
    if (!isSupabaseEnabled) { setMsg(t('authError')); return }
    if (!TELEGRAM_BOT_NAME) { setMsg(t('telegramNotConfigured')); return }
    setMsg('')
    setBusy(true)
    try {
      const res = await fetch('/api/telegram/start', { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!j.ok || !j.token) { setMsg(t(j.error === 'too_many' ? 'errTooMany' : 'authError')); return }
      saveToken(j.token)
      setTgToken(j.token)
      setTgCode('')
      setTgScanned(false)
      setTgLink(j.deepLink || `https://t.me/${TELEGRAM_BOT_NAME}?start=login_${j.token}`)
      setStep('telegram')
    } catch {
      setMsg(t('authError'))
    } finally {
      setBusy(false)
    }
  }

  const verifyTgCode = async (e) => {
    e.preventDefault()
    if (tgCode.length !== 6) { setMsg(t('codeInvalid')); return }
    try {
      setBusy(true)
      setMsg('')
      const res = await fetch('/api/auth/telegram/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tgToken, code: tgCode }),
      })
      const j = await res.json().catch(() => ({}))
      if (j.ok && j.status === 'confirmed') finishTelegramLogin(login, tgToken, j)
      else setMsg(t(j.error === 'expired' ? 'tgExpired' : j.error === 'too_many' ? 'errTooMany' : 'codeInvalid'))
    } catch {
      setMsg(t('errNetwork'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-small auth-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t('loginTitle')}</h2>
          <button className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>
        <div className="modal-body">
          <div className="auth-logo">
            <Logo variant="wordmark" size={40} className="auth-logo-mark" />
            <span className="auth-logo-sub">{t('brandTagline')}</span>
          </div>
          <p className="modal-sub">{t('loginSubtitle')}</p>

          {step === 'choose' && (
            <div className="auth-choose v12">
              {/* v1.2 — 1) Telegram (@mish_authbot): асосий, энг юқоридаги тугма. */}
              {TELEGRAM_BOT_NAME && (
                <div className="auth-main">
                  <button type="button" className="auth-tg" onClick={openTelegram} disabled={busy}>
                    <span className="auth-tg-ic" aria-hidden="true">✈</span>
                    <span className="auth-tg-text">
                      <b>{t('authTgTitle')}</b>
                      <small>@{TELEGRAM_BOT_NAME}</small>
                    </span>
                    <span className="auth-tg-badge">⭐ {t('recommended')}</span>
                  </button>
                  <p className="auth-tg-cap"><Icon name="bell" size={14} strokeWidth={2.1} /> {t('authTgCaption')}</p>
                </div>
              )}

              {TELEGRAM_BOT_NAME && <div className="auth-or">{t('authOr')}</div>}

              {/* 2) Телефон рақам + 5 хонали код (Telegram, бормаса WhatsApp ёки SMS). */}
              <div className={'auth-pw auth-otp' + (otpOpen ? ' open' : '')}>
                <button type="button" className="auth-pw-toggle" aria-expanded={otpOpen} onClick={() => { setMsg(''); setOtpOpen((v) => !v) }}>
                  <span className="provider-ic">📱</span>
                  <span className="provider-label">{t('otpToggle')}<small>{t('authPhoneSub')}</small></span>
                  <Icon name="chevron" size={18} className="auth-pw-chev" />
                </button>
                {otpOpen && <PhoneOtp onDone={finish} onCancel={() => setOtpOpen(false)} />}
              </div>

              {/* 3) Сайт аккаунти: телефон/email + парол, «Kirish / Ro'yxatdan o'tish» (Instagram услубида). */}
              <div className="auth-ig">
                <PasswordAuth inline onDone={finish} />
              </div>

              {msg && <p className="form-error">{msg}</p>}

              {/* 4) Энг пастда: Google ва Apple — ёнма-ён, юмалоқ тугмалар (ҳар бири фақат серверда ёқилган бўлса).
                  Иккаласи ҳам ўчиқ бўлса — «ёки» ажратгичи ҳам кўрсатилмайди. */}
              {(oauth.google || oauth.apple) && (
                <>
                  <div className="auth-or">{t('authOrSocial')}</div>
                  <div className="auth-round-row">
                    {oauth.google && (
                      <button type="button" className="auth-round google" onClick={doGoogle} disabled={busy} aria-label={t('authGoogle')} title={t('authGoogle')}>
                        <GoogleLogo size={24} />
                      </button>
                    )}
                    {oauth.apple && (
                      <button type="button" className="auth-round apple" onClick={doApple} disabled={busy} aria-label={t('loginApple')} title={t('loginApple')}>
                        <AppleLogo size={24} />
                      </button>
                    )}
                  </div>
                </>
              )}
              {appleMsg && <p className="form-error apple-msg" role="alert">{appleMsg}</p>}
            </div>
          )}

          {step === 'telegram' && (
            <div className="tg-bot-wrap">
              <p className="modal-sub">{t(tgScanned ? 'tgScanned' : 'tgBotWaiting')}</p>
              <a className="btn btn-primary tg-open-btn" href={tgLink} target="_blank" rel="noopener noreferrer">
                <span className="provider-ic">✈</span> {t('tgBotOpen')}
              </a>
              <p className="field-note">{t('tgBotBack')}</p>
              <form className="phone-form" onSubmit={verifyTgCode}>
                <label className="field">
                  <span className="field-label">{t('tgCodeLabel')}</span>
                  <input
                    value={tgCode}
                    onChange={(e) => setTgCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                  />
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy || tgCode.length !== 6}>{t('codeVerify')}</button>
              </form>
              {msg && <p className="form-error">{msg}</p>}
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { clearToken(); setStep('choose'); setTgToken(''); setTgLink(''); setMsg('') }}>
                  {t('cancel')}
                </button>
              </div>
            </div>
          )}

          <p className="legal-note">
            {t('legalNote1')} <Link href="/terms" onClick={onClose}>{t('legalTerms')}</Link> {t('pwAgree2')} <Link href="/privacy" onClick={onClose}>{t('legalPrivacy')}</Link>{t('legalNote2')}
          </p>
        </div>
      </div>
    </div>
  )
}
