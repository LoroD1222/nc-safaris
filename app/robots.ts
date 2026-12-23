import { base } from './config'
export default function robots() {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: base + '/sitemap.xml' }
}
export const dynamic = 'force-static'
