import { supaFetch } from '@/lib/telegramServer'
import { secureServer } from './session'
import { removeVoiceFiles } from './voice'
import { removeImages } from './images'
import { BUCKETS, removeFiles } from './storage'

let last = 0

// Муддати ўтган шошилинч эълонларни ўчиради (дақиқада кўпи билан 1 марта).
export async function cleanupExpiredUrgent() {
  if (!secureServer() || Date.now() - last < 60000) return
  last = Date.now()
  const now = encodeURIComponent(new Date().toISOString())
  // Муддати ўтган бепул TOP олиб ташланади (эълоннинг ўзи қолади) ва эски rate-limit ёзувлари ўчирилади.
  const yesterday = encodeURIComponent(new Date(Date.now() - 86400000).toISOString())
  await Promise.all([
    supaFetch(`/listings?top_until=lt.${now}`, { method: 'PATCH', body: JSON.stringify({ top_until: null }) }),
    supaFetch(`/rate_limits?reset_at=lt.${yesterday}`, { method: 'DELETE' }),
  ]).catch(() => {})
  // Муддати тугаган дўкон историялари: аввал Storage'даги файли, кейин базадаги ёзуви ўчирилади.
  // Файл ўчмай қолса ёзув сақланади — кейинги тозалашда қайта уринилади (етим файл қолмайди).
  try {
    const r = await supaFetch(`/shop_stories?expires_at=lt.${now}&select=id,owner_key,media_url,overlay_url&order=expires_at.asc&limit=50`)
    if (r?.ok) {
      const done = []
      for (const s of await r.json()) {
        if (await removeFiles(BUCKETS.story, [s.media_url, s.overlay_url], s.owner_key)) done.push(s.id)
      }
      if (done.length) await supaFetch(`/shop_stories?id=in.(${done.join(',')})`, { method: 'DELETE' })
    }
  } catch {}
  try {
    const r = await supaFetch(`/listings?urgent=eq.true&urgent_expires_at=lt.${now}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })
    if (!r?.ok) return
    const gone = await r.json()
    await removeVoiceFiles(gone.map((l) => l.voice_url))
    for (const l of gone) await removeImages('images', l.images, l.owner_key)
  } catch {}
}
