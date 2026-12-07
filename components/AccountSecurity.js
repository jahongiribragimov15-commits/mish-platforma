'use client'
import { useEffect, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import Icon, { BrandIcon } from './Icon'

const ERRORS = {
  exists: 'pwExists', pw_short: 'pwShort', pw_long: 'pwShort', pw_weak: 'pwWeak', bad_login: 'pwBadLogin',
  bad_current: 'pwBadCurrent', too_many: 'errTooMany', in_use: 'pwInUse', not_configured: 'errConfig', auth: 'errRelogin',
}

// «Кириш усуллари»: Telegram, телефон ва Email'ни битта аккаунтга боғлаш, парол қўйиш/алмаштириш.
export default function AccountSecurity({ telegramLinked, onLinkTelegram, tgLink, busyTg }) {
  const { t, account } = useStore()
  const [logins, setLogins] = useState(null)
  const [open, setOpen] = useState(false)
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [current, setCurrent] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const r = await api('/api/auth/password', { account })
    setLogins(r.ok ? r.logins : [])
  }
  useEffect(() => { load() }, [account?.uid]) // eslint-disable-line react-hooks/exhaustive-deps

  const viaPassword = account?.provider === 'password'
  const changing = logins?.some((l) => l.login === login.trim().toLowerCase() || l.login.replace(/\D/g, '') === login.replace(/\D/g, '').replace(/^(\d{9})$/, '998$1'))

  const submit = async () => {
    if (busy) return
    setMsg(''); setOk('')
    if (password.length < 8) { setMsg('pwShort'); return }
    setBusy(true)
    const r = await api('/api/auth/password', { account, method: 'POST', body: { login, password, current } })
    setBusy(false)
    if (!r.ok) { setMsg(ERRORS[r.error] || 'errProfileSave'); return }
    setOk('pwSaved'); setPassword(''); setCurrent(''); setOpen(false)
    load()
  }

  const remove = async (l) => {
    const r = await api('/api/auth/password?login=' + encodeURIComponent(l), { account, method: 'DELETE' })
    if (!r.ok) setMsg(ERRORS[r.error] || 'errProfileSave')
    load()
  }

  return (
    <section className="profile-section">
      <h3 className="ref-title"><Icon name="shield" size={18} /> {t('secTitle')}</h3>
      <p className="field-hint">{t('secHint')}</p>
      <ul className="login-list">
        <li>
          <span className="login-kind"><BrandIcon name="telegram" size={20} /> Telegram</span>
          {telegramLinked
            ? <b className="ok"><Icon name="check" size={15} strokeWidth={2.4} /> {t('secLinked')}</b>
            : tgLink
              ? <a className="btn btn-tg sm" href={tgLink} target="_blank" rel="noopener noreferrer">{t('tgNotifyOpen')}</a>
              : <button type="button" className="btn btn-ghost sm" onClick={onLinkTelegram} disabled={busyTg}>{t('secLink')}</button>}
        </li>
        {(logins || []).map((l) => (
          <li key={l.login}>
            <span className="login-kind"><Icon name={l.kind === 'phone' ? 'phone' : 'mail'} size={18} /> {l.login} {l.verified && <em className="ok"><Icon name="check" size={14} strokeWidth={2.4} /></em>}</span>
            <button type="button" className="btn-link" onClick={() => remove(l.login)}>{t('secUnlink')}</button>
          </li>
        ))}
        {logins && logins.length === 0 && <li className="muted">{t('secNoPassword')}</li>}
      </ul>
      {!open ? (
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(true); setOk(''); setLogin(logins?.[0]?.login || account?.login || '') }}>
          <Icon name="key" size={17} /> {logins?.length ? t('secChange') : t('secAdd')}
        </button>
      ) : (
        <div className="pw-box">
          <label className="field">
            <span className="field-label">{t('pwLogin')}</span>
            <input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder="+998 90 123 45 67 / name@mail.uz" />
          </label>
          {viaPassword && changing && (
            <label className="field">
              <span className="field-label">{t('pwCurrent')}</span>
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
            </label>
          )}
          <label className="field">
            <span className="field-label">{t('pwNew')}</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} />
            <small className="field-hint">{t('pwRule')}</small>
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setMsg('') }}>{t('cancel')}</button>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? '…' : t('saveBtn')}</button>
          </div>
        </div>
      )}
      {msg && <p className="form-error">{t(msg)}</p>}
      {ok && <p className="form-ok"><Icon name="check" size={16} strokeWidth={2.4} /> {t(ok)}</p>}
    </section>
  )
}
