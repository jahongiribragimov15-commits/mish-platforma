'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { nameProblem } from '@/lib/validation'

const ERRORS = {
  bad_credentials: 'pwBadCredentials', exists: 'pwExists', pw_short: 'pwShort', pw_long: 'pwShort', pw_weak: 'pwWeak',
  bad_login: 'pwBadLogin', bad_name: 'pwBadName', agree: 'pwAgreeNeeded', too_many: 'errTooMany', locked: 'pwLocked',
  blocked: 'pwBanned', not_configured: 'errConfig', phone_owned: 'phoneOwnedErr',
}

// 🔑 Телефон рақам ёки Email + парол: кириш ва рўйхатдан ўтиш.
// v1.2: inline — кириш ойнасида доим очиқ, Instagram услубидаги ихчам форма (майдон номи placeholder'да).
export default function PasswordAuth({ onDone, onCancel, inline = false }) {
  const { t } = useStore()
  const [mode, setMode] = useState('login') // login | register
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const register = mode === 'register'

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    // Исм серверда ҳам худди шу қоида билан текширилади (app/api/auth/register).
    if (register && nameProblem(name)) { setMsg('pwBadName'); return }
    if (register && !agree) { setMsg('pwAgreeNeeded'); return }
    if (password.length < 8) { setMsg('pwShort'); return }
    setBusy(true)
    setMsg('')
    const r = await api(register ? '/api/auth/register' : '/api/auth/login', {
      method: 'POST',
      body: register ? { login, password, name, agree } : { login, password },
    })
    setBusy(false)
    if (r.ok && r.account) onDone(r.account)
    else setMsg(ERRORS[r.error] || 'authError')
  }

  const switchMode = (m) => { setMode(m); setMsg('') }
  // Instagram услуби: ёрлиқ кўринмайди (placeholder), лекин экран ўқувчилар учун aria-label бор.
  const lbl = (key) => (inline ? { placeholder: t(key), 'aria-label': t(key) } : {})

  return (
    <form className={'phone-form pw-form' + (inline ? ' ig-form' : '')} onSubmit={submit} noValidate>
      <div className="seg pw-seg" role="tablist">
        <button type="button" role="tab" aria-selected={!register} className={!register ? 'on' : ''} onClick={() => switchMode('login')}>{t('pwLoginTab')}</button>
        <button type="button" role="tab" aria-selected={register} className={register ? 'on' : ''} onClick={() => switchMode('register')}>{t('pwRegisterTab')}</button>
      </div>
      {register && (
        <label className="field">
          {!inline && <span className="field-label">{t('pwName')}</span>}
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} {...lbl('pwName')} />
        </label>
      )}
      <label className="field">
        {!inline && <span className="field-label">{t('pwLogin')}</span>}
        <input
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          inputMode="email"
          placeholder="+998 90 123 45 67 / name@mail.uz"
          {...lbl('pwLogin')}
        />
      </label>
      <label className="field">
        {!inline && <span className="field-label">{t('pwPassword')}</span>}
        <span className="pw-input">
          <input
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={8}
            maxLength={128}
            {...lbl('pwPassword')}
          />
          <button type="button" className="pw-eye" onClick={() => setShow((v) => !v)} aria-label={t('pwShow')}>{show ? '🙈' : '👁️'}</button>
        </span>
        {register && <small className="field-hint">{t('pwRule')}</small>}
      </label>
      {register && (
        <label className="check-row">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            {t('pwAgree1')} <Link href="/terms" target="_blank">{t('legalTerms')}</Link> {t('pwAgree2')} <Link href="/privacy" target="_blank">{t('legalPrivacy')}</Link>{t('pwAgree3')}
          </span>
        </label>
      )}
      {msg && <p className="form-error">{t(msg)}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? '…' : register ? (inline ? t('pwRegisterBtn') : '✅ ' + t('pwRegisterBtn')) : (inline ? t('pwLoginBtn') : '🔑 ' + t('pwLoginBtn'))}
      </button>
      {!register && <p className="field-hint pw-forgot">{t('pwForgot')}</p>}
      {inline ? (
        <p className="ig-switch">
          {t(register ? 'igHaveAccount' : 'igNoAccount')}{' '}
          <button type="button" className="link-btn" onClick={() => switchMode(register ? 'login' : 'register')}>{t(register ? 'pwLoginTab' : 'pwRegisterTab')}</button>
        </p>
      ) : (
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>{t('cancel')}</button>
        </div>
      )}
    </form>
  )
}
