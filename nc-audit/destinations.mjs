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
    const photoRail = gallery.locator('[data-name="Carousel"].reveal:visible')
    await photoRail.waitFor()
    const entrance = await photoRail.evaluate((rail, buttonSelector) => {
      const animation = rail.getAnimations().find(animation => animation.animationName === 'scroll-rise')
      if (animation) {
        animation.pause()
        animation.currentTime = 0
      }
      const button = rail.parentElement.querySelector(buttonSelector)
      let opacity = 1
      for (let layer = button; layer; layer = layer.parentElement) {
        opacity *= Number(getComputedStyle(layer).opacity)
      }
      animation?.play()
      return opacity
    }, '[data-name="Active destination"] > .pill')
    assert.equal(entrance, 1, 'The CTA must stay opaque while the photos enter the viewport')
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
      const animations = el.getAnimations({subtree: true})
      for (const animation of animations) animation.pause()
      const cta = active.querySelector('[data-name="Active destination"] .pill')
      const oldCta = old.querySelector('[data-name="Active destination"] .pill')
      const ctaFrames = [0, 80, 185, 350, 500].map(time => {
        for (const animation of animations) animation.currentTime = time
        return getComputedStyle(cta).visibility === 'visible' &&
          getComputedStyle(cta).opacity === '1' &&
          getComputedStyle(cta.parentElement).opacity === '1' &&
          getComputedStyle(oldCta).visibility === 'hidden'
      })
      for (const animation of animations) animation.currentTime = 200
      const outgoing = frame(old), incoming = frame(active)
      const arrow = part => part.querySelector('[data-name=Next]').getBoundingClientRect().x
      return [outgoing.x, incoming.x, arrow(old), arrow(active), old.inert, ctaFrames]
    })
    assert(transition[0] < transition[1] && transition[4])
    assert(Math.abs(transition[2] - transition[3]) < 1)
    assert(transition[5].every(Boolean), 'The incoming CTA must stay visible through the transition')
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
    const serengetiButton = gallery.getByRole('link', { name: 'See Serengeti trips', exact: true })
    if (width >= 1024) await serengetiButton.hover()
    const styling = await serengetiButton.evaluate(button => {
      const css = getComputedStyle(button)
      const label = getComputedStyle(button.querySelector('[data-name="Label"]'))
      const arrow = button.querySelector('[data-name="Arrow"]')
      return [button.offsetWidth, button.offsetHeight, css.backgroundColor, css.borderRadius,
        css.paddingLeft, css.paddingRight, css.gap, css.filter.startsWith('drop-shadow('),
        css.boxShadow, label.fontSize, label.fontWeight, arrow.offsetWidth, arrow.querySelector('img').offsetWidth]
    })
    assert.deepEqual(styling, [232, 52, 'rgb(255, 255, 255)', '26px', '26px', '6px', '14px', true,
      'none', '16px', '600', 40, 22], 'Serengeti CTA must match the Figma button')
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
