import { SITE_URL } from '@/lib/siteUrl'

export default function robots() {
  return {
    rules: [{
      userAgent: '*',
      // Google саҳифани чизиши учун эълон ва дўкон API'лари очиқ бўлиши керак.
      allow: ['/', '/api/listings', '/api/shops'],
      disallow: ['/api/', '/admin', '/telegram-done', '/offline'],
    }],
    sitemap: SITE_URL + '/sitemap.xml',
  }
}
