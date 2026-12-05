import StorefrontView from '@/components/StorefrontView'

export default async function Page({ params }) {
  const { slug } = await params
  return <StorefrontView slug={slug} />
}
