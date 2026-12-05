import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer } from '@/lib/server/session'
import { isAdmin } from '@/lib/server/shops'
import { storeImage, storeImages } from '@/lib/server/images'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const isData = (v) => String(v || '').startsWith('data:image/')

// Базадаги base64 расмларни Storage'га кўчиради — бир чақирувда бир нечта ёзув.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  if (!(await isAdmin(req, await getIdentity(req)))) return fail('forbidden', 403)

  // Массив ичидан data: расмларни қидириш учун матнга айлантириб бўлмайди, шунинг учун саҳифалаб кўрамиз.
  let moved = 0
  for (let offset = 0; offset < 5000 && moved < 5; offset += 20) {
    const res = await supaFetch(`/listings?select=id,owner_key,images&order=created_at.asc&offset=${offset}&limit=20`)
    if (!res?.ok) return fail('db_error', 502)
    const rows = await res.json()
    if (!rows.length) break
    for (const row of rows) {
      if (moved >= 5 || !(row.images || []).some(isData)) continue
      const images = await storeImages('images', row.owner_key || 'legacy', row.images)
      if (images.some(isData)) return fail('bucket_not_ready', 502)
      const patch = await supaFetch(`/listings?id=eq.${encodeURIComponent(row.id)}`, { method: 'PATCH', body: JSON.stringify({ images }) })
      if (!patch?.ok) return fail('db_error', 502)
      moved++
    }
  }

  const shops = await supaFetch('/shops?or=(logo.like.data:*,banner.like.data:*)&select=id,owner_key,logo,banner&limit=3')
  if (shops?.ok) {
    for (const s of await shops.json()) {
      if (!isData(s.logo) && !isData(s.banner)) continue
      const logo = await storeImage('shops', s.owner_key, s.logo)
      const banner = await storeImage('shops', s.owner_key, s.banner)
      if (isData(logo) || isData(banner)) return fail('bucket_not_ready', 502)
      await supaFetch(`/shops?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ logo, banner }) })
      moved++
    }
  }
  return Response.json({ ok: true, moved })
}
