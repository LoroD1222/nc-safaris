import { launch, ready } from './browser.mjs'
import assert from 'node:assert/strict'
const host = await launch()
try {
  const p = await host.browser.newPage({ reducedMotion: 'reduce' })
  p.setDefaultTimeout(5000)
  for (const width of [390, 1080, 1512]) {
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
    const moreClimbs = ['Marangu route', 'Rongai route', 'Umbwe route', 'Northern Circuit route']
    const count = p.locator('[data-name="Count"] .copy').first()
    assert.equal(await count.innerText(), 'Showing 9 of 13 trips')
    const pagination = p.getByRole('navigation', { name: 'Safari catalog pages' })
    const next = pagination.getByRole('button', { name: 'Next page' })
    const previous = pagination.getByRole('button', { name: 'Previous page' })
    assert(await previous.isDisabled())
    await next.press('Enter')
    assert.equal(await p.locator('dialog[open]').count(), 0)
    assert.deepEqual(await results(), moreClimbs)
    assert.equal(await count.innerText(), 'Showing 4 of 13 trips')
    assert(await next.isDisabled())
    assert.equal(await pagination.getByRole('button', { name: 'Page 2' }).getAttribute('aria-current'), 'page')
    assert(await count.evaluate(el => el.parentElement === document.activeElement))
    for (const card of await visible.all()) {
      const response = await p.request.get(new URL(await card.getAttribute('href'), host.base).href)
      assert.equal(response.status(), 200)
    }
    await previous.click()
    assert.deepEqual(await results(), names)
    await pagination.getByRole('button', { name: 'Page 2' }).click()
    await field('Trip type').selectOption('Kilimanjaro')
    assert.deepEqual(await results(), [...names.slice(7), ...moreClimbs])
    assert(!(await pagination.isVisible()))
    await field('Trip type').selectOption({ index: 0 })
    assert.deepEqual(await results(), names)
    const group = (...indices) => indices.map((i) => names[i])
    for (const [place, ids] of Object.entries({
      Serengeti: [1, 2, 3, 4, 6],
      Ngorongoro: [0, 3, 4, 6],
      Tarangire: [0, 3, 4, 6],
      Zanzibar: [5],
    }))
      await select('Place', place, group(...ids))
    await select('Place', 'Kilimanjaro', [...group(7, 8), ...moreClimbs])
    await select('Days', '7+ days', [...group(5, 6, 7, 8), ...moreClimbs.slice(1)])
    await select('Days', '5–6 days', [...group(3, 4, 7, 8), ...moreClimbs.slice(0, 3)])
    await select('Days', '3–4 days', group(0, 1, 2))
    await select('Budget', 'Under $1,000', group(0))
    await select('Budget', 'Over $2,000', [...group(5, 6, 7, 8), ...moreClimbs.slice(1)])
    await field('Place').selectOption('Tarangire')
    await field('Days').selectOption('5–6 days')
    await field('Budget').selectOption('$1,000–2,000')
    assert.deepEqual(await results(), group(3, 4))
    await field('Place').selectOption('Zanzibar')
    assert.equal(await visible.count(), 0)
    await p.locator('.empty button').click()
    assert.deepEqual(await results(), names)
    await p.locator('.sort select').selectOption('Price low to high')
    const visiblePrices = () => visible.evaluateAll((list) =>
      list
        .map((c) => [+c.style.order, Number(c.textContent.match(/From \$([\d,]+)/)[1].replace(',', ''))])
        .sort(([a], [b]) => a - b)
        .map((x) => x[1]),
    )
    const sorted = await visiblePrices()
    await next.click()
    sorted.push(...await visiblePrices())
    assert.equal(sorted.length, 13)
    assert.deepEqual(sorted, [...sorted].sort((a, b) => a - b))
    console.log(width, 'pagination, keyboard, trip links, filters, reset and cross-page sorting passed')
  }
} finally {
  await host.close()
}
