import { supaFetch, tg } from '@/lib/telegramServer'
import { getProfile } from './profiles'

export const NOTIFY_TEXT = '📩 Сизга MIŞ платформасида янги хабар келди! Жавоб бериш учун сайтимизга киринг: https://mish.uz'

export async function rows(path) {
  const r = await supaFetch(path)
  if (!r?.ok) throw new Error('db ' + r?.status)
  return r.json()
}

// Қабул қилувчининг Telegram ID'си бўлса, @mish_authbot орқали хабарнома.
export async function notifyTelegram(uid) {
  const p = await getProfile(uid)
  if (!p?.telegram_id) return false
  const r = await tg('sendMessage', { chat_id: p.telegram_id, text: NOTIFY_TEXT })
  return !!r?.ok
}
