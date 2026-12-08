// Расмий MIŞ историялари («official_stories», supabase_v16_1.sql). Муддати йўқ — фақат админ ўчиради.
import { supaFetch } from '@/lib/telegramServer'

export const pubOfficial = (s) => ({
  id: s.id,
  mediaUrl: s.media_url,
  mediaType: s.media_type,
  overlayUrl: s.overlay_url || '',
  caption: s.caption || '',
  price: '',
  trim: s.trim_start != null && s.trim_end != null ? [s.trim_start, s.trim_end] : null,
  duration: s.duration || 0,
  at: s.created_at,
})

// Энг янгиси биринчи. Жадвал ҳали яратилмаган бўлса null.
export async function listOfficial() {
  const r = await supaFetch('/official_stories?select=*&order=created_at.desc&limit=20').catch(() => null)
  return r?.ok ? (await r.json()).map(pubOfficial) : null
}
