// Дўкон ҳужжатлари ЁПИҚ «verification» bucket'ида сақланади — очиқ манзили йўқ.
import crypto from 'crypto'
import { supaConfig } from '@/lib/telegramServer'
import { fail } from './session'
import { contentMatches } from './fileType'

const BUCKET = 'verification'
const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }
export const BUSINESS_TYPES = ['yatt', 'mchj', 'individual']

function storage(path, options = {}) {
  const { url, key } = supaConfig()
  return fetch(`${url}/storage/v1/object/${path}`, {
    ...options,
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, ...(options.headers || {}) },
  }).catch(() => null)
}

export const parseDoc = (v) => {
  const s = String(v || '')
  const m = s.length <= 800000 ? /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/]+=*)$/.exec(s) : null
  // v1.8.3: ичи ҳам расм бўлиши керак (фақат номи/тури эмас).
  return m && contentMatches(Buffer.from(m[2].slice(0, 700), 'base64'), m[1]) ? m : null
}

// Юклаб бўлмаса '' — ҳужжат ҳеч қачон базага base64 қилиб ёзилмайди.
export async function uploadDoc(shopId, match) {
  const path = `${shopId}/${crypto.randomBytes(16).toString('hex')}.${EXT[match[1]]}`
  const res = await storage(`${BUCKET}/${path}`, { method: 'POST', headers: { 'Content-Type': match[1] }, body: Buffer.from(match[2], 'base64') })
  if (res?.ok) return path
  console.error('verification upload', res?.status, res ? (await res.text().catch(() => '')).slice(0, 150) : 'network')
  return ''
}

export async function removeDocs(paths) {
  const prefixes = paths.filter(Boolean)
  if (prefixes.length) await storage(BUCKET, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes }) })
}

// Админ учун 10 дақиқалик вақтинчалик ҳавола.
export async function signedUrl(path) {
  if (!path) return ''
  const res = await storage(`sign/${BUCKET}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 600 }) })
  const j = res?.ok ? await res.json().catch(() => null) : null
  return j?.signedURL ? `${supaConfig().url}/storage/v1${j.signedURL}` : ''
}

export async function verifyDbError(res) {
  const text = res ? await res.text().catch(() => '') : ''
  if (/PGRST205|42P01|schema cache|does not exist/i.test(text)) return fail('verify_not_ready', 503)
  console.error('verification db', res?.status, text.slice(0, 200))
  return fail('db_error', 502)
}
