import { adminPassword, safeEqual, verifyOwner } from '@/lib/ownerServer'

// Админ панелга кириш: аккаунт эганики экани ҳам, парол ҳам серверда текширилади.
export async function POST(req) {
  let body
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  if (!(await verifyOwner({ accessToken: body?.accessToken, ownerProof: body?.ownerProof }))) {
    return Response.json({ ok: false, error: 'not_owner' }, { status: 403 })
  }

  // Телефон клавиатураси қўшиб юборадиган бўш жойлар ҳисобга олинмайди.
  const pass = String(body?.password ?? '').trim()
  if (!pass || !safeEqual(pass, adminPassword())) {
    return Response.json({ ok: false, error: 'invalid' }, { status: 401 })
  }

  return Response.json({ ok: true })
}
