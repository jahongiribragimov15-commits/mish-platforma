import crypto from 'crypto'

const TG = 'https://api.telegram.org'

// Supabase (anon) REST ёрдамчилари — фақат серверда ишлатилади.
export function supaConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  return { url, key, ok: Boolean(url && key) }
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
    allowed_updates: ['message'],
  })
  if (res && res.ok) webhookReady = true
  return res
}

// Бот фойдаланувчининг профил расмини олиб беради (мавжуд бўлса).
export async function getUserPhoto(userId) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return ''
  try {
    const r = await tg('getUserProfilePhotos', { user_id: userId, limit: 1 })
    const sizes = r && r.result && r.result.photos && r.result.photos[0]
    if (!sizes || !sizes.length) return ''
    const fileId = sizes[sizes.length - 1].file_id
    const f = await tg('getFile', { file_id: fileId })
    const path = f && f.result && f.result.file_path
    return path ? `https://api.telegram.org/file/bot${token}/${path}` : ''
  } catch {
    return ''
  }
}
