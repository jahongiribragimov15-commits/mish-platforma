'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { fileToDataUrl } from '@/lib/image'
import { isValidPhone, normalizePhone, nameHasProfanity } from '@/lib/validation'
import { cleanSocial } from '@/lib/socials'
import RegionSelect from './RegionSelect'
import ReferralBox from './ReferralBox'
import SavedSearches from './SavedSearches'
import ThemeToggle from './ThemeToggle'
import AccountSecurity from './AccountSecurity'
import BlockedUsers from './BlockedUsers'
import DeleteAccount from './DeleteAccount'
import SocialLinks from './SocialLinks'
import Icon, { BrandIcon } from './Icon'
import { CategoryTile } from './CategoryIcons'
import { UsernameStatus, UsernameChip, useUsernameStatus, USERNAME_BLOCKING, USERNAME_ERRORS } from './UsernameField'
import { cleanUsername } from '@/lib/username'
import { TELEGRAM_BOT_NAME } from '@/lib/supabase'
import { VerifyChip, TgVerifySheet, IgVerifySheet } from './VerifySocials'
import { BotReminder } from './PhoneOtp'
import { APP_VERSION } from '@/lib/version'

// v18.2: бошқа одам ✓ тасдиқлаган қийматлар.
const OWNED = { owned_phone: 'ownedPhone', owned_whatsapp: 'ownedWhatsapp', owned_telegram: 'ownedTelegram', owned_instagram: 'ownedInstagram' }
const VERIFY_ERR = { verify_not_ready: 'verifyNotReady', not_configured: 'errConfig', too_many: 'errTooMany', auth: 'errRelogin' }
const digits = (v) => String(v || '').replace(/\D/g, '')

const SOCIAL_FIELDS = [
  { key: 'telegram', name: 'Telegram', ph: '@username', mode: 'text' },
  { key: 'instagram', name: 'Instagram', ph: '@instagram', mode: 'text' },
  { key: 'whatsapp', name: 'WhatsApp', ph: '+998 90 123 45 67', mode: 'tel' },
]

