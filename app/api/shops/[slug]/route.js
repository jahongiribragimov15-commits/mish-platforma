import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer } from '@/lib/server/session'
import { publicShop, findShop, dbError, isAdmin } from '@/lib/server/shops'
import { SLUG_RE } from '@/lib/shops'

export const dynamic = 'force-dynamic'

export async function GET(req, { params }) {
  const { slug } = await params
  if (!supaConfig().ok) return fail('not_configured', 503)
  if (!SLUG_RE.test(slug)) return fail('not_found', 404)
  const r = await findShop('slug=eq.' + slug)
  if (r.error) return r.error
  if (!r.shop) return fail('not_found', 404)
  // Яширилган дўконни фақат эгаси ва админ кўради.
  if (r.shop.hidden) {
    const identity = await getIdentity(req)
    if (identity?.uid !== r.shop.owner_key && !(await isAdmin(req, identity))) return fail('not_found', 404)
  }
  return Response.json({ ok: true, shop: publicShop(r.shop) })
}

// «✓ Тасдиқланган дўкон» белгиси ва яшириш — фақат админ.
export async function PATCH(req, { params }) {
  const { slug } = await params
  if (!secureServer()) return fail('not_configured', 503)
  if (!(await isAdmin(req, await getIdentity(req)))) return fail('forbidden', 403)
  if (!SLUG_RE.test(slug)) return fail('bad_input')
  const b = await req.json().catch(() => ({}))
  const patch = {}
  if (typeof b.verified === 'boolean') patch.verified = b.verified
  if (typeof b.hidden === 'boolean') patch.hidden = b.hidden
  if (!Object.keys(patch).length) return fail('nothing')
  const res = await supaFetch('/shops?slug=eq.' + slug, { method: 'PATCH', body: JSON.stringify(patch) })
  return res?.ok ? Response.json({ ok: true }) : dbError(res)
}
