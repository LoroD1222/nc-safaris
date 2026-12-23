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
    await page.locator('[data-action=plan]:visible').first().click()
    await sample('Dialog','#planner[open]',230,'animationDuration')
    await page.keyboard.press('Escape')
    await page.evaluate(()=>document.querySelector('[data-section="Why NC Safaris"]').scrollIntoView({behavior:'instant'}))
    if(reducedMotion==='no-preference') await page.locator('[data-section="Why NC Safaris"].reveal').waitFor({timeout:5000})
    await sample('Section','[data-section="Why NC Safaris"]',480,'animationDuration')
    await page.close()
  }
} finally {
  store('results/motion.json',samples)
  await host.close()
}
console.table(samples)
if(!samples.every(s=>s.ok)) process.exitCode=1
