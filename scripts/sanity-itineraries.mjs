import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createClient } from '@sanity/client'
import { adventurePhotos, campPhotos, parkPhotos } from '../sanity/itinerary-assets.mjs'
import { apiVersion, framedPath, itinerary, itineraryId } from '../sanity/itinerary-model.mjs'
import { itineraryStops, routeFor } from '../app/itinerary-routes.ts'

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: '.work/sanity-itineraries' },
    'write-drafts': { type: 'boolean', default: false },
    project: { type: 'string' },
    dataset: { type: 'string' },
  },
})
const json = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'))
const trips = json('trips')
const descriptions = json('descriptions')
const media = json('recovered-media')
const originalImages = Object.fromEntries(Object.entries(json('image-versions')).map(([original, current]) => [current, original]))
const labels = { '4a80aa5170fad1fc-v2.webp': 'Lions beside a safari vehicle' }
const page = json('114-655')
const byId = id => flatten(page).find(node => node.id === id)
const flatten = node => [node, ...node.children.flatMap(flatten)]
const label = node => node.runs?.map(run => run.text).join('') ?? node.children.map(label).filter(Boolean).join(' ')
const files = new Set()
const photo = (localFile, text) => {
  assert(existsSync(new URL('../public/media/' + localFile, import.meta.url)), 'Missing image ' + localFile)
  files.add(localFile)
  const alt = text ?? (media.find(item => item.image === localFile)?.alt || descriptions[localFile] || descriptions[originalImages[localFile]] || labels[localFile])
  assert(alt, 'Missing image description for ' + localFile)
  return { _type: 'itineraryPhoto', localFile, alt }
}
const arrayKeys = objects => objects.map((value, index) => ({ _key: String(index + 1), ...value }))
const stops = list => list.map(({ name, point }) => ({ _type: 'itineraryStop', name, lat: point[0], lng: point[1] }))
const pricing = trip => {
  const extras = []
  if (trip.extras) {
    extras.push({ label: 'Single room supplement', detail: 'from $' + Math.min(...trip.extras.singleRoom) })
    extras.push({ label: 'Optional balloon flight', detail: 'from $' + trip.extras.balloon[0] })
  }
  const isSafari = trip.category === 'tanzania-safari-itineraries' && trip.rates
  if (isSafari) extras.push({ label: 'Tips and personal expenses', detail: 'not included' }, { label: 'Nights outside the itinerary', detail: 'not included' })
  const included = isSafari ? ['Driver-guide', 'Pop-up roof safari vehicle', 'Park entry'] : []
  if (trip.path.endsWith('3-day-serengeti-adventure')) included.push('Meals listed in the itinerary')
  if (trip.path.endsWith('1-day-trip-to-arusha-national-park')) included.push('Private transport', 'Park entry', 'Picnic')
  return {
    ...(trip.usd ? { startingPrice: trip.pricingDetails?.startingPrice ?? trip.usd } : {}),
    seasonal: trip.rates?.[0].length === 2,
    rates: arrayKeys((trip.rates ?? []).map(([high, low]) => ({ _type: 'rate', ...(high ? { high } : {}), ...(low ? { low } : {}) }))),
    included: trip.pricingDetails?.included ?? included,
    extras: arrayKeys((trip.pricingDetails?.extras ?? extras).map(item => ({ _type: 'charge', ...item }))),
  }
}
const rotate = (list, start) => list.map((_, index) => list[(start + index) % list.length])
const photos = names => arrayKeys(names.map(name => photo(name)))
const accommodationId = 'accommodation.sero-tented-camp'

function baselineDays(trip) {
  const route = routeFor(trip.path)
  const ordered = itineraryStops(trip.path)
  const adventure = trip.path.endsWith('3-day-serengeti-adventure')
  if (trip.path === framedPath) {
    const columns = byId('114:828').children.find(child => child.name === 'Columns')
    return columns.children.find(child => child.name === 'Days').children.map((day, index) => {
      const dayPhotos = flatten(day.children[0]).find(child => child.photos)?.photos ?? []
      const [title, body, meals] = flatten(day.children[1]).filter(child => child.runs).map(label)
      const accommodation = day.children.find(child => child.name === 'Accommodation')
      const stayNodes = accommodation ? flatten(accommodation) : []
      const stayPhotos = stayNodes.find(child => child.photos)?.photos
      const [, name, detail] = stayNodes.filter(child => child.runs).map(label)
      return {
        title, body, meals, photos: photos(dayPhotos), stops: arrayKeys(stops(ordered.days[index] ?? [])),
        ...(stayPhotos ? {
          stay: {
            accommodation: { _type: 'reference', _ref: accommodationId, _weak: true },
            name, detail, photos: photos(rotate(stayPhotos, index)),
          },
        } : {}),
      }
    })
  }
  return trip.days.map((day, index) => {
    const name = route.stops[route.dayStops[index]]?.name
    return {
      ...day,
      photos: photos(day.photos ?? (adventure ? adventurePhotos[index] : parkPhotos[name] ?? (index === 0 ? [trip.image] : []))),
      stops: arrayKeys(stops(ordered.days[index] ?? [])),
      ...(adventure ? { meals: ['Lunch and dinner', 'Breakfast, lunch and dinner', 'Breakfast and lunch'][index] } : {}),
      ...(adventure && index < 2 ? { stay: { name: 'Lodge or tented camp', example: true, photos: photos(rotate(campPhotos, index)) } } : {}),
    }
  })
}

