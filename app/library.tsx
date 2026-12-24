import type { ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { AdventureItinerary } from './adventure-route-map'
import { routeFor } from './itinerary-routes'
import plannerStyles from './plan-your-trip/planner.module.css'
import trips from '../data/trips.json'
import guides from '../data/guides.json'
import media from '../data/recovered-media.json'
import descriptions from '../data/descriptions.json'
import sizes from '../data/sizes.json'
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
      'Choose a short stay in one park or follow a longer route from Lake Eyasi to the Serengeti, Ngorongoro and Tarangire.',
    image: '9f70f37def8e226e-v2.webp',
  },
  {
    path: '/mt-kilimanjaro',
    title: 'Kilimanjaro routes',
    description:
      'Compare six ways up Kilimanjaro, from nights in the Marangu huts to a long traverse of the northern slopes.',
    image: 'fe4e8edc5ea79969-v2.webp',
  },
  {
    path: '/day-trips',
    title: 'Day trips',
    description:
      'Have a day to spare? Explore a nearby park, visit the lakeshore or spend time with local hosts.',
    image: '8f895225005f0d69.webp',
  },
]
const directory = {
  path: '/itineraries',
  title: 'All itineraries',
  description:
    'Explore Tanzania in a day, spend a week on Kilimanjaro or head out into the Serengeti. Find a route that fits your time.',
  image: '16d471145c6f6828.webp',
}
const experiences = {
  path: '/tanzania-safari-experiences',
  title: 'Safari experiences',
  description:
    'Spend a morning looking for birds, follow the big cats with a camera or add a few nights on the coast.',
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
  image: 'a2d51c716f9d4931.webp',
}
type Entry = typeof directory
type Trip = (typeof trips)[number]
type ItineraryDesign = { heroBadge: ReactNode; relatedCards: ReactNode[] }
const serengetiAdventurePath = '/tanzania-safari-itineraries/3-day-serengeti-adventure'
export const tripByPath = (path: string) => trips.find(trip => trip.path === path)
const groupOf = (t: Trip) => groups.find((g) => g.path === '/' + t.category)!
const photos = media.filter((m) => m.image)
const alt = (image: string) => photos.find((m) => m.image === image)?.alt || descriptions[image] || ''
function tripImageSources(image: string, slot: string) {
  const original = (sizes as Record<string, number>)[image]
  if (!original) return {}
  return {
    srcSet: [480, 800, original].map(width =>
      '/media/' + (width === original ? '' : width + '/') + image + ' ' + width + 'w',
    ).join(', '),
    sizes: slot,
  }
}
const dollars = (n: number) => '$' + n.toLocaleString('en-US')
const duration = (t: Trip) => t.duration + (t.duration === '1' ? ' day' : ' days')
function lowestRate(t: Trip) {
  const rates = t.rates?.flat().filter(Boolean)
  return rates?.length ? Math.min(...rates) : t.usd
}
function price(t: Trip) {
  const min = lowestRate(t)
  return min ? 'From ' + dollars(min) + ' per person' : 'Ask for a price'
}
export const library: Entry[] = [
  planner,
  directory,
  experiences,
  field,
  siteMap,
  ...groups,
  ...guides,
  ...trips.filter((t) => !pages.some((p) => p.path === t.path)),
]
export function tripFor(name: string) {
  const key = name.split(' / ')[1]
  return trips.find((t) => t.title === key || t.title === key + ' route')
}
export function relatedTripsFor(trip: Trip) {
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
function Grid({ items, itinerary = false }: { items: Entry[]; itinerary?: boolean }) {
  return (
    <div className={itinerary ? "journey-grid adventure-related-grid adventure-fallback-cards" : "journey-grid"}>
      {items.map((item) => {
        const trip = trips.find((t) => t.path === item.path)
        return (
          <a className="journey-card" key={item.path} href={item.path + '/'}>
            <img src={'/media/' + item.image} loading="lazy" alt={alt(item.image)} />
            <div>
              {trip && <span>{duration(trip)}</span>}
              <h3>{item.title}</h3>
              {trip && <p>{price(trip)}</p>}
              <i aria-hidden>↗</i>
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
function ItineraryPhotos({ files, label, day }: { files: string[]; label: string; day?: number }) {
  return (
    <div className={files.length > 1 ? "adventure-slides slides" : "adventure-slides"} role="group" aria-label={label}
      data-photos={files.join(',')} data-descriptions={JSON.stringify(files.map(alt))}>
      <img className="adventure-slide-image" src={'/media/' + files[0]} alt={alt(files[0])} loading="lazy" />
      {day && <div className="adventure-day-number">
        <img src="/media/387f806cab2073a8.svg" alt="" width="103" height="103" />
        <span>{day}</span>
      </div>}
      {files.length > 1 && <>
      <div className="adventure-slide-dots" aria-hidden="true">
        {files.map((file, i) => <i key={file} data-name={'Dot ' + (i + 1)} data-active={i === 0} />)}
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
  photos?: string[]
  meals?: string
  stay?: { name: string; detail?: string; photos: string[]; example?: boolean }
}

const tripKind = (trip: Trip) => trip.category === 'mt-kilimanjaro' ? 'Kilimanjaro climb'
  : trip.category === 'day-trips' ? 'Day trip' : 'Safari'

function TripQuote({ trip, label }: { trip: Trip; label: string }) {
  return <button className="journey-cta" type="button" data-action="plan" data-value={duration(trip) + ' · ' + trip.title}>
    <span>{label}</span>
    <b aria-hidden><img src="/media/61230c57a66dd2de.svg" alt="" width="16" height="16" /></b>
  </button>
}

export function ItineraryRouteSection({ trip, days, intro, quoteNote, sectionId = 'route', framed = false }: {
  trip: Trip; days: ItineraryDay[]; intro?: string; quoteNote?: string; sectionId?: string; framed?: boolean
}) {
  const trekking = trip.category === 'mt-kilimanjaro'
  const quotePhoto = trekking ? '139e431a389a7344.webp' : '7ac4a7411832fc62-v2.webp'
  return (
    <section id={sectionId} className={'adventure-route' + (framed ? ' adventure-route-framed' : '')}>
      <h2>{!days.length ? <>Route <em>overview</em></> : trip.duration === '1' ? <>Your <em>day</em></> : <>Day by <em>day</em></>}</h2>
      {intro && <p>{intro}</p>}
      <AdventureItinerary route={routeFor(trip.path)} days={days.map((day, i) => ({
        title: day.title,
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
              <ItineraryPhotos files={day.stay.photos} label={'Night ' + (i + 1) + ' accommodation photo'} />
              {day.stay.example && <span className="adventure-stay-caption">Example stay</span>}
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
            <img src={'/media/' + quotePhoto} alt={trekking ? 'Snow on the summit' : 'NC Safaris guide with guests'} loading="lazy" width="380" height="330" />
          </div>
          <div className="adventure-quote-text">
            <h3>Make it <em>yours</em></h3>
            <p>{quoteNote ?? 'Tell our team in Arusha when you want to go and who’s coming.'}</p>
            <TripQuote trip={trip} label="Request a quote" />
            <a href="https://wa.me/255755661512">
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

const adventurePhotos = [
  ['3131b838b69206bc-v2.webp', 'e64bb33d125a7148-v2.webp', 'a05b64830bd5ce42-v2.webp'],
  ['47c7aa12474f4596-v2.webp', '771c827d3c88d089-v2.webp', 'ff3730a5e6ac84d5-v2.webp'],
  ['2a0be4f849acde05-v2.webp', '8e7ce86235664585-v2.webp', '458dd4e556a4829e.webp'],
]
const campPhotos = ['30e75395bae835ac-v2.webp', '94f0eb0bea98e173-v2.webp', '72510f321615687d-v2.webp']

// Use photos already approved for each featured park.
const parkPhotos: Record<string, string[]> = {
  Serengeti: ['4a80aa5170fad1fc-v2.webp', 'a05b64830bd5ce42-v2.webp'],
  'Tarangire National Park': ['e01ef75ee752c0b5-v2.webp', 'd724cee5c1aef56c-v2.webp'],
  'Ngorongoro Crater': ['8fe5d1074fce30cd-v2.webp', '2036f2836c415169-v2.webp'],
  'Lake Manyara National Park': ['7fdbe3c77844cc62-v2.webp', '4c0ed4722ae18c59-v2.webp'],
}

function ItineraryPrice({ trip }: { trip: Trip }) {
  const safari = trip.category === 'tanzania-safari-itineraries' && !!trip.rates
  const included = safari ? ['Driver-guide', 'Pop-up roof safari vehicle', 'Park entry'] : []
  if (trip.path === serengetiAdventurePath) included.push('Meals listed in the itinerary')
  if (trip.path === '/day-trips/1-day-trip-to-arusha-national-park') included.push('Private transport', 'Park entry', 'Picnic')
  const hasExtras = !!trip.extras || safari
  return (
    <section id="price" className="adventure-price">
      <h2>What’s in the <em>price</em></h2>
      <p className="adventure-price-lead">{price(trip)}</p>
      {(trip.rates || included.length > 0 || hasExtras) && (
        <div className="adventure-price-panels">
          {trip.rates && <div className="adventure-rate-panel"><Rates trip={trip} /></div>}
          {(included.length > 0 || hasExtras) && <div className="adventure-price-details">
            {included.length > 0 && <div>
              <h3>Included</h3>
              <ul>{included.map(item => <li key={item}>
                <span><img src="/media/75bf55b46020fd3c.svg" alt="" width="14" height="14" /></span>{item}
              </li>)}</ul>
            </div>}
            {hasExtras && <div>
              <h3>Costs extra</h3>
              <dl>
                {trip.extras && <>
                  <div><dt>Single room supplement</dt><dd>from {dollars(Math.min(...trip.extras.singleRoom))}</dd></div>
                  <div><dt>Optional balloon flight</dt><dd>from {dollars(trip.extras.balloon[0])}</dd></div>
                </>}
                {safari && <>
                  <div><dt>Tips and personal expenses</dt><dd>not included</dd></div>
                  <div><dt>Nights outside the itinerary</dt><dd>not included</dd></div>
                </>}
              </dl>
            </div>}
          </div>}
        </div>
      )}
      <p>Ask us to confirm the current rate and what it covers for your dates and group size.</p>
      <TripQuote trip={trip} label="Request a quote" />
    </section>
  )
}

function TripPage({ trip, relatedCards }: { trip: Trip; relatedCards: ReactNode[] }) {
  const adventure = trip.path === serengetiAdventurePath
  const rate = lowestRate(trip)
  const group = groupOf(trip)
  const relatedTrips = relatedTripsFor(trip)
  const route = routeFor(trip.path)
  const routeLabel = !trip.days.length ? 'Route' : trip.duration === '1' ? 'Your day' : 'Day by day'
  const facts = [
    ['4bc50fc70d5d67f5.svg', 'How long', duration(trip) + (adventure ? ', 2 nights' : '')],
    ['5b1953f250df9351.svg', 'Kind of trip', adventure ? 'Private safari' : tripKind(trip)],
    ...(adventure ? [
      ['100b6fd43fad9b14.svg', 'Start and finish', 'Arusha'],
      ['d6410c308f6966c5.svg', 'Where you sleep', 'Lodge or tented camp'],
    ] : []),
  ]
  const gallery = adventure ? [
    ['059e1563eef24407-v2.webp', 'Safari vehicle and cheetahs on the Serengeti plains'],
    ['4a80aa5170fad1fc-v2.webp', 'Lions next to an NC Safaris vehicle'],
    ['a05b64830bd5ce42-v2.webp', 'Lionesses on a road in the Serengeti'],
  ] : [...new Set([trip.image, ...route.stops.flatMap(stop => parkPhotos[stop.name]?.[0] ?? [])])]
    .slice(0, 3).map(image => [image, alt(image)])
  const days: ItineraryDay[] = trip.days.map((day, i) => ({
    ...day,
    photos: adventure ? adventurePhotos[i] : parkPhotos[route.stops[route.dayStops[i]]?.name]
      ?? (i === 0 ? [trip.image] : undefined),
    meals: adventure ? ['Lunch and dinner', 'Breakfast, lunch and dinner', 'Breakfast and lunch'][i] : undefined,
    stay: adventure && i < 2 ? {
      name: 'Lodge or tented camp',
      example: true,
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
          <TripQuote trip={trip} label={trip.category === 'mt-kilimanjaro' ? 'Plan my climb' : 'Plan my safari'} />
        </div>
      </nav>
      <section id="overview" className="adventure-overview">
        <div>
          <h2>{duration(trip)} <em>in Tanzania</em></h2>
          <p>{trip.description}</p>
          {days.length > 0 && <p>{trip.note}</p>}
          <dl className="adventure-facts">
            {facts.map(([icon, label, value]) => (
              <div key={label}>
                <span><img src={'/media/' + icon} alt="" width="24" height="24" /></span>
                <div><dt>{label}</dt><dd>{value}</dd></div>
              </div>
            ))}
          </dl>
        </div>
        <div className="adventure-photos">
          {gallery.map(([file, label]) => (
            <img key={file} src={'/media/' + file} alt={label} loading="lazy" width="680" height="392"
              {...tripImageSources(file, '(max-width: 1023px) 90vw, 680px')} />
          ))}
          <a href="/gallery/" className="adventure-secondary">
            See all photos <span><img src="/media/4f2647c180be6a73.svg" alt="" width="16" height="16" /></span>
          </a>
        </div>
      </section>
      <ItineraryRouteSection trip={trip} days={days} intro={adventure ? 'Three days from Arusha, with two nights near the Serengeti.' : undefined} />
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
        ) : <Grid items={relatedTrips} itinerary />}
      </section>
    </>
  )
}
export function LibraryPage({ entry, nav, itineraryDesign }: {
  entry: Entry; nav: ReactNode; itineraryDesign?: ItineraryDesign
}) {
  if (entry === planner) return (
    <>
      <header className={plannerStyles.header}>{nav}</header>
      <TripPlanner />
      <noscript><p>Enable JavaScript to plan your trip or <a href="mailto:info@ncsafaris.com">email NC Safaris</a>.</p></noscript>
    </>
  )
  const trip = trips.find((t) => t.path === entry.path)
  const guide = guides.find((g) => g.path === entry.path)
  const isExperience = entry.path.startsWith(experiences.path + '/')
  const parent = trip
    ? groupOf(trip)
    : isExperience
      ? experiences
      : entry === directory || guide || entry === siteMap || entry === field || entry === experiences
        ? null
        : directory
  const related = guide && [...pages, ...library].find((p) => p.path === guide.related)
  return (
    <article className={trip ? 'journeys adventure-itinerary' : 'journeys'}>
      <header className="journey-hero" data-name={trip ? 'Hero' : undefined}>
        <img src={'/media/' + entry.image} fetchPriority="high" alt={alt(entry.image)}
          {...(trip ? tripImageSources(entry.image, '(max-width: 1023px) calc(100vw - 20px), min(97vw, 1468px)') : {})} />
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
            <h1>{trip.path === serengetiAdventurePath ? <>Serengeti <em>Adventure</em></> : trip.title}</h1>
            <p>{trip.description}</p>
            <ul className="adventure-tags" aria-label="Trip details">
              <li>{duration(trip)}</li>
              <li>{trip.path === serengetiAdventurePath ? 'Private safari' : tripKind(trip)}</li>
              {trip.path === serengetiAdventurePath && <li>All year</li>}
            </ul>
          </> : <>
            <h1>{entry.title}</h1>
            <p>{entry.description}</p>
          </>}
        </div>
        {itineraryDesign?.heroBadge}
      </header>
      <div className="journey-content">
        {trip && <TripPage trip={trip} relatedCards={itineraryDesign?.relatedCards ?? []} />}
        {groups
          .filter((g) => entry === directory || g === entry)
          .map((g) => (
            <section key={g.path}>
              <h2>{entry === g ? 'Choose your trip' : <a href={g.path + '/'}>{g.title} ↗</a>}</h2>
              <Grid items={trips.filter((t) => groupOf(t) === g)} />
            </section>
          ))}
        {entry === experiences && (
          <section>
            <h2>What would you like to do?</h2>
            <Grid items={guides.filter((g) => g.path.startsWith(entry.path + '/'))} />
          </section>
        )}
        {guide && (
          <section className="journey-guide">
            <h2>{guide.heading}</h2>
            <p>{guide.body}</p>
            {['/contact-us', '/payment-cancellation'].includes(entry.path) && (
              <address>
                <a href="mailto:info@ncsafaris.com">info@ncsafaris.com</a>
                <a href="https://wa.me/255755661512">WhatsApp +255 755 661 512</a>
                <a href="tel:+255756314119">Call +255 756 314 119</a>
              </address>
            )}
            <a className="journey-cta" href={planner.path + '/'}>
              Plan my trip <b aria-hidden>↗</b>
            </a>
            {related && <a href={related.path + '/'}>{related.title} ↗</a>}
          </section>
        )}
        {entry === siteMap && (
          <section>
            <h2>Find a page</h2>
            <div className="journey-index">
              {[...pages, ...library]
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
                <img src={'/media/' + m.image} loading="lazy" alt={m.alt} />
              </button>
            ))}
          </section>
        )}
      </div>
    </article>
  )
}
