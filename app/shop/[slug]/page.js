import StorefrontView from '@/components/StorefrontView'
import { getShopRow, shopSummary } from '@/lib/server/publicSeo'
import { pageMeta, missingMeta } from '@/lib/server/seoMeta'

export async function generateMetadata({ params }) {
  const { slug } = await params
  const shop = await getShopRow(slug)
  if (shop === undefined) return {}
  if (!shop) return missingMeta("Do'kon topilmadi")
  return pageMeta({ ...shopSummary(shop), path: '/shop/' + slug, image: '/og/shop/' + slug })
}

export default async function Page({ params }) {
  const { slug } = await params
  const shop = await getShopRow(slug)
  return <StorefrontView slug={slug} summary={shop ? shopSummary(shop) : null} />
}
