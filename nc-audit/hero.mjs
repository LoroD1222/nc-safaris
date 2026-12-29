import { launch, ready } from './browser.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const remote = process.env.NC_LIVE === '1'
const host = remote ? { base: 'https://nc-safaris.vercel.app' } : await launch()
let browser = host.browser
const dir = 'results/hero' + (remote ? '-live' : '')
fs.mkdirSync(dir, { recursive: true })
async function checkControlFree(page) {
  assert.equal(await page.locator('video[controls], .film-surface, .film-action, .film-control').count(), 0)
  assert.equal(await page.getByRole('button', { name: /^(play|pause)( background)? video$/i }).count(), 0)
}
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
  for (const width of remote ? [390, 1292, 1920] : [390, 1080, 1292, 320, 768, 1512, 1920]) {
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
    await p.addInitScript(() => {
      document.addEventListener('playing', event => {
        if (event.target.matches('.hero-film') && !window.firstHeroPlayback) {
          window.firstHeroPlayback = {
            introHidden: document.querySelector('.safari-opening').hidden,
            time: event.target.currentTime,
          }
        }
      }, true)
    })
    await p.goto(host.base + '/', { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('html[data-ready]')
    const video = p.locator('.hero-film')
    console.log(width, await video.evaluate((v) => [v.canPlayType('video/mp4'), v.currentSrc]))
    await p.waitForFunction(() => {
      const v = document.querySelector('video')
      return v.currentTime > 0.2 && v.videoWidth && !v.paused && v.classList.contains('started')
    })
    const data = await video.evaluate((v) => ({
      width: v.videoWidth,
      muted: v.muted,
      loop: v.loop,
      inline: v.playsInline,
      src: v.currentSrc,
      seconds: v.duration,
    }))
    assert(data.muted && data.loop && data.inline)
    assert(data.src.endsWith(width < 700 ? '/serengeti-mobile-v5.mp4' : '/serengeti-wide-v6.mp4'))
    assert.equal(data.width, width < 700 ? 720 : 1920, 'Use the higher-resolution film for the viewport')
    if (width >= 700) {
      const first = await p.evaluate(() => window.firstHeroPlayback)
      assert(first?.introHidden && first.time < .15, 'Start desktop playback from the beginning as the intro ends')
    }
    assert(Math.abs(data.seconds - (width < 700 ? 13.5 : 18)) < .15)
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
    await checkControlFree(p)
    if (!remote) await ready(p)
    await p.screenshot({ path: dir + '/' + width + '.jpg', quality: 86 })
    if (!remote && [390, 1292].includes(width)) {
      for (const t of width < 700 ? [2, 6.5, 11] : [6.5, 11, 15.4]) {
        await video.evaluate(
          (v, t) =>
            new Promise((resolve) => {
              v.addEventListener('seeked', resolve, { once: true })
              v.currentTime = t
            }),
          t,
        )
        await p.screenshot({ path: dir + '/' + width + '-' + t + '.jpg', quality: 80 })
      }
    }
    await video.evaluate(v => new Promise(resolve => {
      v.addEventListener('seeked', resolve, { once: true })
      v.currentTime = v.duration - 0.5
    }))
    await p.waitForFunction(() => {
      const v = document.querySelector('.hero-film')
      return v.currentTime < 1 && !v.paused
    })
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
    console.log('Passed control-free autoplay, looping, visibility, reduced motion and navigation', width)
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
  await checkControlFree(p)
  console.log('Reduced motion default uses poster without downloading video')
  await p.close()

  if (!remote) {
    const videoRequest = '**/media/serengeti-*.mp4'
    const mobilePage = () => browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    const started = page => page.waitForFunction(() => {
      const film = document.querySelector('.hero-film')
      return !!film && !film.paused && film.currentTime > 0.2 && film.classList.contains('started')
    })
    const open = async page => {
      await page.goto(host.base + '/', { waitUntil: 'domcontentloaded' })
      await page.waitForSelector('html[data-ready]')
    }

    const blocked = await mobilePage()
    await blocked.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        if (this.classList.contains('hero-film')) {
          window.filmAutoplayWasDenied = true
          return Promise.reject(new DOMException('Play requires a gesture', 'NotAllowedError'))
        }
        return play.call(this)
      }
    })
    await open(blocked)
    await blocked.waitForFunction(() => window.filmAutoplayWasDenied)
    assert(await blocked.locator('.hero-film').evaluate(video => video.paused && !video.classList.contains('started')))
    await checkControlFree(blocked)
    await blocked.close()
    console.log('Blocked autoplay kept the poster without controls')

    const interrupted = await mobilePage()
    let requests = 0
    await interrupted.route(videoRequest, route => ++requests === 1 ? route.abort() : route.continue())
    await open(interrupted)
    await started(interrupted)
    assert(requests > 1)
    await checkControlFree(interrupted)
    await interrupted.close()
    console.log('One failed first media request recovered automatically')

    const shallow = await mobilePage()
    await shallow.addInitScript(() => {
      const getBuffered = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'buffered').get
      Object.defineProperty(HTMLMediaElement.prototype, 'buffered', {
        get() {
          if (this.classList.contains('hero-film')) {
            return { length: 1, start: () => 0, end: () => this.currentTime + .25 }
          }
          return getBuffered.call(this)
        },
      })
    })
    await open(shallow)
    await started(shallow)
    await checkControlFree(shallow)
    await shallow.close()
    console.log('The video becomes visible when playing even with a short reported buffer')

    const slow = await mobilePage()
    let release
    const pending = new Promise(resolve => { release = resolve })
    const requested = slow.waitForRequest(videoRequest)
    await slow.route(videoRequest, async route => {
      await pending
      await route.continue()
    })
    try {
      await open(slow)
      await requested
      await slow.waitForFunction(() => document.querySelector('.hero-film').previousElementSibling.naturalWidth > 0)
      assert(await slow.locator('.hero-film').evaluate(video => !video.classList.contains('started')))
      await checkControlFree(slow)
      release()
      await started(slow)
    } finally {
      release()
      await slow.close()
    }
    console.log('Slow first media response kept the poster until playback began')
  }
} finally {
  if (browser !== host.browser) await browser?.close()
  await host.close?.()
}
