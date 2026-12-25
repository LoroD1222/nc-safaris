import 'server-only'
import { createClient } from '@sanity/client'
import { cache } from 'react'
import type { z } from 'zod'
import bundled from '../data/trips.json'
import { apiVersion, framedPath, itinerary, itineraryFields } from './itinerary-model.mjs'

export type EditorialItinerary = z.infer<typeof itinerary>
export type Trip = {
  path: string
  source: string
  coverage: string
  category: string
  title: string
  duration: string
  usd: number | null
  image: string
  description: string
  note: string
  days: { title: string; body: string }[]
  rates?: (number | null)[][]
  extras?: { singleRoom: number[]; balloon: number[] }
  heroDescription?: string
  routeIntro?: string
  cms?: EditorialItinerary
}
export const bundledTrips: Trip[] = bundled
export type TripPhoto = EditorialItinerary['cover']

function projectConfig() {
  const projectId = process.env.SANITY_PROJECT_ID
  const dataset = process.env.SANITY_DATASET
  if (!projectId || !/^[a-z0-9]+$/.test(projectId) || !dataset || !/^[a-z0-9_-]+$/.test(dataset)) return null
  return { projectId, dataset, apiVersion, useCdn: false }
}

export const hasSanity = Boolean(projectConfig())

export function photoSource(photo: TripPhoto) {
  return photo.url ? photo.url + (photo.url.includes('?') ? '&' : '?') + 'w=1600&fit=max&auto=format' : '/media/' + photo.localFile
}

function mergeItinerary(cms: EditorialItinerary, base?: Trip): Trip {
  const { path, title, duration, description, days, pricing } = cms
  return {
    ...base,
    path, title, duration, description, days,
    source: base?.source || '',
    coverage: days.length ? 'detail' : 'listing',
    category: path === framedPath ? 'tanzania-safari-itineraries' : path.split('/')[1],
    note: cms.note ?? '',
    routeIntro: cms.routeIntro ?? base?.routeIntro,
    image: cms.cover.localFile || base?.image || '',
    usd: pricing.startingPrice ?? null,
    rates: pricing.rates.length ? pricing.rates.map(row => pricing.seasonal ? [row.high ?? null, row.low ?? null] : [row.high ?? null]) : undefined,
    cms,
  }
}

const query = `*[_type == "itinerary" && defined(path)] | order(path asc, _updatedAt desc)${itineraryFields}`

export const getTrips = cache(async (previewPath?: string): Promise<Trip[]> => {
  const config = projectConfig()
  if (!config) return bundledTrips

  try {
    const client = createClient({
      ...config,
      perspective: 'published',
      token: process.env.SANITY_API_READ_TOKEN,
    })
    const incoming = await client.fetch<unknown[]>(query, {}, { next: { revalidate: 300, tags: ['itineraries'] }, signal: AbortSignal.timeout(5000) })
    if (previewPath && process.env.SANITY_API_PREVIEW_TOKEN) {
      const draft = await client.withConfig({ perspective: 'drafts', token: process.env.SANITY_API_PREVIEW_TOKEN })
        .fetch<unknown | null>(`*[_type == "itinerary" && path == $path][0]${itineraryFields}`, { path: previewPath },
          { cache: 'no-store', signal: AbortSignal.timeout(5000) })
        .catch(() => null)
      if (draft) incoming.unshift(draft)
    }
    const trips = new Map(bundledTrips.map(trip => [trip.path, trip]))
    const seen = new Set<string>()
    for (const item of incoming) {
      const parsed = itinerary.safeParse(item)
      if (!parsed.success) continue
      const cms = parsed.data
      if (seen.has(cms.path)) continue
      if ([cms.cover, ...cms.gallery, ...cms.days.flatMap(day => [...day.photos, ...(day.stay?.photos ?? [])])]
        .some(photo => photo.url && !photo.url.startsWith(`https://cdn.sanity.io/images/${config.projectId}/${config.dataset}/`))) continue
      seen.add(cms.path)
      trips.set(cms.path, mergeItinerary(cms, trips.get(cms.path)))
    }
    return [...trips.values()]
  } catch {
    console.warn('Sanity itineraries could not load. Using the bundled itinerary catalogue.')
    return bundledTrips
  }
})

export function previewClient() {
  const config = projectConfig()
  const token = process.env.SANITY_API_PREVIEW_TOKEN
  return config && token ? createClient({ ...config, token }) : null
}
