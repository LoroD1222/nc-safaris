import descriptions from '../../data/descriptions.json'
import homePreviews from '../../data/home-previews.json'
import { cardPhotoSizes, photoSource, photoSources, widePhotoSizes } from '../../data/photo-sources'
import fs from 'node:fs'
import { notFound } from 'next/navigation'
import { draftMode } from 'next/headers'
import { createElement, CSSProperties, ReactNode } from 'react'
import pages from '../../data/pages.json'
import { library, libraryFor, LibraryPage, tripFor, ExploreLinks, planner, relatedTripsFor, ItineraryRouteSection, ItineraryPrice, duration, durationWithNights, dollars, lowestRate, price } from '../library'
import { getTrips, hasSanity, bundledTrips, type Trip } from '../../sanity/itineraries'
import { framedPath } from '../../sanity/itinerary-model.mjs'
import { base } from '../config'
import { HeroOpening } from '../home-hero'
import { SerengetiGallery } from '../serengeti-gallery'
import { CatalogPagination, catalogPageSize, catalogTripCount, ExtraClimbs } from '../safari-catalog'
import { whatsappUrl as wa } from '../whatsapp-widget'
import { planningLabel } from '../planning-cta'
import { bookingTerms, privacyPolicy } from '../policies'

type Layer = {
  name: string
  id: string
  x: number
  y: number
  w: number
  h: number
  style: CSSProperties
  children: Layer[]
  file?: string
  svg?: boolean
  link?: string
  answer?: string
  variants?: Layer[]
  photos?: string[]
  overlay?: string
  crop?: CSSProperties
  runs?: { text: string; style: CSSProperties }[]
}
type Props = { params: Promise<{ slug?: string[] }> }
export function generateStaticParams() {
  if (hasSanity) return []
  return [...pages, ...library].map((p) => ({ slug: p.path.split('/').filter(Boolean) }))
}
async function content({ params }: Props) {
  const path = '/' + ((await params).slug || []).join('/')
  const preview = hasSanity && !!process.env.SANITY_API_PREVIEW_TOKEN && (await draftMode()).isEnabled
  const trips = await getTrips(preview ? path : undefined)
  const trip = trips.find(item => item.path === path)
  const entry = libraryFor(trips).find(p=>p.path===path)
  const page = pages.find((p) => p.path === (entry ? '/safaris' : path))
  if (!page) notFound()
  const root: Layer = JSON.parse(fs.readFileSync('data/' + page.id.replace(':', '-') + '.json', 'utf8'))
  const image = root.children.find((c) => c.name === 'Hero')?.file || '4a80aa5170fad1fc-v2.webp'
  return { ...page, ...entry, entry, root, trips, trip, preview, image: entry?.image || image, url: base + path + (path === '/' ? '' : '/') }
}
export async function generateMetadata(props: Props) {
  const p = await content(props),
    title = (p.trip?.cms?.seoTitle ?? ((p.trip?.cms?.title ?? p.title) + (p.path.startsWith('/day-trips/') ? ' day trip' : ''))) + ' | NC Safaris'
  const description = p.trip?.cms?.seoDescription ?? p.trip?.cms?.description ?? p.description
  const shareImage = photoSource(p.trip?.cms?.cover ?? p.image)
  const absoluteImage = new URL(shareImage, base).href
  return {
    title,
    description,
    ...(p.preview ? { robots: { index: false, follow: false } } : {}),
    alternates: { canonical: p.url },
    twitter: { card: 'summary_large_image', title, description, images: [absoluteImage] },
    openGraph: {
      title,
      description,
      url: p.url,
      siteName: 'NC Safaris',
      type: 'website',
      images: [absoluteImage],
    },
  }
}
const tripadvisor =
  'https://www.tripadvisor.com/Attraction_Review-g297913-d23772703-Reviews-NC_SAFARIS_LIMITED-Arusha_Arusha_Region.html'
