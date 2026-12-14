'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/lib/store'
import { REGIONS, OTHER_PROFESSION } from '@/lib/data'
import { localize } from '@/lib/translit'
import { beautifyDescription } from '@/lib/ai'
import { FUEL_TYPES, TRANSMISSIONS, carTitle, fuelKey, transmissionKey, isGoods } from '@/lib/categories'
import MapPicker from './MapPicker'
import Icon from './Icon'
import { SafetySheet } from './SafetyActions'
import { CategoryTile } from './CategoryIcons'
import VoiceRecorder from './VoiceRecorder'
import AttrFields, { ProfessionOptions } from './AttrFields'
import { CAR_BRANDS } from '@/lib/cars'
import { SERVICE_KINDS } from '@/lib/services'
import { ServiceIcon } from './ServiceGlyph'
import { api, uploadVoice, VOICE_ERRORS } from '@/lib/api'
import { fileToDataUrl, compressImage } from '@/lib/image'
import { isValidPhone, normalizePhone, nameProblem, hasProfanity } from '@/lib/validation'

// Ҳар бир тур — MIŞ вектор иконкаси (glyph) ва ранг (tone).
const TYPES = [
  { key: 'work', label: 'typeWork', hint: 'typeWorkHint', glyph: 'work', tone: 't-work' },
  { key: 'employer', label: 'typeEmployer', hint: 'typeEmployerHint', glyph: 'job', tone: 't-employer' },
  { key: 'house', label: 'typeHouse', hint: 'typeHouseHint', glyph: 'sale', tone: 't-house' },
  { key: 'market', label: 'catMarket', hint: 'catMarketSub', glyph: 'market', tone: 'market' },
  { key: 'auto', label: 'catAuto', hint: 'catAutoSub', glyph: 'auto', tone: 'auto' },
  { key: 'build', label: 'catBuildShort', hint: 'catBuildSub', glyph: 'build', tone: 'build' },
  { key: 'service', label: 'catService', hint: 'typeServiceHint', glyph: 'service', tone: 'service' },
]

const NO_CAR = { carBrand: '', carModel: '', carYear: '', carMileage: '', carFuel: 'petrol', carTransmission: 'manual' }

const SAVE_ERRORS = { v8_not_ready: 'v8NotReady', shops_not_ready: 'shopsNotReady', voice_not_ready: 'voiceNotReady', services_not_ready: 'servicesNotReady', not_configured: 'errConfig', too_many: 'errTooMany', too_big: 'errImagesBig', network: 'errNetwork', bad_input: 'errRequired', bad_name: 'errName', profanity: 'errProfanity' }

// Расмдан AI билан тўлдириш шу бўлимларда маъноли (иш эълонида расм — одамнинг ўзи).
const AI_TYPES = ['market', 'auto', 'build', 'house', 'service']
const AI_ERRORS = { ai_busy: 'aiFillLimit', ai_nothing: 'aiFillNothing', auth: 'aiFillLogin', ai_not_configured: 'aiNoKey' }

