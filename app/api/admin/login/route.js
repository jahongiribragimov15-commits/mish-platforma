import crypto from 'crypto'

// Паролни доимий вақтли таққослаш (timing attack'дан ҳимоя).
function safeEqual(a, b) {
  const ab = Buffer.from(String(a), 'utf8')
  const bb = Buffer.from(String(b), 'utf8')
  if (ab.length !== bb.length) return false
  return crypto.timingSafeEqual(ab, bb)
}

export async function POST(req) {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) {
    return Response.json({ ok: false, error: 'not_configured' }, { status: 500 })
  }

  let body
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
  }

  const pass = String(body?.password ?? '')
  if (!pass || !safeEqual(pass, expected)) {
    return Response.json({ ok: false, error: 'invalid' }, { status: 401 })
  }

  return Response.json({ ok: true })
}
