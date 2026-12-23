import { launch, ready } from './browser.mjs'
import assert from 'node:assert/strict'
const host = await launch()
try {
  const p = await host.browser.newPage({ reducedMotion: 'reduce' })
  p.setDefaultTimeout(5000)
  for (const width of [390, 1512]) {
    await p.setViewportSize({ width, height: 920 })
    await p.goto(host.base + '/safaris/')
    await ready(p)
    const visible = p.locator('[data-name="Trips"] .card:visible')
    const results = () => visible.evaluateAll((list) => list.map((el) => el.dataset.name.slice(7)))
    const field = (key) => p.locator('[data-field="' + key + '"]')
    const select = async (key, option, expected) => {
      await field(key).selectOption(option)
      assert.deepEqual(await results(), expected, option)
      await field(key).selectOption({ index: 0 })
    }
    const names = await results()
    assert.equal(names.length, 9)
    const group = (...indices) => indices.map((i) => names[i])
    for (const [place, ids] of Object.entries({
      Serengeti: [1, 2, 3, 4, 6],
      Ngorongoro: [0, 3, 4, 6],
      Tarangire: [0, 3, 4, 6],
      Kilimanjaro: [7, 8],
      Zanzibar: [5],
    }))
      await select('Place', place, group(...ids))
    await select('Days', '7+ days', group(5, 6, 7, 8))
    await select('Days', '5–6 days', group(3, 4, 7, 8))
    await select('Days', '3–4 days', group(0, 1, 2))
    await select('Budget', 'Under $1,000', group(0))
    await select('Budget', 'Over $2,000', group(5, 6, 7, 8))
    await field('Place').selectOption('Tarangire')
    await field('Days').selectOption('5–6 days')
    await field('Budget').selectOption('$1,000–2,000')
    assert.deepEqual(await results(), group(3, 4))
    await field('Place').selectOption('Zanzibar')
    assert.equal(await visible.count(), 0)
    await p.locator('.empty button').click()
    assert.deepEqual(await results(), names)
    await p.locator('.sort select').selectOption('Price low to high')
    const sorted = await visible.evaluateAll((list) =>
      list
        .map((c) => [+c.style.order, Number(c.textContent.match(/From \$([\d,]+)/)[1].replace(',', ''))])
        .sort(([a], [b]) => a - b)
        .map((x) => x[1]),
    )
    assert.deepEqual(
      sorted,
      [...sorted].sort((a, b) => a - b),
    )
    await p.locator('.full-directory').click()
    await p.waitForSelector('.journey-card')
    assert.equal(await p.locator('.journey-card').count(), 17)
    console.log(width, 'places, duration, budget, combination, reset, sort and directory passed')
  }
} finally {
  await host.close()
}
