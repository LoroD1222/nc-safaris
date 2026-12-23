import { launch, frames, key, ready, store } from './browser.mjs'
import { createInterface } from 'node:readline'
import fs from 'node:fs'
import sharp from 'sharp'
const server = await launch(true)
const run = async ([round, index, width = 1512, y = 0, height = 920, action = '']) => {
  const ref = frames[index],
    folder = 'results/rounds/' + round
  fs.mkdirSync(folder, { recursive: true })
  const page = await server.browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: action === 'motion' ? 'no-preference' : 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  try {
    await page.goto(server.base + ref.path)
    await ready(page)
    page.setDefaultTimeout(1800)
    if (action === 'menu') await page.locator('.menu').click()
    if (action === 'tab') await page.locator('[data-action=tab]').nth(1).click()
    if (action === 'faq') await page.locator('summary').nth(1).click()
    if (action === 'draft') await page.locator('[data-action=plan]').first().click()
    if (action === 'motion') await page.locator('.pill').first().hover()
    if (action === 'photo') await page.locator('[data-action=photo]').first().click()
    if (action) await page.waitForTimeout(400)
    const data = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
      sections: [...document.querySelectorAll('[data-section]')].map((s) => [
        s.dataset.section,
        Math.round(s.getBoundingClientRect().y + scrollY),
        Math.round(s.getBoundingClientRect().height),
      ]),
      text: [...document.querySelectorAll('.copy')]
        .filter(
          (t) =>
            t.clientWidth && (t.scrollHeight > t.clientHeight + 3 || t.scrollWidth > t.clientWidth + 3),
        )
        .map((t) => [
          t.innerText.slice(0, 26),
          t.scrollHeight - t.clientHeight,
          t.scrollWidth - t.clientWidth,
        ]),
      images: [...document.images].filter((i) => !i.naturalWidth).length,
      zoom: getComputedStyle(document.querySelector('main')).zoom,
      scroll: scrollY,
    }))
    let file = folder + '/' + index + '-' + width + action
    store(file + '.json', { ...data, errors })
    if (action && action !== 'motion') y = data.scroll
    const opts = height
      ? {
          fullPage: true,
          clip: {
            x: 0,
            y: Math.max(0, Math.min(data.height - height, y)),
            width,
            height: Math.min(data.height, height),
          },
        }
      : { fullPage: true }
    const buf = await page.screenshot({
      ...opts,
      path: file + '.png',
      animations: 'disabled',
      timeout: 30000,
    })
    const small = height ? Math.min(width, 780) : Math.min(width, 220)
    await sharp(buf)
      .resize(small)
      .png()
      .toFile(file + '-small.png')
    console.log(
      file,
      data.width,
      data.height,
      data.zoom,
      data.images,
      errors.slice(0, 2),
      data.text.length,
      JSON.stringify(data.text.slice(0, 4)),
    )
  } finally {
    await page.close()
  }
}
console.log('READY')
for await (const line of createInterface({ input: process.stdin })) {
  if (line === 'quit') break
  try {
    const jobs = JSON.parse(line)
    while (jobs.length) await Promise.all(jobs.splice(0, 3).map(run))
  } catch (e) {
    console.log(e.message.slice(0, 280))
  }
  console.log('DONE')
}
await server.close()
