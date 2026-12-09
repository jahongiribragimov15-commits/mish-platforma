import { getIdentity, fail, secureServer } from '@/lib/server/session'
import { isAdmin } from '@/lib/server/shops'
import { verifywayBalance, verifywayEnabled } from '@/lib/server/verifyway'

export const dynamic = 'force-dynamic'

// v19: VerifyWay ҳисобидаги қолдиқ баланс. Фақат админ; API калити браузерга чиқмайди.
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  if (!(await isAdmin(req, await getIdentity(req)))) return fail('forbidden', 403)
  if (!verifywayEnabled()) return Response.json({ ok: true, configured: false })
  const r = await verifywayBalance()
  if (!r.ok) return fail('vw_' + r.error, 502, { configured: true })
  return Response.json({ ok: true, configured: true, amount: r.amount, currency: r.currency })
}