const email = 'mailto:info@ncsafaris.com'
const links: Record<string, string> = {
  Logo: '/',
  Instagram: 'https://www.instagram.com/ncsafaris/',
  'Tripadvisor badge': tripadvisor,
  'Tripadvisor rating': tripadvisor,
  'Fact / 5.0': tripadvisor,
  Questions: '/#s35-359',
  'Privacy policy': privacyPolicy.path + '/',
  'Terms and conditions': bookingTerms.path + '/',
  'Email link': email,
  'WhatsApp link': wa,
  'Send an email': email,
  'Chat on WhatsApp': wa,
  Open: '/gallery',
  'Offer / Safaris': '/safaris',
  'Offer / Zanzibar': '/destinations/zanzibar',
  'Offer / Kilimanjaro': '/destinations/kilimanjaro',
}
const label = (n: Layer): string =>
  n.runs ? n.runs.map((r) => r.text).join('') : n.children.map(label).join(' ').trim()
const cardRows = new Set(['Guide cards', 'Seasons', 'Sleep and pack', 'Photo collage', 'Animal guide', 'Animals'])
const cardStacks = new Set(['Parks', 'Months', 'Options', 'Place cards'])
const fields: Record<string, string[]> = {
  'Trip type': ['All trips', 'Safaris', 'Great Migration', 'Kilimanjaro', 'Safari and beach'],
  Place: ['Everywhere', 'Serengeti', 'Ngorongoro', 'Tarangire', 'Kilimanjaro', 'Zanzibar'],
  Days: ['Any length', '3–4 days', '5–6 days', '7+ days'],
  Budget: ['Any budget', 'Under $1,000', '$1,000–2,000', 'Over $2,000'],
}
function Inquiry() {
  return (
    <>
      <dialog id="planner" aria-labelledby="form-title">
        <button className="close" aria-label="Close">
          ×
        </button>
        <h2 id="form-title">Plan my safari</h2>
        <form method="post" action="/api/enquiry/">
          <label className="trap" aria-hidden="true">
            Leave blank
            <input name="website" autoComplete="off" tabIndex={-1} />
          </label>
          <label>
            Trip or destination
            <input name="trip" pattern=".*\S.*" required maxLength={120} />
          </label>
          <label>
            Your name
            <input autoComplete="name" name="guest" required maxLength={80} pattern=".*\S.*" />
          </label>
          <label>
            Email
            <input type="email" autoComplete="email" name="email" required maxLength={180} />
          </label>
          <label>
            Travel plans
            <textarea
              name="plans"
              required
              maxLength={600}
              placeholder="Dates, group size and anything you’d like to see"
            />
          </label>
          <p id="delivery-note">Prepare a draft for info@ncsafaris.com. Review it and send it from your email app.</p>
          <button className="submit">Prepare email</button>
          <button className="draft-option" type="button" hidden>Prepare an email draft instead</button>
          <div role="status" aria-live="polite" />
          <a hidden id="draft" href="mailto:info@ncsafaris.com">
            Open email app →
          </a>
        </form>
      </dialog>
      <dialog id="viewer" aria-label="Safari photos">
        <button className="close" aria-label="Close">
          ×
        </button>
        <img alt="" />
        <button data-step="-1" aria-label="Previous photo">
          ‹
        </button>
        <button data-step="1" aria-label="Next photo">
          ›
        </button>
        <p aria-live="polite" />
      </dialog>
    </>
  )
}
const slug = (id: string) => 's' + id.replace(':', '-')
const jsonLd = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')
export default async function Page(props: Props) {
  const page = await content(props)
  const { trip: pageTrip, trips } = page
  const { root } = page
  const planLabel = planningLabel(page.path)
  const framed = page.path === framedPath ? pageTrip?.cms : undefined
  const frameCopy = framed ? new Map<string, string>([
    ['114:671', framed.title],
    ['114:672', framed.heroDescription ?? framed.description],
    ['114:691', duration(pageTrip!)],
    ['114:709', price(pageTrip!)],
    ['114:718', framed.overviewTitle ?? 'Wait for the crossing'],
    ['114:719', framed.overviewParagraphs[0] ?? framed.description],
    ['114:720', framed.overviewParagraphs[1] ?? framed.note ?? ''],
    ['114:729', durationWithNights(pageTrip!, framed.facts?.nights)],
    ...[
      ['114:739', framed.facts?.kind], ['114:747', framed.facts?.startFinish],
      ['114:757', framed.facts?.bestTime], ['114:767', framed.facts?.stay], ['114:774', framed.facts?.children],
    ].filter((pair): pair is [string, string] => typeof pair[1] === 'string'),
    ...['114:950', '114:955', '114:960', '114:965', '114:970', '114:975']
      .map((id, i): [string, string] => [id, framed.pricing.included[i] ?? '']),
    ...['114:980', '114:983', '114:986', '114:989']
      .flatMap((id, i): [string, string][] => [[id, framed.pricing.extras[i]?.label ?? ''],
        ['114:' + (Number(id.split(':')[1]) + 1), framed.pricing.extras[i]?.detail ?? '']]),
  ]) : undefined
  const sections = root.children.filter((c) => !c.name.startsWith('Brush')).sort((a, b) => a.y - b.y)
  const brushes = root.children.filter((c) => c.name.startsWith('Brush'))
  const heroTripLink = page.path === '/destinations/kilimanjaro'
    ? { label: 'Climb routes', href: '/mt-kilimanjaro/' }
    : page.path === '/destinations/zanzibar'
      ? { label: 'Zanzibar trips', href: '#' + slug(sections.find(section => section.name === 'Trips')!.id) }
      : undefined
  let h1 = !!page.entry
  function render(
    n: Layer,
    parent: string,
    area: string,
    locked = false,
    level = 0,
    extra: CSSProperties = {},
    variant = false,
    cardTrip?: Trip,
  ): ReactNode {
    const { name, children: kids } = n
    if (n.id === '122:1605') return <SerengetiGallery key={n.id}/>
    if (n.id === '114:925' && framed && (framed.pricing.included.length !== 6 || framed.pricing.extras.length !== 4))
      return <div key={n.id} className="cms-framed-price"><ItineraryPrice trip={pageTrip!} sectionId={slug(n.id)} /></div>
    if (n.id === '114:828' && pageTrip) {
      // Keep the copy and photography from the approved Northern Serengeti frame.
      const columns = kids.find(child => child.name === 'Columns')!
      const days = columns.children.find(child => child.name === 'Days')!.children
      const quote = columns.children[0].children.find(child => child.name === 'Make it yours')!
      return <ItineraryRouteSection key={n.id} sectionId={slug(n.id)} trip={pageTrip} framed
        intro={label(kids.find(child => child.name === 'Heading')!.children[1])}
        quoteNote={label(quote.children.find(child => child.runs && child.name !== 'Make it yours')!)}
        days={days.map((day, index) => {
          const nodes = (node: Layer): Layer[] => [node, ...node.children.flatMap(nodes)]
          const photo = nodes(day.children[0]).find(child => child.photos)?.photos
          const text = nodes(day.children[1]).filter(child => child.runs).map(label)
          const accommodation = day.children.find(child => child.name === 'Accommodation')
          const stayNodes = accommodation ? nodes(accommodation) : []
          const stayPhotos = stayNodes.find(child => child.photos)?.photos
          const [, stayName, detail] = stayNodes.filter(child => child.runs).map(label)
          return {
            title: text[0], body: text[1], meals: text[2], photos: photo,
            stay: stayPhotos && { name: stayName, detail, photos: stayPhotos.map((_, i) => stayPhotos[(index + i) % stayPhotos.length]) },
          }
        })} />
    }
    const top = level === 0
    const isText = !!n.runs,
      size = Number(n.style.fontSize || 0)
    let tag = top ? 'section' : 'div',
      href = n.link,
      action = '',
      aria = '',
      value = ''
    let style = {
      ...n.style,
      left: n.x,
      top: n.y,
      width: n.w,
      height: n.h,
      '--w': n.w + 'px',
      '--h': n.h + 'px',
      ...extra,
    } as CSSProperties
    const classes = ['layer']
    const testimonialRail = name === 'Reviews' && area === 'Testimonials'
    const wildlifeRail = name === 'Animals' || name === 'Animal guide'
    if (testimonialRail || cardRows.has(name) ||
        (name === 'Cards' && (area === 'Things to do' || area === 'Price')) ||
        (name === 'Reasons' && area === 'Why us') ||
        (name === 'Row' && parent === 'Place cards') ||
        (name === 'Photos' && kids.some(child => child.name === 'Photo A'))) classes.push('card-row')
    if (!isText && (cardStacks.has(name) || (name === 'Routes' && area === 'Wildlife'))) classes.push('card-stack')
    if (area === 'Photos band' && parent === 'Photos' && name.startsWith('Photo /')) {
      // The desktop mosaic uses 324 × 300 tiles with 20 px gaps in the source frame.
      style = {
        ...style,
        '--photo-column': Math.round(n.x / 344) + 1,
        '--photo-row': Math.round(n.y / 320) + 1,
        '--photo-columns': Math.round(n.w / 344),
        '--photo-rows': Math.round(n.h / 320),
      } as CSSProperties
    }
    if (testimonialRail) {
      classes.push('testimonial-rail')
      aria = 'Guest reviews'
    }
    if (wildlifeRail) aria = 'Wildlife photos'
    if (name === 'Portrait') classes.push('guide-photo')
    if (top) {
      tag = name === 'Footer' ? 'footer' : 'section'
      classes.push('section')
    }
    if (name === 'Nav') {
      tag = 'nav'
      classes.push('nav')
    }
    if (isText && parent === 'Portrait' && /^[NJK]$/.test(label(n))) return null
    if (isText) {
      tag = 'span'
      classes.push('copy')
      if (n.h < size * 1.75) classes.push('line')
      if (size >= 52 && name !== '5.0' && n.style.fontFamily === 'Caprasimo') {
        tag = !h1 ? 'h1' : 'h2'
        h1 = true
      }
      if (
        size >= 28 &&
        size < 52 &&
        n.style.fontWeight === 700 &&
        !locked &&
        area !== 'Hero' &&
        area !== 'Ratings'
      )
        tag = 'h3'
      if (tag === 'h2' && area === 'Destinations' && variant) tag = 'h3'
      if (label(n).includes('info@ncsafaris.com')) href = email
      if (label(n).startsWith('+255')) href = wa
      if (name === 'Contact') {
        if (parent === 'Links (glass)') href = planner.path + '/'
        else if (page.entry && area === 'Footer') href = '/contact-us/'
        else action = 'plan'
      }
      if (name === 'Day trips') href = '/day-trips/'
      if (page.entry && name === 'Safaris') href = '/safaris/'
    }
    if (!href && (!isText || area === 'Footer') && !(name === 'Questions' && !isText)) href = links[name]
    if (name === 'Logo' && parent !== 'Brand' && parent !== 'Left') href = undefined
    if (name === 'Fill in the form' || (name.startsWith('Button /') && label(n) === 'Plan my safari'))
      href = planner.path + '/'
    else if (name.startsWith('Button /') && area === 'Hero' && heroTripLink && label(n) === 'See the trips')
      href = heroTripLink.href
    else if (name.startsWith('Button /') && !href) action = 'plan'
    const trip = /^(Trip|Route) \/ /.test(name) ? tripFor(name, trips) : undefined
    if (trip) href = trip.path + '/'
    else if ((name.startsWith('Trip /') && !href) || name.startsWith('Route /')) {
      value = name.split(' / ')[1]
      action = 'plan'
    }
    if (name.startsWith('Review /')) href = area === 'Testimonials' ? '/reviews' : tripadvisor
    if (area === 'Photos band' && n.file && name.startsWith('Photo / ')) {
      action = 'photo'
      aria = name.replace('Photo / ', '')
    }
    if (name.startsWith('Tab /')) {
      action = 'tab'
      value = label(n)
    }
    if (name === 'Search' || name === 'Previous trips' || name === 'Next trips') {
      action = name
      href = undefined
    }
    if (name === 'Previous' || name === 'Next' || (name.startsWith('Card /') && !name.includes('active'))) {
      action = area === 'Destinations' ? 'destination' : 'slide'
      value = /previous/i.test(name) ? '-1' : '1'
      aria = name
    }
    if (name.includes('(active)') && name.startsWith('Card /'))
      href = '/destinations/' + name.split(' ')[2].toLowerCase().replace('ngorongoro', 'ngorongoro-crater')
    if (name === 'Page numbers' && page.path === '/safaris') return <CatalogPagination key={n.id} />
    if (name === 'Sort')
      return (
        <label key={n.id} className="layer sort" style={style}>
          Sort by{' '}
          <select aria-label="Sort by">
            {(area === 'Safaris'
              ? ['Recommended', 'Price low to high', 'Shortest first']
              : ['Newest first', 'Oldest first']
            ).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )
    if (name === 'Questions' && !isText)
      return (
        <div key={n.id} className="layer questions" style={style}>
          {kids.map((q, i) => (
            <details key={q.id} name="faq" open={i === 0}>
              <summary>{label(q.children[0])}</summary>
              <p>{q.answer}</p>
            </details>
          ))}
        </div>
      )
    if (name === 'Destination slider' && n.variants)
      return (
        <div key={n.id} className="layer carousel" style={style}>
          {n.variants.map((v, i) => (
            <div key={v.id} hidden={i !== 1}>
              {render(v, name, area, false, level + 1, { left: 0, top: 0 }, true)}
            </div>
          ))}
        </div>
      )
    if (variant && name.startsWith('Button /'))
      href = '/destinations/' + area.toLowerCase().replace('ngorongoro', 'ngorongoro-crater')
    if (name.startsWith('Destination=')) area = name.split('=')[1]
    if (
      (variant && ['Next', 'Previous'].includes(name)) ||
      (variant && name.startsWith('Card /') && !name.includes('active'))
    )
      action = 'destination'
    if (parent === 'Links (glass)' && !href && !action) href = page.path
    if (locked) {
      href = undefined
      action = ''
    }
    if (href || action) {
      tag = href ? 'a' : 'button'
      if (!label(n)) aria = aria || (name === 'Logo' ? 'NC Safaris home' : name)
      if (name.startsWith('Button /') || name.startsWith('Tab /')) classes.push('pill')
      if (/^(Trip|Place|Review|Route|Park) \/ /.test(name) || action === 'photo') classes.push('card')
    }
    if (n.file && !n.svg) classes.push('picture')
    if (n.photos) classes.push('slides')
    if (
      n.w > 700 &&
      !isText &&
      !n.file &&
      !/Nav|slider|Carousel|Track|Day photos|Camp photos|Photo collage|Photos$|Page menu/.test(name)
    )
      classes.push('wide')
    if (name === 'Photos' && area === 'Photos band') classes.push('mosaic')
    if (name === 'Review cards') classes.push('review-grid')
    if (n.w >= 350 && !n.file && kids.some((c) => c.runs) && !isText) classes.push('prose')
    if (name === 'Page menu (sticky)') classes.push('sticky')
    const children: ReactNode[] = []
    if (n.file) {
      const frameImageIndex = ['114:776', '114:777', '114:778'].indexOf(n.id)
      const cmsPhoto = n.id === '114:656' ? framed?.cover
        : frameImageIndex !== -1 ? framed?.gallery[frameImageIndex] : (trip?.cms?.cover.url ? trip.cms.cover : undefined)
      const changedPhoto = cmsPhoto && (cmsPhoto.url || cmsPhoto.localFile !== n.file)
      const twende = name === 'CTA' && (
        n.file === 'bcce619f0d112733.webp' ||
        n.file === 'a3889b88253a8304.webp' ||
        n.file === 'b2d033791c19f3fb-v2.webp'
      )
      const file = twende ? 'serengeti-dawn.webp' : n.file
      const preview = page.path === '/' && !twende && (homePreviews as Record<string, string>)[n.file]
      const slot = Math.ceil(n.w * Math.max(1, parseFloat(String(n.crop?.width || 100)) / 100))
      const imageSizes = name === 'Hero' || name === 'CTA' ? widePhotoSizes
        : /^(Trip|Route|Park) \/ /.test(name) ? cardPhotoSizes
          : `(max-width: 600px) ${Math.min(slot, n.h > 320 ? 560 : 440)}px, (max-width: 1023px) ${Math.min(slot, 800)}px, ${slot}px`
      const responsive = n.photos ? { src: photoSource(file) }
        : photoSources(changedPhoto ? cmsPhoto : file, imageSizes, name === 'Photo B' ? 'panorama' : undefined)
      const alt = n.svg
        ? ''
        : name === 'Logo'
          ? 'NC Safaris'
          : name.startsWith('Photo /')
            ? name.slice(8)
            : name === 'Portrait'
              ? parent.replace('Guide / ', '') + ', NC Safaris guide'
            : name === 'Hero'
              ? descriptions[n.file] || page.title
              : name.startsWith('Animal ')
                ? label(n).split('Swahili')[0].trim()
                : descriptions[n.file] || ''
      const homeHero = top && name === 'Hero' && page.path === '/'
      children.push(
        <span className={twende ? 'art twende-photo' : 'art'} key="art" style={preview ? {
          '--placeholder': `url(data:image/webp;base64,${preview})`,
        } as CSSProperties : undefined}>
          <img
            {...responsive}
            alt={twende ? '' : changedPhoto ? cmsPhoto.alt : alt}
            width={Math.round(n.w)}
            height={Math.round(n.h)}
            style={twende || changedPhoto ? undefined : n.crop}
            loading={
              area === 'Hero' || name === 'Logo' || (n.y < 400 && area === 'Photos band') ||
              (page.path === '/' && n.svg && !variant) ? 'eager' : 'lazy'
            }
            fetchPriority={name === 'Hero' ? 'high' : 'auto'}
          />
          {homeHero && <video className="hero-film" muted playsInline loop disablePictureInPicture disableRemotePlayback preload="none" aria-hidden="true" />}
          {n.overlay && <span style={{ background: n.overlay }} />}
        </span>,
      )
      if (homeHero) children.push(<HeroOpening key="opening" />)
    }
    if (isText) {
      let body: ReactNode = n.runs!.map((r, i) => (
        <span
          className={page.path.startsWith('/destinations/') && n.style.fontFamily === 'Caprasimo' &&
            r.style.color === '#c16d34' ? 'destination-heading-accent' : undefined}
          style={r.style}
          key={i}
        >
          {r.text}
        </span>
      ))
      const replacements: Record<string, string> = {
        'Showing 9 of 13 trips': `Showing ${catalogPageSize} of ${catalogTripCount} trips`,
      }
      if (area === 'Routes' || page.path === '/destinations/kilimanjaro') {
        const route = tripFor(parent, trips)
        if (route && label(n)==='Ask us') body = route.duration+' days'
        if (route && label(n)==='Ask for price' && route.usd) body = 'From $'+route.usd.toLocaleString('en-US')
      }
      const copy = label(n)
      if (copy === 'Plan my safari') body = planLabel
      if (copy === 'See the trips' && area === 'Hero' && heroTripLink) body = heroTripLink.label
      const edited = frameCopy?.get(n.id)
      if (edited !== undefined && edited !== copy) body = edited
      if (cardTrip?.cms) {
        const bundled = bundledTrips.find(trip => trip.path === cardTrip.path)
        const amount = lowestRate(cardTrip)
        if (/^\d+(?:–\d+)? days?$/.test(copy) && duration(cardTrip) !== copy) body = duration(cardTrip)
        if (/^From \$|^Ask for price$/.test(copy)) {
          const updated = amount ? 'From ' + dollars(amount) : 'Ask for price'
          if (updated !== copy) body = updated
        }
        if (bundled && bundled.title !== cardTrip.title && copy.replaceAll('\n', ' ').includes(bundled.title))
          body = copy.replaceAll('\n', ' ').replace(bundled.title, cardTrip.title)
      }
      if (Object.hasOwn(replacements,label(n))) body = replacements[label(n)]
      if (label(n).startsWith('Home  /'))
        body = label(n)
          .split('  /  ')
          .map((v, i, a) =>
            i === a.length - 1 ? (
              v
            ) : (
              <span key={i}>
                <a href={i === 0 ? '/' : v === 'Destinations' ? '/destinations' : '/safaris'}>{v}</a> /{' '}
              </span>
            ),
          )
      children.push(body)
    } else if (name === 'Review cards') {
      children.push(...kids.flatMap(row => row.children).map(card =>
        render(card, name, area, false, level + 1)
      ))
    } else if (!n.svg)
      children.push(
        ...kids.map((c) => render(c, name, area, locked || !!(href || action), level + 1, {}, variant, trip ?? cardTrip)),
      )
    if (name.startsWith('Filter /')) {
      const field = name.slice(9)
      children.push(
        <select key="select" aria-label={field} data-field={field}>
          {fields[field].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>,
      )
    }
    if (name === 'Links (glass)')
      children.push(<a key="mobile-plan" className="mobile-plan" href={planner.path + '/'}>{planLabel}</a>)
    if (name === 'Nav')
      children.push(
        <button key="menu" className="menu" aria-label="Navigation menu" aria-expanded="false">
          ☰
        </button>,
      )
    if (name === 'Trips' && area === 'Safaris')
      children.push(<ExtraClimbs key="extra-climbs" trips={trips} />)
    if (name === 'More reviews' && area === 'Testimonials')
      children.push(
        <div key="controls" className="testimonial-controls" role="group" aria-label="Browse guest reviews">
          <button type="button" aria-label="Previous guest review" aria-controls="testimonial-reviews"
            data-action="testimonial-scroll" data-value="-1">
            <img src="/media/10121b6ea89b6780.svg" alt="" width="18" height="18" />
          </button>
          <button type="button" aria-label="Next guest review" aria-controls="testimonial-reviews"
            data-action="testimonial-scroll" data-value="1">
            <img src="/media/f8b4b7cbdacd2499.svg" alt="" width="18" height="18" />
          </button>
        </div>,
      )
    if (name === 'Legal' && area === 'Footer')
      children.push(
        <a
          key="website-credit"
          className="footer-credit"
          href="https://www.safaridigital.co.tz/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Website by Safari Digital"
        >
          <span>Website by</span>
          <img src="/safari-digital-elephant.svg" alt="" width={317} height={248} />
        </a>,
      )
    if (name === 'Tabs')
      children.push(
        <span key="empty" className="empty" role="status" hidden>
          No matches. <button data-action="reset">Clear filters</button>
        </span>,
      )
    if (top && !(name === 'Footer' && page.entry === planner))
      for (const b of brushes.filter((b) => b.name.startsWith('Brush edge / ' + name + ' ')))
        children.push(render(b, name, area, false, 1, { left: b.x - n.x, top: b.y - n.y }))
    return createElement(
      tag,
      {
        key: n.id,
        id: top ? slug(n.id) : testimonialRail ? 'testimonial-reviews' : undefined,
        className: classes.join(' '),
        style,
        'data-name': name,
        'aria-live': name === 'Count' && area === 'Safaris' ? 'polite' : undefined,
        'data-node-id': isText || href || action ? n.id : undefined,
        'data-section': top ? name : undefined,
        'data-action': action || undefined,
        'data-value': value || undefined,
        'data-photos': n.photos?.map(photoSource).join(','),
        'data-descriptions': n.photos && JSON.stringify(n.photos.map(file=>descriptions[file] || '')),
        'aria-label': aria || undefined,
        role: testimonialRail || wildlifeRail ? 'region' : undefined,
        tabIndex: wildlifeRail ? 0 : undefined,
        rel: href?.startsWith('https://') ? 'noopener noreferrer' : undefined,
        'aria-pressed': action === 'tab' ? name.includes('active') : undefined,
        href,
        'aria-current': href === page.path ? 'page' : undefined,
      },
      ...children,
    )
  }
  const itineraryReference: Layer | undefined = page.entry && pageTrip
    ? JSON.parse(fs.readFileSync('data/114-655.json', 'utf8'))
    : undefined
  const climbBanner = itineraryReference && pageTrip?.category === 'mt-kilimanjaro'
    ? (JSON.parse(fs.readFileSync('data/124-3998.json', 'utf8')) as Layer).children.find(n => n.name === 'CTA')
    : undefined
  const itineraryBanner = climbBanner ?? itineraryReference?.children.find(n => n.name === 'CTA')
  const itineraryCards = itineraryReference
    ? sections.find(n => n.name === 'Safaris')!.children.find(n => n.name === 'Trips')!.children
    : []
  const itineraryDesign = itineraryReference && {
    heroBadge: itineraryReference.children
      .find(n => n.name === 'Hero')!.children
      .filter(n => n.name === 'Cut-out corner' || n.name === 'Tripadvisor badge')
      .map(n => render(n, 'Hero', 'Hero', false, 1)),
    relatedCards: relatedTripsFor(pageTrip!, trips).map(trip => {
      const card = itineraryCards.find(n => tripFor(n.name, trips)?.path === trip.path)
      return card && render(card, 'Trips', 'More trips', false, 1)
    }),
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: pageTrip?.title ?? page.title,
            url: page.url,
            description: page.description,
            publisher: {
              '@type': 'TravelAgency',
              name: 'NC Safaris',
              url: base,
              email: 'info@ncsafaris.com',
              telephone: '+255755661512',
            },
          }),
        }}
      />
      {page.path !== '/' && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({
          '@context':'https://schema.org', '@type':'BreadcrumbList',
          itemListElement: [...pages,...libraryFor(trips)].filter(p=>p.path==='/' || p.path===page.path || page.path.startsWith(p.path+'/'))
            .sort((a,b)=>a.path.length-b.path.length)
            .map((p,i)=>({'@type':'ListItem',position:i+1,name:p.path==='/'?'Home':p.path===pageTrip?.path?pageTrip.title:p.title,item:base+p.path+(p.path==='/'?'':'/')}))
        })}} />
      )}
      <main data-page={page.path} id="s93-259-top">
        {page.preview && <p className="cms-preview">Sanity draft preview · <a href="/api/sanity/exit-preview/">Exit preview</a></p>}
        {page.entry ? <>
          <LibraryPage
            entry={page.entry}
            trips={trips}
            nav={page.entry !== planner && render(sections.find(s=>s.name==='Hero')!.children.find(c=>c.name==='Nav')!, 'Hero','Hero',false,1)}
            itineraryDesign={itineraryDesign}
          />
          {itineraryBanner ? render(itineraryBanner, '', 'CTA', false, 0, {
            top: 0, left: 0, marginLeft: itineraryBanner.x, marginTop: 80, marginBottom: 140,
          }) : page.entry !== planner && <ExploreLinks />}
          {render(sections.find(s=>s.name==='Footer')!, '', 'Footer', false, 0, {top:0,left:0})}
        </> : sections.map((n, i) =>
          render(n, '', n.name, false, 0, {
            top: 0,
            left: 0,
            marginTop: n.y - (i ? sections[i - 1].y + sections[i - 1].h : 0),
            marginLeft: n.x,
          }),
        )}
      </main>
      <Inquiry />
    </>
  )
}
