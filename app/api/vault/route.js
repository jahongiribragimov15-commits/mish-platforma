import { getIdentity, fail, secureServer, rateLimit } from '@/lib/server/session'
import { PIN_RE, RESET_MINUTES, hashPin, pinMatches, readPin, writePin, vaultToken, loginAt } from '@/lib/server/vault'

export const dynamic = 'force-dynamic'

// v18: «Shaxsiy seyf» PIN-коди (ихтиёрий, 4 рақам).
//  GET                                   → { pin, ready }
//  POST { action: 'unlock', pin }        → { token, minutes }  — seyf ва яширин чатлар 15 дақиқа очиқ
//  POST { action: 'set', pin, current? } → янги PIN (аввалгиси бўлса — уни ҳам тўғри териш шарт)
//  POST { action: 'remove', current }    → PIN'ни ўчириш
//  POST { action: 'reset' }              → «PIN'ни унутдим»: фақат янги кирилгандан кейин 15 дақиқа ичида

async function guard(req) {
  if (!secureServer()) return { error: fail('not_configured', 503) }
  const me = await getIdentity(req)
  return me ? { me } : { error: fail('auth', 401) }
}

// Нотўғри терилган PIN'лар: 5 дақиқада 5 та, кунига 30 та.
async function canTry(uid) {
  return (await rateLimit('pin-try:' + uid, 5, 5 * 60000)) && (await rateLimit('pin-day:' + uid, 30, 86400000))
}

export async function GET(req) {
  const { me, error } = await guard(req)
  if (error) return error
  try {
    const { ready, hash } = await readPin(me.uid)
    return Response.json({ ok: true, ready, pin: !!hash })
  } catch {
    return fail('db_error', 502)
  }
}

export async function POST(req) {
  const { me, error } = await guard(req)
  if (error) return error
  if (!(await rateLimit('vault:' + me.uid, 40, 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))
  const action = String(b.action || '')
  const pin = String(b.pin ?? '')
  const current = String(b.current ?? '')

  let state
  try { state = await readPin(me.uid) } catch { return fail('db_error', 502) }
  if (!state.ready) return fail('vault_not_ready', 503)
  const { hash } = state

  // Аввалги PIN'ни текшириш (нотўғри уринишлар чекланган).
  const checkCurrent = async (value) => {
    if (!(await canTry(me.uid))) return fail('pin_locked', 429)
    if (!(await pinMatches(me.uid, value, hash))) return fail('pin_wrong', 403)
    return null
  }

  if (action === 'unlock') {
    if (!hash) return Response.json({ ok: true, open: true })
    const bad = await checkCurrent(pin)
    if (bad) return bad
    return Response.json({ ok: true, ...vaultToken(me.uid, hash) })
  }

  if (action === 'set') {
    if (!PIN_RE.test(pin)) return fail('pin_format')
    if (hash) {
      const bad = await checkCurrent(current)
      if (bad) return bad
    }
    const next = await hashPin(me.uid, pin)
    const w = await writePin(me.uid, next)
    if (!w.ok) return fail(w.error, w.error === 'vault_not_ready' ? 503 : 502)
    return Response.json({ ok: true, pin: true, ...vaultToken(me.uid, next) })
  }

  if (action === 'remove') {
    if (!hash) return Response.json({ ok: true, pin: false })
    const bad = await checkCurrent(current)
    if (bad) return bad
    const w = await writePin(me.uid, null)
    if (!w.ok) return fail(w.error, 502)
    return Response.json({ ok: true, pin: false })
  }

  if (action === 'reset') {
    if (!hash) return Response.json({ ok: true, pin: false })
    // Телефон бировнинг қўлига тушса, PIN'ни шунчаки ўчириб бўлмасин: аввал аккаунтга қайта кириш керак.
    if (Date.now() - loginAt(me) > RESET_MINUTES * 60000) return fail('pin_relogin', 403, { minutes: RESET_MINUTES })
    const w = await writePin(me.uid, null)
    if (!w.ok) return fail(w.error, 502)
    return Response.json({ ok: true, pin: false })
  }

  return fail('bad_input')
}
