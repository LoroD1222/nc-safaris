import { launch, ready, store } from './browser.mjs'
const host = await launch()
const samples = []
try {
  for (const reducedMotion of ['no-preference','reduce']) {
    const page = await host.browser.newPage({viewport:{width:390,height:900},reducedMotion})
    await page.goto(host.base + '/')
    await ready(page)
    const sample = async (name, selector, duration, property = 'transitionDuration') => {
      const actual = await page.locator(selector).first().evaluate((node, prop) =>
        Math.round(parseFloat(getComputedStyle(node)[prop])*1000), property)
      const expected = reducedMotion === 'reduce' ? 0 : duration
      samples.push({name,reducedMotion,actual,expected,ok:actual === expected})
    }
    await sample('Button','.pill',200)
    await sample('Card','.card',250)
    await page.locator('.menu').click()
    await sample('Menu','.nav > [data-name="Links (glass)"]',280)
    await page.keyboard.press('Escape')
    await page.locator('.nav > [data-name="Links (glass)"]').waitFor({state:'hidden',timeout:4000})
    await page.locator('.menu').click()
    await page.locator('.nav [data-name="Contact"]').click()
    await sample('Dialog','#planner[open]',230,'animationDuration')
    await page.keyboard.press('Escape')
    const reveal = async (name, selector, duration = 600) => {
      await page.locator(selector).first().evaluate(el => el.scrollIntoView({behavior:'instant', block:'center'}))
      if (reducedMotion === 'no-preference') {
        await page.waitForFunction(s => document.querySelector(s)?.classList.contains('reveal'), selector, {timeout:5000})
      }
      await sample(name,selector,duration,'animationDuration')
    }
    await reveal('Section heading','[data-section="Why NC Safaris"] > [data-name="Heading"]')
    await reveal('Trip card','[data-name="Track"] > .card')
    await page.goto(host.base + '/itineraries/')
    await ready(page)
    await reveal('Itinerary card','.journey-grid > .journey-card:nth-child(5)')
    await page.goto(host.base + '/tanzania-safari-itineraries/3-day-serengeti-adventure/')
    await ready(page)
    await reveal('Overview photos','.adventure-overview > .adventure-photos',480)
    await reveal('Route map','.adventure-route-map',480)
    await reveal('Day panel','#adventure-day-1',480)
    await page.close()
  }
} finally {
  store('results/motion.json',samples)
  await host.close()
}
console.table(samples)
if(!samples.every(s=>s.ok)) process.exitCode=1
