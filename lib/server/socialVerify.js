// v18.2: телефон, Telegram ва Instagram'ни тасдиқлаш — сохта эгаллашдан ҳимоя.
// Қоида: тасдиқланмаган қиймат ҳеч кимни блокламайди; фақат тасдиқланган (✓) қиймат ноёб.
// Ҳақиқий эгаси тасдиқласа, шу қиймат бошқа профиллардан автоматик олиб ташланади.
import crypto from 'crypto'
import { supaFetch } from '@/lib/telegramServer'
import { normalizePhone } from '@/lib/validation'
import { notReadyText } from './usernames'
import { appSecret } from './appSecret'

const enc = encodeURIComponent
const now = () => new Date().toISOString()
export const digitsOf = (v) => String(v || '').replace(/\D/g, '')

export const TG_USER_RE = /^[A-Za-z][A-Za-z0-9_]{3,31}$/
export const VERIFY_TTL = 30 * 60000

// Telegram юборган рақам → профилдаги кўриниш (+998 90 123 45 67 ёки +<рақамлар>).
export function formatPhone(raw) {
  const d = digitsOf(raw)
  const uz = normalizePhone(d)
  if (uz.ok) return uz.value
  return d.length >= 7 && d.length <= 15 ? '+' + d : ''
}

async function patch(path, body) {
  const r = await supaFetch(path, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }).catch(() => null)
  if (r?.ok) return { ok: true }
  const text = r ? await r.text().catch(() => '') : ''
  return { ok: false, notReady: notReadyText(text), text }
}

// supabase_v18_2.sql ишга туширилганми (янги устунлар бор-йўқлиги).
export async function verifyReady() {
  const r = await supaFetch('/profiles?select=phone_verified,phone_digits,telegram_verified,instagram_verified&limit=1').catch(() => null)
  if (r?.ok) return true
  return r ? !notReadyText(await r.text().catch(() => '')) : false
}

// Телефонни эгасига бириктириш (Telegram «Raqamni yuborish» орқали исботланган).
export async function claimPhone(uid, rawPhone) {
  const phone = formatPhone(rawPhone)
  const d = digitsOf(phone)
  if (!phone) return { ok: false, error: 'bad_phone' }
  // 1) Бошқа профиллардан шу рақам ва шу WhatsApp олиб ташланади.
  const a = await patch(`/profiles?phone_digits=eq.${d}&uid=neq.${enc(uid)}`, { phone: null, phone_verified: false })
  if (!a.ok) return { ok: false, error: a.notReady ? 'verify_not_ready' : 'db_error' }
  await patch(`/profiles?whatsapp=eq.${enc('+' + d)}&uid=neq.${enc(uid)}`, { whatsapp: null })
  // 2) Шу рақамни бошқа одам парол-логин сифатида тасдиқланмаган ҳолда эгаллаган бўлса — ўчирилади.
  if (d.length === 12 && d.startsWith('998')) {
    await supaFetch(`/credentials?login=eq.${enc('+' + d)}&uid=neq.${enc(uid)}&verified=is.false`, { method: 'DELETE' }).catch(() => null)
    await patch(`/credentials?login=eq.${enc('+' + d)}&uid=eq.${enc(uid)}`, { verified: true })
  }
  // 3) Ҳақиқий эгасига ✓ билан.
  const b = await patch(`/profiles?uid=eq.${enc(uid)}`, { phone, phone_verified: true, phone_verified_at: now() })
  if (!b.ok) return { ok: false, error: b.notReady ? 'verify_not_ready' : 'db_error' }
  return { ok: true, phone }
}

// Telegram @username — фақат Telegram'нинг ўзи берган (бот ёки Telegram орқали кириш) қиймат.
export async function claimTelegram(uid, username, telegramId) {
  const u = String(username || '').replace(/^@/, '')
  if (!TG_USER_RE.test(u)) return { ok: false, error: 'no_username' }
  const extra = telegramId ? { telegram_id: Number(telegramId) } : {}
  // ilike'да «_» ҳар қандай ҳарфга мос келади — номзодлар олиниб, аниқ солиштирилади.
  const r0 = await supaFetch(`/profiles?uid=neq.${enc(uid)}&or=(telegram.ilike.${enc(u)},telegram.ilike.${enc('@' + u)})&select=uid,telegram&limit=50`).catch(() => null)
  const rows = r0?.ok ? await r0.json().catch(() => []) : []
  const ids = rows.filter((p) => String(p.telegram || '').replace(/^@/, '').toLowerCase() === u.toLowerCase()).map((p) => p.uid)
  let notReady = false
  if (ids.length) {
    const others = await patch(`/profiles?uid=in.(${ids.map((x) => '"' + enc(String(x).replace(/"/g, '')) + '"').join(',')})`, { telegram: null, telegram_verified: false })
    notReady = !others.ok && others.notReady
  }
  const r = notReady ? { ok: false, notReady } : await patch(`/profiles?uid=eq.${enc(uid)}`, { telegram: u, telegram_verified: true, telegram_verified_at: now(), ...extra })
  if (r.ok) return { ok: true, telegram: u }
  if (r.notReady) {
    // SQL ҳали ишга туширилмаган: аввалгидек фақат ник ёзилади.
    const old = await patch(`/profiles?uid=eq.${enc(uid)}`, { telegram: u, ...extra })
    return { ok: old.ok, error: 'verify_not_ready' }
  }
  return { ok: false, error: 'db_error' }
}

