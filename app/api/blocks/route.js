import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId, clip } from '@/lib/server/session'
import { blockedBy } from '@/lib/server/blocks'

export const dynamic = 'force-dynamic'

async function me(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const id = await getIdentity(req)
  return id ? { id } : { error: fail('auth', 401) }
}

export async function GET(req) {
  const { id, error } = await me(req)
  if (error) return error
  const list = await blockedBy(id.uid)
  return Response.json({ ok: true, blocked: list.map((b) => ({ uid: b.blocked_uid, name: b.blocked_name || '', at: b.created_at })) })
}

// { uid, name } — шу заҳоти унинг эълонлари ва хабарлари яширилади.
export async function POST(req) {
  const { id, error } = await me(req)
  if (error) return error
  if (!(await rateLimit('block:' + id.uid, 30, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const list = (Array.isArray(b.items) ? b.items : [b]).slice(0, 50)
    .filter((x) => isId(x?.uid) && x.uid !== id.uid)
    .map((x) => ({ blocker_uid: id.uid, blocked_uid: x.uid, blocked_name: clip(x.name, 80) || null }))
  if (!list.length) return fail('bad_input')
  const r = await supaFetch('/user_blocks?on_conflict=blocker_uid,blocked_uid', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates' },
    body: JSON.stringify(list),
  })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}

export async function DELETE(req) {
  const { id, error } = await me(req)
  if (error) return error
  const uid = new URL(req.url).searchParams.get('uid')
  if (!isId(uid)) return fail('bad_input')
  const r = await supaFetch(`/user_blocks?blocker_uid=eq.${encodeURIComponent(id.uid)}&blocked_uid=eq.${encodeURIComponent(uid)}`, { method: 'DELETE' })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
