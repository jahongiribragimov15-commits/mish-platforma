import { supaFetch } from '@/lib/telegramServer'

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
  if (await getProfile(uid)) return upsertProfile({ uid, telegram_id: telegramId })
  return upsertProfile({ uid, telegram_id: telegramId, provider: 'telegram', name, telegram: username || null, photo_url: photo || null })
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
  }
}