// Instagram: био'га қўйиладиган қисқа код (MIS-XXXX). Базада сақланмайди — uid ва никдан ҳисобланади.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function instagramCode(uid, handle) {
  const secret = appSecret()
  const mac = crypto.createHmac('sha256', 'mish-ig|' + secret).update(`${uid}|${String(handle).toLowerCase()}`).digest()
  let s = ''
  for (let i = 0; i < 4; i++) s += ALPHABET[mac[i] % ALPHABET.length]
  return 'MIS-' + s
}

// Матнда код борми (MIS-7K2Q, mis 7k2q, MIŞ-7K2Q — ҳаммаси бир хил).
export function hasCode(text, code) {
  const flat = (v) => String(v || '').toUpperCase().replace(/Ş/g, 'S').replace(/[\s\-_.·:]/g, '')
  return flat(text).includes(flat(code))
}

const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'

// Очиқ профилнинг био матни. { text } | { missing } (бундай аккаунт йўқ) | { unreachable } (Instagram жавоб бермади).
export async function instagramBio(handle) {
  const h = enc(handle)
  try {
    const r = await fetch(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${h}`, {
      headers: { 'x-ig-app-id': '936619743392459', 'User-Agent': UA, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (r.status === 404) return { missing: true }
    if (r.ok) {
      const j = await r.json().catch(() => null)
      const u = j?.data?.user
      if (u) return { text: [u.biography, u.full_name, u.external_url, ...(u.bio_links || []).map((l) => `${l.title || ''} ${l.url || ''}`)].join(' ') }
      if (j?.data && j.data.user === null) return { missing: true }
    }
  } catch {}
  try {
    const r = await fetch(`https://www.instagram.com/${h}/`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    })
    if (r.status === 404) return { missing: true }
    if (r.ok) {
      const html = await r.text()
      if (html.includes('"biography"')) return { text: html }
    }
  } catch {}
  return { unreachable: true }
}

export async function claimInstagram(uid, handle) {
  const h = String(handle || '').replace(/^@/, '').toLowerCase()
  // Катта-кичик ҳарф фарқи билан ёзилган сохта нусхалар ҳам топилади («_» ilike'да ҳар қандай ҳарф — аниқ солиштирилади).
  const r0 = await supaFetch(`/profiles?uid=neq.${enc(uid)}&instagram=ilike.${enc(h)}&select=uid,instagram&limit=50`).catch(() => null)
  if (!r0?.ok) {
    const text = r0 ? await r0.text().catch(() => '') : ''
    return { ok: false, error: notReadyText(text) ? 'verify_not_ready' : 'db_error' }
  }
  const ids = (await r0.json().catch(() => [])).filter((p) => String(p.instagram || '').replace(/^@/, '').toLowerCase() === h).map((p) => p.uid)
  if (ids.length) {
    const others = await patch(`/profiles?uid=in.(${ids.map((x) => '"' + enc(String(x).replace(/"/g, '')) + '"').join(',')})`, { instagram: null, instagram_verified: false })
    if (!others.ok) return { ok: false, error: others.notReady ? 'verify_not_ready' : 'db_error' }
  }
  const r = await patch(`/profiles?uid=eq.${enc(uid)}`, { instagram: h, instagram_verified: true, instagram_verified_at: now() })
  if (!r.ok) return { ok: false, error: r.notReady ? 'verify_not_ready' : 'db_error' }
  await supaFetch(`/instagram_claims?uid=eq.${enc(uid)}`, { method: 'DELETE' }).catch(() => null)
  return { ok: true, instagram: h }
}

// Бошқа одам ✓ билан тасдиқлаган қийматларни профилга ёзиб бўлмайди. Топилганлар: { phone, whatsapp, telegram, instagram }.
export async function ownedByOthers(uid, { phone, whatsapp, telegram, instagram }) {
  const conds = []
  const digits = [...new Set([digitsOf(phone), digitsOf(whatsapp)].filter((d) => d.length >= 7))]
  if (digits.length) conds.push(`and(phone_verified.is.true,phone_digits.in.(${digits.join(',')}))`)
  if (telegram && TG_USER_RE.test(telegram)) conds.push(`and(telegram_verified.is.true,telegram.ilike.${enc(telegram)})`)
  if (instagram) conds.push(`and(instagram_verified.is.true,instagram.eq.${enc(String(instagram).toLowerCase())})`)
  if (!conds.length) return {}
  const r = await supaFetch(`/profiles?uid=neq.${enc(uid)}&or=(${conds.join(',')})&select=phone_digits,phone_verified,telegram,telegram_verified,instagram,instagram_verified&limit=5`).catch(() => null)
  if (!r?.ok) return {} // SQL ҳали ишга туширилмаган — аввалгидек ишлайди.
  const rows = await r.json().catch(() => [])
  const hit = {}
  for (const p of rows) {
    if (p.phone_verified && p.phone_digits) {
      if (p.phone_digits === digitsOf(phone)) hit.phone = true
      if (p.phone_digits === digitsOf(whatsapp)) hit.whatsapp = true
    }
    if (p.telegram_verified && telegram && String(p.telegram || '').toLowerCase() === telegram.toLowerCase()) hit.telegram = true
    if (p.instagram_verified && instagram && String(p.instagram || '').toLowerCase() === String(instagram).toLowerCase()) hit.instagram = true
  }
  return hit
}

// Профилда ✓ белгилари (WhatsApp — тасдиқланган телефонга тенг бўлса).
export function verifiedFlags(p) {
  if (!p) return { phone: false, telegram: false, instagram: false, whatsapp: false }
  const phoneOk = !!p.phone_verified && !!p.phone
  return {
    phone: phoneOk,
    telegram: !!p.telegram_verified && !!p.telegram,
    instagram: !!p.instagram_verified && !!p.instagram,
    whatsapp: phoneOk && !!p.whatsapp && digitsOf(p.whatsapp) === digitsOf(p.phone),
  }
}
