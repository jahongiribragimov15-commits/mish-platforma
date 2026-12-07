'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { fileToDataUrl } from '@/lib/image'
import { isValidPhone, normalizePhone, hasProfanity } from '@/lib/validation'
import RegionSelect from './RegionSelect'
import ReferralBox from './ReferralBox'
import SavedSearches from './SavedSearches'
import ThemeToggle from './ThemeToggle'
import AccountSecurity from './AccountSecurity'
import BlockedUsers from './BlockedUsers'
import DeleteAccount from './DeleteAccount'

// «👤 Профил созламалари (Аккаунт)».
export default function ProfileModal({ open, welcome, onClose }) {
  const { t, account, profile, saveProfile } = useStore()
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState('')
  const fileRef = useRef(null)

  useEffect(() => {
    if (!open) { setF(null); return }
    const parts = String(account?.name || '').includes('@') ? [] : String(account?.name || '').split(' ')
    setF({
      firstName: profile?.firstName || parts[0] || '',
      lastName: profile?.lastName || parts.slice(1).join(' '),
      phone: profile?.phone || account?.phone || '+998 ',
      telegram: profile?.telegram || account?.telegram || '',
      region: profile?.region || '',
      district: profile?.district || '',
      photo: profile?.photo || account?.photo || '',
    })
    setMsg('')
    setLink('')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !f || !account) return null

  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))

  const pickPhoto = async (file) => {
    if (!file) return
    try {
      const photo = await fileToDataUrl(file, 320, 0.8)
      setF((v) => ({ ...v, photo }))
    } catch {
      setMsg('photoError')
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!f.firstName.trim() || !f.lastName.trim()) { setMsg('errNames'); return }
    if (!isValidPhone(f.phone)) { setMsg('errPhone'); return }
    if (hasProfanity(f.firstName + ' ' + f.lastName)) { setMsg('errProfanity'); return }
    setBusy(true)
    setMsg('')
    const r = await saveProfile({
      ...f,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      phone: normalizePhone(f.phone).value,
      telegram: f.telegram.trim().replace(/^@/, ''),
    })
    setBusy(false)
    if (r.ok) onClose(true)
    else setMsg(r.error === 'not_configured' ? 'profileLocalOnly' : r.error === 'auth' ? 'errRelogin' : 'errProfileSave')
  }

  const connectTelegram = async () => {
    setBusy(true)
    const r = await api('/api/telegram/link', { account, method: 'POST' })
    setBusy(false)
    if (r.ok) setLink(r.deepLink)
    else setMsg(r.error === 'not_configured' ? 'errConfig' : 'errProfileSave')
  }

  return (
    <div className="modal-overlay" onClick={() => onClose(false)}>
      <div className="modal modal-small" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>👤 {t('profileTitle')}</h2>
          <button type="button" className="modal-close" onClick={() => onClose(false)} aria-label="close">×</button>
        </div>
        <form className="modal-body profile-form" onSubmit={submit}>
          {welcome && <p className="autofill-note">🤝 {t('profileWelcome')}</p>}
          <div className="theme-row">
            <span>{t('themeTitle')}</span>
            <ThemeToggle withLabel />
          </div>
          <div className="profile-photo">
            {f.photo
              ? <img src={f.photo} alt="" referrerPolicy="no-referrer" />
              : <span>{(f.firstName || 'M').charAt(0).toUpperCase()}</span>}
            <button type="button" className="btn btn-ghost sm" onClick={() => fileRef.current?.click()}>📷 {t('changePhoto')}</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div className="form-grid">
            <label className="field"><span className="field-label">{t('firstName')} *</span><input value={f.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={40} /></label>
            <label className="field"><span className="field-label">{t('lastName')} *</span><input value={f.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={40} /></label>
            <label className="field"><span className="field-label">{t('phoneLabel')} *</span><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="+998 90 123 45 67" /></label>
            <label className="field"><span className="field-label">{t('telegramLabel')}</span><input value={f.telegram} onChange={set('telegram')} placeholder="@username" autoCapitalize="none" /></label>
            <RegionSelect region={f.region} district={f.district} onChange={(region, district) => setF((v) => ({ ...v, region, district }))} />
          </div>

          {profile?.telegramLinked && <p className="form-ok">✅ {t('tgNotifyOn')}</p>}

          <ReferralBox />
          <SavedSearches />

          <Link className="btn btn-ghost" href="/shops?manage=1" onClick={() => onClose(false)}>🏪 {t('shopOpen')} / {t('shopManage')}</Link>

          {msg && <p className="form-error">{t(msg)}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>{welcome ? t('later') : t('cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{t('saveBtn')}</button>
          </div>
        </form>
        <div className="modal-body profile-extra">
          <AccountSecurity telegramLinked={!!profile?.telegramLinked} onLinkTelegram={connectTelegram} tgLink={link} busyTg={busy} />
          <BlockedUsers />
          <DeleteAccount onDeleted={() => onClose(false)} />
          <p className="legal-note">
            <Link href="/privacy" onClick={() => onClose(false)}>{t('legalPrivacy')}</Link> · <Link href="/terms" onClick={() => onClose(false)}>{t('legalTerms')}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
