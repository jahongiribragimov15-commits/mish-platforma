import crypto from 'crypto'

// Telegram Login Widget дан келган маълумотнинг HMAC-SHA256 имзосини текширади.
// Расмий алгоритм: secret = SHA256(bot_token), hash = HMAC_SHA256(data_check_string, secret)
export async function POST(req) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) {
    return Response.json({ ok: false, error: 'TELEGRAM_BOT_TOKEN sozlanmagan' }, { status: 500 })
  }

  let data
  try {
    data = await req.json()
  } catch {
    return Response.json({ ok: false, error: 'invalid json' }, { status: 400 })
  }

  const { hash, ...fields } = data || {}
  if (!hash) {
    return Response.json({ ok: false, error: 'hash yo\'q' }, { status: 400 })
  }

  // data_check_string: hash дан ташқари барча майдонларни калит бўйича саралаб,
  // "key=value" кўринишида \n билан бирлаштирамиз.
  const checkString = Object.keys(fields)
    .filter((k) => fields[k] !== undefined && fields[k] !== null)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join('\n')

  const secretKey = crypto.createHash('sha256').update(token).digest()
  const hmac = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex')

  // Имзони вақтга чидамли таққослаш
  const a = Buffer.from(hmac, 'hex')
  const b = Buffer.from(String(hash), 'hex')
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b)

  if (!valid) {
    return Response.json({ ok: false, error: 'imzo noto\'g\'ri' }, { status: 401 })
  }

  // auth_date 1 кундан ошмаган бўлиши керак (эски имзоларни рад этиш)
  const authDate = Number(fields.auth_date || 0)
  if (authDate && Date.now() / 1000 - authDate > 86400) {
    return Response.json({ ok: false, error: 'imzo muddati o\'tgan' }, { status: 401 })
  }

  const name = [fields.first_name, fields.last_name].filter(Boolean).join(' ') || fields.username || 'Telegram'
  const username = fields.username || ''
  const photo = fields.photo_url || ''

  // Тасдиқланган Telegram фойдаланувчисини Supabase базасига ёзамиз.
  const supaUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
  const supaKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (supaUrl && supaKey) {
    const headers = { apikey: supaKey, Authorization: 'Bearer ' + supaKey }
    try {
      // Такрор ёзилмаслиги учун аввал мавжудлигини текширамиз.
      let exists = false
      if (username) {
        const r = await fetch(
          `${supaUrl}/rest/v1/profiles?telegram=eq.${encodeURIComponent(username)}&select=id&limit=1`,
          { headers }
        )
        const arr = await r.json().catch(() => [])
        exists = Array.isArray(arr) && arr.length > 0
      }
      if (!exists) {
        await fetch(`${supaUrl}/rest/v1/profiles`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ name, telegram: username, photo_url: photo, provider: 'telegram' }),
        })
      }
    } catch {}
  }

  return Response.json({
    ok: true,
    user: { id: fields.id, name, username, photo },
  })
}
