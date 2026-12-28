import { launch, ready } from './browser.mjs'
import { inspect } from './checks.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import config from '../next.config.mjs'
import { createHash } from 'node:crypto'
const read = (name) => JSON.parse(fs.readFileSync('../data/' + name + '.json'))
const trips = read('trips'),
  pages = read('pages'),
  media = read('recovered-media')
assert.equal(trips.length, 18)
assert.equal(new Set(trips.map((t) => t.path)).size, trips.length)
assert.equal(trips.filter((t) => t.rates).length, 8)
for (const trip of trips) {
  const [shortest, longest = shortest] = trip.duration.split('–').map(Number)
  assert(trip.days.length >= shortest && trip.days.length <= longest, trip.path + ' has an incomplete day plan')
}
for (const m of media.filter((m) => m.image)) {
  const hash = createHash('sha256')
    .update(fs.readFileSync('../public/media/' + m.image))
    .digest('hex')
  assert.equal(hash.slice(0, 16) + '.webp', m.image)
}
const host = await launch()
const errors = []
const out = '../.work/recovery'
fs.mkdirSync(out, { recursive: true })
try {
  const xml = await (await fetch(host.base + '/sitemap.xml')).text()
  const routes = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (m) => new URL(m[1]).pathname.replace(/\/$/, '') || '/',
  )
  assert.equal(routes.length, new Set(routes).size)
  for (const { source, destination } of await config.redirects()) {
    const res = await fetch(host.base + source, { redirect: 'manual' })
    assert.equal(res.status, 308, source)
    assert.equal(new URL(res.headers.get('location'), host.base).pathname, destination, source)
  }
  for (const trip of trips) assert(routes.includes(trip.path))
  const testedPaths = routes.filter((path) =>
    trips.some((trip) => trip.path === path) || !pages.some((p) => p.path === path),
  )
  for (const width of [390, 1440]) {
    const page = await host.browser.newPage({ viewport: { width, height: 930 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(4000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.url(), r.status()])
    })
    for (const path of testedPaths) {
      try {
        const response = await page.goto(host.base + path + '/')
        assert(response.ok())
        await ready(page)
        const info = await page.evaluate(inspect)
        assert.deepEqual(info.issues, [])
        assert.equal(info.meta.h1, 1)
        assert.equal(new URL(info.meta.canonical).pathname, path + '/')
        for (const href of info.anchors) {
          const u = new URL(href, page.url())
          if (u.origin === host.base) assert(routes.includes(u.pathname.replace(/\/$/, '') || '/'), href)
        }
        if (
          [
            '/itineraries',
            '/mt-kilimanjaro/6-7-day-machame-route',
            '/tanzania-safari-itineraries/5-day-animal-safari',
            '/contact-us',
          ].includes(path)
        ) {
          await page.screenshot({ path: out + '/' + path.split('/').pop() + width + '.png' })
        }
        if (path === '/terms-and-conditions') {
          assert.equal(await page.locator('.policy-copy h2').count(), 13)
          assert.deepEqual(await page.locator('.policy-table tbody tr td:last-child').allTextContents(),
            ['50% of total trip cost', '75% of total trip cost', '100% of total trip cost', '100% of total trip cost'])
        }
        if (path === '/privacy-policy') {
          assert.equal(await page.locator('.policy-copy a[href="mailto:info@ncsafaris.com"]').count(), 1)
          assert.match(await page.locator('.policy-copy').innerText(), /browser’s session storage/)
        }
        if (path === '/itineraries') {
          assert.equal(await page.locator('.journey-card').count(), trips.length)
          if (width === 390) {
            await page.locator('.menu').click()
            await page.locator('.nav a[href="/safaris/"]').waitFor()
            await page.keyboard.press('Escape')
          }
        }
        const trip = trips.find((t) => t.path === path)
        if (trip) {
          const heroGlow = await page.evaluate(() => {
            const tripHero = document.querySelector('.adventure-itinerary .journey-hero')
            const hero = tripHero ?? document.querySelector('#s114-656 > .art')
            return hero && getComputedStyle(hero, tripHero ? '::after' : '::before').backgroundImage
          })
          assert.match(heroGlow, /^radial-gradient\(/)
          const route = page.locator('.adventure-route')
          const dayCards = route.locator('.adventure-day-list details')
          const expectedHeading = trip.duration === '1' ? 'Your day' : 'Day by day'
          assert.equal(await route.locator('h2').innerText(), expectedHeading)
          assert.equal(await dayCards.count(), trip.days.length)
          for (const [index, day] of trip.days.entries()) {
            const card = dayCards.nth(index)
            assert.equal(await card.locator('summary small').innerText(), 'Day ' + (index + 1))
            assert.equal((await card.locator('summary h3').innerText()).replace(/\s+/g, ' '), day.title)
            assert((await card.locator('.adventure-day-copy p').innerText()).length > 12)
          }
          const routeLink = page.locator('a[href="#' + await route.getAttribute('id') + '"]')
          await routeLink.first().click()
          if (!pages.some((p) => p.path === path)) {
            await page.locator('a[href="#route"][aria-current="location"]').waitFor()
            assert.equal(await page.locator('#price tbody tr').count(), trip.rates?.length || 0)
          }
          await route.locator('aside button[data-action=plan]').click()
          await page.locator('#planner[open]').waitFor()
          assert((await page.locator('input[name=trip]').inputValue()).includes(trip.title))
          await page.keyboard.press('Escape')
        }
        if (path === '/gallery/from-the-field') {
          const buttons = page.locator('[data-action=photo]')
          assert.equal(await buttons.count(), media.filter((m) => m.image).length)
          await buttons.first().click()
          await page.locator('#viewer[open]').waitFor()
          await page.keyboard.press('ArrowRight')
          assert.equal(
            await page.locator('#viewer img').getAttribute('alt'),
            await buttons.nth(1).locator('img').getAttribute('alt'),
          )
          await page.keyboard.press('Escape')
        }
      } catch (e) {
        errors.push([width, path, e.message.slice(0, 180)])
        console.log(errors.at(-1))
      }
    }
    for (const path of ['/safaris/', '/destinations/kilimanjaro/']) {
      await page.goto(host.base + path)
      await ready(page)
      const links = await page.locator('a.card').evaluateAll((as) => as.map((a) => new URL(a.href).pathname))
      for (const t of trips.filter(
        (t) => t.category === (path === '/safaris/' ? 'tanzania-safari-itineraries' : 'mt-kilimanjaro'),
      ))
        assert(links.includes(t.path + '/'), t.title)
      if (path === '/destinations/kilimanjaro/')
        assert(!/Ask for price/.test(await page.locator('main').innerText()))
    }
    await page.goto(host.base + '/')
    const footer = page.locator('main > footer')
    for (const [name, path] of [['Privacy policy', '/privacy-policy/'], ['Terms and conditions', '/terms-and-conditions/']]) {
      assert.equal(await footer.getByRole('link', { name, exact: true }).getAttribute('href'), path)
    }
    const detailLinks = page.locator('#s88-242 a[data-name="Request details"]')
    assert.equal(await detailLinks.count(), 2)
    for (const link of await detailLinks.all()) {
      assert.equal(await link.evaluate((node) => getComputedStyle(node).textDecorationLine), 'none')
      assert.match(await link.getAttribute('href'), /^mailto:info@ncsafaris\.com\?subject=/)
    }
    await page.close()
    console.log(width, testedPaths.length, 'pages tested including all', trips.length, 'itineraries, errors', errors.length)
  }
  assert.deepEqual(errors, [])
} finally {
  await host.close()
}
