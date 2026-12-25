import { launch } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const host = await launch()
const dir = 'results/itinerary'
fs.mkdirSync(dir, { recursive: true })
try {
  for (const width of [1292, 390, 1512, 768, 320]) {
    const reducedMotion = [1292, 390].includes(width) ? 'no-preference' : 'reduce'
    const page = await host.browser.newPage({ viewport: { width, height: 1074 }, reducedMotion })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(host.base + '/safaris/northern-serengeti-river-crossing/')
    await page.waitForSelector('html[data-ready]')
    const menu = page.locator('.sticky [data-name="Links"]')
    const tabs = menu.locator('a')
    const labels = ['Overview', 'Day by day', 'Price', 'Reviews', 'Questions']
    assert.deepEqual(await tabs.allTextContents(), labels)
    async function verify(i) {
      await page.waitForFunction(label => {
        const tab = document.querySelector('.sticky a[aria-current="location"]')
        if (!tab || tab.textContent !== label) return false
        const box = tab.getBoundingClientRect(), rail = tab.parentElement.getBoundingClientRect()
        return box.left >= rail.left - 1 && box.right <= rail.right + 1
      }, labels[i], { timeout: 3500 })
      await menu.evaluate(async rail => {
        // Wait for the indicator transition itself, even when Chromium is under load.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        await Promise.allSettled(rail.getAnimations({subtree:true}).map(animation => animation.finished))
      })
      const result = await menu.evaluate(rail => {
        const t = rail.querySelector('[aria-current]').getBoundingClientRect()
        const r = rail.getBoundingClientRect(), pill = getComputedStyle(rail, '::before')
        const scale = r.width / rail.offsetWidth
        const x = r.left + (new DOMMatrix(pill.transform).m41 - rail.scrollLeft) * scale
        return {
          selected: rail.querySelectorAll('[aria-current]').length,
          xError: Math.abs(x - t.left), widthError: Math.abs(parseFloat(pill.width) * scale - t.width),
          position: getComputedStyle(rail).position, height: r.height, tabHeight:t.height,
          duration: parseFloat(pill.transitionDuration),
        }
      })
      assert.equal(result.selected, 1)
      assert(result.xError < 2 && result.widthError < 2 && Math.abs(result.height-result.tabHeight)<2, JSON.stringify(result))
      assert.notEqual(result.position,'static')
      assert.equal(result.duration, reducedMotion === 'reduce' ? 0 : 0.22)
    }
    await verify(0)
    for (const i of [0,1,2,3,4,3,2,1,0]) {
      await tabs.nth(i).evaluate(link => {
        const section = document.querySelector(link.hash)
        window.scrollBy({ top: section.getBoundingClientRect().top + 100, behavior: 'instant' })
      })
      await verify(i)
      await page.screenshot({path:dir+'/'+width+'-'+i+'.png',clip:{x:0,y:0,width,height:200}})
    }
    await tabs.nth(2).click()
    await verify(2)
    assert(page.url().endsWith('#s114-925'))
    await page.reload()
    await verify(2)
    const sidebar = page.locator('.itinerary-sidebar')
    const sidebarLayout = await sidebar.evaluate(async rail => {
      const css = getComputedStyle(rail)
      if (css.position !== 'sticky') return { position: css.position }
      const bounds = rail.getBoundingClientRect()
      const column = rail.parentElement.getBoundingClientRect()
      const zoom = bounds.width / rail.offsetWidth
      const start = scrollY + column.top - parseFloat(css.top) * zoom
      window.scrollTo({ top: start + (column.height - bounds.height) / 2, behavior: 'instant' })
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const quote = rail.querySelector('aside').getBoundingClientRect()
      return {
        position: css.position,
        overflow: css.overflowY,
        quoteTop: quote.top,
        quoteBottom: quote.bottom,
        menuBottom: document.querySelector('.sticky').getBoundingClientRect().bottom,
        viewportBottom: window.innerHeight,
      }
    })
    if (width >= 1024) {
      assert.equal(sidebarLayout.position, 'sticky')
      assert.equal(sidebarLayout.overflow, 'visible')
      assert(sidebarLayout.quoteTop >= sidebarLayout.menuBottom, JSON.stringify(sidebarLayout))
      assert(sidebarLayout.quoteBottom <= sidebarLayout.viewportBottom, JSON.stringify(sidebarLayout))
    } else assert.equal(sidebarLayout.position, 'static')
    assert.deepEqual(errors, [])
    console.log(width, 'navigation and full sidebar passed')
    await page.close()
  }
} finally {
  await host.close()
}
