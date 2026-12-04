import crypto from 'crypto'
import { uidFor, isId } from '@/lib/server/session'
import { linkTelegramProfile, upsertProfile } from '@/lib/server/profiles'
import { supaFetch, supaConfig, tg, getUserPhoto, webhookSecret, siteOrigin } from '@/lib/telegramServer'

function safeEqual(a, b) {
  const A = Buffer.from(String(a || ''))
  const B = Buffer.from(String(b || ''))
  return A.length > 0 && A.length === B.length && crypto.timingSafeEqual(A, B)
}

// Ботда /start login_КОД босилганда ишга тушадиган webhook.
// Фойдаланувчи маълумотларини Supabase'га сақлайди ва сайтга қайтишни айтади.
export async function POST(req) {
  // Telegram юборадиган махфий калитни текширамиз.
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || ''
  if (!safeEqual(secret, webhookSecret())) {
    return Response.json({ ok: false, error: 'secret_notogri' }, { status: 401 })
  }

  const update = await req.json().catch(() => null)
  if (!update) return Response.json({ ok: false }, { status: 400 })

  const msg = update.message || update.edited_message
  if (!msg || !msg.chat) return Response.json({ ok: true })

  const chatId = msg.chat.id
  const from = msg.from || {}
  const text = String(msg.text || '').trim()

  if (!text.startsWith('/start')) return Response.json({ ok: true })

  // Хабарномани улаш: /start link_КОД
  if (text.startsWith('/start link_')) {
    const link = text.slice('/start link_'.length).trim()
    const r = isId(link) ? await supaFetch(`/login_sessions?code=eq.${link}&status=eq.link&select=*&limit=1`) : null
    const row = r?.ok ? (await r.json())[0] : null
    const fresh = row && Date.now() - new Date(row.created_at).getTime() < 30 * 60000
    const saved = fresh && row.uid ? await upsertProfile({ uid: row.uid, telegram_id: from.id }) : null
    if (saved) await supaFetch(`/login_sessions?code=eq.${link}`, { method: 'DELETE' })
    await tg('sendMessage', { chat_id: chatId, text: saved ? '✅ Билдиришномалар уланди. Янги хабарлар ҳақида шу ерга ёзамиз.' : 'Ҳавола эскирган. Сайтдаги профил созламаларидан қайта уланинг.' })
    return Response.json({ ok: true })
  }

  const code = text.startsWith('/start login_') ? text.slice('/start login_'.length).trim() : ''
  if (!code) {
    await tg('sendMessage', {
      chat_id: chatId,
      text: 'MIŞ га кириш учун сайтдаги «Telegram орқали кириш» тугмасини босинг.',
    })
    return Response.json({ ok: true })
  }

  const { ok } = supaConfig()
  if (!ok) {
    await tg('sendMessage', { chat_id: chatId, text: 'Хатолик: база уланмаган.' })
    return Response.json({ ok: true })
  }

  // Сессия мавжудлигини текширамиз.
  const r = await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(code)}&status=eq.pending&select=code&limit=1`)
  const rows = r ? await r.json().catch(() => []) : []
  if (!Array.isArray(rows) || !rows.length) {
    await tg('sendMessage', {
      chat_id: chatId,
      text: 'Кириш коди топилмади ёки муддати ўтган. Сайтда қайта уриниб кўринг.',
    })
    return Response.json({ ok: true })
  }

  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Telegram'
  const username = from.username || ''
  const photo = await getUserPhoto(from.id)

  // Профилни базага ёзамиз (фойдаланувчи ўзгартирган маълумот сақланиб қолади).
  await linkTelegramProfile(uidFor('tg', from.id), { telegramId: from.id, name, username, photo }).catch(() => {})

  // Сессияни «verified» қилиб, фойдаланувчи маълумотларини ёзамиз.
  await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      status: 'verified',
      telegram_id: from.id || null,
      name,
      username,
      photo_url: photo,
    }),
  })

  // Фойдаланувчини сайтга қайтариш ҳаволаси (браузерда ?tg_session=... орқали ўқилади).
  const origin = siteOrigin(req)
  const backUrl = origin ? `${origin}/?tg_session=${encodeURIComponent(code)}` : ''

  await tg('sendMessage', {
    chat_id: chatId,
    text: '✅ Муваффақиятли тасдиқланди! Энди браузерга (Safari / Chrome) қайтинг — саҳифа автоматик очилади.',
    ...(backUrl
      ? {
          reply_markup: {
            inline_keyboard: [[{ text: '🌐 MIŞ сайтига қайтиш', url: backUrl }]],
          },
        }
      : {}),
  })

  return Response.json({ ok: true })
}

export async function GET() {
  return Response.json({ ok: true, info: 'MIŞ Telegram webhook' })
}
