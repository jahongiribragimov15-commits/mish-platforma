import { getIdentity, fail, secureServer, rateLimit, clip, safeImage } from '@/lib/server/session'
import { getProfile, upsertProfileRaw, publicProfile } from '@/lib/server/profiles'
import { cleanSocial } from '@/lib/socials'
import { normalizeUsername } from '@/lib/username'
import { claimCheck, usernameConflict, notReadyText } from '@/lib/server/usernames'
import { ownedByOthers } from '@/lib/server/socialVerify'
import { nameHasProfanity } from '@/lib/validation'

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
  // Исм-фамилия браузердаги қоида билан сўзма-сўз текширилади (базага мурожаатдан олдин).
  if (nameHasProfanity(clip(b.firstName, 40) + ' ' + clip(b.lastName, 40))) return fail('profanity')
  // Ижтимоий тармоқлар: «@nik», ҳавола ёки рақам — тоза кўринишда сақланади.
  const social = {}
  for (const k of ['telegram', 'instagram', 'whatsapp']) {
    const v = cleanSocial(k, clip(b[k], 120))
    if (v === null) return fail('bad_social', 400, { field: k })
    social[k] = v || null
  }
  // Instagram ники катта-кичик ҳарфни фарқламайди: ✓ тасдиқ сақланиб қолиши учун доим кичик ҳарфда.
  if (social.instagram) social.instagram = social.instagram.toLowerCase()
  // v18.2: бошқа одам ✓ билан тасдиқлаган рақам ёки никни ёзиб бўлмайди (тасдиқланмаганлари ҳеч кимни блокламайди).
  const owned = await ownedByOthers(identity.uid, { phone: clip(b.phone, 20), whatsapp: social.whatsapp, telegram: social.telegram, instagram: social.instagram })
  const ownedField = ['phone', 'whatsapp', 'telegram', 'instagram'].find((k) => owned[k])
  if (ownedField) return fail('owned_' + ownedField, 409, { field: ownedField })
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
  // v17: @username — фақат юборилган бўлса ўзгаради (бўш сатр — ўчириш).
  let warn = ''
  if (b.username !== undefined) {
    const claim = await claimCheck(normalizeUsername(clip(b.username, 40)), identity.uid, 'user')
    if (claim.error) return fail(claim.error, claim.status)
    if (claim.skip) warn = 'username_not_ready'
    else row.username = claim.value
  }
  let { saved, text } = await upsertProfileRaw(row)
  // Шу орада бошқа одам олиб қўйган бўлса (базадаги ноёблик қоидаси).
  if (!saved && 'username' in row && usernameConflict(text)) return fail('username_taken', 409)
  if (!saved && 'username' in row && notReadyText(text)) {
    // Бўш username (ўзгармаган) учун огоҳлантириш керак эмас.
    if (row.username) warn = 'username_not_ready'
    delete row.username
    ;({ saved, text } = await upsertProfileRaw(row))
  }
  // supabase_v14.sql ҳали ишга туширилмаган бўлса — янги устунларсиз сақланади.
  if (!saved) {
    delete row.instagram
    delete row.whatsapp
    ;({ saved } = await upsertProfileRaw(row))
  }
  return saved ? Response.json({ ok: true, profile: publicProfile(saved), ...(warn ? { warn } : {}) }) : fail('db_error', 502)
}
