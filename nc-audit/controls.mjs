import { launch, frames, ready, store } from './browser.mjs'
import assert from 'node:assert/strict'

// Open every enquiry and photo control. Never follow a contact link or send a message.
const host = await launch()
const results = []
const failures = []
try {
  const page = await host.browser.newPage({ viewport: { width: 1512, height: 900 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  for (const { path } of frames) {
    await page.goto(host.base + path)
    await ready(page)
    const actions = page.locator('[data-action=plan]:visible, [data-action=photo]:visible')
    const row = { path, actions: [] }
    results.push(row)
    for (const control of await actions.all()) {
      const info = await control.evaluate(e => [e.dataset.name, e.dataset.action, e.dataset.value])
      const [name, action, value] = info
      const selector = action === 'plan' ? '#planner' : '#viewer'
      try {
        await control.click()
        const dialog = page.locator(selector)
        assert(await dialog.isVisible())
        if (action === 'plan') {
          const trip = await dialog.locator('input[name=trip]').inputValue()
          assert(trip.trim() && (!value || trip === value))
        } else {
          assert.equal(await dialog.locator('img').getAttribute('alt'), await control.locator('img').getAttribute('alt'))
          await dialog.locator('img').evaluate(e => e.decode())
        }
        await dialog.locator('.close').click()
        assert(!(await dialog.isVisible()))
        row.actions.push({ name, action })
      } catch (error) {
        failures.push({ path, name, reason: error.message.slice(0, 450) })
        await page.keyboard.press('Escape')
      }
    }
    console.log(path, row.actions.length, 'passed, cumulative failures', failures.length)
    store('results/controls.json', { results, failures })
  }
} finally {
  await host.close()
}
if (failures.length) {
  console.error(failures.slice(0, 2))
  process.exitCode = 1
}
