import { defineArrayMember, defineField, defineType } from 'sanity'
import { apiVersion, framedPath, pathPattern } from '../../sanity/itinerary-fields.mjs'

const stopFields = [
  defineField({ name: 'name', title: 'Stop name', type: 'string', validation: rule => rule.required().max(85) }),
  defineField({ name: 'lat', title: 'Latitude', type: 'number', validation: rule => rule.required().min(-90).max(90) }),
  defineField({ name: 'lng', title: 'Longitude', type: 'number', validation: rule => rule.required().min(-180).max(180) }),
]

const photo = defineType({
  name: 'itineraryPhoto', title: 'Itinerary photo', type: 'object',
  fields: [
    defineField({ name: 'image', title: 'Upload or select an image', type: 'image' }),
    defineField({ name: 'localFile', title: 'Imported site image', type: 'string', readOnly: true, hidden: ({ value }) => !value }),
    defineField({ name: 'alt', title: 'Image description', type: 'string', validation: rule => rule.required().max(160) }),
  ],
  validation: rule => rule.custom(value => value?.image || value?.localFile ? true : 'Select an image'),
  preview: { select: { title: 'alt', subtitle: 'localFile', media: 'image' } },
})

const accommodation = defineType({
  name: 'accommodation', title: 'Accommodation', type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: rule => rule.required().max(90) }),
    defineField({ name: 'detail', title: 'Short detail', type: 'string', validation: rule => rule.max(180) }),
    defineField({ name: 'photos', type: 'array', of: [defineArrayMember({ type: 'itineraryPhoto' })], validation: rule => rule.max(12) }),
  ],
  preview: { select: { title: 'name', subtitle: 'detail', media: 'photos.0.image' } },
})

const routeStop = defineType({
  name: 'itineraryStop', title: 'Map stop', type: 'object', fields: stopFields,
  preview: { select: { title: 'name' } },
})

const day = defineType({
  name: 'itineraryDay', title: 'Itinerary day', type: 'object',
  fields: [
    defineField({ name: 'title', type: 'string', validation: rule => rule.required().max(100) }),
    defineField({ name: 'body', title: 'Day plan', type: 'text', rows: 4, validation: rule => rule.required().max(1600) }),
    defineField({ name: 'meals', type: 'string', validation: rule => rule.max(120) }),
    defineField({ name: 'stops', title: 'Map stops in travel order', type: 'array', of: [defineArrayMember({ type: 'itineraryStop' })], validation: rule => rule.max(8) }),
    defineField({ name: 'photos', type: 'array', of: [defineArrayMember({ type: 'itineraryPhoto' })], validation: rule => rule.max(12) }),
    defineField({
      name: 'stay', title: 'Overnight stay', type: 'object',
      fields: [
        defineField({ name: 'accommodation', type: 'reference', to: [{ type: 'accommodation' }] }),
        defineField({ name: 'name', title: 'Name if there is no accommodation record', type: 'string', validation: rule => rule.max(90) }),
        defineField({ name: 'detail', title: 'Note for this night', type: 'string', validation: rule => rule.max(180) }),
        defineField({ name: 'example', title: 'Example stay', type: 'boolean' }),
        defineField({ name: 'photos', title: 'Photos for this night', description: 'Leave empty to use the accommodation photos.', type: 'array', of: [defineArrayMember({ type: 'itineraryPhoto' })], validation: rule => rule.max(12) }),
      ],
      validation: rule => rule.custom(value => !value || value.name || value.accommodation ? true : 'Choose an accommodation or enter a stay name'),
    }),
  ],
  preview: { select: { title: 'title', subtitle: 'meals', media: 'photos.0.image' } },
})

const pricing = defineType({
  name: 'itineraryPricing', title: 'Pricing in USD', type: 'object',
  fields: [
    defineField({ name: 'startingPrice', title: 'Advertised price per person (USD)', type: 'number', validation: rule => rule.integer().min(1).max(1000000) }),
    defineField({ name: 'seasonal', title: 'Use separate June–March and April–May rates', type: 'boolean', initialValue: false }),
    defineField({
      name: 'rates', title: 'Rates by group size', type: 'array',
      description: 'The first row is for one guest, the second for two guests, and so on. Blank prices display “On request”.',
      validation: rule => rule.max(20),
      of: [defineArrayMember({
        name: 'rate', type: 'object',
        fields: [
          defineField({ name: 'high', title: 'Price or June–March price', type: 'number', validation: rule => rule.integer().min(1).max(1000000) }),
          defineField({ name: 'low', title: 'April–May price', type: 'number', validation: rule => rule.integer().min(1).max(1000000) }),
        ],
        preview: { select: { high: 'high', low: 'low' }, prepare: ({ high, low }) => ({ title: high ? '$' + high : 'On request', subtitle: low ? 'Apr–May $' + low : undefined }) },
      })],
    }),
    defineField({ name: 'included', type: 'array', of: [defineArrayMember({ type: 'string', validation: rule => rule.required().max(125) })], validation: rule => rule.max(14) }),
    defineField({
      name: 'extras', title: 'Costs extra', type: 'array', validation: rule => rule.max(10),
      of: [defineArrayMember({ name: 'charge', type: 'object', fields: [
        defineField({ name: 'label', type: 'string', validation: rule => rule.required().max(75) }),
        defineField({ name: 'detail', type: 'string', validation: rule => rule.required().max(95) }),
      ] })],
    }),
  ],
})

