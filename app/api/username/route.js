import { getIdentity, fail, secureServer, rateLimit, clip } from '@/lib/server/session'
import { normalizeUsername } from '@/lib/username'
import { usernameStatus, searchPeople } from '@/lib/server/usernames'

export const dynamic = 'force-dynamic'

// v17: ?check=<username>&for=user|shop → «Bo'sh» / «Band»;  ?q=<матн> → чатдаги қидирув.
// Иккаласи ҳам фақат кирган фойдаланувчи учун (номларни оммавий йиғиб олишнинг олдини олиш).
export async function GET(req) {
  if (!secureServer()) return fail('not_configured', 503)
  const me = await getIdentity(req)
  if (!me) return fail('auth', 401)
  if (!(await rateLimit('uname:' + me.uid, 90, 60000))) return fail('too_many', 429)
  const q = new URL(req.url).searchParams

  if (q.has('check')) {
    const name = normalizeUsername(clip(q.get('check'), 40))
    const status = await usernameStatus(name, me.uid, q.get('for') === 'shop' ? 'shop' : 'user')
    if (status === 'not_ready') return fail('username_not_ready', 503)
    if (status === 'error') return fail('db_error', 502)
    // «status» эмас: lib/api.js у номни HTTP коди билан алмаштиради.
    return Response.json({ ok: true, username: name, state: status })
  }

  const text = clip(q.get('q'), 40)
  if (text.replace(/^@+/, '').length < 2) return Response.json({ ok: true, results: [] })
  try {
    const { results, notReady } = await searchPeople(text, me.uid)
    return Response.json({ ok: true, results, ...(notReady ? { warn: 'username_not_ready' } : {}) })
  } catch {
    return fail('db_error', 502)
  }
}
