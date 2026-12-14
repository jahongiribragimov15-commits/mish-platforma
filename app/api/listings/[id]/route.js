import { supaFetch } from '@/lib/telegramServer'
import { verifyAdmin } from '@/lib/ownerServer'
import { getIdentity, fail, isId, secureServer, rateLimit } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { EXPIRE_DAYS } from '@/lib/fromRow'
import { removeVoiceFiles } from '@/lib/server/voice'
import { removeImages } from '@/lib/server/images'

// Эълонни ўчириш / узайтириш (эгаси) ва модерация (админ).
async function authorize(req, id) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  if (!isId(id)) return { error: fail('bad_input') }
  const identity = await getIdentity(req)
  const admin = await verifyAdmin(req, identity)
  if (!identity && !admin) return { error: fail('auth', 401) }
  const r = await supaFetch(`/listings?id=eq.${id}&select=*&limit=1`)
  const row = r?.ok ? (await r.json())[0] : null
  if (!row) return { error: fail('not_found', 404) }
  const mine = identity && (row.owner_key === identity.uid || (identity.authId && row.owner_auth_id === identity.authId))
  if (!mine && !admin) return { error: fail('forbidden', 403) }
  return { row, admin, identity }
}

export async function DELETE(req, { params }) {
  const { id } = await params
  const a = await authorize(req, id)
  if (a.error) return a.error
  const r = await supaFetch(`/listings?id=eq.${id}`, { method: 'DELETE' })
  if (!r?.ok) return fail('db_error', 502)
  await removeVoiceFiles([a.row.voice_url])
  await removeImages('images', a.row.images, a.row.owner_key)
  return Response.json({ ok: true })
}

export async function PATCH(req, { params }) {
  const { id } = await params
  const a = await authorize(req, id)
  if (a.error) return a.error
  const body = await req.json().catch(() => ({}))
  const patch = {}
  // Узайтириш ёки архивдан қайта фаоллаштириш: яна 90 кун. Шошилинч эълон узайтирилмайди (максимум 72 соат).
  // Дўкон товарининг узоқроқ муддати қисқармайди; archived ва «муддатсиз» қоидасини базадаги триггер қўяди.
  if (body.renew && !a.row.urgent) {
    if (!(await rateLimit('renew:' + (a.identity?.uid || 'admin'), 20, 60000))) return fail('too_many', 429)
    if (!a.admin && (await getProfile(a.identity.uid).catch(() => null))?.blocked) return fail('banned', 403)
    const until = Math.max(Date.now() + EXPIRE_DAYS * 86400000, Date.parse(a.row.expires_at) || 0)
    patch.expires_at = new Date(until).toISOString()
  }
  if (a.admin && typeof body.verified === 'boolean') patch.verified = body.verified
  if (a.admin && typeof body.hidden === 'boolean') patch.hidden = body.hidden
  if (!Object.keys(patch).length) return fail('nothing')
  const r = await supaFetch(`/listings?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
