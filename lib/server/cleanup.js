import { supaFetch } from '@/lib/telegramServer'
import { secureServer } from './session'
import { removeVoiceFiles } from './voice'
import { removeImages } from './images'

let last = 0

// Муддати ўтган шошилинч эълонларни ўчиради (дақиқада кўпи билан 1 марта).
export async function cleanupExpiredUrgent() {
  if (!secureServer() || Date.now() - last < 60000) return
  last = Date.now()
  const now = encodeURIComponent(new Date().toISOString())
  try {
    const r = await supaFetch(`/listings?urgent=eq.true&urgent_expires_at=lt.${now}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })
    if (!r?.ok) return
    const gone = await r.json()
    await removeVoiceFiles(gone.map((l) => l.voice_url))
    for (const l of gone) await removeImages('images', l.images, l.owner_key)
  } catch {}
}
