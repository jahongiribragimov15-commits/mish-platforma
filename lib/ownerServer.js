// Эга (админ) шахсини СЕРВЕРДА тасдиқлаш. Браузердаги localStorage'га ишонилмайди.
import crypto from 'crypto'
import { isOwnerAccount, ownerPhoneDigits, OWNER_PHONES } from './owner'
import { supaConfig } from './telegramServer'
import { appSecret } from './server/appSecret'

export function adminPassword() {
  return String(process.env.ADMIN_PASSWORD || '').trim()
}

// Паролни доимий вақтли таққослаш (timing attack'дан ҳимоя).
export function safeEqual(a, b) {
  const ab = Buffer.from(String(a), 'utf8')
  const bb = Buffer.from(String(b), 'utf8')
  if (ab.length !== bb.length) return false
  return crypto.timingSafeEqual(ab, bb)
}

// Имзо калити фақат сервердаги махфий қийматлардан тузилади.
function secret() {
  const s = [appSecret(), process.env.TELEGRAM_BOT_TOKEN, process.env.TELEGRAM_GATEWAY_TOKEN]
    .filter(Boolean)
    .join('|')
  return s ? 'mish-owner|' + s : ''
}

const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('hex')

// Эга телефони Gateway коди билан тасдиқлангач бериладиган имзоланган гувоҳнома (30 кун).
export function issueOwnerPhoneProof(phone) {
  const digits = ownerPhoneDigits(phone)
  if (!secret() || !OWNER_PHONES.includes(digits)) return ''
  const data = `${digits}.${Date.now() + 30 * 86400000}`
  return `${data}.${sign(data)}`
}

function checkPhoneProof(proof) {
  const [digits, exp, mac] = String(proof || '').split('.')
  if (!secret() || !mac || !OWNER_PHONES.includes(digits) || !(Number(exp) > Date.now())) return false
  return safeEqual(mac, sign(`${digits}.${exp}`))
}

// Supabase access token орқали (Gmail код / Google) эга эканини текшириш.
async function checkSupabaseToken(token) {
  const { url, anonKey, ok } = supaConfig()
  if (!ok || !token) return false
  try {
    const res = await fetch(url + '/auth/v1/user', {
      cache: 'no-store',
      headers: { apikey: anonKey, Authorization: 'Bearer ' + token },
    })
    if (!res.ok) return false
    const u = await res.json()
    return isOwnerAccount({
      email: u.email_confirmed_at ? u.email : '',
      phone: u.phone_confirmed_at ? u.phone : '',
    })
  } catch {
    return false
  }
}

export async function verifyOwner({ accessToken, ownerProof }) {
  return checkPhoneProof(ownerProof) || (await checkSupabaseToken(accessToken))
}

// Админ сессияси: ADMIN_PASSWORD тўғри киритилгандан кейин берилади (12 соат).
// Аввал парол фақат браузерда (sessionStorage) эслаб қолинарди — сервер админ амалларини
// паролсиз ҳам бажарарди. Энди ҳар бир админ амали учун эга шахси + шу имзо талаб қилинади.
const ADMIN_TTL = 12 * 3600000

export function issueAdminToken() {
  if (!secret() || !adminPassword()) return ''
  const data = `adm.${Date.now() + ADMIN_TTL}`
  return `${data}.${crypto.createHmac('sha256', secret() + '|' + adminPassword()).update(data).digest('hex')}`
}

function checkAdminToken(token) {
  const [tag, exp, mac] = String(token || '').split('.')
  if (!secret() || !adminPassword() || tag !== 'adm' || !mac || !(Number(exp) > Date.now())) return false
  return safeEqual(mac, crypto.createHmac('sha256', secret() + '|' + adminPassword()).update(`adm.${exp}`).digest('hex'))
}

// Сервердаги барча админ амаллари шу текширувдан ўтади.
export async function verifyAdmin(req, identity) {
  if (!checkAdminToken(req.headers.get('x-mish-admin'))) return false
  return verifyOwner({ accessToken: identity?.token || '', ownerProof: req.headers.get('x-mish-owner') || '' })
}
