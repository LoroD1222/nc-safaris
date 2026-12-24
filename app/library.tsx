import type { ReactNode } from 'react'
import dynamic from 'next/dynamic'
import plannerStyles from './plan-your-trip/planner.module.css'
import trips from '../data/trips.json'
import guides from '../data/guides.json'
import media from '../data/recovered-media.json'
import descriptions from '../data/descriptions.json'
import pages from '../data/pages.json'
import './library.css'

const TripPlanner = dynamic(() => import('./plan-your-trip/trip-planner').then(module => module.TripPlanner))
export const planner = {
  path: '/plan-your-trip',
  title: 'Plan your Tanzania safari',
  description: 'Choose your safari, Kilimanjaro trek or Zanzibar stay and share your dates, group and budget with our team in Arusha.',
  image: 'a1971bcc9c44ffcc.webp',
}

const groups = [
  {
    path: '/tanzania-safari-itineraries',
    title: 'Tanzania safaris',
    description:
      'Choose a short stay in one park or follow a longer route from Lake Eyasi to the Serengeti, Ngorongoro and Tarangire.',
    image: '9f70f37def8e226e.webp',
  },
  {
    path: '/mt-kilimanjaro',
    title: 'Kilimanjaro routes',
    description:
      'Compare six ways up Kilimanjaro, from nights in the Marangu huts to a long traverse of the northern slopes.',
    image: 'fe4e8edc5ea79969.webp',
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
  image: '3131b838b69206bc.webp',
}
const field = {
  path: '/gallery/from-the-field',
  title: 'From the field',
  description:
    'Wildlife and landscapes from the NC Safaris photo collection. Select a photograph to see it in full.',
  image: '9c470015899ec19e.webp',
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
const groupOf = (t: Trip) => groups.find((g) => g.path === '/' + t.category)!
const photos = media.filter((m) => m.image)
const alt = (image: string) => photos.find((m) => m.image === image)?.alt || descriptions[image] || ''
const dollars = (n: number) => '$' + n.toLocaleString('en-US')
const duration = (t: Trip) => t.duration + (t.duration === '1' ? ' day' : ' days')
function price(t: Trip) {
  const min = t.rates ? Math.min(...t.rates.flat().filter(Boolean)) : t.usd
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
export function ExploreLinks({ gap }: { gap?: number }) {
  return (
    <nav className="explore-links" aria-label="More from NC Safaris"
      style={gap ? { '--footer-gap': gap + 'px' } as React.CSSProperties : undefined}>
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
      {trip.extras && (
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
  const same = trips.filter((o) => o.category === t.category && o !== t)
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
              (t.category === 'mt-kilimanjaro' ? '139e431a389a7344.webp' : '7ac4a7411832fc62.webp')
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
        <Grid items={same.slice(0, 3)} />
      </section>
    </>
  )
}
export function LibraryPage({ entry, nav }: { entry: Entry; nav: ReactNode }) {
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
    <article className="journeys">
      <header className="journey-hero">
        <img src={'/media/' + entry.image} fetchPriority="high" alt={alt(entry.image)} />
        {nav}
        <div>
          <a href="/">Home</a>
          {parent && (
            <>
              {' '}
              / <a href={parent.path + '/'}>{parent.title}</a>
            </>
          )}
          <h1>{entry.title}</h1>
          <p>{trip ? duration(trip) + ' • ' + price(trip) : entry.description}</p>
        </div>
      </header>
      <div className="journey-content">
        {trip && <TripPage trip={trip} />}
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
