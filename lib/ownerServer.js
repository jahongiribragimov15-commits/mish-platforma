// Эга (админ) шахсини СЕРВЕРДА тасдиқлаш. Браузердаги localStorage'га ишонилмайди.
import crypto from 'crypto'
import { isOwnerAccount, ownerPhoneDigits, OWNER_PHONES } from './owner'
import { supaConfig } from './telegramServer'

export function adminPassword() {
  return String(process.env.ADMIN_PASSWORD || '').trim() || 'kamolabirsaidaikki'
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
  const s = [process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.TELEGRAM_BOT_TOKEN, process.env.TELEGRAM_GATEWAY_TOKEN]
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
