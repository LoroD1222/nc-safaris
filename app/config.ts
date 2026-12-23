const origin = new URL(process.env.SITE_URL || 'https://ncsafaris.com')
if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash || origin.hostname.endsWith('.vercel.app')) {
  throw new Error('SITE_URL must be the public HTTPS origin')
}
export const base = origin.origin
