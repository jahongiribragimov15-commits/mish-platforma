// Сайтнинг асосий манзили (OpenGraph, sitemap, robots учун).
// mish.uz → www.mish.uz'га йўналтиради, шунинг учун www. Домен ўзгарса: NEXT_PUBLIC_SITE_URL.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.mish.uz').replace(/\/$/, '')
export const SITE_NAME = 'MIŞ (Mish)'
