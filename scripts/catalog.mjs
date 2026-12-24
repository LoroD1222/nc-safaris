import fs from 'node:fs'
const dir = 'nc-audit/reference/'
const read = (name) => JSON.parse(fs.readFileSync(dir + name + '.json'))
const pages = JSON.parse(fs.readFileSync('nc-audit/frames.json'))
const paths = [
  '/',
  '/safaris',
  '/gallery',
  '/safaris/northern-serengeti-river-crossing',
  '/reviews',
  '/destinations',
  ...[
    'serengeti',
    'ngorongoro-crater',
    'tarangire',
    'lake-manyara',
    'arusha-national-park',
    'kilimanjaro',
    'zanzibar',
  ].map((s) => '/destinations/' + s),
  '/about',
]
const titles = [
  'Private Tanzania safaris from Arusha',
  'Tanzania safari trips and prices',
  'Tanzania safari photo gallery',
  'Northern Serengeti River Crossing safari',
  'Guest reviews of NC Safaris',
  'Tanzania safari destinations',
  'Serengeti National Park',
  'Ngorongoro Crater',
  'Tarangire National Park',
  'Lake Manyara National Park',
  'Arusha National Park',
  'Mount Kilimanjaro climbing routes',
  'Zanzibar beach holidays',
  'About our Tanzania safari guides',
]
pages.forEach((p, i) => Object.assign(p, { path: paths[i], title: titles[i] }))
fs.writeFileSync('nc-audit/frames.json', JSON.stringify(pages, null, 2))
const text = Object.assign(
  {},
  ...fs
    .readdirSync(dir)
    .filter((f) => f.startsWith('copy-'))
    .map((f) => read(f.slice(0, -5))),
)
// The handoff includes editor notes instead of two prices and credentials.
for (const [id, value] of Object.entries(text)) {
  const replacements = {
    'ADD price': 'Ask for price',
    'Licensed tour operator': 'TALA licence',
    'TATO member': 'TATO membership',
    'ADD TALA license no.': 'Request details',
    'ADD member no. or delete': 'Request details',
  }
  text[id] = replacements[value] || value
}
const links = Object.fromEntries(read('prototype').sources.map((s) => [s.id, s.interactions[0].actions[0]]))
const assets = read('assets'),
  faq = read('answers'),
  slides = read('slides')
const imageHashes = {}
const sets = fs
  .readdirSync(dir)
  .filter((f) => /^\d.*json$/.test(f))
  .map((f) => read(f.slice(0, -5)))
for (const { rows, dict } of sets)
  for (const [, id, , , , , , , s] of rows) {
    const fill = dict[s].fills?.find((f) => f.type === 'IMAGE')
    if (fill && assets[id]) imageHashes[fill.imageHash] = assets[id]
  }
const rgb = (c, a = 1) =>
  'rgba(' +
  [c.r, c.g, c.b].map((n) => Math.round(n * 255)).join(',') +
  ',' +
  Number(((c.a ?? 1) * a).toFixed(3)) +
  ')'
const round = (x) => Math.round(x * 1000) / 1000
function background(fills = [], w, h) {
  const layers = []
  for (const f of fills.filter((f) => f.visible).reverse()) {
    if (f.type === 'SOLID') layers.push(rgb(f.color, f.opacity))
    if (f.gradientStops) {
      const [a, b] = f.gradientTransform[0],
        offset = f.gradientTransform[0][2]
      const angle = (Math.atan2(a / w, -b / h) * 180) / Math.PI
      const stops = f.gradientStops.map(
        (t) =>
          rgb(t.color) +
          ' ' +
          round(
            (100 * (t.position - offset - Math.min(a, 0) - Math.min(b, 0))) / (Math.abs(a) + Math.abs(b)),
          ) +
          '%',
      )
      layers.push(
        f.type === 'GRADIENT_LINEAR'
          ? 'linear-gradient(' + round(angle) + 'deg,' + stops.join(',') + ')'
          : 'radial-gradient(' + stops.join(',') + ')',
      )
    }
  }
  return layers.join(',')
}
// Keep the peach on photographs. Deeper shades of the accent on light surfaces.
function accessibleInk(ink, size) {
  if (ink === 'rgba(216,130,74,1)') return size >= 24 ? '#c16d34' : '#994916'
  if (ink === 'rgba(237,178,128,1)' || ink === 'rgba(181,100,47,1)') return '#a55420'
  return ink
}
function font(f) {
  const line = f.lineHeight
  return {
    fontFamily: f.fontName.family,
    fontWeight: f.fontWeight,
    fontSize: round(f.fontSize),
    lineHeight:
      line.unit === 'AUTO'
        ? 'normal'
        : round(line.unit === 'PERCENT' ? line.value / 100 : line.value / f.fontSize),
    letterSpacing:
      round(f.letterSpacing.value / (f.letterSpacing.unit === 'PERCENT' ? 100 : f.fontSize)) + 'em',
    color: accessibleInk(background(f.fills), f.fontSize),
  }
}
const miss = new Set(),
  unused = new Set(fs.readdirSync('public/media'))
