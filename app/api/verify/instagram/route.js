import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { cleanSocial } from '@/lib/socials'
import { verifyReady, instagramCode, instagramBio, hasCode, claimInstagram } from '@/lib/server/socialVerify'

export const dynamic = 'force-dynamic'

// v18.2: Instagram никини тасдиқлаш. Фойдаланувчи био'сига MIS-XXXX кодини қўяди, сервер очиқ профилни текширади.
// Instagram серверга жавоб бермаса — сўров модераторга (админ панель) тушади ва қўлда тасдиқланади.
//   { action: 'code',  instagram } → { code }
//   { action: 'check', instagram } → { verified: true } | { pending: true }
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const b = await req.json().catch(() => ({}))
  const handle = cleanSocial('instagram', clip(b.instagram, 120))
  if (!handle) return fail('ig_bad', 400)
  const code = instagramCode(identity.uid, handle)
  if (b.action === 'code') return Response.json({ ok: true, instagram: handle, code })
  if (b.action !== 'check') return fail('bad_input')

  if (!(await rateLimit('ig-check:' + identity.uid, 6, 10 * 60000))) return fail('too_many', 429)
  if (!(await rateLimit('ig-check-all', 120, 60000))) return fail('too_many', 429)
  if (!(await verifyReady())) return fail('verify_not_ready', 503)

  const bio = await instagramBio(handle)
  if (bio.missing) return fail('ig_not_found', 404)
  if (bio.text !== undefined) {
    if (!hasCode(bio.text, code)) return fail('ig_code_missing', 409, { code })
    const r = await claimInstagram(identity.uid, handle)
    return r.ok ? Response.json({ ok: true, verified: true, instagram: handle }) : fail(r.error, r.error === 'verify_not_ready' ? 503 : 502)
  }

  // Instagram жавоб бермади: модератор кўриб чиқиши учун сўров сақланади (битта фойдаланувчи — битта сўров).
  const saved = await supaFetch('/instagram_claims?on_conflict=uid', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ uid: identity.uid, instagram: handle, code, created_at: new Date().toISOString() }]),
  }).catch(() => null)
  return saved?.ok ? Response.json({ ok: true, pending: true, code }) : fail('ig_unreachable', 502, { code })
}
