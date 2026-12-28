import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { launch } from './browser.mjs'

const live = process.env.NC_LIVE === '1'
const host = live ? { base: 'https://nc-safaris.vercel.app', browser: await chromium.launch() } : await launch()
try {
  for (const width of live ? [390, 886, 1598] : [390, 1292, 320, 768, 886, 1598]) {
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
    const menu = page.locator('.menu')
    if (await menu.isVisible()) await menu.click()
    const contact = page.locator('nav.nav').getByRole('link', { name: 'Contact', exact: true })
    assert.equal(await contact.getAttribute('href'), '/plan-your-trip/')
    await contact.click()
    await page.waitForURL('**/plan-your-trip/')
    await page.waitForSelector('html[data-ready]')
    const planner = page.getByRole('region', { name: 'Trip planner', exact: true })
    if (width === 390 || width === 1598) {
      for (const path of ['/about/', '/destinations/', '/safaris/']) {
        await page.goto(host.base + path)
        await page.waitForSelector('html[data-ready]')
        const formLink = page.getByRole('link', { name: /^Fill in the form/ })
        assert.equal(await formLink.getAttribute('href'), '/plan-your-trip/', path)
        await formLink.click()
        await page.waitForURL('**/plan-your-trip/')
        await planner.locator('progress[value="1"]').waitFor()
        assert.equal(await page.locator('#planner[open]').count(), 0, path)
      }
      console.log(width, 'Fill in the form opens the planner from About, Destinations and Safaris')
    }
    const footer = page.locator('main > footer')
    const contactHelp = planner.locator('p').filter({ hasText: /^Prefer to talk\?/ })
    assert.equal(await footer.locator('[data-name^="Brush edge"]').count(), 0)
    const button = name => page.getByRole('button', { name, exact: true })
    const choose = (name, value) => planner.locator('input[name="' + name + '"][value="' + value + '"]').check()
    const stepIcons = new Set()
    const checkStep = async step => {
      assert.equal(await page.locator('nav.nav').count(), 0, 'site header on step ' + step)
      assert.equal(await page.locator('main > nav.explore-links').count(), 0, 'explore links on step ' + step)
      const contactBounds = await contactHelp.boundingBox()
      const footerBounds = await footer.boundingBox()
      assert(contactBounds && footerBounds && contactBounds.y + contactBounds.height <= footerBounds.y,
        'contact links must sit above the footer on step ' + step)
      assert.equal(await planner.locator('progress').getAttribute('value'), String(step))
      const headingIcon = planner.getByRole('heading', { level: 1 }).locator('span[aria-hidden="true"] img')
      assert.equal(await headingIcon.count(), step === 1 ? 0 : 1, 'heading icon on step ' + step)
      if (step > 1) {
        stepIcons.add(await headingIcon.evaluate(async img => {
          await img.decode()
          return img.getAttribute('src')
        }))
      }
      assert(await planner.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'overflow on step ' + step)
    }
    const checkPhotoCards = async name => {
      const cards = planner.getByRole('group', { name, exact: true }).locator('label img')
      const photos = await cards.evaluateAll(async images => Promise.all(images.map(async image => {
        image.loading = 'eager'
        await image.decode()
        const { width, height, bottom } = image.getBoundingClientRect()
        const caption = image.parentElement.nextElementSibling.getBoundingClientRect()
        const card = image.closest('label').getBoundingClientRect()
        return { width, height, bottom, captionTop: caption.top, captionBottom: caption.bottom, cardBottom: card.bottom }
      })))
      assert.equal(photos.length, 4, name)
      for (const photo of photos) {
        assert(Math.abs(photo.height - photo.width * 3 / 4) < 1, name + ' photo is not 4:3')
        assert(Math.abs(photo.captionTop - photo.bottom) < 1, name + ' has a gap after the photo')
        assert(Math.abs(photo.cardBottom - photo.captionBottom - 1) < 1, name + ' has extra space after the caption')
      }
    }
    const next = async step => {
      await checkStep(step)
      await button('Next').click()
    }
    assert(await button('Next').isDisabled())
    await checkPhotoCards('Experiences')
    await choose('experiences', 'safari')
    await choose('experiences', 'kilimanjaro')
    await next(1)
    await checkPhotoCards('Travel companions')
    await choose('party', 'group')
    const counters = planner.getByRole('group', { name: 'How many people are travelling?' })
    const controlLayout = await counters.locator('button, output').evaluateAll(controls => controls.map(control => {
      const range = document.createRange()
      range.selectNodeContents(control)
      const content = range.getBoundingClientRect()
      const bounds = control.getBoundingClientRect()
      return {
        centerOffset: Math.abs(content.left + content.width / 2 - bounds.left - bounds.width / 2),
        tapSize: control.matches('button') ? Math.min(bounds.width, bounds.height) : null,
      }
    }))
    assert.equal(controlLayout.length, 9)
    for (const control of controlLayout) {
      assert(control.centerOffset < 1, 'Counter numbers and symbols must be centered')
      if (width < 800 && control.tapSize !== null) assert(control.tapSize >= 44, 'Counter buttons need a 44 px touch target')
    }
    if (width <= 460) {
      const [back, forward] = await Promise.all([button('Back').boundingBox(), button('Next').boundingBox()])
      assert(Math.abs((back.x + forward.x + forward.width) / 2 - width / 2) < 1, 'Mobile navigation is centered')
      const links = await contactHelp.getByRole('link').evaluateAll(items => items.map(item => item.getBoundingClientRect().top))
      assert.equal(links.length, 2)
      assert(Math.abs(links[0] - links[1]) < 1, 'Mobile contact links should share a row')
    }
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
    await checkStep(8)
    assert.equal(stepIcons.size, 7)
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
    console.log(width, 'layout, footer, 8 steps, saved progress, phone validation,', automatic ? 'mock retry' : 'draft', 'and PDF passed')
    await page.close()
  }
} finally {
  if (live) await host.browser.close()
  else await host.close()
}
