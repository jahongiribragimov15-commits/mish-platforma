// Фойдаланувчини блоклаш (user_blocks): блокланганнинг эълонлари ва хабарлари блоклаганга кўринмайди.
import { supaFetch } from '@/lib/telegramServer'

export async function blockedBy(uid) {
  const r = await supaFetch(`/user_blocks?blocker_uid=eq.${encodeURIComponent(uid)}&select=blocked_uid,blocked_name,created_at&order=created_at.desc&limit=500`).catch(() => null)
  return r?.ok ? r.json() : []
}

// a ва b орасида блок борми (қайси томондан бўлса ҳам).
export async function isBlockedBetween(a, b) {
  const q = `or=(and(blocker_uid.eq.${a},blocked_uid.eq.${b}),and(blocker_uid.eq.${b},blocked_uid.eq.${a}))`
  const r = await supaFetch(`/user_blocks?${q}&select=blocker_uid&limit=2`).catch(() => null)
  if (!r?.ok) return { mine: false, theirs: false }
  const list = await r.json()
  return { mine: list.some((x) => x.blocker_uid === a), theirs: list.some((x) => x.blocker_uid === b) }
}
