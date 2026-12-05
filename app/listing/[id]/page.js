import ListingView from '@/components/ListingView'

export default async function Page({ params }) {
  const { id } = await params
  return <ListingView id={id} />
}
