import { fail, secureServer, rateLimit, clientIp, sessionResponse } from '@/lib/server/session'
import { getProfile, upsertProfile } from '@/lib/server/profiles'
import { accountPayload } from '@/lib/server/accounts'
import { normalizeLogin, findCredential, verifyPassword, burnTime, noteFailure, noteSuccess } from '@/lib/server/password'

export const dynamic = 'force-dynamic'

// Телефон рақам ёки Email + парол билан кириш.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const b = await req.json().catch(() => ({}))
  const id = normalizeLogin(b.login)
  const password = String(b.password || '')
  if (!id || !password || password.length > 128) return fail('bad_credentials', 401)
  if (!(await rateLimit('login-ip:' + clientIp(req), 20, 10 * 60000))) return fail('too_many', 429)
  if (!(await rateLimit('login:' + id.login, 10, 15 * 60000))) return fail('too_many', 429)

  try {
    const cred = await findCredential(id.login)
    if (!cred) { await burnTime(password); return fail('bad_credentials', 401) }
    if (cred.locked_until && new Date(cred.locked_until).getTime() > Date.now()) return fail('locked', 429)
    if (!(await verifyPassword(password, cred.password_hash))) { await noteFailure(cred); return fail('bad_credentials', 401) }
    await noteSuccess(cred)
    let profile = await getProfile(cred.uid)
    if (profile?.blocked) return fail('blocked', 403)
    if (!profile) profile = await upsertProfile({ uid: cred.uid, provider: 'password' }).catch(() => null)
    return sessionResponse(accountPayload({ uid: cred.uid, provider: 'password', login: id.login }, profile))
  } catch {
    return fail('db_error', 502)
  }
}
