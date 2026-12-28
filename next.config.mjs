import imageVersions from './data/image-versions.json' with { type: 'json' }
import imageWidths from './data/sizes.json' with { type: 'json' }

const security = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'],
  ['Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data: https://tile.openstreetmap.org https://cdn.sanity.io; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'"],
].map(([key,value])=>({key,value}))
if (process.env.VERCEL_ENV === 'preview') security.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
export default {
  trailingSlash: true, devIndicators: false, poweredByHeader: false, experimental: {cpus:3},
  // With Sanity connected, the catch-all route loads its design files at request time.
  outputFileTracingIncludes: {
    '/\\[\\[...slug\\]\\]': ['./data/[0-9]*-[0-9]*.json'],
  },
  async redirects() {
    const routeRedirects = Object.entries({
      '/about-us/':'/about/',
      '/payment-cancellation/':'/terms-and-conditions/',
      '/destinations/serengeti-national-park/':'/destinations/serengeti/',
      '/destinations/tarangire-national-park/':'/destinations/tarangire/',
      '/destinations/lake-manyara-national-park/':'/destinations/lake-manyara/',
      '/tanzania-safari-itineraries/4-day-northern-serengeti-river-crossing-safari/':'/safaris/northern-serengeti-river-crossing/',
      '/tours-safaris/':'/itineraries/',
      '/mt-kilimanjaro-trekking/':'/mt-kilimanjaro/',
      '/destination/':'/destinations/',
      '/media/serengeti-mobile-v1.mp4':'/media/serengeti-mobile-v3.mp4',
      '/media/serengeti-mobile-v2.mp4':'/media/serengeti-mobile-v3.mp4',
      '/sitemap_index.xml':'/sitemap.xml',
      '/wp-sitemap.xml':'/sitemap.xml',
    }).map(([source,destination])=>({source,destination,permanent:true}))
    const imageRedirects = Object.entries(imageVersions).flatMap(([previous, current]) => {
      const folders = imageWidths[current] ? ['', '480/', '800/'] : ['']
      return folders.map(folder => ({
        source: '/media/' + folder + previous,
        destination: '/media/' + folder + current,
        permanent: true,
      }))
    })
    return [...routeRedirects, ...imageRedirects]
  },
  async headers() {
    return process.env.NODE_ENV === 'development' ? [] : [
      {source:'/:path*',headers:security},
      {source:'/media/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
    ]
  },
}
