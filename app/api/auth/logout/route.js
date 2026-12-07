import { clearedCookie } from '@/lib/server/session'

export const dynamic = 'force-dynamic'

// Чиқиш: HttpOnly cookie фақат сервер томонидан ўчирилади.
export async function POST() {
  const res = Response.json({ ok: true })
  res.headers.append('Set-Cookie', clearedCookie())
  return res
}
