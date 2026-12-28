import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { launch } from './browser.mjs'

const live = process.env.NC_LIVE === '1'
const host = live ? { base: 'https://nc-safaris.vercel.app', browser: await chromium.launch() } : await launch()
try {
  for (const width of live ? [1280, 390] : [1280, 390, 768, 1024, 1512, 320]) {
    const page = await host.browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 1101 })
    page.setDefaultTimeout(live ? 40000 : 7500)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(host.base + '/', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('html[data-ready]')
    const gallery = page.locator('.carousel')
    await gallery.evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
    const next = gallery.locator('[data-name="Next"]:visible')
    const previous = gallery.locator('[data-name="Previous"]:visible')
    const settle = async name => {
      await gallery.locator('[data-name="Destination=' + name + '"]').waitFor({state:'visible'})
      await gallery.locator('.departing').waitFor({state:'detached'})
      const visible = gallery.locator(':scope > div:not([hidden])')
      assert.equal(await visible.count(), 1)
      assert.equal(await visible.locator('[data-name="Location caption"] > *').first().textContent(), name)
      assert.equal(await visible.locator('[data-name*="(active)"]').getAttribute('href'),
        '/destinations/' + (name === 'Ngorongoro' ? 'ngorongoro-crater' : name.toLowerCase()))
      const cta = visible.locator('[data-name="Active destination"] .pill')
      assert.equal(await cta.getAttribute('href'),
        '/destinations/' + (name === 'Ngorongoro' ? 'ngorongoro-crater' : name.toLowerCase()))
      const clearance = await cta.evaluate(button => {
        const bounds = button.getBoundingClientRect()
        const scale = bounds.height / button.offsetHeight
        let bottom = Infinity
        for (let ancestor = button.parentElement; ancestor; ancestor = ancestor.parentElement) {
          if (['clip', 'hidden', 'auto', 'scroll'].includes(getComputedStyle(ancestor).overflowY)) {
            bottom = Math.min(bottom, (ancestor.getBoundingClientRect().bottom - bounds.bottom) / scale)
          }
        }
        return { bottom, fits: bounds.left >= 0 && bounds.right <= innerWidth }
      })
      assert(clearance.fits && clearance.bottom >= 26, name + ' CTA needs space for its shadow and focus ring')
      assert.equal(await gallery.evaluate(el => el.getAnimations({subtree:true})
        .filter(a => !a.effect.target.closest('.loading-photo')).length), 0)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    }
    // Sample real animation frames, including the direction and stationary controls.
    await gallery.evaluate(async el => {
      const photo = el.querySelector('[data-name="Destination=Tarangire"] [data-name*="(active)"] img')
      photo.loading = 'eager'
      await photo.decode()
    })
    await next.click()
    const transition = await gallery.evaluate(el => {
      const old = el.querySelector('.departing')
      const active = el.querySelector(':scope > div:not([hidden],.departing)')
      const frame = part => part.querySelector('[data-name*="(active)"]').getBoundingClientRect()
      const animations = el.querySelectorAll(':scope > div')
      for (const slide of animations) for (const a of slide.getAnimations({subtree:true})) {
        a.pause()
        a.currentTime = 200
      }
      const outgoing = frame(old), incoming = frame(active)
      const arrow = part => part.querySelector('[data-name=Next]').getBoundingClientRect().x
      return [outgoing.x, incoming.x, arrow(old), arrow(active), old.inert]
    })
    assert(transition[0] < transition[1] && transition[4])
    assert(Math.abs(transition[2] - transition[3]) < 1)
    await gallery.evaluate(el => el.getAnimations({subtree:true}).forEach(a => a.play()))
    await settle('Tarangire')
    if (width >= 1024) await gallery.locator('[data-name*="(next)"]:visible').click()
    else {
      const photo = gallery.locator('[data-name*="(active)"]:visible')
      for (const [type,clientX] of [['pointerdown',240],['pointerup',70]]) {
        await photo.dispatchEvent(type, { pointerId: 8, pointerType: 'touch', isPrimary: true, clientX, clientY: 150 })
      }
    }
    await settle('Kilimanjaro')
    await next.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await settle('Ngorongoro')
    await previous.click()
    await settle('Zanzibar')
    await page.emulateMedia({reducedMotion:'reduce'})
    await next.click()
    await settle('Ngorongoro')
    await next.click()
    await settle('Serengeti')
    if (!live && width === 1280) {
      await page.emulateMedia({reducedMotion:'no-preference'})
      // Hold back the full-size image until the slide has finished moving.
      const photo = gallery.locator('[data-name="Destination=Tarangire"] [data-name*="(active)"] img')
      let release
      const pending = new Promise(resolve => { release = resolve })
      await page.route('**/*?slow-photo', async route => {
        await pending
        await route.continue()
      })
      await photo.evaluate(img => {
        img.removeAttribute('srcset')
        img.src += '?slow-photo'
      })
      await next.click()
      await settle('Tarangire')
      assert.match(await photo.evaluate(img => img.parentElement.style.backgroundImage), /^url/)
      release()
      await gallery.locator('.loading-photo').waitFor({state:'detached'})
      assert(await photo.evaluate(img => img.naturalWidth > 0))
      console.log('Slow photo preview and full-size replacement passed')
    }
    assert.deepEqual(errors, [])
    console.log(width, 'CTA clearance, slide direction, arrows, preview or swipe, repeated keys, wraparound and reduced motion passed')
    await page.close()
  }
} finally {
  if (live) await host.browser.close()
  else await host.close()
}
