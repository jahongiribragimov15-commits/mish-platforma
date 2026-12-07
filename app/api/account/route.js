import { getIdentity, fail, secureServer, rateLimit, clearedCookie } from '@/lib/server/session'
import { deleteAccountData } from '@/lib/server/purge'

export const dynamic = 'force-dynamic'

// 🗑️ Аккаунт ва барча маълумотларни бутунлай ўчириш. { confirm: true }
export async function DELETE(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('delete-account:' + me.uid, 3, 3600000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  if (b.confirm !== true) return fail('confirm')
  try {
    await deleteAccountData(me)
  } catch (e) {
    console.error('delete account', e?.message)
    return fail('db_error', 502)
  }
  const res = Response.json({ ok: true })
  res.headers.append('Set-Cookie', clearedCookie())
  return res
}
