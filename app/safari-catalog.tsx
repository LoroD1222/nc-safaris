import trips from '../data/trips.json'
import descriptions from '../data/descriptions.json'
import { type Trip } from '../sanity/itineraries'
import { cardPhotoSizes, photoSources } from '../data/photo-sources'

const summaries: Record<string, string> = {
  'Marangu route': 'Stay in mountain huts',
  'Rongai route': 'Approach from the north',
  'Umbwe route': 'A steep forest approach',
  'Northern Circuit route': 'Traverse the northern slopes',
}

const extraClimbs = trips.filter(trip => Object.hasOwn(summaries, trip.title))

export const catalogPageSize = 9
export const catalogTripCount = catalogPageSize + extraClimbs.length

export function ExtraClimbs({ trips }: { trips: Trip[] }) {
  return extraClimbs.map(original => {
    const trip: Trip = trips.find(item => item.path === original.path) ?? original
    const cms = trip.cms
    const rate = trip.usd ?? (trip.rates?.flat().some(Boolean) ? Math.min(...trip.rates.flat().filter(Boolean)) : null)
    return <a key={trip.path} className="layer picture card extra-climb"
      data-name={'Trip / ' + original.title} href={trip.path + '/'} hidden>
      <span className="art">
        <img {...photoSources(cms?.cover ?? trip.image, cardPhotoSizes)}
          alt={cms?.cover.alt ?? descriptions[trip.image] ?? ''} loading="lazy" />
        <span />
      </span>
      <span className="climb-days">{trip.duration} days</span>
      <span className="climb-caption">
        <strong>Kilimanjaro,<br />{trip.title}</strong>
        <span>{summaries[original.title]}</span>
        <b>{rate ? 'From $' + rate.toLocaleString('en-US') : 'Ask for price'}</b>
      </span>
      <img className="climb-corner" alt="" src="/media/905bde88322a9e18.svg" loading="lazy" />
      <span className="climb-open" data-name="Open">
        <img src="/media/1534b8bfb277dd91.svg" alt="" loading="lazy" />
      </span>
    </a>
  })
}

export function CatalogPagination() {
  const pages = Math.ceil(catalogTripCount / catalogPageSize)
  return (
    <nav className="catalog-pagination" data-page-size={catalogPageSize} aria-label="Safari catalog pages">
      <button type="button" data-catalog-step="-1" aria-label="Previous page" disabled>
        <img src="/media/068f1747beddd9f3.svg" width="22" height="22" alt="" />
      </button>
      {Array.from({ length: pages }, (_, index) => (
        <button key={index} type="button" data-catalog-page={index + 1} aria-label={`Page ${index + 1}`}
          aria-current={index === 0 ? 'page' : undefined}>
          {index + 1}
        </button>
      ))}
      <button type="button" data-catalog-step="1" aria-label="Next page">
        <img src="/media/52bb83b98a99597a.svg" width="22" height="22" alt="" />
      </button>
    </nav>
  )
}
