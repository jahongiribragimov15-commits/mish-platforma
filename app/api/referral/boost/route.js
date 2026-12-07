import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, isId } from '@/lib/server/session'
import { boostListing } from '@/lib/server/referral'

export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('boost:' + identity.uid, 10, 60000))) return fail('too_many', 429)
  const { listingId } = await req.json().catch(() => ({}))
  if (!isId(listingId)) return fail('bad_input')

  const r = await supaFetch(`/listings?id=eq.${listingId}&select=*&limit=1`)
  const row = r?.ok ? (await r.json())[0] : null
  if (!row) return fail('not_found', 404)
  const mine = row.owner_key === identity.uid || (identity.authId && row.owner_auth_id === identity.authId)
  if (!mine) return fail('forbidden', 403)
  if (row.hidden || row.urgent || (row.expires_at && new Date(row.expires_at).getTime() < Date.now())) return fail('not_allowed')

  try {
    const result = await boostListing(identity, row)
    return result.ok ? Response.json({ ok: true, until: result.until }) : fail(result.reason, 409)
  } catch (e) {
    return fail(e?.message === 'v11_not_ready' ? 'v11_not_ready' : 'db_error', 502)
  }
}
