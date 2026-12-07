import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { referralCode, referralStats, claimReferral } from '@/lib/server/referral'

export const dynamic = 'force-dynamic'

const dbFail = (e) => fail(e?.message === 'v11_not_ready' ? 'v11_not_ready' : 'db_error', e?.message === 'v11_not_ready' ? 503 : 502)

// Менинг таклиф кодим ва мукофотларим.
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  try {
    const code = await referralCode(identity.uid)
    return Response.json({ ok: true, code, ...(await referralStats(identity.uid)) })
  } catch (e) {
    return dbFail(e)
  }
}

// Янги фойдаланувчи таклиф ҳаволаси орқали келганини қайд этади.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  // Мобил операторларда кўп одам битта IP'да — кунлик чеклов кенгроқ.
  if (!(await rateLimit('ref:' + identity.uid, 5, 60000)) || !(await rateLimit('ref-ip:' + ip, 20, 86400000))) return fail('too_many', 429)
  const body = await req.json().catch(() => ({}))
  try {
    const r = await claimReferral(identity, clip(body.code, 20).toLowerCase())
    return Response.json({ ok: true, counted: !!r.ok, reason: r.reason || '' })
  } catch (e) {
    return dbFail(e)
  }
}
