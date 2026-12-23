import pages from '../data/pages.json'
import { base } from './config'
export default function sitemap() {
  return pages.map((p) => ({ url: base + p.path + (p.path === '/' ? '' : '/') }))
}
export const dynamic = 'force-static'
