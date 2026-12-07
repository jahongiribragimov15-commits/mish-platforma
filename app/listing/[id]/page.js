import ListingView from '@/components/ListingView'
import { getListingRow, listingSummary } from '@/lib/server/publicSeo'
import { pageMeta, missingMeta } from '@/lib/server/seoMeta'

export async function generateMetadata({ params }) {
  const { id } = await params
  const row = await getListingRow(id)
  if (row === undefined) return {}
  if (!row) return missingMeta("E'lon topilmadi")
  const s = listingSummary(row)
  return pageMeta({ ...s, path: '/listing/' + id, image: '/og/listing/' + id })
}

export default async function Page({ params }) {
  const { id } = await params
  const row = await getListingRow(id)
  return <ListingView id={id} summary={row ? listingSummary(row) : null} />
}