export default function AddListingModal({ open, initialType = '', initialRent = '', shop = null, onClose }) {
  const { t, lang, account, profile, addListing, professions, askRelogin } = useStore()
  const [urgentDays, setUrgentDays] = useState(3)
  const [errorCode, setErrorCode] = useState('')
  const [voice, setVoice] = useState(null)
  const [recording, setRecording] = useState(false)
  const [type, setType] = useState(initialType)
  // Бўлим ичидан очилса — фақат шу бўлим кўрсатилади («Ўзгартириш» билан бошқасини танлаш мумкин).
  const [locked, setLocked] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [telegram, setTelegram] = useState('')
  const [profession, setProfession] = useState('')
  const [professionOther, setProfessionOther] = useState('')
  const [region, setRegion] = useState('')
  const [district, setDistrict] = useState('')
  const [rentType, setRentType] = useState('monthly')
  const [salaryUnit, setSalaryUnit] = useState('daily')
  const [rooms, setRooms] = useState('2')
  const [area, setArea] = useState('')
  const [floor, setFloor] = useState('')
  const [useProfilePhoto, setUseProfilePhoto] = useState(true)
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState("so'm")
  const [desc, setDesc] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [images, setImages] = useState([])
  const [aiLoading, setAiLoading] = useState(false)
  // Расмдан тўлдириш: { busy, error, result, before (аввалги қийматлар) }.
  const [fill, setFill] = useState({})
  const [flagFill, setFlagFill] = useState(false)
  const fillId = useRef(0)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [itemTitle, setItemTitle] = useState('')
  const [car, setCar] = useState(NO_CAR)
  const [point, setPoint] = useState(null)
  const [attrs, setAttrs] = useState({})
  const [priceMax, setPriceMax] = useState('')
  const fileRef = useRef(null)
  const setCarField = (key) => (e) => setCar((c) => ({ ...c, [key]: e.target.value }))

  useEffect(() => {
    if (!open) return
    const fromSection = TYPES.some((x) => x.key === initialType)
    setType(shop ? 'market' : fromSection ? initialType : '')
    setLocked(!shop && fromSection)
    setItemTitle('')
    setCar(NO_CAR)
    setPoint(null)
    setAttrs({})
    setPriceMax('')
    // Профилдаги маълумотлар автоматик тўлдирилади.
    const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
    const accountName = String(account?.name || '').includes('@') ? '' : account?.name || ''
    const tgName = profile?.telegram || account?.telegram || ''
    setName(shop?.name || fullName || accountName)
    setPhone(shop?.phone || profile?.phone || account?.phone || '')
    setTelegram(tgName ? '@' + tgName.replace(/^@/, '') : '')
    setUrgentDays(3)
    setErrorCode('')
    setVoice(null)
    setRecording(false)
    setProfession('')
    setProfessionOther('')
    setRegion(profile?.region || '')
    setDistrict(profile?.district || '')
    setRentType(initialRent || 'monthly')
    setSalaryUnit('daily')
    setRooms('2')
    setArea('')
    setFloor('')
    setUseProfilePhoto(true)
    setPrice('')
    setCurrency("so'm")
    setDesc('')
    setUrgent(false)
    setImages([])
    setFill({})
    fillId.current++
    setError('')
    setBusy(false)
    // account/profile ўзгариши (масалан, токен янгиланиши) ёзилаётган формани тозаламаслиги керак.
  }, [open, initialType]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null

  const current = TYPES.find((x) => x.key === type)
  const ds = region ? (REGIONS.find((r) => r.name === region)?.districts || []) : []
  const isHouse = type === 'house'
  const isEmployer = type === 'employer'
  const needsProfession = type === 'work' || isEmployer
  const isAuto = type === 'auto'
  const goods = isGoods(type)
  const isService = type === 'service'
  const needsTitle = (goods && !isAuto) || isService
  const needsRegion = isHouse || isEmployer || goods || isService
  // «Бошқа» танланганда қўлда ёзилган ном ишлатилади.
  const effProfession = profession === OTHER_PROFESSION ? professionOther.trim() : profession.trim()

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'))
    const urls = await Promise.all(files.slice(0, 8).map(fileToDataUrl).map((p) => p.catch(() => null)))
    setImages((prev) => [...prev, ...urls.filter(Boolean)].slice(0, 8))
  }

  const runAI = () => {
    setAiLoading(true)
    setTimeout(() => {
      setDesc(beautifyDescription(desc, { type, title: isAuto ? carTitle(car) : itemTitle.trim(), profession: effProfession, rooms: Number(rooms), region, district, rentType }))
      setAiLoading(false)
    }, 500)
  }

  // Фойдаланувчи ёзган сарлавҳа ва машина номи алмаштирилмайди; тавсифи AI матнига қўшиб ёзилади («Bekor qilish» — қайтаради).
  const applyFill = (r, toType, sentDesc) => {
    setType(toType)
    if (toType === 'auto') setCar((c) => ({ ...c, carBrand: c.carBrand.trim() ? c.carBrand : r.brand, carModel: c.carModel.trim() ? c.carModel : r.model }))
    else setItemTitle((v) => (v.trim() ? v : r.title))
    setDesc((v) => (v.trim() && v !== sentDesc ? v : r.description))
    setAttrs((v) => ({ ...(toType === r.type ? r.attrs : {}), ...(toType === type ? v : {}) }))
  }

  const aiFill = async () => {
    const id = ++fillId.current
    const before = { type, itemTitle, car, attrs, desc }
    setFill({ busy: true })
    try {
      // Кичик нусха юборилади — жавоб тезроқ келади.
      const small = await compressImage(await (await fetch(images[0])).blob(), { maxSide: 768, maxBytes: 110 * 1024 })
      const r = await api('/api/ai/listing', { account, method: 'POST', body: { image: small, type, note: desc, lang } })
      if (id !== fillId.current) return
      if (!r.ok) { setFill({ error: AI_ERRORS[r.error] || 'aiFillFailed' }); return }
      applyFill(r, type || r.type, desc)
      setFill({ result: r, before })
    } catch {
      if (id === fillId.current) setFill({ error: 'aiFillFailed' })
    }
  }

  const undoFill = () => {
    const b = fill.before
    setType(b.type); setItemTitle(b.itemTitle); setCar(b.car); setAttrs(b.attrs); setDesc(b.desc)
    setFill({})
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy || recording) return

    setErrorCode('')
    if (!type) { setError('errType'); return }

    // 1) Мажбурий майдонлар
    if (!name.trim() || !phone.trim()) { setError('errRequired'); return }

    // 2) Телефон: фақат тўғри ўзбек рақами (+998 ...)
    if (!isValidPhone(phone)) { setError('errPhone'); return }

    // 3) Исм: бемаъни ёки ҳақоратли бўлмасин. Оддий исм-фамилия (лотин/кирилл, апостроф, дефис) доим ўтади.
    const nameErr = nameProblem(name)
    if (nameErr) { setError(nameErr === 'profanity' ? 'errProfanity' : 'errName'); return }

    // 4) Ҳақоратли сўзлар текшируви (исм юқорида сўзма-сўз текширилди)
    const texts = [['desc', desc], ['profession', effProfession], ['title', itemTitle], ['car', carTitle(car)]]
    for (const [, v] of texts) {
      if (v && hasProfanity(v)) { setError('errProfanity'); return }
    }

    // 5) Турга қараб мажбурий майдонлар
    if (isService && !attrs.kind) { setError('errServiceKind'); return }
    if (needsProfession && !effProfession) { setError('errProfession'); return }
    if (needsRegion && (!region || !district)) { setError('errRegion'); return }
    if (needsTitle && !itemTitle.trim()) { setError('errTitle'); return }
    if (isAuto) {
      const year = Number(car.carYear)
      if (!car.carBrand.trim() || !car.carModel.trim() || car.carMileage === '') { setError('errCar'); return }
      if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1) { setError('errCarYear'); return }
    }
    // Хизматда нарх ихтиёрий — бўш бўлса «Келишилади».
    if (!price && !isService) { setError('errPrice'); return }
    if (priceMax && Number(priceMax) < Number(price)) { setError('errSalaryRange'); return }

    // 6) MIŞ Уй — расм юклаш 100% МАЖБУРИЙ.
    if (isHouse && images.length === 0) { setError('errHouseImage'); return }

    // MIŞ Иш — расм ихтиёрий. Юкланмаган бўлса ва белгича ёниқ бўлса, профил расми олинади.
    const finalImages = images.length
      ? images
      : (!goods && !isService && useProfilePhoto && account?.photo ? [account.photo] : [])

    const { value: phoneClean } = normalizePhone(phone)

    setError('')
    setBusy(true)
    try {
      // Овоз бир марта юкланади; эълон сақланмай қолса, қайта юклашга ҳожат йўқ.
      let sound = voice?.uploaded
      if (voice && !sound) {
        const up = await uploadVoice(account, voice)
        if (!up.ok) {
          if (up.error === 'auth') { askRelogin(); return }
          setError(VOICE_ERRORS[up.error] || SAVE_ERRORS[up.error] || 'voiceFailed')
          return
        }
        sound = { voiceUrl: up.voiceUrl, voiceSeconds: up.voiceSeconds }
        setVoice({ ...voice, uploaded: sound })
      }
      const result = await addListing({
        ...(sound || {}),
        ...(shop ? { shopId: shop.id } : {}),
        type,
        urgent,
        urgentDays: urgent ? urgentDays : 0,
        name: name.trim(),
        phone: phoneClean,
        telegram: telegram.trim(),
        profession: needsProfession ? effProfession : needsTitle ? itemTitle.trim() : '',
        ...(isAuto ? {
          carBrand: car.carBrand.trim(),
          carModel: car.carModel.trim(),
          carYear: Number(car.carYear),
          carMileage: Math.max(0, Math.round(Number(car.carMileage))),
          carFuel: car.carFuel,
          carTransmission: car.carTransmission,
        } : {}),
        ...(point ? { latitude: point.lat, longitude: point.lng, landmark: point.landmark || '' } : {}),
        region,
        district,
        rentType: isHouse ? rentType : '',
        salaryUnit: isEmployer ? salaryUnit : '',
        rooms: isHouse ? Number(rooms) : 0,
        area: isHouse ? (Number(area) || 0) : 0,
        floor: isHouse ? floor.trim() : '',
        price: Number(price),
        priceMax: needsProfession ? Number(priceMax) || 0 : 0,
        attrs,
        currency,
        unit: isEmployer ? salaryUnit : isHouse ? rentType : goods || isService ? '' : 'kun',
        desc: desc.trim(),
        images: finalImages,
      })
      if (!result.ok) {
        if (result.error === 'auth') { askRelogin(); return }
        setError(SAVE_ERRORS[result.error] || 'errSubmit')
        setErrorCode(SAVE_ERRORS[result.error] ? '' : [result.error, result.code].filter(Boolean).join(' · '))
        return
      }
      onClose(true, type)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
    <div className="modal-overlay" onClick={() => onClose(false)}>
      <div className="modal add-v16" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="sheet-title">
            <span className={'sheet-ic ' + (shop ? 'shop' : 'accent')}><Icon name={shop ? 'bag' : 'plus'} size={18} strokeWidth={2.3} /></span>
            <div>
              <h2>{shop ? t('shopAddItem') : t('addTitle')}</h2>
              {!shop && !locked && <p className="add-sub">{t('addSub')}</p>}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={() => onClose(false)} aria-label={t('close')}><Icon name="close" size={20} /></button>
        </div>

        <form className="modal-body" onSubmit={submit}>
          {!shop && locked && current && (
            <div className="add-locked">
              <CategoryTile name={current.glyph} tone={current.tone} size={40} glyph={23} />
              <span className="add-type-text">
                <span className="add-locked-cap">{t('typeSelected')}</span>
                <span className="add-type-label">{t(current.label)}</span>
              </span>
              <button type="button" className="add-locked-change" onClick={() => setLocked(false)}>{t('typeChange')}</button>
            </div>
          )}
          {!shop && !locked && <span className="field-label add-step">{t('listingType')}</span>}
          {!shop && !locked && <div className="add-types" role="radiogroup" aria-label={t('listingType')}>
            {TYPES.map((tp) => (
              <button
                key={tp.key}
                type="button"
                role="radio"
                aria-checked={type === tp.key}
                className={'add-type ' + tp.key + (type === tp.key ? ' on' : '')}
                onClick={() => { setType(tp.key); setAttrs({}) }}
              >
                <CategoryTile name={tp.glyph} tone={tp.tone} size={44} glyph={25} />
                <span className="add-type-text">
                  <span className="add-type-label">{t(tp.label)}</span>
                  <span className="add-type-hint">{t(tp.hint)}</span>
                </span>
                <span className="add-type-check" aria-hidden="true"><Icon name="check" size={13} strokeWidth={3} /></span>
              </button>
            ))}
          </div>}

          <div className="field">
              <span className="field-label">{isHouse ? t('photosRequired') : t('photosOptional')}</span>
              <div
                className={'dropzone' + (dragOver ? ' over' : '')}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files) }}
                onClick={() => fileRef.current?.click()}
              >
                <div className="dropzone-inner">
                  <span className="dropzone-icon"><Icon name="image" size={24} strokeWidth={1.9} /></span>
                  <span>{t('dropHint')}</span>
                  <span className="btn btn-ghost"><Icon name="plus" size={16} strokeWidth={2.4} /> {t('choosePhotos')}</span>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => { addFiles(e.target.files); e.target.value = '' }}
                />
              </div>
              {images.length > 0 && (
                <div className="thumbs">
                  {images.map((src, i) => (
                    <div className="thumb" key={i}>
                      <img loading="lazy" decoding="async" src={src} alt="" />
                      <button type="button" className="thumb-del" onClick={() => setImages((p) => p.filter((_, j) => j !== i))} aria-label="delete"><Icon name="close" size={13} strokeWidth={2.6} /></button>
                    </div>
                  ))}
                </div>
              )}
              {images.length > 0 && (!type || AI_TYPES.includes(type)) && (
                <div className="ai-fill">
                  <button type="button" className="btn btn-ai" onClick={aiFill} disabled={fill.busy}>
                    {fill.busy ? <><span className="spin light sm" /> {t('aiFillBusy')}</> : <><Icon name="sparkle" size={17} /> {t('aiFill')}</>}
                  </button>
                  {fill.error && <p className="bad" role="alert">{t(fill.error)}</p>}
                  {fill.result && (
                    <div className="ai-fill-row" role="status">
                      <p>{t('aiFillDone')}</p>
                      <button type="button" onClick={undoFill}>{t('aiFillUndo')}</button>
                    </div>
                  )}
                  {fill.result && !shop && fill.result.type !== type && (
                    <div className="ai-fill-row">
                      <p>{t('aiFillOther', { type: t(TYPES.find((x) => x.key === fill.result.type).label) })}</p>
                      <button type="button" onClick={() => applyFill(fill.result, fill.result.type, fill.result.description)}>{t('aiFillSwitch')}</button>
                    </div>
                  )}
                  {fill.result && (
                    <button type="button" className="ai-flag" onClick={() => setFlagFill(true)} disabled={fill.reported}>
                      <Icon name={fill.reported ? 'check' : 'flag'} size={14} /> {t(fill.reported ? 'aiReported' : 'reportBtn')}
                    </button>
                  )}
                  {!fill.result && !fill.error && <p>{t('aiFillHint')}</p>}
                </div>
              )}
              {needsProfession && (
                <label className={'profile-photo-check' + (useProfilePhoto ? ' on' : '')}>
                  <input type="checkbox" checked={useProfilePhoto} onChange={(e) => setUseProfilePhoto(e.target.checked)} />
                  <span><Icon name="user" size={17} /> {t('profilePhotoAuto')}</span>
                </label>
              )}
          </div>

          {!type && <p className="add-note muted"><Icon name="arrowUp" size={16} strokeWidth={2.2} /> {t('errType')}</p>}
          {type && account && <p className="add-note"><Icon name="sparkle" size={16} /> {t('autoFillNote')}</p>}

          {isService && (
            <div className="svc-picker">
              <span className="field-label">{t('serviceKindLabel')} *</span>
              <div className="svc-picker-row" role="radiogroup" aria-label={t('serviceKindLabel')}>
                {SERVICE_KINDS.map((k) => (
                  <button key={k.key} type="button" role="radio" aria-checked={attrs.kind === k.key} className={'cat-chip' + (attrs.kind === k.key ? ' on' : '')} onClick={() => setAttrs((a) => ({ ...a, kind: k.key }))}>
                    <ServiceIcon kind={k.key} size={16} /> {k.label[lang]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="form-grid">
            <label className="field">
              <span className="field-label">{isEmployer ? t('employerNameLabel') : t('nameLabel')} *</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={isEmployer ? 'MChJ / Alisher aka' : 'Ali Valiyev'} />
            </label>
            <label className="field">
              <span className="field-label">{t('phoneLabel')} *</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phonePlaceholder')} inputMode="tel" />
            </label>
            <label className="field">
              <span className="field-label">{t('telegramLabel')}</span>
              <input value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="@username" />
            </label>

            <label className="field">
              <span className="field-label">{t('regionLabel')} {needsRegion ? '*' : ''}</span>
              <select value={region} onChange={(e) => { setRegion(e.target.value); setDistrict('') }}>
                <option value="">— {t('allRegions')} —</option>
                {REGIONS.map((r) => <option key={r.name} value={r.name}>{localize(r.name, lang)}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">{t('districtLabel')} {needsRegion ? '*' : ''}</span>
              <select value={district} onChange={(e) => setDistrict(e.target.value)} disabled={!region}>
                <option value="">— {t('allDistricts')} —</option>
                {ds.map((d) => <option key={d} value={d}>{localize(d, lang)}</option>)}
              </select>
            </label>

            {needsProfession && (
              <label className="field">
                <span className="field-label">{isEmployer ? t('employerProfLabel') : t('professionLabel')} *</span>
                <select value={profession} onChange={(e) => setProfession(e.target.value)}>
                  <option value="">— {t('professionPlaceholder')} —</option>
                  <ProfessionOptions extra={professions} />
                  <option value={OTHER_PROFESSION}>+ {t('profOther')}</option>
                </select>
              </label>
            )}

            {needsProfession && profession === OTHER_PROFESSION && (
              <label className="field">
                <span className="field-label">{t('profOther')} *</span>
                <input
                  value={professionOther}
                  onChange={(e) => setProfessionOther(e.target.value)}
                  placeholder={t('profOtherPlaceholder')}
                  autoFocus
                />
              </label>
            )}

            {needsTitle && (
              <label className="field">
                <span className="field-label">{isService ? t('serviceTitleLabel') : t('itemTitleLabel')} *</span>
                <input value={itemTitle} maxLength={80} onChange={(e) => setItemTitle(e.target.value)} placeholder={isService ? t('serviceTitlePh') : type === 'build' ? t('itemTitleBuildPh') : 'iPhone 13, 128 GB'} />
              </label>
            )}

            {isAuto && (
              <>
                <label className="field">
                  <span className="field-label">{t('carBrandLabel')} *</span>
                  <input value={car.carBrand} onChange={setCarField('carBrand')} list="car-brands" placeholder="Chevrolet" />
                  <datalist id="car-brands">{Object.keys(CAR_BRANDS).map((b) => <option key={b} value={b} />)}</datalist>
                </label>
                <label className="field">
                  <span className="field-label">{t('carModelLabel')} *</span>
                  <input value={car.carModel} onChange={setCarField('carModel')} list="car-models" placeholder="Cobalt" />
                  <datalist id="car-models">{(CAR_BRANDS[car.carBrand] || []).map((m) => <option key={m} value={m} />)}</datalist>
                </label>
                <label className="field">
                  <span className="field-label">{t('carYearLabel')} *</span>
                  <input type="number" inputMode="numeric" value={car.carYear} onChange={setCarField('carYear')} placeholder="2020" />
                </label>
                <label className="field">
                  <span className="field-label">{t('carMileageLabel')} *</span>
                  <input type="number" inputMode="numeric" min="0" value={car.carMileage} onChange={setCarField('carMileage')} placeholder="45000" />
                </label>
                <label className="field">
                  <span className="field-label">{t('carFuelLabel')}</span>
                  <select value={car.carFuel} onChange={setCarField('carFuel')}>
                    {FUEL_TYPES.map((f) => <option key={f} value={f}>{t(fuelKey(f))}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('carGearLabel')}</span>
                  <select value={car.carTransmission} onChange={setCarField('carTransmission')}>
                    {TRANSMISSIONS.map((v) => <option key={v} value={v}>{t(transmissionKey(v))}</option>)}
                  </select>
                </label>
              </>
            )}

            {isHouse && (
              <>
                <label className="field">
                  <span className="field-label">{t('rentTypeLabel')}</span>
                  <select value={rentType} onChange={(e) => setRentType(e.target.value)}>
                    <option value="daily">{t('filterDaily')}</option>
                    <option value="monthly">{t('filterMonthly')}</option>
                    <option value="sale">{t('filterSale')}</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">{t('roomsLabel')}</span>
                  <input type="number" min="1" max="20" value={rooms} onChange={(e) => setRooms(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field-label">{t('areaLabel')}</span>
                  <input type="number" min="1" value={area} onChange={(e) => setArea(e.target.value)} placeholder="65" />
                </label>
                <label className="field">
                  <span className="field-label">{t('floorLabel')}</span>
                  <input value={floor} onChange={(e) => setFloor(e.target.value)} placeholder="3/5" />
                </label>
              </>
            )}

            {isEmployer && (
              <label className="field">
                <span className="field-label">{t('salaryUnitLabel')}</span>
                <select value={salaryUnit} onChange={(e) => setSalaryUnit(e.target.value)}>
                  <option value="daily">{t('salaryDaily')}</option>
                  <option value="monthly">{t('salaryMonthly')}</option>
                </select>
              </label>
            )}

            <label className="field">
              <span className="field-label">{isService ? t('servicePriceLabel') : `${needsProfession ? t('salaryFrom') : t('priceLabel')} *`}</span>
              <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1000000" />
            </label>
            {needsProfession && (
              <label className="field">
                <span className="field-label">{t('salaryTo')}</span>
                <input type="number" min="0" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} />
              </label>
            )}
            <label className="field">
              <span className="field-label">{t('currencyLabel')}</span>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="so'm">so&apos;m</option>
                <option value="$">$</option>
              </select>
            </label>
          </div>

          {type && <AttrFields type={type} value={attrs} onChange={setAttrs} />}

          <div className="field desc-field">
            <span className="field-label">
              {isService ? t('serviceDescLabel') : isHouse ? t('descLabelHouse') : isEmployer ? t('descLabelEmployer') : goods ? t('descLabelGoods') : t('descLabelWork')}
            </span>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={t('descPlaceholder')}
              rows={3}
            />
            {!isService && (
              <button type="button" className="btn btn-ai" onClick={runAI} disabled={aiLoading}>
                {aiLoading ? <><span className="spin light sm" /> {t('aiWriting')}</> : <><Icon name="sparkle" size={16} /> {t('aiWrite')}</>}
              </button>
            )}
          </div>

          <div className="voice-field">
            <span className="field-label">{t('voiceHint')}</span>
            <VoiceRecorder value={voice} onChange={setVoice} onRecording={setRecording} />
          </div>

          {current && <MapPicker value={point} onChange={setPoint} label={isHouse ? undefined : t('lpListingLabel')} />}

          <label className={'urgent-toggle' + (urgent ? ' on' : '')}>
            <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
            <span className="urgent-label"><span className="urgent-ic"><Icon name="flame" size={16} /></span> {t('urgentToggle')}</span>
          </label>
          {urgent && (
            <div className="urgent-box">
              <p><Icon name="info" size={16} strokeWidth={2} /> {t(shop?.verified ? 'urgentShopInfo' : 'urgentInfo')}</p>
              <div className="urgent-days">
                {[1, 2, 3].map((d) => (
                  <button key={d} type="button" className={'chip' + (urgentDays === d ? ' on' : '')} onClick={() => setUrgentDays(d)}>
                    {t('nDays', { n: d })}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="form-error">{t(error)}{errorCode ? ` (${errorCode})` : ''}</p>}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>{t('cancel')}</button>
            <button type="submit" className={'btn btn-primary ' + (isHouse ? 'btn-house' : isEmployer ? 'btn-employer' : 'btn-work')} disabled={busy || recording}>
              {t('submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
    {/* Форма ойнасидан ташқарида: акс ҳолда шикоят ойнасини ёпиш формани ҳам ёпиб юборади. */}
    {flagFill && fill.result && (
      <SafetySheet
        mode="report"
        type="ai"
        context={{ place: 'fill', question: fill.before?.desc || '', answer: [fill.result.type, fill.result.title, fill.result.description].filter(Boolean).join('\n') }}
        onReported={() => setFill((f) => ({ ...f, reported: true }))}
        onClose={() => setFlagFill(false)}
      />
    )}
    </>
  )
}
