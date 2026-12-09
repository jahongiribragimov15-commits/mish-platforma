// v17: mish.uz/u/<username> — @username ҳаволаси.
// Дўкон бўлса — дўкон саҳифаси; одам бўлса — бош саҳифада чат қидируви шу ном билан очилади.
import { redirect } from 'next/navigation'
import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { USERNAME_RE, normalizeUsername } from '@/lib/username'

export const dynamic = 'force-dynamic'

export const metadata = { robots: { index: false } }

export default async function Page({ params }) {
  const { username } = await params
  const name = normalizeUsername(decodeURIComponent(String(username || '')))
  if (!USERNAME_RE.test(name)) redirect('/')
  if (supaConfig().ok) {
    const r = await supaFetch(`/shops?username=eq.${encodeURIComponent(name)}&hidden=eq.false&select=slug&limit=1`).catch(() => null)
    const shop = r?.ok ? (await r.json().catch(() => []))[0] : null
    if (shop?.slug) redirect('/shop/' + shop.slug)
  }
  redirect('/?chat=' + encodeURIComponent('@' + name))
}
