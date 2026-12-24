import './home-hero.css'

// This decorative layer sits over the original hero without participating in its layout.
export function HeroOpening() {
  return (
    <div className="safari-opening" aria-hidden="true">
      <picture>
        <source media="(max-width:699px)" srcSet="/media/serengeti-mobile-poster.webp" />
        <img className="opening-scene" src="/media/serengeti-wide-poster.webp" fetchPriority="high" alt="" />
      </picture>
      <svg width="100%" height="100%">
        <defs>
          <mask id="opening-windows">
            <rect width="100%" height="100%" fill="white" />
            <rect className="aperture" />
            <rect className="aperture" />
            <rect className="aperture" />
          </mask>
          <radialGradient id="sunset" r="72%">
            <stop stopColor="#69391f" />
            <stop offset="1" stopColor="#23140e" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#sunset)" mask="url(#opening-windows)" />
      </svg>
      <img className="opening-brand" src="/media/155182aad753fb97.webp" alt="" />
    </div>
  )
}
