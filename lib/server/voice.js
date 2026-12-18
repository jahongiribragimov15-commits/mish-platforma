// Овозли хабарлар — Supabase Storage «voices» bucket.
import { supaConfig } from '@/lib/telegramServer'

export const VOICE_EXT = { 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/aac': 'aac' }
export const MAX_VOICE_BYTES = 1500000
export const MAX_VOICE_SECONDS = 60

const publicPrefix = () => supaConfig().url + '/storage/v1/object/public/voices/'

export const voiceSeconds = (v) => Math.min(MAX_VOICE_SECONDS, Math.max(1, Math.round(Number(v) || 1)))

// Фақат шу фойдаланувчи ўзи юклаган файл манзили қабул қилинади.
export function ownVoiceUrl(url, uid) {
  const s = String(url || '')
  const prefix = publicPrefix() + uid + '/'
  return s.startsWith(prefix) && /^[A-Za-z0-9_-]+\.(m4a|webm|ogg|mp3|aac)$/.test(s.slice(prefix.length)) ? s : ''
}

// v1.8.5: bucket 'vault' — seyf учун (ёпиқ); қайтаради «vault:...» белгиси, очиқ манзил эмас.
export async function uploadVoiceFile(path, bytes, type, token, bucket = 'voices') {
  const { url, key, anonKey } = supaConfig()
  const service = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      apikey: service ? key : anonKey,
      Authorization: 'Bearer ' + (service ? key : token),
      'Content-Type': type,
      'Cache-Control': 'max-age=31536000',
    },
    body: bytes,
  })
  if (res.ok) return { url: bucket === 'vault' ? 'vault:' + path : publicPrefix() + path }
  const text = await res.text().catch(() => '')
  console.error('voice upload', res.status, text.slice(0, 200))
  return { error: /bucket not found/i.test(text) ? 'voice_not_ready' : 'voice_failed' }
}

// Эълон ўчирилганда унинг овозли файли ҳам ўчирилади.
export async function removeVoiceFiles(urls) {
  const { url, key } = supaConfig()
  const prefix = publicPrefix()
  const paths = urls.filter((u) => String(u || '').startsWith(prefix)).map((u) => u.slice(prefix.length))
  if (!paths.length || !process.env.SUPABASE_SERVICE_ROLE_KEY) return
  await fetch(`${url}/storage/v1/object/voices`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: paths }),
  }).catch(() => {})
}
