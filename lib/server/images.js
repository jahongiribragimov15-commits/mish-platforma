// Расмлар Supabase Storage'да сақланади («images» ва «shops» bucket'лари).
import crypto from 'crypto'
import { supaConfig } from '@/lib/telegramServer'

const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }
const publicPrefix = (bucket) => `${supaConfig().url}/storage/v1/object/public/${bucket}/`

// data URL → Storage манзили. Юклаб бўлмаса (bucket ҳали йўқ) data URL ўзгаришсиз қолади — расм йўқолмайди.
export async function storeImage(bucket, folder, value) {
  const m = /^data:(image\/(?:webp|jpeg|png));base64,(.+)$/.exec(String(value || ''))
  const { url, key } = supaConfig()
  if (!m || !process.env.SUPABASE_SERVICE_ROLE_KEY) return value || null
  const path = `${folder}/${crypto.randomBytes(16).toString('hex')}.${EXT[m[1]]}`
  try {
    const res = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      cache: 'no-store',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': m[1], 'Cache-Control': 'max-age=31536000' },
      body: Buffer.from(m[2], 'base64'),
    })
    if (res.ok) return publicPrefix(bucket) + path
    console.error('image upload', bucket, res.status, (await res.text().catch(() => '')).slice(0, 150))
  } catch (e) {
    console.error('image upload', bucket, e?.message)
  }
  return value
}

export async function storeImages(bucket, folder, values) {
  return Promise.all((values || []).map((v) => storeImage(bucket, folder, v)))
}

// Фақат эгасининг ўз папкасидаги файллар ўчирилади — бировнинг расм манзилини қўйиб ўчириб бўлмайди.
export async function removeImages(bucket, urls, owner) {
  const { url, key } = supaConfig()
  if (!owner) return
  const prefix = publicPrefix(bucket)
  const prefixes = (urls || []).filter((u) => String(u || '').startsWith(prefix)).map((u) => u.slice(prefix.length))
    .filter((p) => p.startsWith(owner + '/') && !p.includes('..'))
  if (!prefixes.length || !process.env.SUPABASE_SERVICE_ROLE_KEY) return
  await fetch(`${url}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    cache: 'no-store',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes }),
  }).catch(() => {})
}
