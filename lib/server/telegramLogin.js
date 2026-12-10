// Telegram бот орқали кириш сессиялари (login_sessions жадвали).
//   pending → scan:N (ботда Start босилди, N — нотўғри код уринишлари) → confirmed
//   handoff — Telegram ички браузерида «шу ерда давом этиш» учун алоҳида бир марталик калит.
import crypto from 'crypto'
import { supaFetch } from '@/lib/telegramServer'
import { uidFor, issueSession, safeImage } from './session'
import { linkTelegramProfile, getProfile } from './profiles'
import { appSecret } from './appSecret'

// Telegram аккаунти профил созламаларида бошқа аккаунтга (телефон/парол, Gmail) уланган бўлса,
// Telegram орқали кирганда ўша аккаунтга кирилади. Аввал Telegram билан очилган аккаунт бўлса — ўзгармайди.
export async function resolveTelegramUid(telegramId) {
  const own = uidFor('tg', telegramId)
  if (await getProfile(own).catch(() => null)) return own
  const r = await supaFetch(`/profiles?telegram_id=eq.${Number(telegramId)}&uid=not.is.null&select=uid&order=created_at.asc&limit=1`).catch(() => null)
  const linked = r?.ok ? (await r.json())[0]?.uid : ''
  return linked || own
}

export const LOGIN_TTL = 15 * 60000
export const HANDOFF_TTL = 10 * 60000
export const MAX_CODE_TRIES = 5

export const newToken = () => crypto.randomBytes(24).toString('base64url')
export const isToken = (v) => /^[A-Za-z0-9_-]{12,48}$/.test(String(v || ''))
export const isScanned = (status) => /^scan:\d+$/.test(String(status || ''))

// 6 хонали тезкор код базада сақланмайди — сессия ва Telegram ID'дан махфий калит билан ҳисобланади.
export function quickCode(token, telegramId) {
  const secret = appSecret() || process.env.TELEGRAM_BOT_TOKEN || ''
  const mac = crypto.createHmac('sha256', 'mish-tg-code|' + secret).update(`${token}|${telegramId}`).digest()
  return String(mac.readUInt32BE(0) % 1000000).padStart(6, '0')
}

// error — база жавоб бермади (клиент сессияни ташлаб юбормаслиги керак); row=null — йўқ ёки эскирган.
export async function findSession(token, ttl = LOGIN_TTL) {
  const r = await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(token)}&select=*&limit=1`).catch(() => null)
  if (!r?.ok) return { error: true }
  const row = (await r.json())[0] || null
  const fresh = row && Date.now() - new Date(row.created_at).getTime() < ttl
  return { row: fresh ? row : null }
}

// Ҳолатни фақат кутилган ҳолатдан ўзгартиради (параллел сўровлардан ҳимоя). Ўзгарган бўлса true.
export async function moveSession(token, from, patch) {
  const r = await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(token)}&status=eq.${encodeURIComponent(from)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  })
  return !!r?.ok && (await r.json()).length > 0
}

export async function removeSession(token) {
  await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(() => {})
}

export async function confirmSession(row) {
  if (!(await moveSession(row.code, row.status, { status: 'confirmed' }))) return false
  await linkTelegramProfile(await resolveTelegramUid(row.telegram_id), {
    telegramId: row.telegram_id, name: row.name, username: row.username, photo: row.photo_url,
  }).catch(() => {})
  return true
}

export async function createHandoff(row) {
  const token = newToken()
  const r = await supaFetch('/login_sessions', {
    method: 'POST',
    body: JSON.stringify({ code: token, status: 'handoff', telegram_id: row.telegram_id, name: row.name, username: row.username, photo_url: row.photo_url }),
  })
  return r?.ok ? token : ''
}

export async function accountFor(row) {
  const uid = await resolveTelegramUid(row.telegram_id)
  return {
    ok: true,
    status: 'confirmed',
    uid,
    session: issueSession({ uid, tgId: row.telegram_id, provider: 'telegram' }),
    user: { name: row.name || '', username: row.username || '', photo: safeImage(row.photo_url) },
  }
}
