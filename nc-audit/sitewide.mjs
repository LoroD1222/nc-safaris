import { launch, ready, store } from './browser.mjs'
import { inspect } from './checks.mjs'
import { createRequire } from 'node:module'
import fs from 'node:fs'
const host = await launch()
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const pages = [],
  errors = []
const widths = [320, 390, 768, 1023, 1024, 1080, 1101, 1512]
fs.mkdirSync('results/sitewide', { recursive: true })
try {
  const xml = await (await fetch(host.base + '/sitemap.xml')).text()
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
  const requiredPaths = ['/plan-your-trip/', '/privacy-policy/', '/terms-and-conditions/']
  if (paths.length !== 59 || requiredPaths.some(path => !paths.includes(path)) || new Set(paths).size !== paths.length)
    throw Error('Unexpected sitemap')
  const queue = Array.from(paths)
  async function worker() {
    const ctx = await host.browser.newContext({
      viewport: { width: 1512, height: 920 },
      reducedMotion: 'reduce',
    })
    const p = await ctx.newPage()
    let path
    const issue = (...msg) => errors.push([path, ...msg])
    p.on('pageerror', (e) => issue(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') issue(m.text().slice(0, 140))
    })
    p.on('response', (r) => {
      if (r.status() >= 400) issue(r.url(), r.status())
    })
    p.setDefaultTimeout(4500)
    while (queue.length) {
      path = queue.shift()
      const row = { path, layouts: [], a11y: [] }
      pages.push(row)
      try {
        const res = await p.goto(host.base + path)
        if (res.status() !== 200) issue('status', res.status())
        await ready(p)
        const info = await p.evaluate(inspect)
        row.title = info.meta.title
        row.images = info.images
        if (
          info.meta.h1 !== 1 ||
          !info.meta.headingsOK ||
          !info.meta.description ||
          new URL(info.meta.canonical).pathname !== path
        )
          issue('SEO or headings')
        if (info.issues.length) issue(info.issues)
        await p.addScriptTag({ path: axe })
        for (const width of widths) {
          await p.setViewportSize({ width, height: width < 400 ? 844 : 920 })
          await ready(p)
          const result = await p.evaluate(() => {
            const all = (sel) => Array.from(document.querySelectorAll(sel))
            const broken = all('img[src]')
              .filter((i) => !i.naturalWidth)
              .map((i) => i.src)
            const outside = all(
              '.journeys :is(h1,h2,h3,p,table,.journey-cta,.journey-card),.explore-links a',
            )
              .filter((e) => {
                const r = e.getBoundingClientRect()
                if (!r.width) return false
                if (e.scrollWidth > e.clientWidth + 3) return true
                const rail = e.closest('.adventure-related-grid')
                const canSwipe = rail && rail.scrollWidth > rail.clientWidth && getComputedStyle(rail).overflowX === 'auto'
                return !canSwipe && (r.left < -2 || r.right > innerWidth + 2)
              })
              .map((e) => e.innerText.slice(0, 44))
            const overflow = document.documentElement.scrollWidth - innerWidth
            return { width: innerWidth, broken, outside, overflow }
          })
          row.layouts.push(result)
          if (result.broken.length || result.overflow > 1 || result.outside.length) issue(result)
          if (width === 390 || width === 1512) {
            const findings = await p.evaluate(async () => {
              const a = await window.axe.run(document, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
                resultTypes: ['violations'],
              })
              return a.violations.map((v) => ({
                id: v.id,
                impact: v.impact,
                n: v.nodes.length,
                target: v.nodes[0].target.join(' '),
                reason: v.nodes[0].failureSummary?.slice(0, 185),
              }))
            })
            if (findings.length) row.a11y.push({ width, findings })
          }
        }
        if (pages.length % 8 === 0) console.log(path, pages.length, errors.length)
      } catch (e) {
        issue(e.message.slice(0, 200))
      }
      store('results/sitewide/scan.json', { pages, errors })
    }
    await ctx.close()
  }
  await Promise.all([worker(), worker(), worker()])
  for (const r of pages)
    if (pages.filter((o) => o.title === r.title).length !== 1) errors.push([r.path, 'duplicate title'])
  store('results/sitewide/scan.json', { pages, errors })
  const failed = pages.filter((r) => r.a11y.length)
  console.log(
    pages.length,
    'pages',
    pages.reduce((n, r) => n + r.layouts.length, 0),
    'layouts',
    failed.length,
    'pages with accessibility findings',
    errors.length,
    'errors',
  )
  if (errors.length || failed.length) process.exitCode = 1
} finally {
  await host.close()
}
