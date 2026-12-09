import crypto from 'crypto'
import { supaFetch } from '@/lib/telegramServer'
import { fail, secureServer, rateLimit, clip, clientIp, sessionResponse, uidFor } from '@/lib/server/session'
import { upsertProfile, getProfile } from '@/lib/server/profiles'
import { ownedByOthers } from '@/lib/server/socialVerify'
import { accountPayload } from '@/lib/server/accounts'
import { hasProfanity, normalizePhone } from '@/lib/validation'
import { normalizeLogin, passwordProblem, hashPassword, findCredential, passwordUid } from '@/lib/server/password'

export const dynamic = 'force-dynamic'

// Телефон рақам ёки Email + парол билан рўйхатдан ўтиш.
export async function POST(req) {
  if (!secureServer()) return fail('not_configured', 503)
  if (!(await rateLimit('reg:' + clientIp(req), 6, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const id = normalizeLogin(b.login)
  if (!id) return fail('bad_login')
  const problem = passwordProblem(b.password)
  if (problem) return fail(problem)
  const name = clip(b.name, 60).replace(/\s+/g, ' ')
  if (name.length < 2 || hasProfanity(name)) return fail('bad_name')
  if (b.agree !== true) return fail('agree')

  try {
    if (await findCredential(id.login)) return fail('exists', 409)
    // v18.2: бошқа одам Telegram орқали ✓ тасдиқлаган рақам билан янги аккаунт очиб бўлмайди.
    if (id.kind === 'phone' && (await ownedByOthers('', { phone: id.login })).phone) return fail('phone_owned', 409)
    // Сохта эгаллаган аккаунтдан логин олиб ташланган бўлса, янги эгаси эски профилни мерос олмасин.
    let uid = passwordUid(id.login)
    if (await getProfile(uid).catch(() => null)) uid = uidFor('pw', id.login + ':' + crypto.randomBytes(8).toString('hex'))
    const r = await supaFetch('/credentials', {
      method: 'POST',
      body: JSON.stringify({ login: id.login, kind: id.kind, uid, password_hash: await hashPassword(b.password), verified: false }),
    })
    if (r?.status === 409) return fail('exists', 409)
    if (!r?.ok) return fail('db_error', 502)
    const [first, ...rest] = name.split(' ')
    const profile = await upsertProfile({
      uid, provider: 'password', name, first_name: first, last_name: rest.join(' ') || null,
      ...(id.kind === 'phone' ? { phone: normalizePhone(id.login).value } : {}),
    }).catch(() => null)
    return sessionResponse(accountPayload({ uid, provider: 'password', login: id.login }, profile))
  } catch {
    return fail('db_error', 502)
  }
}
