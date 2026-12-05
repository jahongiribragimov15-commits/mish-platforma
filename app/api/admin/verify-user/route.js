import { supaFetch } from '@/lib/telegramServer'
import { verifyOwner } from '@/lib/ownerServer'
import { getIdentity, fail, secureServer, clip } from '@/lib/server/session'

// Рўйхатдан ўтган фойдаланувчилар — 12 тадан.
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!(await verifyOwner({ accessToken: identity?.token || '', ownerProof: req.headers.get('x-mish-owner') || '' }))) return fail('forbidden', 403)
  const page = Math.min(1000, Math.max(1, Math.round(Number(new URL(req.url).searchParams.get('page')) || 1)))
  const r = await supaFetch(`/profiles?select=uid,name,phone,provider,is_verified&offset=${(page - 1) * 12}&limit=13`)
  if (!r?.ok) return fail('db_error', 502)
  const rows = await r.json()
  return Response.json({ ok: true, hasMore: rows.length > 12, users: rows.slice(0, 12) })
}

export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  const admin = await verifyOwner({ accessToken: identity?.token || '', ownerProof: req.headers.get('x-mish-owner') || '' })
  if (!admin) return fail('forbidden', 403)
  const body = await req.json().catch(() => ({}))
  const phone = clip(body.phone, 20)
  if (!phone) return fail('bad_input')
  const patch = {}
  if (typeof body.verified === 'boolean') patch.verified = body.verified
  if (typeof body.hidden === 'boolean') patch.hidden = body.hidden
  if (!Object.keys(patch).length) return fail('nothing')
  if ('verified' in patch) await supaFetch(`/profiles?phone=eq.${encodeURIComponent(phone)}`, { method: 'PATCH', body: JSON.stringify({ is_verified: patch.verified }) })
  const r = await supaFetch(`/listings?phone=eq.${encodeURIComponent(phone)}`, { method: 'PATCH', body: JSON.stringify(patch) })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