// Профил созламалари — iOS услубидаги гуруҳли рўйхат.
export default function ProfileModal({ open, welcome, onClose, onOpenArchive }) {
  const { t, account, profile, saveProfile, showNotice } = useStore()
  const [verify, setVerify] = useState(null) // v18.2: { kind: 'tg', link } | { kind: 'ig', handle }
  const [vBusy, setVBusy] = useState(false)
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
      instagram: profile?.instagram || '',
      whatsapp: profile?.whatsapp || '',
      region: profile?.region || '',
      district: profile?.district || '',
      photo: profile?.photo || account?.photo || '',
      username: profile?.username || '',
    })
    setMsg('')
    setLink('')
    setVerify(null)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // v17: @username бандлигини ёзиш жараёнида текшириш.
  const unameStatus = useUsernameStatus(f?.username || '', profile?.username || '', 'user')

  if (!open || !f || !account) return null

  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))

  const pickPhoto = async (file) => {
    if (!file) return
    try {
      const photo = await fileToDataUrl(file, 320, 0.8)
      setF((v) => ({ ...v, photo }))
    } catch {
      setMsg(t('photoError'))
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!f.firstName.trim() || !f.lastName.trim()) { setMsg(t('errNames')); return }
    // v18.2: ✓ тасдиқланган (хорижий бўлиши ҳам мумкин) рақам ўзгармаган бўлса — ўзидек сақланади.
    const keepPhone = isOk('phone')
    if (!keepPhone && !isValidPhone(f.phone)) { setMsg(t('errPhone')); return }
    // Исм сўзма-сўз текширилади: «Abdurashitov», «Дунёхон» каби исмлар блокланмайди.
    if (nameHasProfanity(f.firstName + ' ' + f.lastName)) { setMsg(t('errProfanity')); return }
    const social = {}
    for (const s of SOCIAL_FIELDS) {
      const v = cleanSocial(s.key, f[s.key])
      if (v === null) { setMsg(t('socialBad', { name: s.name })); return }
      social[s.key] = v
    }
    if (USERNAME_BLOCKING.includes(unameStatus)) { setMsg(t(USERNAME_ERRORS['username_' + unameStatus])); return }
    setBusy(true)
    setMsg('')
    const r = await saveProfile({
      ...f,
      ...social,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      phone: keepPhone ? profile.phone : normalizePhone(f.phone).value,
    })
    setBusy(false)
    if (r.ok) {
      if (r.warn) showNotice(t(USERNAME_ERRORS[r.warn] || 'usernameNotReady'), 'report')
      onClose(true)
    } else if (USERNAME_ERRORS[r.error]) setMsg(t(USERNAME_ERRORS[r.error]))
    else if (OWNED[r.error]) setMsg(t(OWNED[r.error]))
    else if (r.error === 'profanity') setMsg(t('errProfanity'))
    else if (r.error === 'bad_social') setMsg(t('socialBad', { name: SOCIAL_FIELDS.find((s) => s.key === r.field)?.name || '' }))
    else setMsg(t(r.error === 'not_configured' ? 'profileLocalOnly' : r.error === 'auth' ? 'errRelogin' : 'errProfileSave'))
  }

  const connectTelegram = async () => {
    setBusy(true)
    const r = await api('/api/telegram/link', { account, method: 'POST' })
    setBusy(false)
    if (r.ok) setLink(r.deepLink)
    else setMsg(t(r.error === 'not_configured' ? 'errConfig' : 'errProfileSave'))
  }

  // v18.2: ✓ — сервер тасдиқлаган ва формада ўзгартирилмаган қиймат.
  const pv = profile?.verified || {}
  const same = (k) => (k === 'phone' || k === 'whatsapp'
    ? !!digits(f[k]) && digits(f[k]) === digits(profile?.[k])
    : !!profile?.[k] && String(cleanSocial(k, f[k]) || '').toLowerCase() === String(profile[k]).replace(/^@/, '').toLowerCase())
  const isOk = (k) => !!pv[k] && same(k)

  const startTg = async () => {
    setMsg('')
    setVBusy(true)
    const r = await api('/api/verify/phone', { account, method: 'POST' })
    setVBusy(false)
    if (r.ok) setVerify({ kind: 'tg', link: r.deepLink })
    else setMsg(t(VERIFY_ERR[r.error] || 'errProfileSave'))
  }
  const startIg = () => {
    const handle = cleanSocial('instagram', f.instagram)
    if (!handle) { setMsg(t('verifyIgBad')); return }
    setMsg('')
    setVerify({ kind: 'ig', handle })
  }
  // Тасдиқлангач формадаги қийматлар серверникига тенглаштирилади (кейинги «Saqlash» ✓ ни бузмаслиги учун).
  const applyVerified = (p) => {
    if (!p) return
    setF((v) => ({ ...v, phone: p.phone || v.phone, telegram: p.telegram || v.telegram, instagram: p.instagram || v.instagram, whatsapp: p.whatsapp || v.whatsapp }))
  }

  const fullName = [f.firstName, f.lastName].filter(Boolean).join(' ')

  return (
    <div className="modal-overlay" onClick={() => onClose(false)}>
      <div className="modal modal-small profile-v14" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="modal-head">
          <h2>{t('profileTitle')}</h2>
          <button type="button" className="modal-close" onClick={() => onClose(false)} aria-label={t('close')}><Icon name="close" size={20} /></button>
        </div>
        <form className="modal-body profile-form" onSubmit={submit}>
          {welcome && <p className="autofill-note">{t('profileWelcome')}</p>}

          <div className="profile-hero">
            <button type="button" className="profile-ava" onClick={() => fileRef.current?.click()} aria-label={t('changePhoto')}>
              {f.photo
                ? <img loading="lazy" decoding="async" src={f.photo} alt="" referrerPolicy="no-referrer" />
                : <span>{(f.firstName || 'M').charAt(0).toUpperCase()}</span>}
              <b className="ava-cam"><Icon name="camera" size={15} strokeWidth={2} /></b>
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
            <strong>{fullName || t('profileTitle')}</strong>
            {profile?.username && <UsernameChip username={profile.username} />}
            {f.phone.replace(/\D/g, '').length > 3 && <em>{f.phone}{isOk('phone') && <Icon name="check" size={14} strokeWidth={3} className="hero-ok" />}</em>}
            <SocialLinks telegram={f.telegram} instagram={f.instagram} whatsapp={f.whatsapp} size={30} verified={{ telegram: isOk('telegram'), instagram: isOk('instagram'), whatsapp: isOk('whatsapp') }} />
          </div>

          <h3 className="ios-h">{t('profilePersonal')}</h3>
          <div className="ios-group">
            <label className="ios-row"><span>{t('firstName')}</span><input value={f.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={40} required /></label>
            <label className="ios-row"><span>{t('lastName')}</span><input value={f.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={40} required /></label>
            <label className="ios-row verify-row">
              <span>{t('phoneLabel')}</span>
              <input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="+998 90 123 45 67" />
              <VerifyChip ok={isOk('phone')} onClick={startTg} disabled={vBusy} />
            </label>
            <label className="ios-row uname-row">
              <span>{t('usernameLabel')}</span>
              <b className="uname-at" aria-hidden="true">@</b>
              <input
                value={f.username}
                onChange={(e) => setF((v) => ({ ...v, username: cleanUsername(e.target.value) }))}
                placeholder="username"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
              />
            </label>
          </div>
          <div className="uname-hint"><UsernameStatus status={unameStatus} value={f.username} hint={t('usernameHint')} /></div>
          <div className="ios-group ios-fields">
            <RegionSelect region={f.region} district={f.district} onChange={(region, district) => setF((v) => ({ ...v, region, district }))} />
          </div>

          <h3 className="ios-h">{t('socialTitle')}</h3>
          <div className="ios-group">
            {SOCIAL_FIELDS.map((s) => (
              <label key={s.key} className="ios-row social verify-row">
                <BrandIcon name={s.key} size={28} />
                <input
                  value={f[s.key]}
                  onChange={set(s.key)}
                  placeholder={s.ph}
                  inputMode={s.mode}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={120}
                  aria-label={s.name}
                />
                {s.key === 'telegram' ? <VerifyChip ok={isOk('telegram')} onClick={startTg} disabled={vBusy} />
                  : s.key === 'instagram' && cleanSocial('instagram', f.instagram) ? <VerifyChip ok={isOk('instagram')} onClick={startIg} />
                  : isOk(s.key) ? <VerifyChip ok />
                  : cleanSocial(s.key, f[s.key]) ? <Icon name="check" size={18} className="ok-tick" strokeWidth={2.4} /> : null}
              </label>
            ))}
          </div>
          <p className="field-hint">{t('socialHint')}</p>
          <p className="field-hint verify-hint"><Icon name="shield" size={14} strokeWidth={2.2} /> {t('verifyHint', { bot: TELEGRAM_BOT_NAME || 'mish_authbot' })}</p>

          <h3 className="ios-h">{t('profileAppearance')}</h3>
          <div className="ios-group">
            <div className="ios-row"><span>{t('themeTitle')}</span><ThemeToggle withLabel /></div>
          </div>

          {profile?.telegramLinked && <p className="form-ok"><Icon name="check" size={16} strokeWidth={2.4} /> {t('tgNotifyOn')}</p>}

          <ReferralBox />
          <SavedSearches />

          {onOpenArchive && !welcome && (
            <button type="button" className="ios-link ios-link-btn" onClick={() => { onClose(false); onOpenArchive() }}>
              <span className="ios-link-ic"><Icon name="file" size={20} /></span>
              <span>{t('archiveTitle')}</span>
              <Icon name="chevron" size={18} />
            </button>
          )}

          <Link className="ios-link" href="/shops?manage=1" onClick={() => onClose(false)}>
            <CategoryTile name="shops" size={36} glyph={21} />
            <span>{t('shopOpen')} / {t('shopManage')}</span>
            <Icon name="chevron" size={18} />
          </Link>

          {msg && <p className="form-error">{msg}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>{welcome ? t('later') : t('cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{t('saveBtn')}</button>
          </div>
        </form>
        <div className="modal-body profile-extra">
          {account?.provider === 'phone' && !profile?.telegramLinked && <BotReminder href={link} onConnect={connectTelegram} busy={busy} className="in-profile" />}
          <AccountSecurity telegramLinked={!!profile?.telegramLinked} onLinkTelegram={connectTelegram} tgLink={link} busyTg={busy} />
          <BlockedUsers />
          <p className="legal-note">
            <Link href="/privacy" onClick={() => onClose(false)}>{t('legalPrivacy')}</Link> · <Link href="/terms" onClick={() => onClose(false)}>{t('legalTerms')}</Link>
          </p>
          {/* v18: чиқиш ва аккаунтни ўчириш — фақат шу ерда, энг пастда, «Ha / Yo'q» тасдиқлаш билан. */}
          <DeleteAccount onDeleted={() => onClose(false)} onLoggedOut={() => onClose(false)} />
          <p className="app-version">MIŞ {APP_VERSION}</p>
        </div>
        {verify?.kind === 'tg' && <TgVerifySheet link={verify.link} before={profile} onDone={applyVerified} onClose={() => setVerify(null)} />}
        {verify?.kind === 'ig' && <IgVerifySheet handle={verify.handle} onDone={applyVerified} onClose={() => setVerify(null)} />}
      </div>
    </div>
  )
}