const imageVersions = JSON.parse(fs.readFileSync('data/image-versions.json', 'utf8'))
const url = (v) => {
  const name = v?.replace('.png', '.webp')
  return imageVersions[name] || name
}
function tree({ rows, dict }, page) {
  const nodes = []
  let question = 0,
    day = 0,
    camp = 0
  for (const [parent, id, name, type, x, y, w, h, s] of rows) {
    const a = dict[s],
      p = nodes[parent],
      key = id.split(';').at(-1)
    const n = {
      id,
      name: name.startsWith('ADD ') ? text[id] : name,
      x: round(x),
      y: round(y),
      w: round(w),
      h: round(h),
      style: {},
      children: [],
    }
    nodes.push(n)
    if (a.visible === false || p?.svg) continue
    const style = n.style
    const img = a.fills?.find((f) => f.type === 'IMAGE' && f.visible)
    let file =
      assets[id] ||
      assets[key] ||
      {
        '73:353': '4f2647c180be6a73.svg',
        '35:345': '2c203417cd7c8183.svg',
        '35:352': '4e183551e2017d5b.svg',
      }[key]
    if (name === 'Day photos') {
      n.photos = slides[0].slice(day * 3, day * 3 + 3).map(url)
      day++
    }
    if (name === 'Camp photos') {
      n.photos = slides[1].map(url)
      file = n.photos[camp++]
    }
    if (name.startsWith('Map / Northern Tanzania')) file = 'c397a61f6c93ea94.svg'
    if (name === 'Map / Arusha to Zanzibar') file = 'f26a72cca9dfc9cb.svg'
    if (name.startsWith('Card /') && !img) file = undefined
    if (img) file = file || n.photos?.[0] || imageHashes[img.imageHash]
    if (name.startsWith('FAQ /')) n.answer = faq[page.id]?.[question++]
    if (type === 'VECTOR' && !file) {
      miss.add((p?.name || '') + ' ' + key)
      continue
    }
    p?.children.push(n)
    const action = links[id]
    if (action)
      n.link =
        action.url ||
        pages.find((q) => q.id === action.destinationId)?.path ||
        (action.type === 'SCROLL_TO' ? '#s' + action.destinationId.replace(':', '-') : undefined)
    if (type === 'TEXT') {
      if (text[id] === 'Request details')
        n.link =
          'mailto:info@ncsafaris.com?subject=' +
          encodeURIComponent(p?.children[0]?.runs?.[0]?.text || 'Operator details')
      const value = text[id]
      let start = 0
      n.runs = a.runs?.map(([end, at]) => {
        const part = { text: value.slice(start, end ?? value.length), style: font(dict[at]) }
        start = end
        return part
      })
      Object.assign(style, n.runs?.[0]?.style, { textAlign: a.textAlignHorizontal.toLowerCase() })
      if (n.runs?.length === 1) n.runs[0].style = {}
      continue
    }
    if (file) {
      n.file = url(file)
      unused.delete(n.file)
      if (file.endsWith('svg')) n.svg = true
      if (img?.scaleMode === 'CROP' && id !== '24:57') {
        const [[sx, , tx], [, sy, ty]] = img.imageTransform
        n.crop = {
          transform: sx < 0 ? 'scaleX(-1)' : undefined,
          width: round(100 / Math.abs(sx)) + '%',
          height: round(100 / sy) + '%',
          left: round((-100 * (sx < 0 ? tx + sx : tx)) / sx) + '%',
          top: round((-100 * ty) / sy) + '%',
        }
      } else if (img?.scaleMode === 'FIT') n.crop = { objectFit: 'contain' }
    }
    if (img && !file) miss.add('PHOTO ' + id)
    const bg = background(a.fills, w, h)
    if (bg && n.file && !n.svg) n.overlay = bg
    else if (bg && !n.svg) style.background = bg
    if (a.cornerRadius) style.borderRadius = a.cornerRadius
    if (type === 'ELLIPSE') style.borderRadius = '50%'
    if (a.topLeftRadius !== undefined)
      style.borderRadius =
        [a.topLeftRadius, a.topRightRadius, a.bottomRightRadius, a.bottomLeftRadius].join('px ') + 'px'
    if (a.clipsContent) style.overflow = 'clip'
    if (a.opacity != null) style.opacity = a.opacity
    if (a.rotation)
      Object.assign(style, { transform: 'rotate(' + round(-a.rotation) + 'deg)', transformOrigin: '0 0' })
    const shadows = []
    for (const e of a.effects || [])
      if (e.visible) {
        if (e.type === 'DROP_SHADOW')
          shadows.push([e.offset.x, e.offset.y, e.radius, e.spread].join('px ') + 'px ' + rgb(e.color))
        if (e.type === 'BACKGROUND_BLUR') style.backdropFilter = 'blur(' + e.radius / 2 + 'px)'
      }
    const line = a.strokes?.find((e) => e.visible && e.color)
    if (line && !n.svg)
      shadows.push('inset 0 0 0 ' + a.strokeWeight + 'px ' + rgb(line.color, line.opacity))
    if (shadows.length) style.boxShadow = shadows.join(',')
  }
  return nodes[0]
}
const carousel = tree(
  sets.find((d) => d.rows[0][1] === '96:776'),
  {},
).children
const index = []
for (const p of pages) {
  const root = tree(
    sets.find((d) => d.rows[0][1] === p.id),
    p,
  )
  const all = (n) => [n, ...n.children.flatMap(all)]
  const items = all(root)
  const slider = items.find((n) => n.name === 'Destination slider')
  if (slider) slider.variants = carousel
  const desc =
    {
      '/gallery':
        'Explore photographs from NC Safaris game drives, Kilimanjaro treks and Zanzibar beach trips in Tanzania.',
      '/reviews':
        'Read Tanzania safari reviews from couples, families and friends who travelled with NC Safaris guides.',
    }[p.path] ||
    items.flatMap((n) => n.runs?.map((r) => r.text) || []).find((t) => t.length > 60 && !t.includes('©'))
  index.push({
    id: p.id,
    path: p.path,
    title: p.title,
    description: desc?.replaceAll('\n', ' ') || p.title,
  })
  fs.writeFileSync('data/' + p.id.replace(':', '-') + '.json', JSON.stringify(root))
}
fs.writeFileSync('data/pages.json', JSON.stringify(index, null, 2))
console.log('Check', miss.size, [...miss].slice(0, 48), 'Unassigned', unused.size)
