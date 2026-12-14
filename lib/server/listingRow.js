// Браузердан келган эълонни текшириб, база қаторига айлантиради.
import { FUEL_TYPES, TRANSMISSIONS, LISTING_TYPES } from '@/lib/categories'
import { clip, safeImage } from './session'
import { ownVoiceUrl, voiceSeconds } from './voice'
import { cleanAttrs } from '@/lib/attrs'
import { nameProblem } from '@/lib/validation'
import { EXPIRE_DAYS } from '@/lib/fromRow'

const DAY = 86400000

export function buildRow(l, identity) {
  if (!l || !LISTING_TYPES.includes(l.type)) return { error: 'bad_type' }
  const name = clip(l.name, 80)
  const phone = clip(l.phone, 20)
  if (!name || phone.replace(/\D/g, '').length < 9) return { error: 'bad_input' }
  // Исм браузердаги қоида билан серверда ҳам текширилади: API'га тўғридан-тўғри сўров ҳам четлаб ўтолмайди.
  const nameErr = nameProblem(name)
  if (nameErr) return { error: nameErr === 'profanity' ? 'profanity' : 'bad_name' }

  const images = (Array.isArray(l.images) ? l.images : []).slice(0, 8).map((x) => safeImage(x)).filter(Boolean)
  const urgent = !!l.urgent
  // Шошилинч эълон: 1–3 кун, кейин ўчирилади. Оддий эълон: 90 кун, кейин архив.
  const days = urgent ? Math.min(3, Math.max(1, Math.round(Number(l.urgentDays) || 3))) : EXPIRE_DAYS
  const now = Date.now()
  const expires = new Date(now + days * DAY).toISOString()
  const num = (v, max = 1e13) => Math.min(max, Math.max(0, Number(v) || 0))

  const row = {
    id: 'u-' + now + '-' + Math.random().toString(36).slice(2, 7),
    type: l.type,
    urgent,
    verified: false,
    hidden: false,
    name,
    phone,
    telegram: clip(l.telegram, 40) || null,
    profession: clip(l.profession, 80) || null,
    region: clip(l.region, 60) || null,
    district: clip(l.district, 60) || null,
    rent_type: clip(l.rentType, 10) || null,
    salary_unit: clip(l.salaryUnit, 10) || null,
    rooms: Math.round(num(l.rooms, 100)),
    area: Math.round(num(l.area, 1000000)),
    floor: clip(l.floor, 10) || null,
    price: num(l.price),
    currency: l.currency === '$' ? '$' : "so'm",
    unit: clip(l.unit, 10) || null,
    description: clip(l.desc, 3000) || null,
    images,
    expires_at: expires,
    owner_auth_id: identity.authId || null,
    owner_key: identity.uid,
  }
  const attrs = cleanAttrs(l.type, l.attrs)
  if (Object.keys(attrs).length) row.attrs = attrs
  // Хизмат: номи, тури ва ҳудуди бўлиши шарт.
  if (l.type === 'service' && (!row.profession || !row.region || !attrs.kind)) return { error: 'bad_input' }
  // Маош «гача» қиймати.
  if ((l.type === 'work' || l.type === 'employer') && num(l.priceMax) > row.price) row.price_max = num(l.priceMax)
  if (urgent) row.urgent_expires_at = expires
  if (l.voiceUrl) {
    row.voice_url = ownVoiceUrl(l.voiceUrl, identity.uid)
    if (!row.voice_url) return { error: 'bad_input' }
    row.voice_seconds = voiceSeconds(l.voiceSeconds)
  }

  if (l.type === 'auto') {
    const brand = clip(l.carBrand, 40)
    const model = clip(l.carModel, 40)
    if (!brand || !model) return { error: 'bad_input' }
    Object.assign(row, {
      car_brand: brand,
      car_model: model,
      car_year: Math.round(num(l.carYear, 2100)),
      car_mileage: Math.round(num(l.carMileage, 2000000000)),
      car_fuel: FUEL_TYPES.includes(l.carFuel) ? l.carFuel : null,
      car_transmission: TRANSMISSIONS.includes(l.carTransmission) ? l.carTransmission : null,
    })
  }

  const lat = Number(l.latitude)
  const lng = Number(l.longitude)
  // v1.4: жойлашув ихтиёрий — ҳамма тур учун; мўлжал attrs ичида (алоҳида устун керак эмас).
  if (l.latitude != null && l.longitude != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    row.latitude = lat
    row.longitude = lng
    const landmark = clip(l.landmark, 120)
    if (landmark) row.attrs = { ...row.attrs, landmark }
  }
  return { row }
}

// Базада ҳали йўқ бўлиши мумкин бўлган устунлар — улар туфайли эълон йўқолмаслиги керак.
const OPTIONAL = ['attrs', 'price_max', 'owner_key', 'urgent_expires_at', 'latitude', 'longitude', 'car_brand', 'car_model', 'car_year', 'car_mileage', 'car_fuel', 'car_transmission', 'area', 'floor', 'salary_unit', 'expires_at']

export async function insertWithFallback(row, send) {
  const data = { ...row }
  let carNoted = false
  for (let i = 0; i <= OPTIONAL.length; i++) {
    const res = await send(data)
    if (res.ok) {
      const saved = await res.json()
      return { saved: Array.isArray(saved) ? saved[0] : saved }
    }
    const err = await res.json().catch(() => ({}))
    const missing = /'([a-z_]+)' column|column "?(?:listings\.)?([a-z_]+)"? .*does not exist/i.exec(err.message || '')
    const col = missing && (missing[1] || missing[2])
    if (col && OPTIONAL.includes(col) && col in data) {
      // Машина маълумоти йўқолмасин: устун бўлмаса изоҳга қўшамиз.
      if (col.startsWith('car_') && !carNoted) {
        const car = [row.car_brand, row.car_model, row.car_year, row.car_mileage != null ? row.car_mileage + ' km' : ''].filter(Boolean).join(', ')
        data.description = [car, row.description].filter(Boolean).join('\n')
        carNoted = true
      }
      delete data[col]
      continue
    }
    // Овоз индамай йўқолиб кетмасин — фойдаланувчига аниқ айтамиз.
    if (col && col.startsWith('voice_')) return { error: 'voice_not_ready' }
    console.error('listing insert failed', err.code, err.message)
    // supabase_v16_3.sql ишга туширилмаган бўлса, база 'service' турини қабул қилмайди.
    if (row.type === 'service' && /listings_type_check/.test(err.message || '')) return { error: 'services_not_ready' }
    const error = err.code === '23514' ? 'db_constraint' : err.code === '42501' ? 'db_denied' : 'db_error'
    return { error, code: err.code || String(res.status) }
  }
  return { error: 'db_error' }
}
