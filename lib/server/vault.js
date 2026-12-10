// v18: «Shaxsiy seyf» PIN-коди ва яширин чатлар ҳимояси.
// PIN (4 рақам) базада очиқ сақланмайди: аввал сервер калити билан HMAC (pepper), кейин scrypt + туз.
// Тўғри PIN терилгач, сервер 15 дақиқалик имзоланган «очиқ» белгисини беради (x-mish-vault сарлавҳаси).
import crypto from 'crypto'
import { supaFetch } from '@/lib/telegramServer'
import { hashPassword, verifyPassword } from './password'
import { appSecret } from './appSecret'

const enc = encodeURIComponent
export const PIN_RE = /^\d{4}$/
export const VAULT_MINUTES = 15
// Янги кирилгандан кейин шу вақт ичида PIN'ни эски кодсиз ўчириш мумкин («PIN'ни унутдим»).
export const RESET_MINUTES = 15

const notReady = (text) => /PGRST205|PGRST204|42P01|schema cache|does not exist|Could not find/i.test(text || '')

function secret() {
  const s = appSecret()
  return s ? 'mish-vault|' + s : ''
}

const mac = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url')
// PIN'нинг ўзи scrypt'га бормайди: база ўғирланса ҳам 10 000 вариантни сервер калитисиз териб бўлмайди.
const pepper = (uid, pin) => mac(`pin|${uid}|${pin}`)

export async function hashPin(uid, pin) {
  return hashPassword(pepper(uid, pin))
}

export async function pinMatches(uid, pin, stored) {
  if (!PIN_RE.test(String(pin || '')) || !stored) return false
  return verifyPassword(pepper(uid, pin), stored).catch(() => false)
}

// Сақланган хэшнинг қисқа изи: PIN алмашса, эски «очиқ» белгилар ҳам бекор бўлади.
const mark = (hash) => crypto.createHash('sha256').update(String(hash || '')).digest('base64url').slice(0, 16)

export function vaultToken(uid, hash) {
  const body = Buffer.from(JSON.stringify({ uid, h: mark(hash), exp: Date.now() + VAULT_MINUTES * 60000 })).toString('base64url')
  return { token: `${body}.${mac('vault|' + body)}`, minutes: VAULT_MINUTES }
}

function tokenOk(token, uid, hash) {
  const [body, sig] = String(token || '').split('.')
  if (!secret() || !body || !sig) return false
  const want = mac('vault|' + body)
  if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return false
  try {
    const d = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    return d.uid === uid && d.h === mark(hash) && d.exp > Date.now()
  } catch {
    return false
  }
}

// Қайтаради: { ready, hash } — жадвал йўқ бўлса ready:false (supabase_v18.sql ҳали ишга туширилмаган).
export async function readPin(uid) {
  const r = await supaFetch(`/chat_prefs?uid=eq.${enc(uid)}&select=saved_messages_pin_hash&limit=1`).catch(() => null)
  if (!r?.ok) {
    const text = r ? await r.text().catch(() => '') : ''
    if (notReady(text)) return { ready: false, hash: '' }
    throw new Error('db')
  }
  const row = (await r.json())[0]
  return { ready: true, hash: row?.saved_messages_pin_hash || '' }
}

export async function writePin(uid, hash) {
  const now = new Date().toISOString()
  const r = await supaFetch('/chat_prefs?on_conflict=uid', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ uid, saved_messages_pin_hash: hash || null, pin_updated_at: now, updated_at: now }),
  }).catch(() => null)
  if (r?.ok) return { ok: true }
  const text = r ? await r.text().catch(() => '') : ''
  return { ok: false, error: notReady(text) ? 'vault_not_ready' : 'db_error' }
}

// Сўров учун seyf ҳолати: { ready, pin, open }. PIN йўқ бўлса — доим очиқ.
export async function vaultState(req, uid) {
  const { ready, hash } = await readPin(uid)
  if (!hash) return { ready, pin: false, open: true }
  return { ready, pin: true, open: tokenOk(req.headers.get('x-mish-vault'), uid, hash) }
}

// Аккаунтга охирги марта қачон кирилган (мс). Gmail (Supabase): токендаги amr вақти.
export function loginAt(identity) {
  if (!identity) return 0
  if (identity.provider === 'supabase') {
    try {
      const claims = JSON.parse(Buffer.from(String(identity.token).split('.')[1], 'base64url').toString('utf8'))
      const times = (Array.isArray(claims.amr) ? claims.amr : []).map((a) => Number(a?.timestamp) || 0)
      return Math.max(0, ...times) * 1000
    } catch {
      return 0
    }
  }
  return Number(identity.at) || 0
}
