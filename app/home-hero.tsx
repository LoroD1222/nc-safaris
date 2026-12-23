import type { ReactNode } from 'react'
import './home-hero.css'

const panels = [
  { label: 'Kilimanjaro', href: '/destinations/kilimanjaro/', photo: '8e1afab6e9444ff0.webp' },
  { label: 'Safaris', href: '/safaris/' },
  { label: 'Zanzibar', href: '/destinations/zanzibar/', photo: '21424ff2e028d791.webp' },
]

// One continuous scene behind three apertures keeps the horizon and the film in sync.
function Windows({ intro = false }: { intro?: boolean }) {
  const id = intro ? 'opening-windows' : 'panorama-windows'
  return (
    <svg className="safari-windows" width="100%" height="100%" aria-hidden="true">
      <defs>
        <mask id={id}>
          <rect x="-1%" y="-1%" width="102%" height="102%" fill="white" />
          {panels.map(({ label }) => <rect key={label} className="aperture" fill="black" />)}
        </mask>
        {intro && <radialGradient id="sunset" r="72%">
          <stop stopColor="#69391f" />
          <stop offset="1" stopColor="#23140e" />
        </radialGradient>}
      </defs>
      <rect x="-1%" y="-1%" width="102%" height="102%" fill="#fff7f0" mask={`url(#${id})`} />
      {intro && <rect className="sunset" width="100%" height="100%" fill="url(#sunset)" mask={`url(#${id})`} />}
    </svg>
  )
}

export function HomeHero({ nav, actions, reviews, description }: {
  nav: ReactNode, actions: ReactNode, reviews: string, description: string
}) {
  return (
    <section id="s24-57" data-section="Hero" data-name="Hero" className="section home-hero">
      {nav}
      <div className="safari-copy">
        <a href={reviews} rel="noopener noreferrer" className="safari-reviews">
          <img src="/media/b01798fe27ef7411.svg" width="22" height="22" alt="" />
          Read reviews on Tripadvisor
        </a>
        <h1>Your Tanzania safari, planned <em>around you</em></h1>
        <p>{description}</p>
        {actions}
      </div>
      <div className="safari-stage">
        <div className="safari-track">
          {panels.map(({ label, href, photo }) => (
            <div key={label} className="safari-panel">
              {photo ? <div className="panel-still" style={{ backgroundImage: `url(/media/800/${photo})` }} /> :
                <div className="safari-scene">
                  <picture>
                    <source media="(max-width:699px)" srcSet="/media/serengeti-mobile-poster.webp" />
                    <img src="/media/serengeti-wide-poster.webp" alt="Safari vehicle crossing open grassland" fetchPriority="high" />
                  </picture>
                  <video className="hero-film" muted playsInline loop preload="none" aria-hidden="true" />
                  <Windows />
                </div>}
              <a href={href} className="panel-link">
                <span>{label}<b aria-hidden="true">↗</b></span>
              </a>
              {!photo && <button className="film-control" type="button" hidden aria-label="Play background video">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                  <path className="play-mark" d="M7 4v16l13-8Z" />
                  <path className="pause-mark" d="M5 4h5v16H5zm9 0h5v16h-5z" />
                </svg>
              </button>}
            </div>
          ))}
        </div>
        <div className="panel-dots" role="group" aria-label="Choose a safari panel">
          {panels.map(({ label }, i) =>
            <button key={label} type="button" aria-label={`Show ${label}`} aria-pressed={i === 1} />)}
        </div>
      </div>
      <div className="safari-opening" aria-hidden="true">
        <picture>
          <source media="(max-width:699px)" srcSet="/media/serengeti-mobile-poster.webp" />
          <img className="opening-scene" src="/media/serengeti-wide-poster.webp" alt="" />
        </picture>
        <Windows intro />
        <img className="opening-brand" src="/media/155182aad753fb97.webp" alt="" />
      </div>
    </section>
  )
}
