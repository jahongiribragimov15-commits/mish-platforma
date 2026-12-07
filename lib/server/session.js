// Сервер томонида фойдаланувчи шахсини аниқлаш.
//  - Gmail / Google: Supabase access token (Authorization: Bearer)
//  - Telegram / телефон: сервер имзолаган сессия (x-mish-session)
import crypto from 'crypto'
import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { safeEqual } from '@/lib/ownerServer'

function secret() {
  const s = process.env.SUPABASE_SERVICE_ROLE_KEY
  return s ? 'mish-session|' + s : ''
}

const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url')

// Очиқ эълонларда Telegram ID / телефон кўринмаслиги учун хешланган идентификатор.
export function uidFor(kind, id) {
  return kind + '_' + crypto.createHash('sha256').update(`mish|${kind}|${id}`).digest('hex').slice(0, 24)
}

// SUPABASE_SERVICE_ROLE_KEY бўлмаса сессия берилмайди (жадваллар очиқ — ишониб бўлмайди).
export function issueSession(data) {
  if (!secret()) return ''
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + 90 * 86400000 })).toString('base64url')
  return `${body}.${sign(body)}`
}

function readSession(token) {
  const [body, mac] = String(token || '').split('.')
  if (!secret() || !body || !mac || !safeEqual(mac, sign(body))) return null
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    return d.exp > Date.now() && d.uid ? d : null
  } catch {
    return null
  }
}

export async function getIdentity(req) {
  const own = req.headers.get('x-mish-session')
  if (own) return readSession(own)

  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const { url, anonKey, ok } = supaConfig()
  if (!bearer || !ok) return null
  try {
    const res = await fetch(url + '/auth/v1/user', {
      cache: 'no-store',
      headers: { apikey: anonKey, Authorization: 'Bearer ' + bearer },
    })
    if (!res.ok) return null
    const u = await res.json()
    return u?.id ? { uid: 'sb_' + u.id, authId: u.id, token: bearer, provider: 'supabase', createdAt: u.created_at } : null
  } catch {
    return null
  }
}

// Хотирадаги биринчи тўсиқ: шу сервер нусхасида чегарадан ошганлар базага ҳам бормайди.
const hits = new Map()
function memoryLimit(key, max, windowMs) {
  const now = Date.now()
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs)
  if (list.length >= max) return false
  list.push(now)
  if (hits.size > 5000) hits.clear()
  hits.set(key, list)
  return true
}

// Умумий чеклов базада (supabase_v11.sql) — барча сервер нусхалари битта ҳисобни юритади.
// Функция ҳали яратилмаган ёки база жавоб бермаса, хотирадаги чеклов ишлайди. DOIM await билан чақиринг.
export async function rateLimit(key, max, windowMs) {
  if (!memoryLimit(key, max, windowMs)) return false
  if (!secret()) return true
  try {
    const res = await supaFetch('/rpc/mish_rate_limit', {
      method: 'POST',
      signal: AbortSignal.timeout(3000),
      // Телефон ва IP базада очиқ сақланмайди.
      body: JSON.stringify({ p_key: crypto.createHash('sha256').update(key).digest('hex'), p_max: max, p_window_seconds: Math.ceil(windowMs / 1000) }),
    })
    if (res?.ok) return (await res.json()) !== false
  } catch {}
  return true
}

export const fail = (error, status = 400, extra = {}) => Response.json({ ok: false, error, ...extra }, { status })

export const secureServer = () => Boolean(secret())

export const isId = (v) => /^[A-Za-z0-9_-]{1,64}$/.test(String(v || ''))

export const clip = (v, max) => String(v ?? '').trim().slice(0, max)

// Фақат хавфсиз расм манзиллари (бот токени бор ҳаволалар ҳеч қачон сақланмайди).
export function safeImage(v, max = 700000) {
  const s = String(v || '')
  if (!s || s.length > max || s.includes('api.telegram.org')) return ''
  return /^data:image\/(jpeg|png|webp);base64,/.test(s) || /^https:\/\//.test(s) ? s : ''
}