const itinerary = defineType({
  name: 'itinerary', title: 'Itinerary', type: 'document',
  groups: [
    { name: 'overview', title: 'Overview', default: true },
    { name: 'dayPlan', title: 'Day by day' },
    { name: 'pricing', title: 'Price' },
    { name: 'seo', title: 'Search and sharing' },
  ],
  fields: [
    defineField({
      name: 'path', title: 'Public path', type: 'string', group: 'overview',
      description: 'Use /tanzania-safari-itineraries/your-trip, /mt-kilimanjaro/your-route, or /day-trips/your-trip. Keep published paths so old links continue to work.',
      validation: rule => rule.required().max(120).custom(async (value, { document, getClient }) => {
        if (!value) return true
        if (value !== framedPath && !pathPattern.test(value)) return 'Enter a supported itinerary path without a trailing slash.'
        const id = String(document?._id || '').replace(/^drafts\./, '')
        const client = getClient({ apiVersion }).withConfig({ perspective: 'raw' })
        const matches = await client.fetch<{ _id: string; path: string }[]>(
          '*[_type == "itinerary" && (_id == $id || path == $path)]{_id,path}', { id, path: value },
        )
        if (matches.some(record => record._id === id && record.path !== value)) return 'Keep the published path. URL changes require a redirect.'
        if (matches.some(record => ![id, 'drafts.' + id].includes(record._id))) return 'This URL belongs to another itinerary.'
        return true
      }),
    }),
    defineField({ name: 'title', type: 'string', group: 'overview', validation: rule => rule.required().max(82) }),
    defineField({ name: 'duration', title: 'Duration in days', description: 'Enter a number such as 4 or a range such as 6–8.', type: 'string', group: 'overview', validation: rule => rule.required().regex(/^(?:[1-9]|[1-5]\d)(?:–(?:[1-9]|[1-5]\d))?$/) }),
    defineField({ name: 'description', title: 'Overview summary', type: 'text', rows: 3, group: 'overview', validation: rule => rule.required().max(320) }),
    defineField({ name: 'note', title: 'Practical note or outline', type: 'text', rows: 4, group: 'overview', validation: rule => rule.max(900) }),
    defineField({ name: 'heroDescription', title: 'Hero introduction', type: 'text', rows: 3, group: 'overview', validation: rule => rule.max(320) }),
    defineField({ name: 'cover', title: 'Cover photo', type: 'itineraryPhoto', group: 'overview', validation: rule => rule.required() }),
    defineField({ name: 'gallery', title: 'Overview photos', type: 'array', group: 'overview', of: [defineArrayMember({ type: 'itineraryPhoto' })], validation: rule => rule.max(12) }),
    defineField({ name: 'overviewTitle', type: 'string', group: 'overview', validation: rule => rule.max(82) }),
    defineField({ name: 'facts', title: 'Trip facts', type: 'object', group: 'overview', fields: [
      defineField({ name: 'nights', type: 'number', validation: rule => rule.integer().min(0).max(60) }),
      defineField({ name: 'kind', title: 'Kind of trip', type: 'string', validation: rule => rule.max(65) }),
      defineField({ name: 'startFinish', title: 'Start and finish', type: 'string', validation: rule => rule.max(80) }),
      defineField({ name: 'bestTime', title: 'Best time', type: 'string', validation: rule => rule.max(80) }),
      defineField({ name: 'stay', title: 'Where you sleep', type: 'string', validation: rule => rule.max(90) }),
      defineField({ name: 'children', type: 'string', validation: rule => rule.max(80) }),
    ] }),
    defineField({ name: 'overviewParagraphs', title: 'Northern Serengeti overview paragraphs', type: 'array', group: 'overview',
      hidden: ({ document }) => document?.path !== framedPath,
      of: [defineArrayMember({ type: 'text', validation: rule => rule.required().max(750) })], validation: rule => rule.max(2) }),
    defineField({ name: 'routeIntro', title: 'Day-by-day introduction', type: 'string', group: 'dayPlan', validation: rule => rule.max(240) }),
    defineField({ name: 'routeStops', title: 'Map stops for a route outline', type: 'array', group: 'dayPlan', of: [defineArrayMember({ type: 'itineraryStop' })], validation: rule => rule.max(12) }),
    defineField({ name: 'days', title: 'Days in travel order', type: 'array', group: 'dayPlan', of: [defineArrayMember({ type: 'itineraryDay' })], validation: rule => rule.max(45) }),
    defineField({ name: 'pricing', type: 'itineraryPricing', group: 'pricing', initialValue: { seasonal: false }, validation: rule => rule.required() }),
    defineField({ name: 'seoTitle', title: 'Search title', type: 'string', group: 'seo', validation: rule => rule.max(75) }),
    defineField({ name: 'seoDescription', title: 'Search description', type: 'text', rows: 3, group: 'seo', validation: rule => rule.max(160) }),
  ],
  preview: { select: { title: 'title', subtitle: 'path', media: 'cover.image' } },
})

export const schemaTypes = [itinerary, accommodation, photo, routeStop, day, pricing]
