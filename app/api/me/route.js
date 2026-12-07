import { getIdentity, fail, secureServer, rateLimit, clip, safeImage } from '@/lib/server/session'
import { getProfile, upsertProfile, publicProfile } from '@/lib/server/profiles'
import { cleanSocial } from '@/lib/socials'

export const dynamic = 'force-dynamic'

export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  const p = await getProfile(identity.uid)
  return Response.json({ ok: true, uid: identity.uid, profile: publicProfile(p) })
}

export async function PUT(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const identity = await getIdentity(req)
  if (!identity) return fail('auth', 401)
  if (!(await rateLimit('me:' + identity.uid, 20, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => null)
  if (!b) return fail('bad_input')
  // Ижтимоий тармоқлар: «@nik», ҳавола ёки рақам — тоза кўринишда сақланади.
  const social = {}
  for (const k of ['telegram', 'instagram', 'whatsapp']) {
    const v = cleanSocial(k, clip(b[k], 120))
    if (v === null) return fail('bad_social', 400, { field: k })
    social[k] = v || null
  }
  const first = clip(b.firstName, 40)
  const last = clip(b.lastName, 40)
  const row = {
    uid: identity.uid,
    auth_id: identity.authId || null,
    first_name: first,
    last_name: last,
    name: [first, last].filter(Boolean).join(' '),
    phone: clip(b.phone, 20) || null,
    telegram: social.telegram,
    instagram: social.instagram,
    whatsapp: social.whatsapp,
    region: clip(b.region, 60) || null,
    district: clip(b.district, 60) || null,
    photo_url: safeImage(b.photo, 200000) || null,
  }
  if (identity.tgId) row.telegram_id = identity.tgId
  let saved = await upsertProfile(row)
  // supabase_v14.sql ҳали ишга туширилмаган бўлса — янги устунларсиз сақланади.
  if (!saved) {
    delete row.instagram
    delete row.whatsapp
    saved = await upsertProfile(row)
  }
  return saved ? Response.json({ ok: true, profile: publicProfile(saved) }) : fail('db_error', 502)
}
