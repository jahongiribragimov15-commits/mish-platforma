import crypto from 'crypto'
import { appSecret } from './appSecret'

// v19: VerifyWay — телефон рақамга Telegram орқали (бормаса WhatsApp'га) тасдиқлаш коди юбориш.
// API калити фақат серверда: VERIFYWAY_API_KEY (NEXT_PUBLIC_ эмас).
const BASE = 'https://api.verifyway.com/api/v1'

export const verifywayEnabled = () => Boolean(String(process.env.VERIFYWAY_API_KEY || '').trim())

const headers = (extra = {}) => ({
  Authorization: 'Bearer ' + String(process.env.VERIFYWAY_API_KEY || '').trim(),
  'Content-Type': 'application/json',
  Accept: 'application/json',
  'X-VerifyWay-Error-Codes': '1',
  ...extra,
})

// Кодни базада хешланган ҳолда сақлаймиз (калит — сервернинг махфий қийматлари).
function otpKey() {
  const s = [appSecret(), process.env.TELEGRAM_BOT_TOKEN, process.env.VERIFYWAY_API_KEY].filter(Boolean).join('|')
  return s ? 'mish-otp|' + s : ''
}

export function otpHash(phone, code) {
  const key = otpKey()
  if (!key) return ''
  return crypto.createHmac('sha256', key).update(`${phone}|${code}`).digest('hex')
}

export function otpMatches(phone, code, hash) {
  const a = Buffer.from(otpHash(phone, code), 'utf8')
  const b = Buffer.from(String(hash || ''), 'utf8')
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b)
}

// Криптографик тасодифий 5 хонали код (10000–99999).
export const newOtpCode = () => String(crypto.randomInt(10000, 100000))

// POST /api/v1 — { ok } ёки { ok:false, error }. Код ва калит ҳеч қачон логга ёзилмайди.
export async function verifywaySend(phone, code, lang = 'ru') {
  if (!verifywayEnabled()) return { ok: false, error: 'verifyway_off' }
  try {
    const res = await fetch(BASE, {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
      headers: headers({ 'Idempotency-Key': crypto.randomUUID() }),
      body: JSON.stringify({ recipient: phone, type: 'otp', channel: 'telegram', code, fallback: 'yes', lang: lang === 'en' ? 'en' : 'ru' }),
    })
    const j = await res.json().catch(() => ({}))
    if (res.ok && j?.success !== false && j?.status !== 'error') return { ok: true }
    const text = JSON.stringify(j || {})
    const noFunds = res.status === 402 || /balance|fund|credit|insufficient/i.test(text)
    return { ok: false, error: noFunds ? 'no_balance' : 'send_failed', status: res.status }
  } catch {
    return { ok: false, error: 'network' }
  }
}

// GET /api/v1/balance — жавоб шакли ҳужжатланмаган бўлса ҳам, эҳтимолли майдонлардан сумма излаймиз.
export async function verifywayBalance() {
  if (!verifywayEnabled()) return { ok: false, error: 'verifyway_off' }
  try {
    const res = await fetch(BASE + '/balance', { cache: 'no-store', signal: AbortSignal.timeout(10000), headers: headers() })
    const j = await res.json().catch(() => null)
    if (!res.ok || !j) return { ok: false, error: res.status === 401 || res.status === 403 ? 'unauthorized' : 'failed' }
    const src = typeof j.data === 'object' && j.data ? j.data : j
    const pick = (o, keys) => { for (const k of keys) if (o?.[k] !== undefined && o[k] !== null && typeof o[k] !== 'object') return o[k] }
    let raw = pick(src, ['balance', 'amount', 'credits', 'credit', 'funds', 'available'])
    if (raw === undefined && typeof src.balance === 'object') raw = pick(src.balance, ['amount', 'value', 'available', 'balance'])
    const amount = Number(raw)
    if (!Number.isFinite(amount)) return { ok: false, error: 'unexpected' }
    const currency = String(pick(src, ['currency', 'currency_code']) || (typeof src.balance === 'object' ? pick(src.balance, ['currency']) : '') || 'USD').toUpperCase().slice(0, 4)
    return { ok: true, amount, currency }
  } catch {
    return { ok: false, error: 'network' }
  }
}
