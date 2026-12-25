import { libraryFor } from './library'
import { getTrips } from '../sanity/itineraries'
import pages from '../data/pages.json'
import { base } from './config'
export default async function sitemap() {
  return [...pages, ...libraryFor(await getTrips())].map((p) => ({ url: base + p.path + (p.path === '/' ? '' : '/') }))
}
export const dynamic = 'force-static'
