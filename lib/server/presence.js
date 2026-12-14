// v1.7: охирги фаоллик вақти. Илова очиқ турганда чат рўйхати сўрови билан бирга янгиланади (алоҳида сўров йўқ).
import { supaFetch } from '@/lib/telegramServer'

const EVERY_MS = 110000 // бир одам учун бундан тез-тез ёзилмайди
const ONLINE_MS = 180000
const last = new Map()
let pausedUntil = 0 // жадвал ҳали йўқ бўлса (supabase_v1_7.sql) — 10 дақиқа уринилмайди

export async function touchPresence(uid) {
  const now = Date.now()
  if (now < pausedUntil || now - (last.get(uid) || 0) < EVERY_MS) return
  if (last.size > 5000) last.clear()
  last.set(uid, now)
  const r = await supaFetch('/user_presence?on_conflict=uid', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ uid, seen_at: new Date(now).toISOString() }]),
  }).catch(() => null)
  if (!r?.ok) pausedUntil = now + 600000
}

// { online, at } ёки null. Вақт дақиқагача яхлитланади.
export async function readPresence(uid) {
  const r = await supaFetch(`/user_presence?uid=eq.${encodeURIComponent(uid)}&select=seen_at&limit=1`).catch(() => null)
  const row = r?.ok ? (await r.json().catch(() => []))[0] : null
  const at = Date.parse(row?.seen_at || '')
  if (!at) return null
  return { online: Date.now() - at < ONLINE_MS, at: Math.floor(at / 60000) * 60000 }
}
