import { launch, ready } from './browser.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const remote = process.env.NC_LIVE === '1'
const host = remote ? { base: 'https://nc-safaris.vercel.app' } : await launch()
let browser = host.browser
const dir = 'results/hero' + (remote ? '-live' : '')
fs.mkdirSync(dir, { recursive: true })
try {
  if (!browser) browser = await chromium.launch()
  const probe = await browser.newPage()
  const h264 = await probe.evaluate(() =>
    document.createElement('video').canPlayType('video/mp4; codecs="avc1.640020"'),
  )
  await probe.close()
  if (!h264) {
    console.log('Testing MP4 in installed Chrome')
    await browser.close()
    browser = await chromium.launch({ channel: 'chrome' })
  }
  for (const width of remote ? [390, 1292] : [390, 1080, 1292, 320, 768, 1512]) {
    const p = await browser.newPage({
      viewport: { width, height: 1000 },
      reducedMotion: 'no-preference',
      hasTouch: width <= 768,
    })
    p.setDefaultTimeout(remote ? 70000 : 10000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()])
    })
    await p.goto(host.base + '/', { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('html[data-ready]')
    const video = p.locator('.hero-film'),
      surface = p.locator('.film-surface')
    console.log(width, await video.evaluate((v) => [v.canPlayType('video/mp4'), v.currentSrc]))
    await p.waitForFunction(() => {
      const v = document.querySelector('video')
      return v.currentTime > 0.2 && v.videoWidth && !v.paused
    })
    const data = await video.evaluate((v) => ({
      width: v.videoWidth,
      muted: v.muted,
      loop: v.loop,
      inline: v.playsInline,
      src: v.currentSrc,
      seconds: v.duration,
    }))
    assert(data.muted && data.loop && data.inline && data.seconds > 17 && data.seconds <= 18.1)
    assert(data.src.includes(width < 700 ? 'mobile' : 'wide'))
    const hero = p.locator('#s24-57')
    await hero.locator('.safari-opening').waitFor({ state: 'hidden' })
    assert.equal(await hero.locator('.aperture').count(), 3)
    assert.equal(await hero.locator('.safari-panel, .panel-dots').count(), 0)
    assert(await hero.locator('[data-name="Tripadvisor badge"]').isVisible())
    const bounds = await hero.boundingBox()
    const filmBounds = await video.boundingBox()
    const headline = await hero.locator('h1').boundingBox()
    assert(Math.abs(filmBounds.width - bounds.width) < 2)
    assert(headline.y > bounds.y && headline.y + headline.height < bounds.y + bounds.height)
    if (width >= 1024) {
      assert(Math.abs(filmBounds.height - bounds.height) < 2)
      assert(headline.x < bounds.x + bounds.width * 0.1)
    }
    assert.equal(await hero.locator('.film-control').count(), 0)
    assert.equal(await surface.getAttribute('aria-label'), 'Pause background video')
    const position = { x: bounds.width * .8, y: bounds.height * .25 }
    if (width <= 768) await surface.tap({position})
    else await surface.click({position})
    await p.waitForFunction(() => document.querySelector('video').paused)
    assert.equal(await surface.getAttribute('aria-label'), 'Play background video')
    if (!remote) await ready(p)
    await p.screenshot({ path: dir + '/' + width + '.jpg', quality: 86 })
    if (!remote && [390, 1292].includes(width)) {
      for (const t of [6.5, 11, 15.4]) {
        await video.evaluate(
          (v, t) =>
            new Promise((resolve) => {
              v.onseeked = () => resolve()
              v.currentTime = t
            }),
          t,
        )
        await p.screenshot({ path: dir + '/' + width + '-' + t + '.jpg', quality: 80 })
      }
    }
    await surface.press('Space')
    await p.waitForFunction(() => !document.querySelector('video').paused)
    await p.evaluate(() => scrollTo(0, innerHeight * 1.5))
    await p.waitForFunction(() => document.querySelector('video').paused)
    await p.evaluate(() => scrollTo(0, 0))
    await p.waitForFunction(() => !document.querySelector('video').paused)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.waitForFunction(() => document.querySelector('video').paused)
    if (width < 1024) {
      const menu = p.locator('.menu')
      await menu.focus()
      await p.keyboard.press('Enter')
      assert(await p.evaluate(() => !!document.activeElement.closest('[data-name="Links (glass)"]')))
      await p.keyboard.press('Escape')
      assert.equal(await menu.getAttribute('aria-expanded'), 'false')
    }
    assert.deepEqual(errors, [])
    console.log('Passed video, pause/resume, visibility, reduced motion and navigation', width)
    await p.close()
  }
  const p = await browser.newPage({ reducedMotion: 'reduce' })
  const movieRequests = []
  p.on('request', (r) => {
    if (r.url().includes('.mp4')) movieRequests.push(r.url())
  })
  await p.goto(host.base + '/', { timeout: 60000 })
  await p.waitForSelector('html[data-ready]')
  assert.equal(movieRequests.length, 0)
  assert.equal(await p.locator(".safari-opening").isVisible(), false)
  assert(await p.locator('.hero-film').evaluate((v) => v.paused && v.previousElementSibling.naturalWidth > 0))
  console.log('Reduced motion default uses poster without downloading video')
  await p.close()
} finally {
  if (browser !== host.browser) await browser?.close()
  await host.close?.()
}
