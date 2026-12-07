import App from '@/components/App'
import { SITE_URL } from '@/lib/siteUrl'

export const metadata = { alternates: { canonical: '/' } }

// Google «mish» деб қидирилганда ҳам MIŞ'ни таниши учун.
const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'MIŞ',
  alternateName: ['Mish', 'MISH', 'mish.uz', 'Миш'],
  url: SITE_URL,
}

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SCHEMA) }} />
      <App />
    </>
  )
}
