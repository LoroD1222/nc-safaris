export type RouteStop = { name: string; point: readonly [number, number] }

// Place coordinates are shared with the AAA Express Adventure map. Stop order
// follows the day plans shown on the NC Safaris site.
const places = {
  arusha: { name: 'Arusha', point: [-3.3869, 36.683] },
  serengeti: { name: 'Serengeti', point: [-2.442, 34.821] },
  mara: { name: 'Mara River, northern Serengeti', point: [-1.56, 34.72] },
  tarangire: { name: 'Tarangire National Park', point: [-3.8333, 36] },
  crater: { name: 'Ngorongoro Crater', point: [-3.1618, 35.5877] },
  manyara: { name: 'Lake Manyara National Park', point: [-3.4714, 35.8172] },
  eyasi: { name: 'Lake Eyasi', point: [-3.6, 35.03] },
  arushaPark: { name: 'Arusha National Park', point: [-3.248, 36.807] },
  materuni: { name: 'Materuni', point: [-3.238, 37.658] },
  zanzibar: { name: 'Zanzibar', point: [-6.222, 39.225] },
  machame: { name: 'Machame Camp', point: [-3.1068, 37.2827] },
  bigTree: { name: 'Mti Mkubwa Camp', point: [-3.0869, 37.2423] },
  shira: { name: 'Shira Camp', point: [-3.0952, 37.3107] },
  shira1: { name: 'Shira 1 Camp', point: [-3.0738, 37.3165] },
  shira2: { name: 'Shira 2 Camp', point: [-3.0909, 37.3244] },
  lava: { name: 'Lava Tower', point: [-3.0678, 37.3398] },
  barranco: { name: 'Barranco Camp', point: [-3.0966, 37.3292] },
  karanga: { name: 'Karanga Camp', point: [-3.1111, 37.3502] },
  barafu: { name: 'Barafu Camp', point: [-3.0991, 37.3701] },
  uhuru: { name: 'Uhuru Peak', point: [-3.0763, 37.3533] },
  mweka: { name: 'Mweka Camp', point: [-3.1641, 37.3491] },
  mwekaGate: { name: 'Mweka Gate', point: [-3.2197, 37.3397] },
} satisfies Record<string, RouteStop>

type Place = keyof typeof places
type Stops = { days?: readonly (readonly Place[])[]; places?: readonly Place[] }

const routes: Record<string, Stops> = {
  'ngorongoro-and-tarangire': { days: [['arusha', 'tarangire'], ['crater'], ['arusha']] },
  '3-day-serengeti-adventure': { days: [['arusha', 'serengeti'], ['serengeti'], ['arusha']] },
  'northern-serengeti-river-crossing': { days: [['arusha', 'mara'], ['mara'], ['mara'], ['arusha']] },
  '5-day-animal-safari': { days: [['arusha'], ['tarangire'], ['crater', 'serengeti'], ['serengeti'], ['arusha']] },
  'tanzania-mid-range-safari': { days: [['arusha', 'tarangire'], ['tarangire', 'serengeti'], ['serengeti'], ['crater'], ['crater', 'arusha']] },
  'safari-and-zanzibar': { days: [['arusha', 'tarangire'], ['manyara'], ['crater', 'serengeti'], ['serengeti'], ['zanzibar'], ['zanzibar'], ['zanzibar']] },
  '11-day-tanzania-adventure': { days: [['arusha'], ['eyasi'], ['eyasi'], ['serengeti'], ['serengeti'], ['serengeti'], ['crater'], ['crater'], ['tarangire'], ['tarangire'], ['arusha']] },
  '5-6-day-marangu-route': { days: [[], [], [], ['uhuru'], []] },
  '6-7-day-rongai-route': { days: [[], [], [], [], ['uhuru'], []] },
  '6-7-day-machame-route': { days: [['machame'], ['shira'], ['lava', 'barranco'], ['karanga'], ['barafu'], ['uhuru', 'mweka']] },
  '6-8-day-lemosho-route': { days: [['bigTree'], ['shira1'], ['shira2'], ['lava', 'barranco'], ['karanga'], ['barafu'], ['uhuru', 'mweka'], ['mwekaGate']] },
  '6-7-day-umbwe-route': { days: [[], ['barranco'], ['karanga'], ['barafu'], ['uhuru', 'mweka'], ['mwekaGate']] },
  '8-day-northern-circuit-route': { days: [['bigTree'], ['shira1'], ['shira2'], [], [], [], [], ['uhuru', 'mweka']] },
  '1-day-trip-to-arusha-national-park': { days: [['arusha', 'arushaPark', 'arusha']] },
  '1-day-trip-to-lake-manyara-national-park': { days: [['arusha', 'manyara']] },
  'lake-eyasi-day-trip': { days: [['arusha', 'eyasi']] },
  'materuni-waterfalls': { days: [['materuni']] },
  'ngorongoro-crater': { days: [['crater']] },
}

export function itineraryStops(path: string) {
  const entry = routes[path.split('/').pop() ?? '']
  return {
    days: (entry?.days ?? []).map(day => day.map(key => places[key])),
    overview: (entry?.places ?? []).map(key => places[key]),
  }
}

export function routeFor(path: string, authored?: { days: RouteStop[][]; overview: RouteStop[] }) {
  const { days, overview } = authored ?? itineraryStops(path)
  const keyFor = (stop: RouteStop) => JSON.stringify([stop.name, ...stop.point])
  const dayKeys = days.map(day => day.map(keyFor))
  const sequence = days.length ? days.flat() : overview
  const unique = new Map(sequence.map(stop => [keyFor(stop), stop]))
  const keys = [...unique.keys()]
  const stops = [...unique].map(([key, stop]) => {
    const dayIndices = dayKeys.flatMap((day, index) => day.includes(key) ? [index] : [])
    return { ...stop, dayIndices, dayIndex: dayIndices[0] ?? -1 }
  })
  const dayStops = days.map((day, index) => {
    if (!day.length) return -1
    const stop = index === 0 && day[0].name === 'Arusha' && days.length > 1
      ? day[0]
      : day.find(stop => stop.name !== 'Arusha') ?? day[0]
    return keys.indexOf(keyFor(stop))
  })
  // Each continuous segment ends at a day whose locations are unspecified.
  const segments: number[][] = []
  let segment: number[] = []
  for (const day of dayKeys) {
    if (day.length === 0) {
      if (segment.length > 1) segments.push(segment)
      segment = []
    }
    for (const place of day) {
      const index = keys.indexOf(place)
      if (index !== segment.at(-1)) segment.push(index)
    }
  }
  if (segment.length > 1) segments.push(segment)
  return { stops, dayStops, segments, partial: dayStops.includes(-1) }
}

export type RoutePlan = ReturnType<typeof routeFor>
