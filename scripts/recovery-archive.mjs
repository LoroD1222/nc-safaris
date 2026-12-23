// Package only the WordPress downloads and the migration records, never local settings.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import assert from 'node:assert/strict'

const dir = '.work/recovery'
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const trips = json('data/trips.json')
const guides = json('data/guides.json')
const sources = json('recovery/source-map.json')
const media = json('data/recovered-media.json')
const urls = fs
  .readFileSync(dir + '/found.txt', 'utf8')
  .trim()
  .split('\n')
const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const filename = (u) => path.basename(new URL(u).pathname)
const manifest = []
const used = new Set()
for (const m of media) {
  const original = filename(m.source)
  const base = original.replace(/-\d+x\d+\./, '.').replace(/(-scaled)?-qzy\w+\./, '.')
  const variants = urls.filter(
    (u) =>
      filename(u) !== original && (filename(u) === base || filename(u).replace('-scaled.', '.') === base),
  )
  const files = []
  for (const url of [m.source, ...variants]) {
    const local = 'images/' + filename(url)
    const buf = fs.readFileSync(dir + '/' + local)
    const { width, height } = await sharp(buf).metadata()
    const sha256 = createHash('sha256').update(buf).digest('hex')
    if (url === m.source) assert.equal(sha256, m.sha256)
    files.push({ local, url, width, height, sha256 })
    used.add(local)
  }
  manifest.push({ id: m.id, description: m.alt, web: m.image || null, files })
}
assert.equal(used.size, fs.readdirSync(dir + '/images').length)
const card = (m) => {
  const best = m.files.reduce((a, b) => (a.width > b.width ? a : b))
  return (
    '<figure><a href="' +
    esc(best.local) +
    '"><img loading="lazy" alt="' +
    esc(m.description) +
    '" src="' +
    esc(m.files[0].local) +
    '"></a><figcaption>' +
    esc(m.description) +
    '<small>' +
    best.width +
    ' × ' +
    best.height +
    ' · <a href="' +
    esc(best.url) +
    '">Source</a></small></figcaption></figure>'
  )
}
function itinerary(t) {
  const title = esc(t.title) + ' · ' + t.duration + (t.duration === '1' ? ' day' : ' days')
  const summary = t.days.length ? 'Route outline' : 'Listing only'
  const price = t.usd ? 'Listed price USD ' + t.usd : 'No listed price'
  const days = t.days.map((d) => `<li><strong>${esc(d.title)}</strong> — ${esc(d.body)}</li>`).join('')
  const table = t.rates
    ? `<table><caption>USD per person</caption>
    <thead><tr><th>Guests</th>${t.rates[0].length === 2 ? '<th>Jun–Mar</th><th>Apr–May</th>' : '<th>Price</th>'}</tr></thead>
    <tbody>${t.rates.map((row, i) => '<tr><th>' + (i + 1) + '</th>' + row.map((n) => '<td>' + (n ?? 'Unlisted') + '</td>').join('') + '</tr>').join('')}</tbody></table>`
    : ''
  return `<details><summary>${title}</summary>
    <small>${summary} · ${price} · <a href="${esc(t.source)}">Source</a></small>
    <p>${esc(t.description)}</p><ol>${days}</ol><p>${esc(t.note)}</p>${table}</details>`
}
const report = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NC Safaris • Recovery inventory</title>
<style>
*{box-sizing:border-box} body{font:17px/1.5 system-ui,sans-serif;background:#fff7f0;color:#261804;margin:0 auto;max-width:1200px;padding:4vw}h1,h2{font:700 clamp(32px,5vw,66px)/1 Georgia,serif}h2{font-size:36px;margin-top:50px}h3{margin:0}a{color:#803b10}nav{display:flex;gap:18px;flex-wrap:wrap}details,figure{background:white;padding:18px;border-radius:18px;margin:0}summary{font-size:20px;cursor:pointer;font-weight:700}details{margin:12px 0}small{display:block;color:#67513b;margin-top:6px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:14px}img{width:100%;aspect-ratio:1.5;object-fit:contain;border-radius:9px}li{padding-block:6px}
table{border-collapse:collapse}th,td{padding:6px 14px;border-bottom:1px solid #e3c8b2}</style><h1>NC Safaris</h1>
<nav><a href="#trips">Itineraries</a><a href="#guides">Guides</a><a href="#photos">Images</a><a href="#pages">Page inventory</a><a href="recovery/README.md">Review notes</a></nav>
<p>Public recovery · 23 December 2026</p>
<p>WordPress was returning errors. These are summaries from indexed pages. Confirm rates, accommodation, photo rights and missing details before publication.</p>
<h2 id="trips">17 itineraries</h2>
${trips.map(itinerary).join('')}
<h2 id="guides">Travel guides and company information</h2>
${guides.map((g) => `<details><summary>${esc(g.title)}</summary><p>${esc(g.description)}</p><h3>${esc(g.heading)}</h3><p>${esc(g.body)}</p></details>`).join('')}
<h2 id="photos">${manifest.length} media records</h2>
<p>${used.size} downloaded files including size variants. Select a thumbnail to open its largest recovered version. Some records share the same photograph.</p>
<section>${manifest.map(card).join('')}</section>
<h2 id="pages">Page inventory</h2>
<p>48 sitemap entries and the founder page. Each link points to the public source used for that entry.</p>
<ul>${sources.map((m) => '<li><a href="' + esc(m.source) + '">' + esc(m.name) + '</a> · ' + esc(m.coverage) + '<small>' + esc(m.path) + '</small></li>').join('')}</ul>
<p>The archive also includes ${guides.length} guide summaries, group rates where available, and separate historical tour notes.</p></html>`
fs.writeFileSync(dir + '/index.html', report)
fs.writeFileSync(dir + '/files.json', JSON.stringify(manifest, null, 2) + '\n')
const target = path.resolve('.work/NC-Safaris-recovery.zip')
const temp = path.resolve(dir, 'recovery-' + Date.now() + '.zip')
execFileSync('zip', ['-q', temp, 'index.html', 'files.json', ...used], { cwd: dir })
execFileSync('zip', [
  '-q',
  temp,
  'data/trips.json',
  'data/guides.json',
  'data/recovered-media.json',
  'recovery/source-map.json',
  'recovery/historical-tours.json',
  'recovery/README.md',
])
execFileSync('unzip', ['-tq', temp])
fs.renameSync(temp, target)
console.log({ media: manifest.length, files: used.size, bytes: fs.statSync(target).size, target })
