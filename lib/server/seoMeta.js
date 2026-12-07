import { SITE_NAME } from '@/lib/siteUrl'

export function pageMeta({ headline, description, path, image }) {
  return {
    title: `${headline} | ${SITE_NAME}`,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, locale: 'uz_UZ', url: path, title: headline, description, images: [{ url: image, alt: headline }] },
    twitter: { card: 'summary_large_image', title: headline, description, images: [image] },
  }
}

export const missingMeta = (title) => ({ title: `${title} | ${SITE_NAME}`, robots: { index: false } })
