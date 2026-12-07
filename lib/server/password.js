// Парол хэши: Node'нинг ўрнатилган scrypt'и (N=16384, r=8, p=1, 64 байт), ҳар паролга алоҳида 16 байт туз.
// Базада фақат «scrypt$N$r$p$туз$хэш» сақланади, паролнинг ўзи ҳеч қаерга ёзилмайди.
import crypto from 'crypto'
import { promisify } from 'util'
import { supaFetch } from '@/lib/telegramServer'
import { uidFor } from './session'

const scrypt = promisify(crypto.scrypt)
const N = 16384, R = 8, P = 1, LEN = 64
const opts = (n, r, p) => ({ N: n, r, p, maxmem: 64 * 1024 * 1024 })

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128

export function passwordProblem(pw) {
  const s = String(pw || '')
  if (s.length < PASSWORD_MIN) return 'pw_short'
  if (s.length > PASSWORD_MAX) return 'pw_long'
  if (/^(\d)\1+$/.test(s) || /^(12345678|123456789|1234567890|qwertyui|password|parol123)$/i.test(s)) return 'pw_weak'
  return ''
}

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16)
  const hash = await scrypt(String(pw).normalize('NFKC'), salt, LEN, opts(N, R, P))
  return ['scrypt', N, R, P, salt.toString('base64'), hash.toString('base64')].join('$')
}

export async function verifyPassword(pw, stored) {
  const [alg, n, r, p, salt, hash] = String(stored || '').split('$')
  if (alg !== 'scrypt' || !salt || !hash) return false
  const want = Buffer.from(hash, 'base64')
  const got = await scrypt(String(pw).normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, opts(+n, +r, +p))
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}

// Логин йўқ бўлганда ҳам жавоб вақти бир хил бўлиши учун (логин мавжудлигини билиб олишдан ҳимоя).
let dummy = ''
export async function burnTime(pw) {
  if (!dummy) dummy = await hashPassword('mish-dummy-password')
  await verifyPassword(pw, dummy).catch(() => false)
}

// Телефон: +998XXXXXXXXX (фақат Ўзбекистон).  Email: кичик ҳарфлар.
export function normalizeLogin(v) {
  const raw = String(v || '').trim()
  if (raw.includes('@')) {
    const email = raw.toLowerCase()
    return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/.test(email) ? { kind: 'email', login: email } : null
  }
  let d = raw.replace(/\D/g, '')
  if (d.length === 9) d = '998' + d
  return d.length === 12 && d.startsWith('998') ? { kind: 'phone', login: '+' + d } : null
}

// Пароль орқали очилган янги аккаунтнинг uid'и. SMS орқали тасдиқланган рақам (ph_) билан аралашмайди.
export const passwordUid = (login) => uidFor('pw', login)

export async function findCredential(login) {
  const r = await supaFetch(`/credentials?login=eq.${encodeURIComponent(login)}&select=*&limit=1`)
  if (!r?.ok) throw new Error('db')
  return (await r.json())[0] || null
}

export async function credentialsOf(uid) {
  const r = await supaFetch(`/credentials?uid=eq.${encodeURIComponent(uid)}&select=login,kind,verified,created_at,updated_at&order=created_at.asc`)
  if (!r?.ok) throw new Error('db')
  return r.json()
}

export async function saveCredential(row) {
  const r = await supaFetch('/credentials?on_conflict=login', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify([{ ...row, failed: 0, locked_until: null, updated_at: new Date().toISOString() }]),
  })
  if (!r?.ok) throw new Error('db')
  return (await r.json())[0] || null
}

// Кетма-кет 8 марта хато парол — логин 15 дақиқага ёпилади.
export async function noteFailure(cred) {
  const failed = (cred.failed || 0) + 1
  const patch = failed >= 8 ? { failed: 0, locked_until: new Date(Date.now() + 15 * 60000).toISOString() } : { failed }
  await supaFetch(`/credentials?login=eq.${encodeURIComponent(cred.login)}`, { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {})
}

export async function noteSuccess(cred) {
  if (!cred.failed && !cred.locked_until) return
  await supaFetch(`/credentials?login=eq.${encodeURIComponent(cred.login)}`, { method: 'PATCH', body: JSON.stringify({ failed: 0, locked_until: null }) }).catch(() => {})
}
