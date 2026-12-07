import { getListingRow } from '@/lib/server/publicSeo'
import { ogImage } from '@/lib/server/ogImage'

export const dynamic = 'force-dynamic'

export async function GET(req, { params }) {
  const { id } = await params
  const row = await getListingRow(id)
  return ogImage(req, row?.images?.[0])
}
