import { supaFetch } from '@/lib/telegramServer'
import { getIdentity, fail, secureServer, rateLimit, uidFor } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { digitsOf } from '@/lib/server/socialVerify'
import {
  normalizeLogin, passwordProblem, hashPassword, verifyPassword, findCredential, credentialsOf, saveCredential,
} from '@/lib/server/password'

export const dynamic = 'force-dynamic'

async function me(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const id = await getIdentity(req)
  return id ? { id } : { error: fail('auth', 401) }
}

// Профилдаги «Кириш усуллари»: шу аккаунтга уланган телефон/Email логинлари.
export async function GET(req) {
  const { id, error } = await me(req)
  if (error) return error
  try {
    const list = await credentialsOf(id.uid)
    return Response.json({ ok: true, logins: list.map((c) => ({ login: c.login, kind: c.kind, verified: !!c.verified })) })
  } catch {
    return fail('db_error', 502)
  }
}

// Телефон/Email + парол қўшиш ёки паролни алмаштириш (Telegram, SMS, Gmail ёки парол аккаунти учун).
export async function POST(req) {
  const { id, error } = await me(req)
  if (error) return error
  if (!(await rateLimit('pw-set:' + id.uid, 8, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const norm = normalizeLogin(b.login)
  if (!norm) return fail('bad_login')
  const problem = passwordProblem(b.password)
  if (problem) return fail(problem)

  // Бу логин шу аккаунт эгасига тегишли экани бошқа йўл билан исботланганми (SMS код ёки Gmail).
  let proven = norm.kind === 'phone'
    ? id.uid === uidFor('ph', norm.login.replace(/\D/g, ''))
    : id.provider === 'supabase' && String(id.email || '').toLowerCase() === norm.login
  // v18.2: рақам шу аккаунтга Telegram бот орқали ✓ тасдиқланган бўлса — бу ҳам исбот.
  if (!proven && norm.kind === 'phone') {
    const p = await getProfile(id.uid).catch(() => null)
    proven = !!p?.phone_verified && digitsOf(p.phone) === digitsOf(norm.login)
  }

  try {
    const cur = await findCredential(norm.login)
    if (cur && cur.uid !== id.uid && !proven) return fail('exists', 409)
    // Парол билан кирган сессияда эски парол сўралади; Telegram/SMS/Gmail — кучли тасдиқ, эски парол шарт эмас.
    if (cur && cur.uid === id.uid && id.provider === 'password' && !(await verifyPassword(String(b.current || ''), cur.password_hash))) {
      return fail('bad_current', 403)
    }
    await saveCredential({ login: norm.login, kind: norm.kind, uid: id.uid, password_hash: await hashPassword(b.password), verified: proven })
    return Response.json({ ok: true, login: norm.login })
  } catch {
    return fail('db_error', 502)
  }
}

// ?login=... — шу аккаунтдан логинни узиш.
export async function DELETE(req) {
  const { id, error } = await me(req)
  if (error) return error
  const norm = normalizeLogin(new URL(req.url).searchParams.get('login'))
  if (!norm) return fail('bad_login')
  if (id.provider === 'password' && id.login === norm.login) return fail('in_use', 409)
  const r = await supaFetch(`/credentials?login=eq.${encodeURIComponent(norm.login)}&uid=eq.${encodeURIComponent(id.uid)}`, { method: 'DELETE' })
  return r?.ok ? Response.json({ ok: true }) : fail('db_error', 502)
}
