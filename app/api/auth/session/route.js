import { getIdentityOrCookie, secureServer, sessionResponse } from '@/lib/server/session'
import { getProfile } from '@/lib/server/profiles'
import { accountPayload } from '@/lib/server/accounts'

export const dynamic = 'force-dynamic'

// Илова ҳар очилганда: HttpOnly cookie (ёки сарлавҳадаги сессия) текширилади ва яна 30 кунга узайтирилади.
// localStorage тозаланган бўлса ҳам фойдаланувчи аккаунтидан чиқиб кетмайди.
export async function GET(req) {
  const none = () => Response.json({ ok: false, error: 'none' }, { headers: { 'Cache-Control': 'no-store' } })
  if (!secureServer()) return none()
  const id = await getIdentityOrCookie(req)
  // Gmail (Supabase) сессиясини Supabase'нинг ўзи сақлайди.
  if (!id || id.provider === 'supabase') return none()
  const profile = await getProfile(id.uid).catch(() => null)
  if (profile?.blocked) return none()
  // Эски сессияда кириш вақти (at) йўқ — уни «янги кириш» деб ҳисобламаймиз.
  return sessionResponse(accountPayload({ ...id, at: id.at || 1 }, profile), { headers: { 'Cache-Control': 'no-store' } })
}
