import { supaFetch, supaConfig } from '@/lib/telegramServer'

// Сайт ҳар 2 сонияда шу манзилдан кириш тасдиқланганини текшириб туради.
export async function GET(req) {
  const code = new URL(req.url).searchParams.get('code')
  if (!code) return Response.json({ ok: false, error: 'code_yoq' }, { status: 400 })

  const { ok } = supaConfig()
  if (!ok) return Response.json({ ok: false, error: 'supabase_yoq' }, { status: 500 })

  const r = await supaFetch(`/login_sessions?code=eq.${encodeURIComponent(code)}&select=*&limit=1`)
  const rows = r ? await r.json().catch(() => []) : []
  const row = Array.isArray(rows) ? rows[0] : null

  if (!row) return Response.json({ ok: true, status: 'none' })

  if (row.status === 'verified' || row.status === 'confirmed') {
    // Бир марталик сессия — ўқилгач ўчирамиз.
    supaFetch(`/login_sessions?code=eq.${encodeURIComponent(code)}`, { method: 'DELETE' }).catch(() => {})
    return Response.json({
      ok: true,
      status: 'confirmed',
      user: {
        name: row.name || '',
        username: row.username || '',
        photo: row.photo_url || '',
      },
    })
  }

  return Response.json({ ok: true, status: 'pending' })
}