const north = trips.find(trip => trip.path === framedPath)
const northPage = json('pages').find(page => page.path === framedPath)
const documents = [{
  _id: 'drafts.' + accommodationId,
  _type: 'accommodation',
  name: 'Sero Tented Camp',
  photos: baselineDays(north)[0].stay.photos,
}]
const unique = new Set()
for (const trip of trips) {
  const route = routeFor(trip.path)
  const adventure = trip.path.endsWith('3-day-serengeti-adventure')
  const framed = trip.path === framedPath
  const gallery = framed ? ['114:776', '114:777', '114:778'].map(id => photo(byId(id).file, byId(id).name.slice(8)))
    : adventure ? [
      photo('059e1563eef24407-v2.webp', 'Safari vehicle and cheetahs on the Serengeti plains'),
      photo('4a80aa5170fad1fc-v2.webp', 'Lions next to an NC Safaris vehicle'),
      photo('a05b64830bd5ce42-v2.webp', 'Lionesses on a road in the Serengeti'),
    ] : [...new Set([trip.image, ...route.stops.flatMap(stop => parkPhotos[stop.name]?.[0] ?? [])])].slice(0, 3).map(name => photo(name))
  const content = {
    path: trip.path, title: trip.title, duration: trip.duration, description: trip.description, note: trip.note,
    ...(trip.routeIntro ? { routeIntro: trip.routeIntro } : {}),
    cover: photo(trip.image), gallery: arrayKeys(gallery),
    routeStops: arrayKeys(stops(itineraryStops(trip.path).overview)),
    days: arrayKeys(baselineDays(trip).map(day => ({ _type: 'itineraryDay', ...day }))),
    pricing: pricing(trip),
    ...(adventure ? {
      heroDescription: trip.heroDescription,
      facts: { nights: 2, kind: 'Private safari', startFinish: 'Arusha', stay: 'Lodge or tented camp' },
    } : {}),
    ...(framed ? {
      seoTitle: northPage.title,
      ...(northPage.description.length <= 160 ? { seoDescription: northPage.description } : {}),
      heroDescription: label(byId('114:672')),
      overviewTitle: label(byId('114:718')),
      overviewParagraphs: ['114:719', '114:720'].map(id => label(byId(id))),
      routeIntro: label(byId('114:828').children.find(n => n.name === 'Heading').children[1]),
      facts: { nights: 3, kind: 'Private safari', startFinish: 'Arusha', bestTime: 'Mid-July to October', stay: 'Sero Tented Camp', children: 'All ages welcome' },
      pricing: {
        ...pricing(trip),
        included: ['114:950', '114:955', '114:960', '114:965', '114:970', '114:975'].map(id => label(byId(id))),
        extras: arrayKeys([980, 983, 986, 989].map(id => ({
          _type: 'charge', label: label(byId('114:' + id)), detail: label(byId('114:' + (id + 1))),
        }))),
      },
    } : {}),
  }
  assert(!unique.has(content.path), 'Duplicate itinerary URL ' + content.path)
  unique.add(content.path)
  itinerary.parse(content)
  documents.push({ _id: 'drafts.' + itineraryId(content.path), _type: 'itinerary', ...content })
}

mkdirSync(options.out, { recursive: true })
writeFileSync(options.out + '/drafts.ndjson', documents.map(doc => JSON.stringify(doc)).join('\n') + '\n')
const report = {
  draftItineraries: trips.length,
  detailed: trips.filter(trip => trip.days.length > 0).length,
  outlines: trips.filter(trip => !trip.days.length).map(trip => trip.path),
  draftAccommodations: 1,
  existingImages: files.size,
  targets: trips.map(({ path, source }) => ({ path, source })),
  wroteToSanity: false,
}
writeFileSync(options.out + '/report.json', JSON.stringify(report, null, 2) + '\n')
console.log(`Validated ${report.draftItineraries} itinerary drafts, 1 accommodation, and ${report.existingImages} existing images`)
console.log('Drafts and inventory saved in ' + options.out)

if (options['write-drafts']) {
  const { project, dataset } = options
  assert(project && dataset, 'Specify --project and --dataset explicitly')
  assert.equal(project, process.env.SANITY_PROJECT_ID, 'Project must match SANITY_PROJECT_ID')
  assert.equal(dataset, process.env.SANITY_DATASET, 'Dataset must match SANITY_DATASET')
  assert(process.env.SANITY_API_WRITE_TOKEN, 'Set SANITY_API_WRITE_TOKEN in the local shell')
  const client = createClient({ projectId: project, dataset, apiVersion, perspective: 'raw', useCdn: false, token: process.env.SANITY_API_WRITE_TOKEN })
  const ids = documents.flatMap(doc => [doc._id, doc._id.replace(/^drafts\./, '')])
  const existing = await client.fetch('*[_id in $ids || (_type == "itinerary" && path in $paths)]{_id,path}', { ids, paths: [...unique] })
  const pending = documents.filter(doc => !existing.some(item =>
    item._id === doc._id || item._id === doc._id.replace(/^drafts\./, '') || (doc.path && item.path === doc.path)))
  if (pending.length) {
    const transaction = client.transaction()
    for (const doc of pending) transaction.createIfNotExists(doc)
    await transaction.commit({ visibility: 'sync' })
  }
  const checked = await client.fetch('*[_id in $ids]._id', { ids: pending.map(doc => doc._id) })
  assert.equal(checked.length, pending.length, 'Could not verify all imported drafts')
  writeFileSync(options.out + '/report.json', JSON.stringify({
    ...report, project, dataset, wroteToSanity: true, verifiedDraftIds: checked, skipped: documents.length - pending.length,
  }, null, 2) + '\n')
  console.log(`Verified ${checked.length} new drafts and preserved ${documents.length - pending.length} existing records`)
}
