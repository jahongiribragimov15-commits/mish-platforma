import { adminPassword, safeEqual, verifyOwner, issueAdminToken } from '@/lib/ownerServer'
import { rateLimit } from '@/lib/server/session'

// Админ панелга кириш: аккаунт эганики экани ҳам, парол ҳам серверда текширилади.
export async function POST(req) {
  // Паролни танлаб топишга қарши.
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  if (!(await rateLimit('admin:' + ip, 8, 10 * 60000))) return Response.json({ ok: false, error: 'too_many' }, { status: 429 })

  let body
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  if (!(await verifyOwner({ accessToken: body?.accessToken, ownerProof: body?.ownerProof }))) {
    return Response.json({ ok: false, error: 'not_owner' }, { status: 403 })
  }

  if (!adminPassword()) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })

  // Телефон клавиатураси қўшиб юборадиган бўш жойлар ҳисобга олинмайди.
  const pass = String(body?.password ?? '').trim()
  if (!pass || !safeEqual(pass, adminPassword())) {
    return Response.json({ ok: false, error: 'invalid' }, { status: 401 })
  }

  // Сервер имзолаган админ сессияси — ҳар бир админ амалида x-mish-admin сарлавҳасида юборилади.
  const adminToken = issueAdminToken()
  if (!adminToken) return Response.json({ ok: false, error: 'not_configured' }, { status: 503 })
  return Response.json({ ok: true, adminToken })
}
