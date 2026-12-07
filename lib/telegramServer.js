import crypto from 'crypto'

const TG = 'https://api.telegram.org'

// Supabase REST ёрдамчилари — фақат серверда. SUPABASE_SERVICE_ROLE_KEY бўлса ўша ишлатилади (RLS'ни четлаб ўтади).
export function supaConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || anonKey
  return { url, key, anonKey, ok: Boolean(url && key) }
}

export async function supaFetch(path, options = {}) {
  const { url, key, ok } = supaConfig()
  if (!ok) return null
  return fetch(url + '/rest/v1' + path, {
    ...options,
    cache: 'no-store',
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })
}

// Telegram Bot API чақируви.
export async function tg(method, payload) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return { ok: false, error: 'token_yoq' }
  try {
    const res = await fetch(`${TG}/bot${token}/${method}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    })
    return await res.json()
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

// Webhook учун махфий калит (бот токени асосида).
export function webhookSecret() {
  const token = process.env.TELEGRAM_BOT_TOKEN || ''
  return crypto.createHash('sha256').update('mish-webhook:' + token).digest('hex')
}

// Сўров келган сайт манзили (webhook URL ни автоматик қуриш учун).
export function siteOrigin(req) {
  const h = req.headers
  const host = h.get('x-forwarded-host') || h.get('host') || ''
  const proto = h.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https')
  return host ? `${proto}://${host}` : ''
}

// Webhook'ни Telegram серверига автоматик рўйхатдан ўтказади (фақат публик https да).
let webhookReady = false
export async function ensureWebhook(origin) {
  const base = (origin || '').replace(/\/$/, '')
  if (webhookReady || !base || base.includes('localhost') || base.includes('127.0.0.1')) return null
  const res = await tg('setWebhook', {
    url: `${base}/api/telegram/webhook`,
    secret_token: webhookSecret(),
    allowed_updates: ['message', 'callback_query'],
  })
  if (res && res.ok) webhookReady = true
  return res
}

// Телефон рақамни +998XXXXXXXXX кўринишига келтиради.
export function cleanPhone(input) {
  const d = String(input || '').replace(/\D/g, '')
  const local = d.slice(-9)
  if (local.length !== 9) return null
  return '+998' + local
}

// Расмий Telegram Gateway — телефонга тасдиқлаш коди юборади.
// Кодни Gateway ўзи яратади (code_length=5), шунинг учун биз кодни сақламаймиз.
export async function gatewaySend(phone) {
  const token = process.env.TELEGRAM_GATEWAY_TOKEN
  if (!token) return { ok: false, error: 'gateway_token_yoq' }
  try {
    const res = await fetch('https://gatewayapi.telegram.org/sendVerificationMessage', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone_number: phone, code_length: 5, ttl: 300 }),
    })
    return await res.json()
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

// Киритилган кодни Gateway орқали текширади.
export async function gatewayCheck(requestId, code) {
  const token = process.env.TELEGRAM_GATEWAY_TOKEN
  if (!token) return { ok: false, error: 'gateway_token_yoq' }
  try {
    const res = await fetch('https://gatewayapi.telegram.org/checkVerificationStatus', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ request_id: requestId, code }),
    })
    return await res.json()
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

// Захира SMS (Eskiz) — Telegram Gateway ишламаса ишлатилади.
// ESKIZ_EMAIL ва ESKIZ_PASSWORD бўлмаса — ишламайди.
export async function eskizSend(phone, code) {
  const email = process.env.ESKIZ_EMAIL
  const password = process.env.ESKIZ_PASSWORD
  if (!email || !password) return { ok: false, error: 'eskiz_yoq' }
  try {
    const loginRes = await fetch('https://notify.eskiz.uz/api/auth/login', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const login = await loginRes.json().catch(() => ({}))
    const token = login?.data?.token
    if (!token) return { ok: false, error: 'eskiz_login' }

    const form = new FormData()
    form.append('mobile_phone', phone.replace(/\D/g, ''))
    form.append('message', `MIŞ tasdiqlash kodi: ${code}`)
    form.append('from', '4546')
    const sendRes = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token },
      body: form,
    })
    const sent = await sendRes.json().catch(() => ({}))
    return { ok: sendRes.ok, raw: sent }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

// Бот фойдаланувчининг профил расмини олиб беради (мавжуд бўлса).
export async function getUserPhoto(userId) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return ''
  try {
    const r = await tg('getUserProfilePhotos', { user_id: userId, limit: 1 })
    const sizes = r && r.result && r.result.photos && r.result.photos[0]
    if (!sizes || !sizes.length) return ''
    const fileId = sizes[Math.min(1, sizes.length - 1)].file_id
    const f = await tg('getFile', { file_id: fileId })
    const path = f && f.result && f.result.file_path
    if (!path) return ''
    // Файл ҳаволасида бот токени бор — уни ҳеч қачон браузерга бермаймиз.
    const img = await fetch(`${TG}/file/bot${token}/${path}`, { cache: 'no-store' })
    if (!img.ok) return ''
    const bytes = Buffer.from(await img.arrayBuffer())
    return bytes.length > 140000 ? '' : 'data:image/jpeg;base64,' + bytes.toString('base64')
  } catch {
    return ''
  }
}
