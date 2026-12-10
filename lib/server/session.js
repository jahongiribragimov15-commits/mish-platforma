// Сервер томонида фойдаланувчи шахсини аниқлаш.
//  - Gmail / Google: Supabase access token (Authorization: Bearer)
//  - Telegram / телефон: сервер имзолаган сессия (x-mish-session)
import crypto from 'crypto'
import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { safeEqual } from '@/lib/ownerServer'
import { appSecret } from './appSecret'

function secret() {
  const s = appSecret()
  return s ? 'mish-session|' + s : ''
}

const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url')

// Очиқ эълонларда Telegram ID / телефон кўринмаслиги учун хешланган идентификатор.
export function uidFor(kind, id) {
  return kind + '_' + crypto.createHash('sha256').update(`mish|${kind}|${id}`).digest('hex').slice(0, 24)
}

// Сессия 30 кун яшайди; ҳар сафар илова очилганда /api/auth/session уни яна 30 кунга узайтиради.
export const SESSION_DAYS = 30
export const SESSION_COOKIE = 'mish_session'

// Махфий калит (MISH_APP_SECRET / SUPABASE_SERVICE_ROLE_KEY) бўлмаса сессия берилмайди (жадваллар очиқ — ишониб бўлмайди).
export function issueSession(data) {
  if (!secret()) return ''
  const { exp, ...rest } = data
  // v18: at — аккаунтга кирилган вақт (узайтирилганда ўзгармайди; PIN'ни тиклаш учун «янги кириш» шарти).
  const body = Buffer.from(JSON.stringify({ ...rest, at: Number(rest.at) || Date.now(), exp: Date.now() + SESSION_DAYS * 86400000 })).toString('base64url')
  return `${body}.${sign(body)}`
}

export function readSession(token) {
  const [body, mac] = String(token || '').split('.')
  if (!secret() || !body || !mac || !safeEqual(mac, sign(body))) return null
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    return d.exp > Date.now() && d.uid ? d : null
  } catch {
    return null
  }
}

// HttpOnly cookie: JavaScript уни ўқий олмайди, илова ёпилиб очилса ҳам сессия сақланади.
export function readCookie(req, name) {
  const raw = req.headers.get('cookie') || ''
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return ''
}

export const sessionCookie = (token) =>
  `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`
export const clearedCookie = () => `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`

// Жавобга сессия cookie'сини қўшади (data.session бўлса).
export function sessionResponse(data, init = {}) {
  const res = Response.json(data, init)
  if (data?.session) res.headers.append('Set-Cookie', sessionCookie(data.session))
  return res
}

// Имзосиз ўқиш — фақат сарлавҳа ва cookie битта аккаунтникими, шуни солиштириш учун.
function claimedUid(token) {
  try { return JSON.parse(Buffer.from(String(token).split('.')[0], 'base64url').toString('utf8')).uid || '' } catch { return '' }
}

export function cookieIdentity(req) {
  return readSession(readCookie(req, SESSION_COOKIE))
}

export async function getIdentity(req) {
  const own = req.headers.get('x-mish-session')
  if (own) {
    const header = readSession(own)
    if (header) return header
    // localStorage'даги сессия эскирган, лекин cookie шу аккаунтники ва ҳали амалда.
    const cookie = cookieIdentity(req)
    return cookie && cookie.uid === claimedUid(own) ? cookie : null
  }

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
    return u?.id ? { uid: 'sb_' + u.id, authId: u.id, token: bearer, provider: 'supabase', createdAt: u.created_at, email: u.email || '' } : null
  } catch {
    return null
  }
}

// Сарлавҳа ҳам, Bearer ҳам бўлмаса — HttpOnly cookie (илова қайта очилганда).
export async function getIdentityOrCookie(req) {
  if (req.headers.get('x-mish-session') || req.headers.get('authorization')) return getIdentity(req)
  return cookieIdentity(req)
}

export const clientIp = (req) => (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()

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
