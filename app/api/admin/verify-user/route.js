import { supaFetch } from '@/lib/telegramServer'
import { verifyOwner } from '@/lib/ownerServer'
import { getIdentity, fail, secureServer, clip } from '@/lib/server/session'

export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  const admin = await verifyOwner({ accessToken: identity?.token || '', ownerProof: req.headers.get('x-mish-owner') || '' })
  if (!admin) return fail('forbidden', 403)
  const body = await req.json().catch(() => ({}))
  const phone = clip(body.phone, 20)
  if (!phone) return fail('bad_input')
  const r = await supaFetch(`/profiles?phone=eq.${encodeURIComponent(phone)}`, { method: 'PATCH', body: JSON.stringify({ is_verified: !!body.verified }) })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
