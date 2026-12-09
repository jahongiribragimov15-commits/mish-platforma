'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { normalizePhone } from '@/lib/validation'

const ERR = {
  phone_invalid: 'errPhone', too_many: 'errTooMany', too_many_attempts: 'otpTooManyAttempts', expired: 'otpExpired',
  not_found: 'otpNotFound', code_invalid: 'codeInvalid', gateway_no_balance: 'otpNoBalance', otp_not_ready: 'otpNotReady',
  send_failed: 'otpSendFailed', not_configured: 'errConfig',
}

// v19: телефон рақамга Telegram орқали (бормаса WhatsApp) 5 хонали код — «Kod olish» → код → кириш.
export default function PhoneOtp({ onDone, onCancel }) {
  const { t, lang } = useStore()
  const [phone, setPhone] = useState('+998 ')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState('') // юборилган нормаллашган рақам
  const [left, setLeft] = useState(0)  // қайта юборишгача сония
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const codeRef = useRef(null)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  const send = async (e) => {
    e?.preventDefault()
    if (busy || left > 0) return
    const n = normalizePhone(phone)
    if (!n.ok) { setMsg(t('errPhone')); return }
    setBusy(true)
    setMsg('')
    const r = await api('/api/auth/send-code', { method: 'POST', body: { phone: n.value, lang: lang === 'ru' ? 'ru' : lang === 'en' ? 'en' : 'ru' } })
    setBusy(false)
    if (r.ok) {
      setSent(n.value)
      setCode('')
      setLeft(r.cooldown || 45)
      setTimeout(() => codeRef.current?.focus(), 60)
    } else {
      if (r.error === 'wait') setLeft(r.wait || 45)
      setMsg(r.error === 'wait' ? t('otpWait', { s: r.wait || 45 }) : t(ERR[r.error] || 'otpSendFailed', { bot: process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME || 'mish_authbot' }))
    }
  }

  const verify = async (e) => {
    e.preventDefault()
    if (busy || code.length !== 5) return
    setBusy(true)
    setMsg('')
    const r = await api('/api/auth/verify-code', { method: 'POST', body: { phone: sent, code } })
    setBusy(false)
    if (!r.ok) { setMsg(t(ERR[r.error] || 'codeInvalid')); return }
    const p = r.profile || {}
    onDone({
      provider: 'phone', authId: p.authId || '', name: p.name || '', phone: p.phone || sent, telegram: '',
      photo: p.photo_url || '', ownerProof: r.ownerProof || '', uid: r.uid || '', session: r.session || '',
    })
  }

  return (
    <div className="otp-form">
      {!sent ? (
        <form onSubmit={send}>
          <label className="field">
            <span className="field-label">{t('phoneLabel')}</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" />
          </label>
          <p className="field-hint">{t('otpHint')}</p>
          {msg && <p className="form-error">{msg}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : t('otpGet')}</button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p className="field-hint otp-sent">{t('otpSentTo', { phone: sent })}</p>
          <label className="field">
            <span className="field-label">{t('codeLabel')}</span>
            <input
              ref={codeRef}
              className="otp-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="•••••"
            />
          </label>
          {msg && <p className="form-error">{msg}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy || code.length !== 5}>{busy ? '…' : t('codeVerify')}</button>
          <div className="otp-links">
            <button type="button" className="link-btn" onClick={send} disabled={busy || left > 0}>
              {left > 0 ? t('otpResendIn', { s: left }) : t('resendCode')}
            </button>
            <button type="button" className="link-btn" onClick={() => { setSent(''); setCode(''); setMsg('') }}>{t('otpChangePhone')}</button>
          </div>
        </form>
      )}
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>{t('cancel')}</button>
      </div>
    </div>
  )
}

// 🔔 @mish_authbot — бепул хабарномалар маркази: бир босишда ботга ўтиб улаш.
// Кириш ойнасида — ботга оддий ҳавола; профилда (аккаунт маълум) — onConnect шахсий улаш ҳаволасини олади.
export function BotReminder({ className = '', href = '', onConnect, busy = false }) {
  const { t } = useStore()
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_NAME
  if (!bot) return null
  const link = href || (onConnect ? '' : 'https://t.me/' + bot)
  return (
    <div className={'bot-remind ' + className}>
      <span className="bot-remind-text">{t('botRemind', { bot })}</span>
      {link ? (
        <a className="bot-remind-btn" href={link} target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">✈</span> {t('botRemindBtn')}
        </a>
      ) : (
        <button type="button" className="bot-remind-btn" onClick={onConnect} disabled={busy}>
          <span aria-hidden="true">✈</span> {t('botRemindBtn')}
        </button>
      )}
    </div>
  )
}
