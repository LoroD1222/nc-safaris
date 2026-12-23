const security = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'],
  ['Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'"],
].map(([key,value])=>({key,value}))
if (process.env.VERCEL_ENV === 'preview') security.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
export default {
  trailingSlash: true, devIndicators: false, poweredByHeader: false, experimental: {cpus:3},
  async headers() {
    return process.env.NODE_ENV === 'development' ? [] : [
      {source:'/:path*',headers:security},
      {source:'/media/:path*',headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]},
    ]
  },
}
