import type { ReactNode } from 'react'
import dynamic from 'next/dynamic'
import plannerStyles from './plan-your-trip/planner.module.css'
import trips from '../data/trips.json'
import guides from '../data/guides.json'
import media from '../data/recovered-media.json'
import descriptions from '../data/descriptions.json'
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
export const serengetiAdventurePath = '/tanzania-safari-itineraries/3-day-serengeti-adventure'
const groupOf = (t: Trip) => groups.find((g) => g.path === '/' + t.category)!
const photos = media.filter((m) => m.image)
const alt = (image: string) => photos.find((m) => m.image === image)?.alt || descriptions[image] || ''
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
function Grid({ items }: { items: Entry[] }) {
  return (
    <div className="journey-grid">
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
function Rates({ trip, showExtras = true }: { trip: Trip; showExtras?: boolean }) {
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
      {showExtras && trip.extras && (
        <p>
          Single room supplement from {dollars(Math.min(...trip.extras.singleRoom))}. Optional balloon flight
          from {dollars(trip.extras.balloon[0])}.
        </p>
      )}
    </div>
  )
}
function TripPage({ trip: t }: { trip: Trip }) {
  const group = groupOf(t)
  const enquiry = duration(t) + ' · ' + t.title
  const plan = (
    <button className="journey-cta" data-action="plan" data-value={enquiry}>
      Request a quote <b aria-hidden>↗</b>
    </button>
  )
  return (
    <>
      <nav className="sticky trip-scroll" aria-label="Itinerary sections">
        <div data-name="Links">
          <a href="#overview">Overview</a>
          {t.days.length > 0 && <a href="#route">{t.duration === '1' ? 'Your day' : 'Day by day'}</a>}
          <a href="#price">Price</a>
          <a href="#more">More</a>
        </div>
        {plan}
      </nav>
      <div className="journey-layout">
        <div>
          <section id="overview">
            <h2>{duration(t)} in Tanzania</h2>
            <p>{t.description}</p>
            <p>{t.note}</p>
          </section>
          {!!t.days.length && (
            <section id="route">
              <h2>{t.duration === '1' ? 'Your day' : 'Day by day'}</h2>
              <ol>
                {t.days.map((d, i) => (
                  <li key={i}>
                    <span>{i + 1}</span>
                    <div>
                      <h3>{d.title}</h3>
                      <p>{d.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section id="price">
            <h2>{price(t)}</h2>
            <Rates trip={t} />
            {t.category === 'tanzania-safari-itineraries' && t.rates && (
              <p>
                The safari includes a driver-guide, a pop-up roof vehicle and park entry. Tips, personal
                expenses and nights outside the itinerary are extra.
              </p>
            )}
            <p>Ask us to confirm the current rate and what it covers for your dates and group size.</p>
            {plan}
          </section>
        </div>
        <aside>
          <img
            src={
              '/media/' +
              (t.category === 'mt-kilimanjaro' ? '139e431a389a7344.webp' : '7ac4a7411832fc62-v2.webp')
            }
            alt={t.category === 'mt-kilimanjaro' ? 'Snow on the summit' : 'NC Safaris guide with guests'}
          />
          <div>
            <h3>Make it yours</h3>
            <p>Tell our team in Arusha when you want to go and who’s coming.</p>
            {plan}
            <a href="https://wa.me/255755661512">Chat on WhatsApp ↗</a>
          </div>
        </aside>
      </div>
      <section id="more">
        <h2>More {group.title.toLowerCase()}</h2>
        <Grid items={relatedTripsFor(t)} />
      </section>
    </>
  )
}
function ItineraryPhotos({ files, label, day }: { files: string[]; label: string; day?: number }) {
  return (
    <div className="adventure-slides slides" role="group" aria-label={label}
      data-photos={files.join(',')} data-descriptions={JSON.stringify(files.map(alt))}>
      <img className="adventure-slide-image" src={'/media/' + files[0]} alt={alt(files[0])} loading="lazy" />
      {day && <div className="adventure-day-number">
        <img src="/media/387f806cab2073a8.svg" alt="" width="103" height="103" />
        <span>{day}</span>
      </div>}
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
    </div>
  )
}

function AdventureRouteMap() {
  return (
    <div className="adventure-route-map" data-name="Your route">
      <div className="adventure-map" data-name="Map" role="group" aria-label="Illustrative route between Arusha and the Serengeti">
        <img className="adventure-map-background" src="/media/c397a61f6c93ea94.svg" alt="" width="675" height="634" />
        <svg className="adventure-map-route" viewBox="0 0 348 400" aria-hidden="true">
          <path d="M253 313 Q157 255 52 208" fill="none" stroke="white" strokeWidth="8" />
          <path d="M253 313 Q157 255 52 208" fill="none" stroke="#171717" strokeWidth="4" strokeDasharray="1 8" strokeLinecap="round" />
        </svg>
        <span className="adventure-map-point adventure-map-serengeti"><b>2</b>Serengeti</span>
        <span className="adventure-map-point adventure-map-arusha"><b>1</b>Arusha</span>
        <span className="adventure-map-label" style={{ left: '29%', top: '70%' }}>Ngorongoro</span>
        <span className="adventure-map-label" style={{ left: '77%', top: '62%' }}>Kilimanjaro</span>
        <span className="adventure-map-credit">Map: Natural Earth, stepps00 (CC BY 4.0)</span>
        <button type="button" data-name="Expand map">
          <img src="/media/6aff6357f87ec344.svg" alt="" width="17" height="17" />
          <span className="copy">Expand map</span>
        </button>
        <button type="button" data-name="Fit route">Fit route</button>
        <div data-name="Zoom">
          <button type="button" data-name="Zoom in" aria-label="Zoom in">+</button>
          <button type="button" data-name="Zoom out" aria-label="Zoom out">−</button>
        </div>
      </div>
      <h3>Your route</h3>
      <dl>
        <div><dt><b>1</b> Arusha</dt><dd>Days 1, 3</dd></div>
        <div><dt><b>2</b> Serengeti</dt><dd>Days 1–3</dd></div>
      </dl>
    </div>
  )
}

function SerengetiAdventure({ trip, relatedCards }: { trip: Trip; relatedCards: ReactNode[] }) {
  const enquiry = duration(trip) + ' · ' + trip.title
  const rate = lowestRate(trip)
  const quote = (label: string) => (
    <button className="journey-cta" type="button" data-action="plan" data-value={enquiry}>
      <span>{label}</span>
      <b aria-hidden><img src="/media/61230c57a66dd2de.svg" alt="" width="16" height="16" /></b>
    </button>
  )
  const facts = [
    ['4bc50fc70d5d67f5.svg', 'How long', duration(trip) + ', 2 nights'],
    ['5b1953f250df9351.svg', 'Kind of trip', 'Private safari'],
    ['100b6fd43fad9b14.svg', 'Start and finish', 'Arusha'],
    ['d6410c308f6966c5.svg', 'Where you sleep', 'Lodge or tented camp'],
  ]
  const gallery = [
    ['059e1563eef24407-v2.webp', 'Safari vehicle and cheetahs on the Serengeti plains'],
    ['4a80aa5170fad1fc-v2.webp', 'Lions next to an NC Safaris vehicle'],
    ['a05b64830bd5ce42-v2.webp', 'Lionesses on a road in the Serengeti'],
  ]
  const dayPhotos = [
    ['3131b838b69206bc-v2.webp', 'e64bb33d125a7148-v2.webp', 'a05b64830bd5ce42-v2.webp'],
    ['47c7aa12474f4596-v2.webp', '771c827d3c88d089-v2.webp', 'ff3730a5e6ac84d5-v2.webp'],
    ['2a0be4f849acde05-v2.webp', '8e7ce86235664585-v2.webp', '458dd4e556a4829e.webp'],
  ]
  const campPhotos = [
    ['30e75395bae835ac-v2.webp', '94f0eb0bea98e173-v2.webp', '72510f321615687d-v2.webp'],
    ['94f0eb0bea98e173-v2.webp', '72510f321615687d-v2.webp', '30e75395bae835ac-v2.webp'],
  ]
  const meals = ['Lunch and dinner', 'Breakfast, lunch and dinner', 'Breakfast and lunch']
  return (
    <>
      <nav className="sticky trip-scroll" aria-label="Itinerary sections">
        <div data-name="Links">
          <a href="#overview">Overview</a>
          <a href="#route">Day by day</a>
          <a href="#price">Price</a>
          <a href="#more">More</a>
        </div>
        <div className="adventure-book">
          {rate && <span>From <strong>{dollars(rate)}</strong> per person</span>}
          {quote('Plan my safari')}
        </div>
      </nav>
      <section id="overview" className="adventure-overview">
        <div>
          <h2>{duration(trip)} <em>in Tanzania</em></h2>
          <p>{trip.description}</p>
          <p>{trip.note}</p>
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
            <img key={file} src={'/media/' + file} alt={label} loading="lazy" width="680" height="392" />
          ))}
          <a href="/gallery/" className="adventure-secondary">
            See all photos <span><img src="/media/4f2647c180be6a73.svg" alt="" width="16" height="16" /></span>
          </a>
        </div>
      </section>
      <section id="route" className="adventure-route">
        <h2>Day by <em>day</em></h2>
        <p>Three days from Arusha, with two nights near the Serengeti.</p>
        <div className="journey-layout">
          <AdventureRouteMap />
          <ol>
            {trip.days.map((day, i) => (
              <li key={day.title} className={i < 2 ? 'adventure-day with-stay' : 'adventure-day'}>
                <ItineraryPhotos files={dayPhotos[i]} label={'Day ' + (i + 1) + ' safari photo'} day={i + 1} />
                <div className="adventure-day-copy">
                  <h3>{day.title}</h3>
                  <p>{day.body}</p>
                  <span className="adventure-meals">
                    <img src="/media/42e0dc5c9e2ebc28.svg" alt="" width="21" height="21" /> {meals[i]}
                  </span>
                </div>
                {i < 2 && <div className="adventure-accommodation">
                  <ItineraryPhotos files={campPhotos[i]} label={'Night ' + (i + 1) + ' camp example photo'} />
                  <span className="adventure-stay-caption">Example stay</span>
                  <div className="adventure-stay-details">
                    <span><img src="/media/d6410c308f6966c5.svg" alt="" width="24" height="24" /></span>
                    <div><small>Where you sleep</small><strong>Lodge or tented camp</strong></div>
                  </div>
                </div>}
              </li>
            ))}
          </ol>
          <aside aria-label="Customize your safari">
            <div className="adventure-quote-photo">
              <img src="/media/7ac4a7411832fc62-v2.webp" alt="NC Safaris guide with guests" loading="lazy" width="380" height="330" />
            </div>
            <div className="adventure-quote-text">
              <h3>Make it <em>yours</em></h3>
              <p>Tell our team in Arusha when you want to go and who’s coming.</p>
              {quote('Request a quote')}
              <a href="https://wa.me/255755661512">
                <img src="/media/4641f56baa61d512.svg" alt="" width="24" height="24" /> Or chat with us on WhatsApp
              </a>
            </div>
          </aside>
        </div>
      </section>
      <section id="price" className="adventure-price">
        <h2>What’s in the <em>price</em></h2>
        <p className="adventure-price-lead">{price(trip)}</p>
        <div className="adventure-price-panels">
          <div className="adventure-rate-panel">
            <Rates trip={trip} showExtras={false} />
          </div>
          <div className="adventure-price-details">
            <div>
              <h3>Included</h3>
              <ul>
                {['Driver-guide', 'Pop-up roof safari vehicle', 'Park entry', 'Meals listed in the itinerary'].map(item => (
                  <li key={item}><span><img src="/media/75bf55b46020fd3c.svg" alt="" width="14" height="14" /></span>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Costs extra</h3>
              <dl>
                {trip.extras && <>
                  <div><dt>Single room supplement</dt><dd>from {dollars(Math.min(...trip.extras.singleRoom))}</dd></div>
                  <div><dt>Optional balloon flight</dt><dd>from {dollars(trip.extras.balloon[0])}</dd></div>
                </>}
                <div><dt>Tips and personal expenses</dt><dd>not included</dd></div>
                <div><dt>Nights outside the itinerary</dt><dd>not included</dd></div>
              </dl>
            </div>
          </div>
        </div>
        <p>Ask us to confirm the current rate and what it covers for your dates and group size.</p>
        {quote('Request a quote')}
      </section>
      <section id="more">
        <div className="adventure-more-heading">
          <h2>You might also <em>like</em></h2>
          <a href="/safaris/" className="adventure-secondary">
            See all trips <span><img src="/media/4f2647c180be6a73.svg" alt="" width="16" height="16" /></span>
          </a>
        </div>
        <div className="journey-grid adventure-related-grid">
          {relatedCards.map((card, i) => <div className="adventure-card-slot" key={i}>{card}</div>)}
        </div>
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
    <article className={itineraryDesign ? 'journeys adventure-itinerary' : 'journeys'}>
      <header className="journey-hero" data-name={itineraryDesign ? 'Hero' : undefined}>
        <img src={'/media/' + entry.image} fetchPriority="high" alt={alt(entry.image)} />
        {nav}
        <div className="journey-heading">
          <a href="/">Home</a>
          {parent && (
            <>
              {' '}
              / <a href={parent.path + '/'}>{itineraryDesign ? 'Itineraries' : parent.title}</a>
            </>
          )}
          {itineraryDesign && trip ? <>
            {' / Serengeti Adventure'}
            <h1>{trip.title.slice(0, -' Adventure'.length)} <em>Adventure</em></h1>
            <p>{trip.description}</p>
            <ul className="adventure-tags" aria-label="Trip details">
              <li>{duration(trip)}</li><li>Private safari</li><li>All year</li>
            </ul>
          </> : <>
            <h1>{entry.title}</h1>
            <p>{trip ? duration(trip) + ' • ' + price(trip) : entry.description}</p>
          </>}
        </div>
        {itineraryDesign?.heroBadge}
      </header>
      <div className="journey-content">
        {trip && (itineraryDesign ? <SerengetiAdventure trip={trip} relatedCards={itineraryDesign.relatedCards} /> : <TripPage trip={trip} />)}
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
