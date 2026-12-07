import { supaConfig, supaFetch } from '@/lib/telegramServer'
import { fail, rateLimit, sessionResponse } from '@/lib/server/session'
import {
  HANDOFF_TTL, MAX_CODE_TRIES, isToken, isScanned, quickCode,
  findSession, moveSession, removeSession, confirmSession, accountFor,
} from '@/lib/server/telegramLogin'

export const dynamic = 'force-dynamic'

const token = (req) => new URL(req.url).searchParams.get('token') || ''

// Асосий браузер ҳар 2 сонияда: ботда тасдиқландими?
export async function GET(req) {
  const t = token(req)
  if (!isToken(t)) return fail('bad_input')
  if (!supaConfig().ok) return fail('not_configured', 503)
  const { row, error } = await findSession(t)
  if (error) return fail('db_error', 502)
  if (row?.status === 'confirmed' && row.telegram_id) return sessionResponse(await accountFor(row))
  if (row && isScanned(row.status)) return Response.json({ ok: true, status: 'scanned' })
  return Response.json({ ok: true, status: row?.status === 'pending' ? 'pending' : 'none' })
}

// Браузер аккаунтга кирганини тасдиқлади — сессия ўчирилади (жавоб йўлда йўқолса, қайта сўраш мумкин).
export async function DELETE(req) {
  const t = token(req)
  if (!isToken(t)) return fail('bad_input')
  const { row } = await findSession(t)
  if (row?.status === 'confirmed') await removeSession(t)
  return Response.json({ ok: true })
}

// { token, code } — ботдан келган 6 хонали код;  { handoff } — Telegram ички браузерида давом этиш.
export async function POST(req) {
  if (!supaConfig().ok) return fail('not_configured', 503)
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  if (!(await rateLimit('tg-code:' + ip, 20, 10 * 60000))) return fail('too_many', 429)
  const b = await req.json().catch(() => ({}))

  if (b.handoff) {
    if (!isToken(b.handoff)) return fail('expired', 410)
    // Ўчириш билан бирга ўқилади — калит фақат бир марта ишлайди.
    const r = await supaFetch(`/login_sessions?code=eq.${b.handoff}&status=eq.handoff`, { method: 'DELETE', headers: { Prefer: 'return=representation' } })
    const row = r?.ok ? (await r.json())[0] : null
    const fresh = row && Date.now() - new Date(row.created_at).getTime() < HANDOFF_TTL
    return fresh ? sessionResponse(await accountFor(row)) : fail('expired', 410)
  }

  const code = String(b.code || '').replace(/\D/g, '')
  if (!isToken(b.token) || code.length !== 6) return fail('bad_code')
  const { row, error } = await findSession(b.token)
  if (error) return fail('db_error', 502)
  if (!row) return fail('expired', 410)
  if (!isScanned(row.status)) return fail('bad_code')
  const tries = Number(row.status.split(':')[1])
  if (tries >= MAX_CODE_TRIES) { await removeSession(b.token); return fail('expired', 410) }
  // Уриниш кодни солиштиришдан ОЛДИН саналади.
  const next = `scan:${tries + 1}`
  if (!(await moveSession(b.token, row.status, { status: next }))) return fail('bad_code')
  if (code !== quickCode(b.token, row.telegram_id)) return fail('bad_code')
  if (!(await confirmSession({ ...row, status: next }))) return fail('db_error', 502)
  return sessionResponse(await accountFor(row))
}
