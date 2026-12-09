import { supaFetch } from '@/lib/telegramServer'
import { claimTelegram, verifiedFlags } from './socialVerify'

export async function getProfile(uid) {
  const r = await supaFetch(`/profiles?uid=eq.${encodeURIComponent(uid)}&select=*&limit=1`)
  if (!r?.ok) return null
  return (await r.json())[0] || null
}

export async function upsertProfile(row) {
  return (await upsertProfileRaw(row)).saved
}

// v17: хато матни ҳам керак бўлганда (масалан, @username банд бўлса).
export async function upsertProfileRaw(row) {
  const r = await supaFetch('/profiles?on_conflict=uid', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify([row]),
  })
  if (!r?.ok) return { saved: null, text: r ? await r.text().catch(() => '') : '' }
  return { saved: (await r.json())[0] || null, text: '' }
}

// Telegram орқали кирганда: профил бўлмаса яратилади, бўлса фойдаланувчи ўзгартирган маълумот сақланади.
export async function linkTelegramProfile(uid, { telegramId, name, username, photo }) {
  const saved = (await getProfile(uid))
    ? await upsertProfile({ uid, telegram_id: telegramId })
    : await upsertProfile({ uid, telegram_id: telegramId, provider: 'telegram', name, telegram: username || null, photo_url: photo || null })
  // v18.2: Telegram'нинг ўзи берган ҳақиқий @username — ✓ билан, бошқа профиллардаги сохта нусхалар олиб ташланади.
  if (username) await claimTelegram(uid, username, telegramId).catch(() => null)
  return saved
}

export function publicProfile(p) {
  if (!p) return null
  return {
    firstName: p.first_name || '',
    lastName: p.last_name || '',
    phone: p.phone || '',
    telegram: p.telegram || '',
    instagram: p.instagram || '',
    whatsapp: p.whatsapp || '',
    region: p.region || '',
    district: p.district || '',
    photo: p.photo_url && !p.photo_url.includes('api.telegram.org') ? p.photo_url : '',
    telegramLinked: !!p.telegram_id,
    username: p.username || '',
    // v18.2: ✓ тасдиқланган қийматлар (телефон — Telegram бот, Telegram — бот/кириш, Instagram — био коди).
    verified: verifiedFlags(p),
  }
}
