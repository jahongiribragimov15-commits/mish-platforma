/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Meta-тег'лар ҳар доим <head>'да берилади: Telegram боти JavaScript ишлатмайди.
  htmlLimitedBots: /.*/,
  async redirects() {
    // Аввал улашилган эски ҳаволалар ҳам ишласин.
    return [{ source: '/:type(work|employer|house|market|auto|build)/:id', destination: '/listing/:id', permanent: false }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/manifest.json',
        headers: [{ key: 'Content-Type', value: 'application/manifest+json' }],
      },
    ];
  },
};

export default nextConfig;
