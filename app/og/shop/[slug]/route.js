import { getShopRow } from '@/lib/server/publicSeo'
import { ogImage } from '@/lib/server/ogImage'

export const dynamic = 'force-dynamic'

export async function GET(req, { params }) {
  const { slug } = await params
  const shop = await getShopRow(slug)
  return ogImage(req, shop?.banner || shop?.logo)
}
