import sizes from './sizes.json'
import upgrades from './photo-upgrades.json'

type Photo = string | { localFile?: string | null; url?: string | null }
type Candidate = { src: string; width: number }
type Upgrade = { file: string; width: number; variants: number[] }

export const widePhotoSizes = '(max-width: 699px) max(95vw, 780px), (max-width: 1023px) 96vw, min(97vw, 1468px)'
export const cardPhotoSizes = '(max-width: 699px) 600px, (max-width: 1023px) 65vw, 780px'

function candidates(photo: Photo): Candidate[] {
  if (typeof photo !== 'string' && photo.url) {
    const source = new URL(photo.url)
    const original = Number(source.pathname.match(/-(\d+)x\d+\./)?.[1])
    const max = Math.min(original, 2944)
    return [...[480, 800, 1200, 1600, 2200].filter(width => width < max * 0.9), max]
      .map(width => {
        source.searchParams.set('w', String(width))
        source.searchParams.set('fit', 'max')
        source.searchParams.set('auto', 'format')
        source.searchParams.set('q', '86')
        return { src: source.href, width }
      })
  }

  const file = typeof photo === 'string' ? photo : photo.localFile!
  const upgrade = (upgrades as Record<string, Upgrade>)[file]
  const width = upgrade?.width ?? (sizes as Record<string, number>)[file]
  const variants = upgrade?.variants ?? (width ? [480, 800].filter(size => size < width) : [])
  const name = upgrade?.file ?? file
  return [
    ...variants.map(size => ({ src: '/media/' + size + '/' + name, width: size })),
    { src: '/media/' + name, width },
  ]
}

export function photoSource(photo: Photo) {
  return candidates(photo).at(-1)!.src
}

export function photoSources(photo: Photo, sizes: string, layout?: 'panorama') {
  const file = typeof photo === 'string' ? photo : photo.url ? undefined : photo.localFile
  // The 4.7:1 original works in the wide panorama, but wastes most of its pixels in a cover crop.
  const sources = candidates(file === 'c683a487d302e014.webp' && layout !== 'panorama'
    ? 'rongai-mountain-view.webp'
    : photo)
  const src = sources.at(-1)!.src
  return sources.length > 1
    ? { src, srcSet: sources.map(source => source.src + ' ' + source.width + 'w').join(', '), sizes }
    : { src }
}
