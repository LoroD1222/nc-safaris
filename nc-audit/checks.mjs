import assert from 'node:assert/strict'
export function inspect() {
  const all = (s) => Array.from(document.querySelectorAll(s))
  const issues = [],
    warnings = [],
    boxes = []
  const get = (s, a = 'content') => document.querySelector(s)?.getAttribute(a)
  const meta = {
    title: document.title,
    description: get('meta[name=description]'),
    canonical: get('link[rel=canonical]', 'href'),
    image: get('meta[property="og:image"]'),
    ogTitle: get('meta[property="og:title"]'),
    url: get('meta[property="og:url"]'),
    ogDescription: get('meta[property="og:description"]'),
    h1: all('h1').length,
    headingsOK: all('main h1,main h2,main h3').every((e,i,arr) => e.textContent.trim() && (i ? +e.tagName[1]<=+arr[i-1].tagName[1]+1 : e.tagName==='H1')),
    noindex: all('meta[name="robots"]').some(e=>/noindex/i.test(e.content)),
    publicUrl: all('link[rel="canonical"]').length===1 && get('link[rel=canonical]','href')?.startsWith('https://'),
    twitter: get('meta[name="twitter:title"]'),
    twitterImage: get('meta[name="twitter:image"]'),
    json: all('script[type="application/ld+json"]').map((el) => JSON.parse(el.textContent)),
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('overflow')
  for (const el of all('[data-section]')) {
    const b = el.getBoundingClientRect()
    boxes.push({
      name: el.dataset.section,
      x: Math.round(b.x),
      y: Math.round(b.y + scrollY),
      width: Math.round(b.width),
      height: Math.round(b.height),
    })
  }
  for (const img of all('img[src]')) {
    if (!img.complete || !img.naturalWidth || !img.hasAttribute('alt')) issues.push('image ' + img.src)
  }
  const anchors = all('a').map((el) => el.getAttribute('href'))
  for (const el of all('button,a,select,[role=button]')) {
    if (!(
      el.getAttribute('aria-label') ||
      el.textContent.trim() ||
      el.querySelector('img[alt]:not([alt=""])')
    ))
      issues.push('Unlabelled ' + el.outerHTML.slice(0, 95))
  }
  for (const el of all('.copy')) {
    let b = el.getBoundingClientRect()
    if (!b.width || getComputedStyle(el).visibility === 'hidden') continue
    if (el.closest('[data-name=Track],[data-name=Animals],[data-name="Animal guide"],[data-name="Links"]'))
      continue
    if (b.right > innerWidth + 3 || b.left < -3) warnings.push('outside ' + el.textContent.slice(0, 38))
    if (el.scrollHeight > el.clientHeight + 12 || el.scrollWidth > el.clientWidth + 6)
      warnings.push('wrap ' + el.textContent.slice(0, 38))
    const font = parseFloat(getComputedStyle(el).fontSize) * (b.width / el.offsetWidth)
    if (font < 11 && !el.closest('[data-name=Map]')) warnings.push('small ' + el.textContent.slice(0, 28))
  }
  return {
    meta,
    issues,
    warnings,
    anchors,
    boxes,
    width: innerWidth,
    height: document.documentElement.scrollHeight,
    images: all('img[src]').length,
    bytes: performance.getEntriesByType('resource').reduce((s, v) => s + v.transferSize, 0),
    controls: all('button,a,summary,select').length,
    cls: window.shifts || 0,
  }
}
export async function functional(page, index, shots, checks) {
  page.setDefaultTimeout(12000)
  const at = (s) => page.locator(s).first(),
    click = (s) => at(s).click()
  const check = async (name, fn) => {
    try {
      await fn()
      checks.push({ name, ok: true })
    } catch (e) {
      checks.push({ name, ok: false, error: e.message.slice(0, 360) })
      await page.keyboard.press('Escape')
    }
  }
  const visible = async (s) => assert(await at(s).isVisible(), s)
  if (await at('.menu').isVisible())
    await check('Menu and keyboard', async () => {
      await click('.menu')
      await visible('.nav a[href="/safaris"]')
      await shots('menu')
      await page.keyboard.press('Escape')
      assert.equal(await at('.menu').getAttribute('aria-expanded'), 'false')
    })
  if (index === 0)
    await check('Destination and trip carousels', async () => {
      await click('.carousel [data-name=Next]:visible')
      await visible('.carousel [data-name="Destination=Tarangire"]')
      await shots('destination')
      await click('.carousel [data-name=Previous]:visible')
      await click('[data-name="Next trips"]')
      await page.waitForFunction(
        () => document.querySelector('[data-name="Trips slider (drag)"]').scrollLeft > 1,
      )
      await click('[data-name="Previous trips"]')
    })
  if (await at('.questions summary').count())
    await check('Accordion', async () => {
      const list = page.locator('.questions summary')
      for (let i = 1; i <= (await list.count()); i++) {
        const item = list.nth(i % (await list.count()))
        await item.click()
        assert.equal(await page.locator('.questions details[open]').count(), 1)
        assert((await page.locator('.questions details[open] p').innerText()).length > 10)
        if (i === 1) await shots('faq')
      }
    })
  if (index === 2)
    await check('Photo keyboard control', async () => {
      const photos = page.locator('[data-action=photo]')
      assert.equal(await photos.count(), await page.locator('.mosaic [data-name^="Photo /"]').count())
      await click('[data-action=photo]')
      await visible('#viewer')
      const src = await at('#viewer img').getAttribute('src')
      await page.keyboard.press('ArrowLeft')
      assert.equal(await at('#viewer img').evaluate(img => img.src), await photos.last().locator('img').evaluate(img => img.src))
      await page.keyboard.press('ArrowRight')
      assert.equal(await at('#viewer img').getAttribute('src'), src)
      await page.keyboard.press('ArrowRight')
      assert.notEqual(await at('#viewer img').getAttribute('src'), src)
      await shots('gallery')
      await click('#viewer [data-step="-1"]')
      assert.equal(await at('#viewer img').getAttribute('src'), src)
      await page.keyboard.press('Escape')
      assert(await at('[data-action=photo]').evaluate((t) => t === document.activeElement))
    })
  if ([1, 4, 5].includes(index))
    await check('Filters and sorting', async () => {
      const tabs = page.locator('[data-action=tab]')
      for (let i = 1; i < (await tabs.count()); i++) {
        await tabs.nth(i).click()
        assert((await page.locator('.listing .card:visible').count()) > 0)
        if (i === 1) await shots('filtered')
      }
      await tabs.first().click()
      if (index === 1) {
        await at('[data-field=Budget]').selectOption({ index: 1 })
        await click('[data-action=Search]')
        assert.equal(await page.locator('.listing .card:visible').count(), 1)
        await at('[data-field=Place]').selectOption('Zanzibar')
        await visible('.empty')
        await click('[data-action=reset]')
      }
      if (index !== 5) {
        await at('.sort select').selectOption({ index: 1 })
        assert.equal(await page.locator('.listing .card:visible').count(), 9)
        await at('.sort select').selectOption({ index: 0 })
      }
    })
  if (index === 3)
    await check('Map and daily photos', async () => {
      const map = page.locator('.adventure-route-map > .itinerary-map-shell')
      const expand = map.getByRole('button', { name: 'Expand map' })
      await map.scrollIntoViewIfNeeded()
      await expand.focus()
      await page.locator('.adventure-route-map > [data-map-ready=true]').waitFor({ state: 'visible' })
      await map.getByRole('button', { name: 'Zoom in' }).click()
      await map.getByRole('button', { name: 'Fit route' }).click()
      await expand.click()
      await visible('.adventure-map-dialog')
      await shots('map')
      await page.keyboard.press('Escape')
      for (const slider of await page.locator('.slides').all()) {
        const img = slider.locator('img').first(),
          src = await img.getAttribute('src')
        await slider.locator('[data-name=Next]').click()
        assert.notEqual(await img.getAttribute('src'), src)
        await slider.locator('[data-name=Previous]').click()
        assert.equal(await img.getAttribute('src'), src)
      }
      await click('[data-name="Link / Price"]')
      assert(page.url().endsWith('#s114-925'))
    })
  await check('Enquiry and validation', async () => {
    if (index === 1) {
      await click('[data-name="Trip / Ngorongoro and Tarangire"]')
      await page.waitForSelector('html[data-ready]')
      await click('#price .journey-cta')
    } else await click('[data-action=plan]:visible')
    await visible('#planner')
    await click('.submit')
    assert((await page.locator('form :invalid').count()) > 0)
    await at('[name=guest]').fill('Audit Visitor')
    await at('[name=email]').fill('invalid')
    await at('[name=plans]').fill('Two guests in October')
    await click('.submit')
    assert(await at('#draft').isHidden())
    await at('[name=email]').fill('test@example.com')
    await click('.submit')
    const url = await at('#draft').getAttribute('href')
    assert(url?.startsWith('mailto:info@ncsafaris.com?'))
    assert(decodeURIComponent(url).includes('Two guests in October'))
    if (index === 1) assert(decodeURIComponent(url).includes('Ngorongoro and Tarangire'))
    if (index === 0) await shots('draft')
    await page.keyboard.press('Escape')
  })
}
