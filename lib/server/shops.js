// Дўконлар — сервер ёрдамчилари.
import { supaFetch } from '@/lib/telegramServer'
import { verifyAdmin } from '@/lib/ownerServer'
import { SHOP_CATEGORIES, SLUG_RE } from '@/lib/shops'
import { clip, safeImage, fail } from './session'
import { cleanSocial } from '@/lib/socials'
import { REGIONS } from '@/lib/data'
import { nameHasProfanity } from '@/lib/validation'

const RESERVED = ['admin', 'api', 'shop', 'shops', 'new', 'mine', 'mish']
export const LIST_COLS = 'id,owner_key,slug,name,category,description,hours,address,logo,banner,verified,hidden,created_at'

export function publicShop(s) {
  return {
    id: s.id,
    ownerKey: s.owner_key,
    slug: s.slug,
    name: s.name,
    category: s.category,
    description: s.description || '',
    hours: s.hours || '',
    phone: s.phone || '',
    address: s.address || '',
    region: s.region || '',
    district: s.district || '',
    latitude: s.latitude ?? null,
    longitude: s.longitude ?? null,
    landmark: s.landmark || '',
    logo: s.logo || '',
    banner: s.banner || '',
    verified: !!s.verified,
    hidden: !!s.hidden,
    telegram: s.telegram || '',
    instagram: s.instagram || '',
    whatsapp: s.whatsapp || '',
    username: s.username || '',
    subscribers: Number(s.subscribers_count) || 0,
    likes: Number(s.likes_count) || 0,
  }
}

// Жадвал ҳали яратилмаган бўлса — аниқ хато коди.
export async function dbError(res) {
  const text = res ? await res.text().catch(() => '') : ''
  if (/PGRST205|42P01|schema cache|does not exist/i.test(text)) return fail('shops_not_ready', 503)
  if (/23505|username_taken/.test(text) && /username/i.test(text)) return fail('username_taken', 409)
  if (/23505/.test(text)) return fail('slug_taken', 409)
  console.error('shops db', res?.status, text.slice(0, 200))
  return fail('db_error', 502)
}

export async function findShop(filter) {
  const res = await supaFetch(`/shops?${filter}&select=*&limit=1`)
  if (!res?.ok) return { error: await dbError(res) }
  return { shop: (await res.json())[0] || null }
}

// Эга шахси + админ пароли билан олинган имзо (x-mish-admin).
export function isAdmin(req, identity) {
  return verifyAdmin(req, identity)
}

export function buildShop(b) {
  const name = clip(b?.name, 60)
  const slug = clip(b?.slug, 32).toLowerCase()
  const phone = clip(b?.phone, 20)
  if (name.length < 2 || phone.replace(/\D/g, '').length < 9) return { error: 'bad_input' }
  // Дўкон номи браузердаги қоида билан сўзма-сўз текширилади.
  if (nameHasProfanity(name)) return { error: 'profanity' }
  if (!SLUG_RE.test(slug) || RESERVED.includes(slug)) return { error: 'bad_slug' }
  const lat = Number(b.latitude)
  const lng = Number(b.longitude)
  const social = {}
  for (const k of ['telegram', 'instagram', 'whatsapp']) {
    const v = cleanSocial(k, clip(b[k], 120))
    if (v === null) return { error: 'bad_social' }
    social[k] = v || null
  }
  // Вилоят ва туман фақат рўйхатдагилардан; туман ўша вилоятники бўлиши шарт.
  const place = REGIONS.find((r) => r.name === b.region)
  const district = place && place.districts.includes(b.district) ? b.district : null
  const point = b.latitude != null && b.longitude != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  return {
    row: {
      slug,
      name,
      phone,
      category: SHOP_CATEGORIES.some((c) => c.key === b.category) ? b.category : 'other',
      description: clip(b.description, 1000) || null,
      hours: clip(b.hours, 80) || null,
      address: clip(b.address, 160) || null,
      region: place ? place.name : null,
      district,
      latitude: point ? lat : null,
      longitude: point ? lng : null,
      landmark: point ? clip(b.landmark, 120) || null : null,
      logo: safeImage(b.logo, 250000) || null,
      banner: safeImage(b.banner, 250000) || null,
      ...social,
      updated_at: new Date().toISOString(),
    },
  }
}
