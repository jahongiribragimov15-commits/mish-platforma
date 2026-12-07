import { supaFetch, supaConfig } from '@/lib/telegramServer'
import { listingFilters } from '@/lib/server/query'
import { SITE_URL } from '@/lib/siteUrl'

export const dynamic = 'force-dynamic'

const BATCH = 1000

// Supabase бир сўровда 1000 тагача қатор беради — бўлиб-бўлиб оламиз.
async function all(path, maxBatches) {
  const rows = []
  for (let i = 0; i < maxBatches; i++) {
    const r = await supaFetch(`${path}&offset=${i * BATCH}&limit=${BATCH}`).catch(() => null)
    if (!r?.ok) break
    const part = await r.json()
    rows.push(...part)
    if (part.length < BATCH) break
  }
  return rows
}

export default async function sitemap() {
  const pages = [
    { url: SITE_URL + '/', changeFrequency: 'daily', priority: 1 },
    { url: SITE_URL + '/shops', changeFrequency: 'daily', priority: 0.8 },
    { url: SITE_URL + '/privacy', changeFrequency: 'yearly', priority: 0.3 },
    { url: SITE_URL + '/terms', changeFrequency: 'yearly', priority: 0.3 },
    { url: SITE_URL + '/delete-account', changeFrequency: 'yearly', priority: 0.2 },
  ]
  if (!supaConfig().ok) return pages
  const filters = listingFilters(new URLSearchParams()).join('&')
  const [shops, listings] = await Promise.all([
    all('/shops?select=slug,updated_at&hidden=eq.false&order=created_at.desc', 5),
    // Битта sitemap'да 50 000 тагача манзил бўлиши мумкин.
    all(`/listings?select=id,created_at&order=created_at.desc&${filters}`, 44),
  ])
  return [
    ...pages,
    ...shops.map((s) => ({ url: `${SITE_URL}/shop/${s.slug}`, lastModified: s.updated_at || undefined, priority: 0.7 })),
    ...listings.map((l) => ({ url: `${SITE_URL}/listing/${l.id}`, lastModified: l.created_at || undefined, priority: 0.6 })),
  ]
}
