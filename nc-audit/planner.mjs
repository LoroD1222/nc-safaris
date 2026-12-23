import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { launch } from './browser.mjs'

const live = process.env.NC_LIVE === '1'
const host = live ? { base: 'https://nc-safaris.vercel.app', browser: await chromium.launch() } : await launch()
try {
  for (const width of live ? [390, 1292] : [390, 1292, 320, 768]) {
    const page = await host.browser.newPage({
      viewport: { width, height: 844 }, hasTouch: width < 800,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    })
    page.setDefaultTimeout(live ? 35000 : 6500)
    const automatic = width > 700
    const posts = [], errors = []
    page.on('pageerror', error => errors.push(error.message))
    // Never send a test enquiry to a real inbox.
    await page.route('**/api/enquiry/**', async route => {
      const request = route.request()
      if (request.method() === 'GET') return route.fulfill({ json: { enabled: automatic } })
      posts.push(request.postDataJSON())
      if (posts.length === 1) return route.fulfill({ status: 503, json: { code: 'unavailable' } })
      await route.fulfill({ status: 202, json: { code: 'accepted' } })
    })
    await page.goto(host.base + '/reviews/')
    await page.waitForSelector('html[data-ready]')
    if (width < 700) await page.locator('.menu').click()
    await page.locator('nav.nav a[href="/plan-your-trip/"]:visible').click()
    await page.waitForURL('**/plan-your-trip/')
    const planner = page.getByRole('region', { name: 'Trip planner', exact: true })
    const button = name => page.getByRole('button', { name, exact: true })
    const choose = (name, value) => planner.locator('input[name="' + name + '"][value="' + value + '"]').check()
    const next = async step => {
      assert.equal(await planner.locator('progress').getAttribute('value'), String(step))
      assert(await planner.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'overflow on step ' + step)
      await button('Next').click()
    }
    assert(await button('Next').isDisabled())
    await choose('experiences', 'safari')
    await choose('experiences', 'kilimanjaro')
    await next(1)
    await choose('party', 'family')
    await button('Add children').click()
    await next(2)
    await page.reload()
    await planner.locator('progress[value="3"]').waitFor()
    await button('Back').click()
    assert(await planner.locator('input[value="family"]').isChecked())
    await next(2)
    await choose('dateMode', 'flexible')
    await next(3)
    await choose('duration-safari', '4–6 days')
    assert(await button('Next').isDisabled())
    await choose('duration-kilimanjaro', '7 days')
    await next(4)
    await choose('accommodation', 'Mid-range')
    await choose('climb', 'Private climb')
    await next(5)
    await choose('budget', 'Not sure yet')
    await next(6)
    await planner.locator('textarea').fill('Birdwatching near the river')
    await next(7)
    await planner.getByLabel('First name').fill('Sample')
    await planner.getByLabel('Country of residence').selectOption('GB')
    await planner.getByLabel('Email address').fill('sample@example.invalid')
    await choose('method', 'WhatsApp')
    await planner.locator('#planner-phone').fill('123')
    const submit = button(automatic ? 'Send my trip request' : 'Prepare my draft')
    await submit.click()
    await planner.getByRole('alert').waitFor()
    assert.equal(posts.length, 0)
    await planner.locator('#planner-phone').fill('+44 7700 900123')
    await submit.click()
    if (automatic) {
      await planner.getByText(/couldn’t confirm/).waitFor()
      await submit.click()
      await page.getByText('Request submitted').waitFor()
      assert.equal(posts.length, 2)
      assert.deepEqual(posts[0], posts[1])
      assert.match(posts[0].plans, /1 child/)
      assert.match(posts[0].plans, /Private climb/)
      assert.match(posts[0].plans, /Birdwatching near the river/)
      assert.match(posts[0].plans, /\+447700900123/)
      assert.equal(posts[0].guest, 'Sample')
    } else {
      await page.getByText('Email draft ready').waitFor()
      assert.equal(posts.length, 0)
      const link = await page.getByText('Open email draft').getAttribute('href')
      assert(link.startsWith('mailto:info@ncsafaris.com?'))
      assert.match(decodeURIComponent(link), /Birdwatching near the river/)
      assert((await page.getByText('Open WhatsApp').getAttribute('href')).startsWith('https://wa.me/255755661512?'))
    }
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: /Download your trip summary/ }).click()
    const pdf = await download
    assert.equal(pdf.suggestedFilename(), 'nc-safaris-trip-summary.pdf')
    const file = await readFile(await pdf.path())
    assert(file.toString('ascii', 0, 5) === '%PDF-' && file.includes('/Subtype /Image'))
    assert(!file.includes('Ekarua'))
    assert.deepEqual(errors, [])
    console.log(width, 'Reviews link, 8 steps, saved progress, phone validation,', automatic ? 'mock retry' : 'draft', 'and PDF passed')
    await page.close()
  }
} finally {
  if (live) await host.browser.close()
  else await host.close()
}
