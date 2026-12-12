'use client'
import { useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { api } from '@/lib/api'
import { compressImage } from '@/lib/image'
import { isValidPhone, normalizePhone, hasProfanity, nameHasProfanity } from '@/lib/validation'
import { SHOP_CATEGORIES, SLUG_RE, slugify } from '@/lib/shops'
import ShopGlyph from './ShopGlyph'
import MapPicker from './MapPicker'
import LogoMaker from './LogoMaker'
import ShopVerification from './ShopVerification'
import { BrandIcon } from './Icon'
import { cleanSocial } from '@/lib/socials'
import RegionSelect from './RegionSelect'
import UsernameField, { useUsernameStatus, USERNAME_BLOCKING, USERNAME_ERRORS } from './UsernameField'

const SOCIAL_FIELDS = [
  { key: 'telegram', name: 'Telegram', ph: '@shop_username', mode: 'text' },
  { key: 'instagram', name: 'Instagram', ph: '@shop.instagram', mode: 'text' },
  { key: 'whatsapp', name: 'WhatsApp', ph: '+998 90 123 45 67', mode: 'tel' },
]

const ERRORS = { slug_taken: 'shopSlugTaken', bad_slug: 'shopSlugBad', bad_input: 'errRequired', shops_not_ready: 'shopsNotReady', not_configured: 'errConfig', too_many: 'errTooMany', network: 'errNetwork', too_big: 'errImagesBig', bad_social: 'socialBadShort', profanity: 'errProfanity', ...USERNAME_ERRORS }

// Дўкон очиш ва таҳрирлаш ойнаси.
export default function ShopEditor({ shop, onClose, onSaved }) {
  const { t, account, profile, askRelogin, showNotice } = useStore()
  const [f, setF] = useState(() => ({
    name: shop?.name || '',
    slug: shop?.slug || '',
    category: shop?.category || 'electronics',
    description: shop?.description || '',
    hours: shop ? shop.hours : '09:00–20:00',
    phone: shop?.phone || profile?.phone || account?.phone || '+998 ',
    region: shop?.region || '',
    district: shop?.district || '',
    address: shop?.address || '',
    logo: shop?.logo || '',
    banner: shop?.banner || '',
    telegram: shop?.telegram || '',
    instagram: shop?.instagram || '',
    whatsapp: shop?.whatsapp || '',
    username: shop?.username || '',
  }))
  const unameStatus = useUsernameStatus(f.username, shop?.username || '', 'shop')
  const [point, setPoint] = useState(shop?.latitude != null ? { lat: shop.latitude, lng: shop.longitude, landmark: shop.landmark || '' } : null)
  const [slugTouched, setSlugTouched] = useState(!!shop)
  const [maker, setMaker] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const logoRef = useRef(null)
  const bannerRef = useRef(null)

  const set = (key) => (e) => setF((v) => ({ ...v, [key]: e.target.value }))
  const setName = (e) => {
    const name = e.target.value
    setF((v) => ({ ...v, name, slug: slugTouched ? v.slug : slugify(name).replace(/-+$/, '') }))
  }

  const pick = async (key, file, maxSide) => {
    if (!file) return
    try {
      const data = await compressImage(file, { maxSide })
      setF((v) => ({ ...v, [key]: data }))
    } catch {
      setError('photoError')
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const slug = f.slug.replace(/-+$/, '')
    if (f.name.trim().length < 2) { setError('errRequired'); return }
    if (!SLUG_RE.test(slug)) { setError('shopSlugBad'); return }
    if (!isValidPhone(f.phone)) { setError('errPhone'); return }
    // Харидорлар дўконни вилоят/туман бўйича топиши учун вилоят шарт.
    if (!f.region) { setError('shopRegionNeed'); return }
    // Дўкон номи сўзма-сўз текширилади («Abdurashitov savdo» блокланмасин), тавсиф — тўлиқ матн бўйича.
    if (nameHasProfanity(f.name) || hasProfanity(f.description)) { setError('errProfanity'); return }
    const social = {}
    for (const s of SOCIAL_FIELDS) {
      const v = cleanSocial(s.key, f[s.key])
      if (v === null) { setError('socialBadShort'); return }
      social[s.key] = v
    }
    if (USERNAME_BLOCKING.includes(unameStatus)) { setError(USERNAME_ERRORS['username_' + unameStatus]); return }
    setBusy(true)
    setError('')
    const r = await api('/api/shops', {
      account,
      method: 'POST',
      body: { ...f, ...social, slug, phone: normalizePhone(f.phone).value, latitude: point?.lat ?? null, longitude: point?.lng ?? null, landmark: point?.landmark || '' },
    })
    setBusy(false)
    if (r.ok) {
      if (r.warn) showNotice(t(USERNAME_ERRORS[r.warn] || 'usernameNotReady'), 'report')
      onSaved(r.shop)
    } else if (r.error === 'auth') askRelogin()
    else setError(ERRORS[r.error] || 'shopSaveError')
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{t(shop ? 'shopEdit' : 'shopOpen')}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="close">×</button>
        </div>
        <form className="modal-body profile-form" onSubmit={submit}>
          {shop && <ShopVerification />}
          <label className="field"><span className="field-label">{t('shopName')} *</span><input value={f.name} onChange={setName} maxLength={60} placeholder="Baraka" /></label>
          <label className="field">
            <span className="field-label">{t('shopSlug')} *</span>
            <input value={f.slug} onChange={(e) => { setSlugTouched(true); setF((v) => ({ ...v, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })) }} maxLength={32} autoCapitalize="none" placeholder="baraka" />
            <span className="field-note">mish.uz/shop/{f.slug || '…'}</span>
          </label>
          <UsernameField kind="shop" value={f.username} original={shop?.username || ''} status={unameStatus} onChange={(username) => setF((v) => ({ ...v, username }))} />
          <label className="field">
            <span className="field-label">{t('shopCategory')}</span>
            <select value={f.category} onChange={set('category')}>
              {SHOP_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{t('shopCat_' + c.key)}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">{t('shopDesc')}</span><textarea value={f.description} onChange={set('description')} rows={3} maxLength={1000} /></label>
          <label className="field"><span className="field-label">{t('shopHours')}</span><input value={f.hours} onChange={set('hours')} maxLength={80} /></label>
          <label className="field"><span className="field-label">{t('phoneLabel')} *</span><input value={f.phone} onChange={set('phone')} inputMode="tel" /></label>
          <div className="form-grid shop-place">
            <RegionSelect region={f.region} district={f.district} onChange={(region, district) => setF((v) => ({ ...v, region, district }))} />
          </div>
          <span className="field-note shop-place-note">{t('shopPlaceHint')}</span>
          <label className="field"><span className="field-label">{t('shopAddress')}</span><input value={f.address} onChange={set('address')} maxLength={160} /></label>
          <MapPicker value={point} onChange={setPoint} label={t('shopOnMap')} />

          <div className="field">
            <span className="field-label">{t('socialTitle')}</span>
            <div className="ios-group">
              {SOCIAL_FIELDS.map((s) => (
                <label key={s.key} className="ios-row social">
                  <BrandIcon name={s.key} size={28} />
                  <input value={f[s.key]} onChange={set(s.key)} placeholder={s.ph} inputMode={s.mode} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={120} aria-label={s.name} />
                </label>
              ))}
            </div>
            <span className="field-note">{t('socialHint')}</span>
          </div>

          <div className="field">
            <span className="field-label">{t('shopLogo')}</span>
            <div className="shop-logo-row">
              {f.logo ? <img loading="lazy" decoding="async" className="shop-logo" src={f.logo} alt="" /> : <span className="shop-logo"><ShopGlyph category={f.category} size={30} /></span>}
              <button type="button" className="btn btn-ghost sm" onClick={() => logoRef.current?.click()}>📷 {t('shopUpload')}</button>
              <button type="button" className="btn btn-ai sm" onClick={() => setMaker((v) => !v)}>✨ {t('logoAI')}</button>
              <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => { pick('logo', e.target.files?.[0], 512); e.target.value = '' }} />
            </div>
            {maker && <LogoMaker name={f.name} category={f.category} onPick={(logo) => { setF((v) => ({ ...v, logo })); setMaker(false) }} />}
          </div>

          <div className="field">
            <span className="field-label">{t('shopBanner')}</span>
            {f.banner && <img loading="lazy" decoding="async" className="shop-banner" src={f.banner} alt="" />}
            <button type="button" className="btn btn-ghost sm" onClick={() => bannerRef.current?.click()}>🖼️ {t('shopUpload')}</button>
            <input ref={bannerRef} type="file" accept="image/*" hidden onChange={(e) => { pick('banner', e.target.files?.[0], 1280); e.target.value = '' }} />
          </div>

          {error && <p className="form-error">{t(error)}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>{t('cancel')}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{t('saveBtn')}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
