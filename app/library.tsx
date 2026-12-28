import type { ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { AdventureItinerary } from './adventure-route-map'
import { routeFor } from './itinerary-routes'
import { planningLabel } from './planning-cta'
import { BookingTerms, PrivacyPolicy, bookingTerms, privacyPolicy } from './policies'
import { whatsappUrl } from './whatsapp-widget'
import { adventurePhotos, campPhotos, parkPhotos } from '../sanity/itinerary-assets.mjs'
import { bundledTrips, type Trip, type TripPhoto } from '../sanity/itineraries'
import guides from '../data/guides.json'
import media from '../data/recovered-media.json'
import descriptions from '../data/descriptions.json'
import { cardPhotoSizes, photoSources, widePhotoSizes } from '../data/photo-sources'
import pages from '../data/pages.json'
import './library.css'
import './itinerary-design.css'

const TripPlanner = dynamic(() => import('./plan-your-trip/trip-planner').then(module => module.TripPlanner))
export const planner = {
  path: '/plan-your-trip',
  title: 'Plan your Tanzania safari',
  description: 'Choose your safari, Kilimanjaro trek or Zanzibar stay and share your dates, group and budget with our team in Arusha.',
  image: 'a1971bcc9c44ffcc-v2.webp',
}

const groups = [
  {
    path: '/tanzania-safari-itineraries',
    title: 'Tanzania safaris',
    description:
      'Spend three days in the Serengeti, pair Ngorongoro with Tarangire or make an eleven-day loop that includes Lake Eyasi.',
    image: '9f70f37def8e226e-v2.webp',
  },
  {
    path: '/mt-kilimanjaro',
    title: 'Kilimanjaro routes',
    description:
      'Compare six routes by days on the mountain, overnight stops and approach to the summit. Marangu uses huts and the other five use tents.',
    image: 'fe4e8edc5ea79969-v2.webp',
  },
  {
    path: '/day-trips',
    title: 'Day trips',
    description:
      'Compare a drive from Arusha to the Momella Lakes, the forest at Lake Manyara or a visit with hosts near Lake Eyasi.',
    image: '8f895225005f0d69.webp',
  },
]
const directory = {
  path: '/itineraries',
  title: 'All itineraries',
  description:
    'Find a day trip from Arusha, compare routes up Kilimanjaro or choose how long to spend in the northern safari parks.',
  image: '16d471145c6f6828.webp',
}
const experiences = {
  path: '/tanzania-safari-experiences',
  title: 'Safari experiences',
  description:
    'Plan around what you want to see or do, from a walk below Mount Meru to a balloon flight in the Serengeti or time on Zanzibar.',
  image: '3131b838b69206bc-v2.webp',
}
const field = {
  path: '/gallery/from-the-field',
  title: 'From the field',
  description:
    'Wildlife and landscapes from the NC Safaris photo collection. Select a photograph to see it in full.',
  image: '9c470015899ec19e-v2.webp',
}
const siteMap = {
  path: '/sitemap',
  title: 'Explore NC Safaris',
  description:
    'Find itineraries, destinations, wildlife experiences and practical information for your trip to Tanzania.',
  image: '2d6e0c24769db2c2-v2.webp',
}
type Entry = typeof directory
type ItineraryDesign = { heroBadge: ReactNode; relatedCards: ReactNode[] }
const serengetiAdventurePath = '/tanzania-safari-itineraries/3-day-serengeti-adventure'
const groupOf = (t: Trip) => groups.find((g) => g.path === '/' + t.category)!
const photos = media.filter((m) => m.image)
const alt = (image: string) => photos.find((m) => m.image === image)?.alt || descriptions[image] || ''
export const dollars = (n: number) => '$' + n.toLocaleString('en-US')
export const duration = (t: Trip) => t.duration + (t.duration === '1' ? ' day' : ' days')
export const durationWithNights = (t: Trip, nights?: number) => duration(t) + (nights
  ? ', ' + nights + (nights === 1 ? ' night' : ' nights') : '')
export function lowestRate(t: Trip) {
  const rates = t.rates?.flat().filter(Boolean)
  return t.cms?.pricing.startingPrice ?? (!t.cms ? t.pricingDetails?.startingPrice : null)
    ?? (rates?.length ? Math.min(...rates) : t.usd)
}
export function price(t: Trip) {
  const min = lowestRate(t)
  return min ? 'From ' + dollars(min) + ' per person' : 'Ask for a price'
}
const libraryPages: Entry[] = [
  planner,
  directory,
  experiences,
  field,
  siteMap,
  privacyPolicy,
  bookingTerms,
  ...groups,
  ...guides,
]
export const libraryFor = (trips: Trip[]) => [...libraryPages, ...trips.filter(t => !pages.some(p => p.path === t.path))]
export const library = libraryFor(bundledTrips)
export function tripFor(name: string, trips: Trip[]) {
  const key = name.split(' / ')[1]
  const match = bundledTrips.find(t => t.title === key || t.title === key + ' route')
  return match && trips.find(t => t.path === match.path)
}
export function relatedTripsFor(trip: Trip, trips: Trip[]) {
  return trips.filter(item => item.category === trip.category && item.path !== trip.path).slice(0, 3)
}
export function ExploreLinks() {
  return (
    <nav className="explore-links" aria-label="More from NC Safaris">
      {[directory, groups[2], groups[1], experiences, field, siteMap].map((g) => (
        <a key={g.path} href={g.path + '/'}>
          {g.title} ↗
        </a>
      ))}
    </nav>
  )
}
function Grid({ items, trips, variant }: {
  items: Entry[]; trips: Trip[]; variant?: 'directory' | 'related'
}) {
  return (
    <div className={'journey-grid' + (variant ? ' safari-card-grid' : '') + (variant === 'related' ? ' adventure-related-grid' : '')}>
      {items.map((item) => {
        const trip = trips.find((t) => t.path === item.path)
        return (
          <a className="journey-card" key={item.path} href={item.path + '/'}>
            <img {...photoSources(trip?.cms?.cover ?? item.image, cardPhotoSizes)} loading="lazy"
              alt={trip?.cms?.cover.alt ?? alt(item.image)} />
            <div>
              {trip && <span>{duration(trip)}</span>}
              <h3>{item.title}</h3>
              {trip && <p>{price(trip)}</p>}
              <i aria-hidden>{!variant && '↗'}</i>
            </div>
          </a>
        )
      })}
    </div>
  )
}
function Rates({ trip }: { trip: Trip }) {
  if (!trip.rates) return null
  const seasonal = trip.rates[0].length === 2
  return (
    <div className="rates">
      <table>
        <caption>Guide prices per person in US dollars</caption>
        <thead>
          <tr>
            <th scope="col">Guests</th>
            {seasonal ? (
              <>
                <th scope="col">Jun–Mar</th>
                <th scope="col">Apr–May</th>
              </>
            ) : (
              <th scope="col">Price</th>
            )}
          </tr>
        </thead>
        <tbody>
          {trip.rates.map((row, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              {row.map((n, j) => (
                <td key={j}>{n ? dollars(n) : 'On request'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
type PhotoInput = string | TripPhoto
const photoAlt = (photo: PhotoInput) => typeof photo === 'string' ? alt(photo) : photo.alt

function ItineraryPhotos({ files, label, day }: { files: PhotoInput[]; label: string; day?: number }) {
  const sizes = day
    ? '(max-width: 699px) 480px, (max-width: 1023px) 56vw, 490px'
    : '(max-width: 699px) 390px, (max-width: 1023px) 46vw, 360px'
  const sources = files.map(photo => photoSources(photo, sizes))
  return (
    <div className={files.length > 1 ? "adventure-slides slides" : "adventure-slides"} role="group" aria-label={label}
      data-photos={sources.map(photo => photo.src).join(',')}
      data-photo-srcsets={JSON.stringify(sources.map(photo => photo.srcSet ?? ''))}
      data-descriptions={JSON.stringify(files.map(photoAlt))}>
      <img className="adventure-slide-image" {...sources[0]} sizes={sizes} alt={photoAlt(files[0])} loading="lazy" />
      {day && <div className="adventure-day-number">
        <img src="/media/387f806cab2073a8.svg" alt="" width="103" height="103" />
        <span>{day}</span>
      </div>}
      {files.length > 1 && <>
      <div className="adventure-slide-dots" aria-hidden="true">
        {sources.map((photo, i) => <i key={photo.src} data-name={'Dot ' + (i + 1)} data-active={i === 0} />)}
      </div>
      <div className="adventure-slide-buttons">
        <button type="button" data-action="slide" data-value="-1" data-name="Previous" aria-label={'Previous ' + label}>
          <img src="/media/10121b6ea89b6780.svg" alt="" width="18" height="18" />
        </button>
        <button type="button" data-action="slide" data-value="1" data-name="Next" aria-label={'Next ' + label}>
          <img src="/media/f8b4b7cbdacd2499.svg" alt="" width="18" height="18" />
        </button>
      </div>
      <span className="adventure-slide-status" data-slide-status="" aria-live="polite">1 of {files.length}</span>
      </>}
    </div>
  )
}

type ItineraryDay = {
  title: string
  body: string
  photos?: PhotoInput[]
  meals?: string
  stay?: { name: string; detail?: string; photos: PhotoInput[] }
}

function tripRoute(trip: Trip) {
  const point = ({ name, lat, lng }: { name: string; lat: number; lng: number }) => ({ name, point: [lat, lng] as const })
  return routeFor(trip.path, trip.cms && {
    days: trip.cms.days.map(day => day.stops.map(point)), overview: trip.cms.routeStops.map(point),
  })
}

const tripKind = (trip: Trip) => trip.category === 'mt-kilimanjaro' ? 'Kilimanjaro climb'
  : trip.category === 'day-trips' ? 'Day trip' : 'Safari'

function TripQuote({ trip, label }: { trip: Trip; label: string }) {
  return <button className="journey-cta" type="button" data-action="plan" data-value={duration(trip) + ' · ' + trip.title}>
    <span>{label}</span>
    <b aria-hidden><img src="/media/61230c57a66dd2de.svg" alt="" width="16" height="16" /></b>
  </button>
}

export function ItineraryRouteSection({ trip, days: bundledDays, intro, quoteNote, sectionId = 'route', framed = false }: {
  trip: Trip; days: ItineraryDay[]; intro?: string; quoteNote?: string; sectionId?: string; framed?: boolean
}) {
  const trekking = trip.category === 'mt-kilimanjaro'
  const quotePhoto = trekking ? 'fe4e8edc5ea79969-v2.webp' : '7ac4a7411832fc62-v2.webp'
  const days = trip.cms?.days ?? bundledDays
  const description = trip.cms?.routeIntro ?? intro
  return (
    <section id={sectionId} data-section={framed ? 'Day by day' : undefined}
      className={'adventure-route' + (framed ? ' adventure-route-framed' : '')}>
      <h2>{!days.length ? <>Route <em>overview</em></> : trip.duration === '1' ? <>Your <em>day</em></> : <>Day by <em>day</em></>}</h2>
      {description && <p>{description}</p>}
      <AdventureItinerary title={trip.title} route={tripRoute(trip)} days={days.map((day, i) => ({
        title: day.title,
        description: day.body,
        content: (
          <div className={day.stay ? 'adventure-day with-stay' : day.photos?.length ? 'adventure-day' : 'adventure-day text-day'}>
            {day.photos?.length ? <ItineraryPhotos files={day.photos} label={'Day ' + (i + 1) + ' trip photo'} day={i + 1} /> : null}
            <div className="adventure-day-copy">
              <p>{day.body}</p>
              {day.meals && <span className="adventure-meals">
                <img src="/media/42e0dc5c9e2ebc28.svg" alt="" width="21" height="21" /> {day.meals}
              </span>}
            </div>
            {day.stay && <div className="adventure-accommodation">
              {day.stay.photos.length > 0 && <ItineraryPhotos files={day.stay.photos} label={'Night ' + (i + 1) + ' accommodation photo'} />}
              <div className="adventure-stay-details">
                <span><img src="/media/d6410c308f6966c5.svg" alt="" width="24" height="24" /></span>
                <div>
                  <small>Where you sleep</small><strong>{day.stay.name}</strong>
                  {day.stay.detail && <small>{day.stay.detail}</small>}
                </div>
              </div>
            </div>}
          </div>
        ),
      }))} quote={
        <aside aria-label="Customize your trip">
          <div className="adventure-quote-photo">
            <img {...photoSources(quotePhoto, '(max-width: 699px) 460px, 520px')} alt={trekking ? 'Snow on the summit' : 'NC Safaris guide with guests'} loading="lazy" width="380" height="330" />
          </div>
          <div className="adventure-quote-text">
            <h3>Make it <em>yours</em></h3>
            <p>{quoteNote ?? 'Tell our team in Arusha when you want to go and who’s coming.'}</p>
            <TripQuote trip={trip} label="Request a quote" />
            <a href={whatsappUrl}>
              <img src="/media/4641f56baa61d512.svg" alt="" width="24" height="24" /> Or chat with us on WhatsApp
            </a>
          </div>
        </aside>
      }>
        {!days.length && <div className="adventure-outline"><h3>Ask for the itinerary</h3><p>{trip.note}</p></div>}
      </AdventureItinerary>
    </section>
  )
}

export function ItineraryPrice({ trip, sectionId = 'price' }: { trip: Trip; sectionId?: string }) {
  const safari = trip.category === 'tanzania-safari-itineraries' && !!trip.rates
  const bundledInclusions = safari ? ['Driver-guide', 'Pop-up roof safari vehicle', 'Park entry'] : []
  if (trip.path === serengetiAdventurePath) bundledInclusions.push('Meals listed in the itinerary')
  if (trip.path === '/day-trips/1-day-trip-to-arusha-national-park') bundledInclusions.push('Private transport', 'Park entry', 'Picnic')
  const pricing = trip.cms?.pricing ?? trip.pricingDetails
  const included = pricing?.included ?? bundledInclusions
  const extras = pricing?.extras ?? [
    ...(trip.extras ? [
      { label: 'Single room supplement', detail: 'from ' + dollars(Math.min(...trip.extras.singleRoom)) },
      { label: 'Optional balloon flight', detail: 'from ' + dollars(trip.extras.balloon[0]) },
    ] : []),
    ...(safari ? [
      { label: 'Tips and personal expenses', detail: 'not included' },
      { label: 'Nights outside the itinerary', detail: 'not included' },
    ] : []),
  ]
  const hasDetails = included.length > 0 || extras.length > 0
  const hasPanels = Boolean(trip.rates || hasDetails)
  const rate = lowestRate(trip)
  const quoteDetails = trip.category === 'mt-kilimanjaro'
    ? 'We’ll confirm the price for your dates and group, along with transfers, park fees and what’s covered on the climb.'
    : trip.category === 'day-trips'
      ? 'We’ll confirm the price for your dates and group, plus pickup, entry fees and meals.'
      : 'We’ll confirm the price for your dates and group, plus transport, park fees, meals and overnight stays.'
  return (
    <section id={sectionId} data-section={sectionId === 'price' ? undefined : 'Price'} className="adventure-price">
      <h2>{hasDetails ? <>What’s in the <em>price</em></> : <>Trip <em>pricing</em></>}</h2>
      {hasPanels && (
        <div className="adventure-price-panels">
          {trip.rates && <div className="adventure-rate-panel"><Rates trip={trip} /></div>}
          {hasDetails && <div className="adventure-price-details">
            {included.length > 0 && <div>
              <h3>Included</h3>
              <ul>{included.map(item => <li key={item}>
                <span><img src="/media/75bf55b46020fd3c.svg" alt="" width="14" height="14" /></span>{item}
              </li>)}</ul>
            </div>}
            {extras.length > 0 && <div>
              <h3>Costs extra</h3>
              <dl>
                {extras.map(({ label, detail }, i) => <div key={i}><dt>{label}</dt><dd>{detail}</dd></div>)}
              </dl>
            </div>}
          </div>}
        </div>
      )}
      <div className={'adventure-price-quote' + (hasPanels ? '' : ' adventure-price-quote-standalone')}>
        <div>
          <h3>{trip.rates ? 'Get a quote for your dates' : rate ? <>From <strong>{dollars(rate)}</strong> per person</> : 'Price on request'}</h3>
          <p>{hasDetails ? 'Share your dates and group size to confirm your total.' : quoteDetails}</p>
        </div>
        <TripQuote trip={trip} label="Request a quote" />
      </div>
    </section>
  )
}

function TripPage({ trip, trips, relatedCards }: { trip: Trip; trips: Trip[]; relatedCards: ReactNode[] }) {
  const adventure = trip.path === serengetiAdventurePath
  const rate = lowestRate(trip)
  const group = groupOf(trip)
  const relatedTrips = relatedTripsFor(trip, trips)
  const route = tripRoute(trip)
  const routeLabel = !trip.days.length ? 'Route' : trip.duration === '1' ? 'Your day' : 'Day by day'
  const editorialFacts = trip.cms?.facts
  const facts = [
    ['4bc50fc70d5d67f5.svg', 'How long', durationWithNights(trip, editorialFacts?.nights ?? (adventure && !trip.cms ? 2 : 0))],
    ['5b1953f250df9351.svg', 'Kind of trip', editorialFacts?.kind ?? (adventure ? 'Private safari' : tripKind(trip))],
    ['100b6fd43fad9b14.svg', 'Start and finish', editorialFacts?.startFinish ?? (adventure && !trip.cms ? 'Arusha' : null)],
    ['d6410c308f6966c5.svg', 'Where you sleep', editorialFacts?.stay ?? (adventure && !trip.cms ? 'Lodge or tented camp' : null)],
    ['d4f66d4f61b5f63d.svg', 'Best time', editorialFacts?.bestTime],
    ['120eb734914e1158.svg', 'Children', editorialFacts?.children],
  ].filter(([, , value]) => value)
  const bundledGallery = adventure ? [
    ['059e1563eef24407-v2.webp', 'Safari vehicle and cheetahs on the Serengeti plains'],
    ['4a80aa5170fad1fc-v2.webp', 'Lions next to an NC Safaris vehicle'],
    ['a05b64830bd5ce42-v2.webp', 'Lionesses on a road in the Serengeti'],
  ] : [...new Set([trip.image, ...route.stops.flatMap(stop => parkPhotos[stop.name]?.[0] ?? [])])]
    .slice(0, 3).map(image => [image, alt(image)])
  const gallery = trip.cms ? (trip.cms.gallery.length ? trip.cms.gallery : [trip.cms.cover]) : bundledGallery.map(([localFile, alt]) => ({ localFile, alt }))
  const days: ItineraryDay[] = trip.days.map((day, i) => ({
    ...day,
    photos: day.photos ?? (adventure ? adventurePhotos[i] : parkPhotos[route.stops[route.dayStops[i]]?.name]
      ?? (i === 0 ? [trip.image] : undefined)),
    meals: adventure ? ['Lunch and dinner', 'Breakfast, lunch and dinner', 'Breakfast and lunch'][i] : undefined,
    stay: adventure && i < 2 ? {
      name: 'Lodge or tented camp',
      photos: campPhotos.map((_, offset) => campPhotos[(i + offset) % campPhotos.length]),
    } : undefined,
  }))
  return (
    <>
      <nav className="sticky trip-scroll" aria-label="Itinerary sections">
        <div data-name="Links">
          <a href="#overview">Overview</a>
          <a href="#route">{routeLabel}</a>
          <a href="#price">Price</a>
          <a href="#more">More</a>
        </div>
        <div className="adventure-book">
          {rate ? <span>From <strong>{dollars(rate)}</strong> per person</span> : null}
          <TripQuote trip={trip} label={planningLabel(trip.path)} />
        </div>
      </nav>
      <section id="overview" className="adventure-overview">
        <div>
          <h2>{trip.cms?.overviewTitle || <>{duration(trip)} <em>in Tanzania</em></>}</h2>
          <p>{trip.description}</p>
          {days.length > 0 && trip.note && <p>{trip.note}</p>}
          <dl className="adventure-facts">
            {facts.map(([icon, label, value]) => (
              <div key={label}>
                <dt>
                  <span><img src={'/media/' + icon} alt="" width="24" height="24" /></span>
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="adventure-photos">
          {gallery.map((image, index) => (
            <img key={index} {...photoSources(image, index === 0
              ? '(max-width: 1023px) 94vw, 680px'
              : '(max-width: 1023px) 48vw, 350px')} alt={image.alt} loading="lazy" width="680" height="392" />
          ))}
          <a href="/gallery/" className="adventure-secondary">
            See all photos <span><img src="/media/4f2647c180be6a73.svg" alt="" width="16" height="16" /></span>
          </a>
        </div>
      </section>
      <ItineraryRouteSection trip={trip} days={days} intro={trip.routeIntro} />
      <ItineraryPrice trip={trip} />
      <section id="more">
        <div className="adventure-more-heading">
          <h2>You might also <em>like</em></h2>
          <a href={trip.category === 'tanzania-safari-itineraries' ? '/safaris/' : group.path + '/'} className="adventure-secondary">
            See all trips <span><img src="/media/4f2647c180be6a73.svg" alt="" width="16" height="16" /></span>
          </a>
        </div>
        {relatedCards.length === relatedTrips.length && relatedCards.every(Boolean) ? (
          <div className="journey-grid adventure-related-grid">
            {relatedCards.map((card, i) => <div className="adventure-card-slot" key={relatedTrips[i].path}>{card}</div>)}
          </div>
        ) : <Grid items={relatedTrips} trips={trips} variant="related" />}
      </section>
    </>
  )
}
export function LibraryPage({ entry, nav, trips, itineraryDesign }: {
  entry: Entry; nav: ReactNode; trips: Trip[]; itineraryDesign?: ItineraryDesign
}) {
  if (entry === planner) return (
    <>
      <TripPlanner />
      <noscript><p>Enable JavaScript to plan your trip or <a href="mailto:info@ncsafaris.com">email NC Safaris</a>.</p></noscript>
    </>
  )
  const trip = trips.find((t) => t.path === entry.path)
  const guide = guides.find((g) => g.path === entry.path)
  const isPolicy = entry === privacyPolicy || entry === bookingTerms
  const isExperience = entry.path.startsWith(experiences.path + '/')
  const parent = trip
    ? groupOf(trip)
    : isExperience
      ? experiences
      : entry === directory || guide || isPolicy || entry === siteMap || entry === field || entry === experiences
        ? null
        : directory
  const related = guide && [...pages, ...library].find((p) => p.path === guide.related)
  return (
    <article className={trip ? 'journeys adventure-itinerary' : entry === directory ? 'journeys journey-directory' : isPolicy ? 'journeys policy-page' : 'journeys'}>
      <header className="journey-hero" data-name={trip ? 'Hero' : undefined}>
        <img {...photoSources(trip?.cms?.cover ?? entry.image, widePhotoSizes)} fetchPriority="high"
          alt={trip?.cms?.cover.alt ?? alt(entry.image)} />
        {nav}
        <div className="journey-heading">
          <a href="/">Home</a>
          {parent && (
            <>
              {' '}
              / <a href={parent.path + '/'}>{trip?.path === serengetiAdventurePath ? 'Itineraries' : parent.title}</a>
            </>
          )}
          {trip ? <>
            {' / ' + trip.title}
            <h1>{trip.path === serengetiAdventurePath && trip.title === 'Serengeti Adventure' ? <>Serengeti <em>Adventure</em></> : trip.title}</h1>
            <p>{(trip.cms ? trip.cms.heroDescription : trip.heroDescription) ?? trip.description}</p>
            <ul className="adventure-tags" aria-label="Trip details">
              <li>{duration(trip)}</li>
              <li>{trip.cms?.facts?.kind ?? (trip.path === serengetiAdventurePath ? 'Private safari' : tripKind(trip))}</li>
              {(trip.cms?.facts?.bestTime || trip.path === serengetiAdventurePath) && <li>{trip.cms?.facts?.bestTime ?? 'All year'}</li>}
            </ul>
          </> : <>
            <h1>{entry.title}</h1>
            <p>{entry.description}</p>
          </>}
        </div>
        {itineraryDesign?.heroBadge}
      </header>
      <div className="journey-content">
        {trip && <TripPage trip={trip} trips={trips} relatedCards={itineraryDesign?.relatedCards ?? []} />}
        {groups
          .filter((g) => entry === directory || g === entry)
          .map((g) => (
            <section key={g.path}>
              <h2>{entry === g ? 'Choose your trip' : (
                <a className="journey-category-link" href={g.path + '/'}>{g.title}<i aria-hidden /></a>
              )}</h2>
              <Grid items={trips.filter((t) => groupOf(t) === g)} trips={trips} variant={entry === directory ? 'directory' : undefined} />
            </section>
          ))}
        {entry === experiences && (
          <section>
            <h2>What would you like to do?</h2>
            <Grid items={guides.filter((g) => g.path.startsWith(entry.path + '/'))} trips={trips} />
          </section>
        )}
        {isPolicy && (
          <div className="journey-guide policy-copy">
            {entry === privacyPolicy ? <PrivacyPolicy /> : <BookingTerms />}
          </div>
        )}
        {guide && (
          <section className="journey-guide">
            <h2>{guide.heading}</h2>
            <p>{guide.body}</p>
            {entry.path === '/contact-us' && (
              <address>
                <a href="mailto:info@ncsafaris.com">info@ncsafaris.com</a>
                <a href={whatsappUrl}>WhatsApp +255 755 661 512</a>
                <a href="tel:+255756314119">Call +255 756 314 119</a>
              </address>
            )}
            <a className="journey-cta" href={planner.path + '/'}>
              {planningLabel(entry.path)} <b aria-hidden>↗</b>
            </a>
            {related && <a href={related.path + '/'}>{related.title} ↗</a>}
          </section>
        )}
        {entry === siteMap && (
          <section>
            <h2>Find a page</h2>
            <div className="journey-index">
              {[...pages, ...libraryFor(trips)]
                .filter((p) => p.path !== entry.path)
                .map((p) => (
                  <a key={p.path} href={p.path === '/' ? '/' : p.path + '/'}>
                    {p.title}
                  </a>
                ))}
            </div>
          </section>
        )}
        {entry === field && (
          <section className="field-gallery">
            {photos.map((m) => (
              <button key={m.image} data-action="photo">
                <img {...photoSources(m.image, '(max-width: 699px) 50vw, 430px')} loading="lazy" alt={m.alt} />
              </button>
            ))}
          </section>
        )}
      </div>
    </article>
  )
}
