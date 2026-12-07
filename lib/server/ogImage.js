// OpenGraph расми: Storage'даги ёки data URL расм → JPEG (Telegram webp'ни доим ҳам кўрсатмайди).
import sharp from 'sharp'
import { supaConfig } from '@/lib/telegramServer'

export async function ogImage(req, source) {
  try {
    const value = String(source || '')
    const data = /^data:image\/(?:webp|jpeg|png);base64,(.+)$/.exec(value)
    const { url } = supaConfig()
    let bytes = null
    if (data) bytes = Buffer.from(data[1], 'base64')
    // Сервер фақат ўз Storage'имиздан юклайди (бегона манзилларга сўров юборилмайди).
    else if (url && value.startsWith(url + '/storage/v1/object/public/') && !value.includes('..')) {
      const res = await fetch(value, { cache: 'no-store' })
      if (res.ok) bytes = Buffer.from(await res.arrayBuffer())
    }
    if (bytes) {
      const jpeg = await sharp(bytes)
        .rotate()
        .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 82 })
        .toBuffer()
      return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } })
    }
  } catch (e) {
    console.error('og image', e?.message)
  }
  return Response.redirect(new URL('/og-default.png', req.url), 302)
}
