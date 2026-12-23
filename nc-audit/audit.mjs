import { launch, ready, frames, key, store, difference } from './browser.mjs'
import { inspect, functional } from './checks.mjs'
import sharp from 'sharp'
import fs from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
const mode = process.argv[2],
  all = mode === 'quality:check'
const has = (name) => all || mode === name + ':audit'
const out = 'results',
  file = out + '/' + mode.split(':')[0] + '.json'
fs.mkdirSync(out, { recursive: true })
const list = [],
  failures = []
const retrying = process.argv.includes('--retry-failed')
const refreshed = new Set()
const folder = (id, width) => out + '/' + key(id) + '/' + width
async function capture(page, report, dir, frame) {
  const buffer = await page.screenshot({
    path: dir + '/page.png',
    fullPage: true,
    animations: 'disabled',
    timeout: 60000,
  })
  const image = sharp(buffer),
    meta = await image.metadata()
  const raw = await image.removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const [i, b] of report.boxes.entries()) {
    const left = Math.max(0, b.x),
      top = Math.max(0, b.y)
    const cut = {
      left,
      top,
      width: Math.min(meta.width - left, b.width),
      height: Math.min(meta.height - top, b.height),
    }
    if (cut.width < 1 || cut.height < 1) {
      report.issues.push('Missing section ' + b.name)
      continue
    }
    await sharp(raw.data, { raw: raw.info })
      .extract(cut)
      .png()
      .toFile(dir + '/section-' + i + '.png')
  }
  store(dir + '/geometry.json', report.boxes)
}
async function compare() {
  const metrics = []
  const previous = retrying ? JSON.parse(fs.readFileSync(out + '/compare.json')) : []
  for (const frame of frames) {
    const existing = previous.find(m => m.path === frame.path)
    if (existing && !refreshed.has(frame.path)) {
      metrics.push(existing)
      continue
    }
    const id = key(frame.id),
      dir = folder(frame.id, 1512),
      ref = 'reference/' + id + '.png'
    const full = await difference(ref, dir + '/page.png', dir + '/page')
    const boxes = JSON.parse(fs.readFileSync(dir + '/geometry.json')),
      sections = []
    const raw = await sharp(ref).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    for (const [i, b] of boxes.entries()) {
      const s = frame.sections.find((s) => s.name === b.name)
      if (!s) throw Error(b.name)
      const target = await sharp(raw.data, { raw: raw.info })
        .extract({ left: s.x, top: s.y, width: s.width, height: s.height })
        .png()
        .toBuffer()
      sections.push({
        name: s.name,
        yDelta: b.y - s.y,
        ...(await difference(target, dir + '/section-' + i + '.png', dir + '/section-' + i)),
      })
    }
    metrics.push({ path: frame.path, ...full, sections })
    console.log(frame.path, full.pct + '% changed', full.heightDelta + 'px height difference')
  }
  store(out + '/compare.json', metrics)
}
async function audit() {
  const widths = mode === 'seo:audit' ? [1512] : [1512, 768, 390]
  let tasks = widths.flatMap((width) => frames.map((frame, index) => ({ frame, index, width })))
  if (mode === 'responsive:audit' || all)
    for (const width of [320, 1024, 1280])
      frames.forEach((frame, index) => tasks.push({ frame, index, width, extra: true }))
  if (retrying) {
    // Retain measurements only from the same production build. Keep the original run for review.
    const old = JSON.parse(fs.readFileSync(file))
    if (fs.statSync('../.next/BUILD_ID').mtimeMs > fs.statSync(file).mtimeMs)
      throw Error('The build changed. Run the full audit.')
    const retry = (path, width) => old.failures.some(f => f[0] === path && f[1] === width)
    if (!old.failures.length || old.failures.some(f => !Array.isArray(f)))
      throw Error('No individual viewport failures to retry.')
    const kept = old.list.filter(r => !retry(r.path, r.width))
    for (const { frame, width } of tasks) {
      if (!retry(frame.path, width) && kept.filter(r => r.path === frame.path && r.width === width).length !== 1)
        throw Error('Incomplete prior run. Run the full audit.')
    }
    store(file.replace('.json', '-before-retry.json'), old)
    list.push(...kept)
    tasks = tasks.filter(t => retry(t.frame.path, t.width))
    tasks.forEach(t => refreshed.add(t.frame.path))
    console.log('Repeating', tasks.length, 'viewport checks on the same export')
  }
  const server = await launch(process.env.LIVE === '1')
  try {
    async function worker() {
      while (tasks.length) {
        const { frame, width, index, extra } = tasks.shift(),
          dir = folder(frame.id, width)
        fs.mkdirSync(dir, { recursive: true })
        const context = await server.browser.newContext({
          viewport: { width, height: 900 },
          deviceScaleFactor: 1,
          reducedMotion: 'reduce',
          hasTouch: width <= 768,
        })
        const page = await context.newPage(),
          errors = [],
          checks = []
        page.on('pageerror', (e) => errors.push(e.message.slice(0, 220)))
        page.on('console', (m) => {
          if (['warning', 'error'].includes(m.type())) errors.push(m.text().slice(0, 220))
        })
        page.on('response', (r) => {
          if (r.status() >= 400) errors.push(r.url())
        })
        await page.addInitScript(() => {
          window.shifts = 0
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.shifts += entry.value
          }).observe({ type: 'layout-shift', buffered: true })
        })
        try {
          const res = await page.goto(server.base + frame.path)
          await ready(page)
          const result = await page.evaluate(inspect)
          const report = { path: frame.path, index, ...result, checks, errors }
          list.push(report)
          if (
            !res.ok() ||
            report.boxes.map((s) => s.name).join('|') !== frame.sections.map((s) => s.name).join('|')
          )
            report.issues.push('Route or section order mismatch')
          for (const href of result.anchors) {
            if (!href || href === '#') {
              report.issues.push('Empty anchor')
              continue
            }
            const url = new URL(href, page.url())
            if (url.origin !== server.base) continue
            const target = '../.next/server/app' + (url.pathname==='/'?'/index':url.pathname.replace(/\/$/,'')) + '.html'
            if (
              !fs.existsSync(target) ||
              (url.hash && !fs.readFileSync(target, 'utf8').includes('id="' + url.hash.slice(1) + '"'))
            )
              report.issues.push('Broken link ' + href)
          }
          if (has('seo')) {
            const m = result.meta
            if (m.noindex || !m.headingsOK || !m.publicUrl || m.twitter !== m.ogTitle || m.twitterImage !== m.image || m.h1 !== 1 || !m.json.length || Object.entries(m).some(([k,v]) => k!=='noindex' && !v) || m.canonical !== m.url)
              report.issues.push('Metadata missing')
          }
          if (!extra && has('visual')) await capture(page, report, dir, frame)
          if (!extra && has('animation')) {
            const duration = () =>
              page
                .locator('.pill')
                .first()
                .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))
            const reduced = await duration()
            await page.emulateMedia({ reducedMotion: 'no-preference' })
            const normal = await duration()
            checks.push({
              name: 'Motion duration',
              normal,
              reduced,
              ok: reduced === 0 && normal >= 0.15 && normal <= 0.25,
            })
            await page.emulateMedia({ reducedMotion: 'reduce' })
          }
          if (!extra && has('functional')) {
            if (width === 1512) {
              const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
              report.axe = audit.violations.map((v) => ({
                id: v.id,
                impact: v.impact,
                count: v.nodes.length,
                sample: v.nodes.map((n) => n.target.join(' ')),
              }))
            }
            await functional(
              page,
              index,
              async (name) =>
                page.screenshot({
                  path: dir + '/' + name + '.png',
                  animations: 'disabled',
                  timeout: 30000,
                }),
              checks,
            )
          }
          if (report.issues.length || errors.length || checks.some((c) => !c.ok))
            failures.push([frame.path, width, ...report.issues, ...errors, ...checks.filter((c) => !c.ok)])
          console.log(
            frame.path,
            width,
            report.boxes.length,
            'sections',
            report.warnings.length,
            'flags',
            report.issues.length + errors.length + checks.filter((c) => !c.ok).length,
            'failures',
          )
        } catch (e) {
          failures.push([frame.path, width, e.message.slice(0, 400)])
        } finally {
          store(file, { list, failures })
          await context.close()
        }
      }
    }
    await Promise.all([worker(), worker(), worker()])
    if (has('seo')) {
      const desktop = list.filter((r) => r.width === 1512)
      for (const k of ['title', 'description', 'canonical'])
        if (new Set(desktop.map((d) => d.meta[k])).size !== frames.length)
          failures.push('Duplicate or missing ' + k)
      const xml = fs.readFileSync('../.next/server/app/sitemap.xml.body', 'utf8')
      if (
        !fs.readFileSync('../.next/server/app/robots.txt.body', 'utf8').includes('sitemap.xml') ||
        desktop.some((d) => !xml.includes(d.meta.canonical))
      )
        failures.push('Sitemap or robots mismatch')
    }
    store(file, { list, failures })
  } finally {
    await server.close()
  }
}
if (mode !== 'visual:compare') await audit()
if (mode === 'visual:compare' || all) await compare()
console.log('Audit failures', JSON.stringify(failures).slice(0, 1100))
if (failures.length) process.exitCode = 1
