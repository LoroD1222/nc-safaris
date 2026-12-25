import { z } from 'zod'
import { framedPath, pathPattern } from './itinerary-fields.mjs'
export { apiVersion, framedPath, pathPattern } from './itinerary-fields.mjs'

const copy = max => z.string().trim().min(1).max(max)
const money = z.number().int().min(1).max(1000000)
const list = (item, max) => z.array(item).max(max).nullish().transform(value => value ?? [])
const localFile = z.string().regex(/^[a-f0-9]{16}(?:-v\d+)?\.(?:webp|jpe?g|png)$/)
const photo = z.object({
  localFile: localFile.nullish(),
  url: z.string().regex(/^https:\/\/cdn\.sanity\.io\/images\/[a-z0-9]+\/[a-zA-Z0-9_-]+\/[a-f0-9]+-\d+x\d+\.(?:webp|jpg|jpeg|png|avif)(?:\?[^,]*)?$/).nullish(),
  alt: copy(160),
}).refine(image => image.url || image.localFile, 'Add a Sanity image or keep the imported filename')
const photos = list(photo, 12)
const stay = z.object({ name: copy(90), detail: copy(180).nullish(), photos, example: z.boolean().nullish() })
const stop = z.object({ name: copy(85), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
const day = z.object({
  title: copy(100), body: copy(1600), meals: copy(120).nullish(), photos, stay: stay.nullish(),
  stops: list(stop, 8),
})
const rate = z.object({ high: money.nullish(), low: money.nullish() })
const charge = z.object({ label: copy(75), detail: copy(95) })
export const itinerary = z.object({
  path: z.string().max(120).refine(path => path === framedPath || pathPattern.test(path), 'Use a supported itinerary URL'),
  title: copy(82),
  duration: z.string().regex(/^(?:[1-9]|[1-5]\d)(?:–(?:[1-9]|[1-5]\d))?$/),
  description: copy(320),
  note: copy(900).nullish(),
  heroDescription: copy(320).nullish(),
  cover: photo,
  gallery: photos,
  routeIntro: copy(240).nullish(),
  routeStops: list(stop, 12),
  days: list(day, 45),
  pricing: z.object({
    startingPrice: money.nullish(),
    seasonal: z.boolean().nullish().transform(value => value ?? false),
    rates: list(rate, 20),
    included: list(copy(125), 14),
    extras: list(charge, 10),
  }),
  seoTitle: copy(75).nullish(),
  seoDescription: copy(160).nullish(),
  overviewTitle: copy(82).nullish(),
  overviewParagraphs: list(copy(750), 2),
  facts: z.object({
    nights: z.number().int().min(0).max(60).nullish(),
    kind: copy(65).nullish(), startFinish: copy(80).nullish(),
    bestTime: copy(80).nullish(), stay: copy(90).nullish(), children: copy(80).nullish(),
  }).nullish(),
})

export function itineraryId(path) {
  return 'itinerary.' + path.split('/').filter(Boolean).join('.')
}

export const photoFields = '{localFile, alt, "url": image.asset->url}'
export const itineraryFields = `{
  path, title, duration, description, note, heroDescription, cover${photoFields}, gallery[]${photoFields},
  routeIntro, routeStops[]{name, lat, lng},
  days[]{title, body, meals, photos[]${photoFields}, stops[]{name, lat, lng},
    "stay": select(defined(stay) => {
      "name": coalesce(stay.accommodation->name, stay.name),
      "detail": coalesce(stay.detail, stay.accommodation->detail),
      "photos": coalesce(stay.photos[]${photoFields}, stay.accommodation->photos[]${photoFields}),
      "example": stay.example
    })
  },
  pricing{startingPrice, seasonal, rates[]{high, low}, included, extras[]{label, detail}},
  seoTitle, seoDescription, overviewTitle, overviewParagraphs, facts{nights, kind, startFinish, bestTime, stay, children}
}`
