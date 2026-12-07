import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { getProfile, upsertProfile } from '@/lib/server/profiles'
import { alertRows, cleanSearch, MAX_ALERTS } from '@/lib/server/alerts'

export const dynamic = 'force-dynamic'

const enc = encodeURIComponent
const dbFail = (e) => fail(e?.message === 'v11_not_ready' ? 'v11_not_ready' : 'db_error', e?.message === 'v11_not_ready' ? 503 : 502)

async function who(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const identity = await getIdentity(req)
  return identity ? { identity } : { error: fail('auth', 401) }
}

export async function GET(req) {
  const { identity, error } = await who(req)
  if (error) return error
  try {
    const alerts = await alertRows(`/saved_searches?uid=eq.${enc(identity.uid)}&select=id,label&order=created_at.desc&limit=${MAX_ALERTS}`)
    return Response.json({ ok: true, alerts })
  } catch (e) {
    return dbFail(e)
  }
}

export async function POST(req) {
  const { identity, error } = await who(req)
  if (error) return error
  if (!(await rateLimit('alert-add:' + identity.uid, 10, 60000))) return fail('too_many', 429)
  const body = await req.json().catch(() => ({}))
  const search = cleanSearch(body.params, body.lang)
  if (!search) return fail('bad_input')

  try {
    const mine = await alertRows(`/saved_searches?uid=eq.${enc(identity.uid)}&select=params_key&limit=${MAX_ALERTS + 1}`)
    if (!mine.some((m) => m.params_key === search.params_key) && mine.length >= MAX_ALERTS) return fail('alert_limit', 409)
    await alertRows('/saved_searches?on_conflict=uid,params_key', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ uid: identity.uid, ...search }]),
    })
    let profile = await getProfile(identity.uid)
    // Telegram орқали кирган бўлса, хабар манзили маълум.
    if (identity.tgId && !profile?.telegram_id) profile = await upsertProfile({ uid: identity.uid, telegram_id: identity.tgId })
    return Response.json({ ok: true, telegramLinked: !!profile?.telegram_id })
  } catch (e) {
    return dbFail(e)
  }
}

export async function DELETE(req) {
  const { identity, error } = await who(req)
  if (error) return error
  const id = new URL(req.url).searchParams.get('id') || ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail('bad_input')
  try {
    await alertRows(`/saved_searches?id=eq.${id}&uid=eq.${enc(identity.uid)}`, { method: 'DELETE' })
    return Response.json({ ok: true })
  } catch (e) {
    return dbFail(e)
  }
}
