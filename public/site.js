const $ = (s, root = document) => root.querySelector(s)
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s))
const nav = $('.nav'),
  menu = $('.menu')
if (nav && menu) {
  function toggleMenu(open) {
    nav.classList.toggle('open', open)
    menu.setAttribute('aria-expanded', String(open))
    menu.textContent = open ? '×' : '☰'
  }
  menu.onclick = (event) => {
    const open = !nav.classList.contains('open')
    toggleMenu(open)
    if (open && !event.detail) nav.querySelector('[data-name="Links (glass)"] a')?.focus()
  }
  nav.addEventListener('focusout', e => {
    if (e.relatedTarget && !nav.contains(e.relatedTarget)) toggleMenu(false)
  })
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) toggleMenu(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false)
      menu.focus()
    }
  })
}

const opening = $('.safari-opening')
if (opening) {
  const hero = opening.parentElement
  let posterTimeout, openingTimeout
  const finish = () => {
    if (opening.hidden) return
    clearTimeout(posterTimeout)
    clearTimeout(openingTimeout)
    opening.classList.remove('preparing')
    opening.hidden = true
    window.removeEventListener('scroll', skip)
    document.removeEventListener('focusin', skip)
    hero.removeEventListener('pointerdown', skip)
  }
  const skip = () => {
    opening.classList.add('skipped')
    finish()
  }
  const entrance = opening.getAnimations()[0]
  if (!entrance || location.hash || window.scrollY || navigator.connection?.saveData) skip()
  else {
    window.addEventListener('scroll', skip, { passive: true })
    document.addEventListener('focusin', skip)
    hero.addEventListener('pointerdown', skip)
    entrance.finished.then(finish, skip)
    openingTimeout = setTimeout(skip, 4000)
    const poster = $('.opening-scene', opening)
    if (!poster.complete) {
      opening.classList.add('preparing')
      const reveal = () => {
        clearTimeout(posterTimeout)
        opening.classList.remove('preparing')
      }
      // Hold the reveal briefly on a cold load so the windows have a photo to open onto.
      posterTimeout = setTimeout(reveal, 1400)
      poster.decode().then(reveal, reveal)
    }
  }
}

const film = $('.hero-film')
if (film && film.canPlayType('video/mp4')) {
  const portrait = matchMedia('(max-width: 699px)')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const { top, bottom, left, right } = film.getBoundingClientRect()
  let inView = top < innerHeight && bottom > 0 && left < innerWidth && right > 0
  let autoplayBlocked = false
  let retriedSource = false
  let playAttempt
  let waitTimer
  let retryTimer
  const shouldPlay = () => inView && !document.hidden && !motion.matches && !navigator.connection?.saveData
  film.muted = true
  function endWait() {
    clearTimeout(waitTimer)
    waitTimer = undefined
  }
  function showPoster() {
    endWait()
    film.classList.remove('started')
  }
  function showBufferedFilm() {
    if (film.classList.contains('started') || !shouldPlay() || film.paused ||
        film.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return
    // Let autoplay start fetching and decoding while the still covers the initial buffer.
    const time = film.currentTime
    const target = Math.min(time + 1, film.duration)
    const ranges = film.buffered
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= time + .05 && ranges.end(i) + .05 >= target) {
        film.classList.add('started')
        return
      }
    }
    if (!ranges.length && film.readyState === HTMLMediaElement.HAVE_ENOUGH_DATA) {
      film.classList.add('started')
    }
  }
  function watchForStall() {
    if (!waitTimer && shouldPlay()) waitTimer = setTimeout(showPoster, 2500)
  }
  function retryFailedSource() {
    if (retriedSource || retryTimer || !shouldPlay()) return
    const failedSource = film.getAttribute('src')
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      if (!shouldPlay() || !film.error || film.getAttribute('src') !== failedSource) return
      retriedSource = true
      autoplayBlocked = false
      film.load()
      updateFilm()
    }, 500)
  }
  function updateFilm() {
    if (!shouldPlay()) {
      showPoster()
      playAttempt = undefined
      film.pause()
      return
    }
    const src = portrait.matches ? '/media/serengeti-mobile-v4.mp4' : '/media/serengeti-wide-v5.mp4'
    if (film.getAttribute('src') !== src) {
      showPoster()
      clearTimeout(retryTimer)
      retryTimer = undefined
      playAttempt = undefined
      autoplayBlocked = false
      retriedSource = false
      film.preload = 'auto'
      film.src = src
    }
    if (film.error) {
      retryFailedSource()
      return
    }
    if (autoplayBlocked || playAttempt || !film.paused) return
    watchForStall()
    const attempt = film.play()
    playAttempt = attempt
    attempt.then(() => {
      if (playAttempt === attempt) playAttempt = undefined
    }, error => {
      if (playAttempt !== attempt) return
      playAttempt = undefined
      if (error.name !== 'AbortError') {
        autoplayBlocked = true
        showPoster()
      }
    })
  }
  film.onplaying = () => {
    if (film.paused) return
    endWait()
    showBufferedFilm()
  }
  film.onprogress = showBufferedFilm
  film.ontimeupdate = showBufferedFilm
  film.onwaiting = watchForStall
  film.onpause = () => {
    if (film.paused) showPoster()
  }
  film.onerror = () => {
    playAttempt = undefined
    showPoster()
    retryFailedSource()
  }
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    updateFilm()
  }).observe(film)
  motion.addEventListener('change', updateFilm)
  portrait.addEventListener('change', updateFilm)
  document.addEventListener('visibilitychange', updateFilm)
  updateFilm()
}

const itineraryMenu = $('.sticky [data-name="Links"]')
if (itineraryMenu) {
  const sticky = itineraryMenu.closest('.sticky')
  const tabs = $$('a[href^="#"]', itineraryMenu)
    .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(tab => tab.section)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let current
  function trackSection(resized = false) {
    // Use the section passing under the sticky bar, including after an anchor jump.
    const line = Math.max(
      112,
      itineraryMenu.getBoundingClientRect().bottom + 28,
      sticky.getBoundingClientRect().bottom + 12,
    )
    const active = tabs.findLast(tab => tab.section.getBoundingClientRect().top <= line) || tabs[0]
    if (!active || (current === active && !resized)) return
    current?.link.removeAttribute('aria-current')
    current = active
    active.link.setAttribute('aria-current', 'location')

    const rail = itineraryMenu.getBoundingClientRect()
    const tab = active.link.getBoundingClientRect()
    // Convert viewport measurements back to the menu's local CSS zoom level.
    const scale = rail.width / itineraryMenu.offsetWidth
    const left = (tab.left - rail.left) / scale + itineraryMenu.scrollLeft
    const width = tab.width / scale
    itineraryMenu.style.setProperty('--tab-left', left + 'px')
    itineraryMenu.style.setProperty('--tab-width', width + 'px')
    itineraryMenu.classList.add('tracking')
    if (itineraryMenu.scrollWidth > itineraryMenu.clientWidth) {
      itineraryMenu.scrollTo({
        left: left - (itineraryMenu.clientWidth - width) / 2,
        behavior: reduced.matches || resized ? 'instant' : 'smooth',
      })
    }
  }
  trackSection()
  window.addEventListener('scroll', () => trackSection(), { passive: true })
  window.addEventListener('pageshow', () => trackSection(true))
  const layout = new ResizeObserver(() => trackSection(true))
  layout.observe(itineraryMenu)
  for (const tab of tabs) layout.observe(tab.section)
}

const planner = $('#planner'),
  form = $('form', planner),
  draft = $('#draft'),
  status = $('[role=status]', planner)
const submitButton = $('.submit',form)
const alternative = $('.draft-option',form)
let automatic=false, sending=false, sent=false
function plan(trip) {
  if (sending || sent) { planner.showModal(); return }
  if (!automatic) fetch('/api/enquiry/', {cache:'no-store'}).then(r=>r.ok?r.json():null).then(config=>{
    if(!config?.enabled || !draft.hidden)return
    automatic=true
    submitButton.textContent='Send enquiry'
    alternative.hidden=false
    $('#delivery-note').textContent='Your details will be emailed to NC Safaris so the team can reply.'
  }).catch(()=>{})
  form.elements.trip.value = trip || $('h1').innerText.replaceAll('\n', ' ')
  form.dispatchEvent(new Event('input'))
  planner.showModal()
}
form.oninput = () => {
  if (sending) return
  if (sent) { sent=false; alternative.hidden=false; submitButton.disabled=false; submitButton.textContent='Send enquiry' }
  draft.hidden = true
  draft.href = 'mailto:info@ncsafaris.com'
  status.textContent = ''
}
function prepareDraft(data) {
  if (data.website || ['trip','email','guest','plans'].some(k=>!data[k].trim())) {
    status.textContent = 'Complete all the fields to continue.'
    return
  }
  draft.href =
    'mailto:info@ncsafaris.com?subject=' +
    encodeURIComponent('Trip enquiry — ' + data.trip) +
    '&body=' +
    encodeURIComponent(data.plans + '\n\n' + data.guest + '\n' + data.email)
  status.textContent = 'Draft ready. Nothing has been sent yet.'
  draft.hidden = false
  draft.focus()
}
alternative.onclick=()=>{
  if (!sending && form.reportValidity()) prepareDraft(Object.fromEntries(new FormData(form)))
}
form.onsubmit = async (e) => {
  e.preventDefault()
  if (sending || sent) return
  const data=Object.fromEntries(new FormData(form))
  if(!automatic) return prepareDraft(data)
  if(data.website || ['trip','email','guest','plans'].some(k=>!data[k].trim())){
    status.textContent='Complete all the fields to continue.'
    return
  }
  sending=true
  draft.hidden=true
  form.setAttribute('aria-busy','true')
  for (const field of form.elements) field.disabled=true
  submitButton.textContent='Sending…'
  status.textContent=''
  try {
    const response=await fetch('/api/enquiry/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(16000)})
    const result=await response.json()
    if(response.status===202 && result.code==='accepted'){
      sent=true
      status.textContent='Thank you. Your enquiry was accepted for delivery to NC Safaris.'
    } else if(response.status===429) status.textContent='Too many attempts. Wait ten minutes or use your email app.'
    else if(response.status===400) status.textContent='Check your name, email and trip details before trying again.'
    else throw Error()
  } catch {
    status.textContent='We could not confirm submission. Retry or use the email draft option.'
  } finally {
    sending=false
    form.removeAttribute('aria-busy')
    for(const field of form.elements) field.disabled=false
    submitButton.disabled=sent
    submitButton.textContent=sent?'Enquiry submitted':'Send enquiry'
    alternative.hidden=sent
  }
}
planner.addEventListener('close',()=>{
  if(sent){ form.reset(); sent=false; submitButton.disabled=false; submitButton.textContent='Send enquiry'; alternative.hidden=false }
})
const viewer = $('#viewer'),
  photos = $$('[data-action=photo]')
let current = 0
function viewPhoto(index) {
  current = (index + photos.length) % photos.length
  const image = $('img', photos[current])
  $('img', viewer).src = image.src
  $('img', viewer).alt = image.alt
  $('p', viewer).textContent = image.alt + ' · ' + (current + 1) + ' / ' + photos.length
  if (!viewer.open) viewer.showModal()
}
$$('[data-step]', viewer).forEach((b) => (b.onclick = () => viewPhoto(current + Number(b.dataset.step))))
document.addEventListener('keydown', (e) => {
  if (viewer.open && ['ArrowLeft', 'ArrowRight'].includes(e.key))
    viewPhoto(current + (e.key === 'ArrowRight' ? 1 : -1))
})
$$('#planner, #viewer').forEach((d) => {
  $('.close', d).onclick = () => d.close()
  d.onclick = (e) => {
    if (e.target !== d) return
    const bounds = d.getBoundingClientRect()
    if (
      e.clientX < bounds.left ||
      e.clientX > bounds.right ||
      e.clientY < bounds.top ||
      e.clientY > bounds.bottom
    )
      d.close()
  }
})
const tabs = $$('[data-action=tab]'),
  sort = $('.sort select'),
  fields = $$('[data-field]')
const page = $('main').dataset.page
const catalog = $(
  '[data-name="Safaris"]>[data-name="Trips"],[data-name="Review cards"],[data-name="Place cards"]',
)
const cards = catalog ? $$('.card', catalog) : []
const reviewTypes = page === '/reviews' ? cards.map(card => $('[data-name="Trip"] .copy', card)?.textContent.trim()) : []
const pagination = $('.catalog-pagination')
const pageSize = pagination ? Number(pagination.dataset.pageSize) : cards.length
let catalogPage = 1
const prices = cards.map((c) => Number(c.textContent.match(/From \$([0-9,]+)/)?.[1].replace(',', '')))
const lengths = cards.map(c => {
  const [, min, max] = c.textContent.trim().match(/^(\d+)(?:[–-](\d+))? days/) || []
  return [Number(min), Number(max || min)]
})
const places = {
  'Ngorongoro and Tarangire': 'Ngorongoro Tarangire',
  'Serengeti Adventure': 'Serengeti',
  'Northern Serengeti River Crossing': 'Serengeti',
  'Animal Safari': 'Serengeti Ngorongoro Tarangire',
  'Mid-Range Safari': 'Serengeti Ngorongoro Tarangire',
  'Safari and Zanzibar': 'Zanzibar',
  'Tanzania Adventure': 'Serengeti Ngorongoro Tarangire Lake Eyasi',
  'Machame route': 'Kilimanjaro',
  'Lemosho route': 'Kilimanjaro',
}
function matches(i, tab) {
  const type = (t) => [true, i < 7, i === 2, i >= 7, i === 5][t]
  if (page === '/reviews')
    return !tab || reviewTypes[i]?.split(',')[0] === ['', 'Family', 'Couple', 'Friends'][tab]
  if (page === '/destinations') return [true, i < 5 && i !== 1, i === 5, i === 6][tab]
  const [kind, place, duration, cost] = fields
  const [min, max] = lengths[i]
  const stops = places[cards[i].dataset.name.slice(7)] || (i >= 7 ? 'Kilimanjaro' : '')
  return (
    type(tab) &&
    type(kind.selectedIndex) &&
    (!place.selectedIndex || stops.includes(place.value)) &&
    [true, min <= 4, max >= 5 && min <= 6, max >= 7][duration.selectedIndex] &&
    [true, prices[i] < 1000, prices[i] >= 1000 && prices[i] <= 2000, prices[i] > 2000][cost.selectedIndex]
  )
}
function filter(tab = 0, requestedPage = 1) {
  tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(i === tab)))
  const indices = cards.map((_, i) => i).filter((i) => matches(i, tab))
  if (sort?.selectedIndex === 1) {
    if (page === '/reviews') indices.reverse()
    else indices.sort((i, j) => prices[i] - prices[j])
  }
  if (sort?.selectedIndex === 2) indices.sort((i, j) => lengths[i][0] - lengths[j][0])
  const totalPages = pagination ? Math.max(1, Math.ceil(indices.length / pageSize)) : 1
  catalogPage = Math.min(totalPages, Math.max(1, requestedPage))
  const start = (catalogPage - 1) * pageSize
  const displayed = indices.slice(start, start + pageSize)
  const active = !!(catalogPage > 1 || tab || fields.some((f) => f.selectedIndex) || sort?.selectedIndex)
  catalog.closest('.section').classList.toggle('filtered', active)
  catalog.classList.toggle('listing', active)
  cards.forEach((card, i) => {
    card.hidden = !displayed.includes(i)
    if (page !== '/reviews') card.style.order = String(displayed.indexOf(i))
  })
  // Match keyboard and screen reader order to the visible review sort order.
  if (page === '/reviews') catalog.append(...displayed.map(i => cards[i]))
  const count = $('[data-name=Count]>.copy,[data-name="7 places"]')
  if (count)
    count.textContent =
      (page === '/safaris' ? 'Showing ' : '') +
      displayed.length +
      (totalPages > 1 ? ' of ' + indices.length : '') +
      (page === '/safaris' ? ' trip' : ' place') +
      (indices.length !== 1 ? 's' : '')
  $('.empty').hidden = !!indices.length
  if (pagination) {
    pagination.hidden = totalPages <= 1
    for (const button of $$('[data-catalog-page]', pagination)) {
      const number = Number(button.dataset.catalogPage)
      button.hidden = number > totalPages
      if (number === catalogPage) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    }
    $('[data-catalog-step="-1"]', pagination).disabled = catalogPage === 1
    $('[data-catalog-step="1"]', pagination).disabled = catalogPage === totalPages
  }
  fields.forEach((field) => {
    const display = $('[data-name=Text]>.copy:last-child', field.parentElement)
    if (display) display.textContent = field.value
  })
}
pagination?.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (!button || button.disabled) return
  const next = button.dataset.catalogPage
    ? Number(button.dataset.catalogPage)
    : catalogPage + Number(button.dataset.catalogStep)
  if (next === catalogPage) return
  filter(fields[0].selectedIndex, next)
  const count = $('[data-name="Count"]')
  count.tabIndex = -1
  count.focus({ preventScroll: true })
  catalog.closest('.section').scrollIntoView({ block: 'start' })
})
if (sort) sort.onchange = () => filter(tabs.findIndex((t) => t.ariaPressed === 'true'))
fields.forEach((field) => (field.onchange = () => filter(fields[0].selectedIndex)))
const tripRail = $('[data-name="Trips slider (drag)"]')
if (tripRail) {
  const progress = $('[data-name="Progress / current"]')
  tripRail.onscroll = () => {
    if (progress)
      progress.style.width =
        27 + (73 * tripRail.scrollLeft) / Math.max(1, tripRail.scrollWidth - tripRail.clientWidth) + '%'
  }
  let start
  tripRail.onpointerdown = (e) => {
    if (e.pointerType === 'mouse') start = [e.clientX, tripRail.scrollLeft]
  }
  tripRail.onpointermove = (e) => {
    if (start && Math.abs(e.clientX - start[0]) > 6) {
      tripRail.setPointerCapture(e.pointerId)
      tripRail.scrollLeft = start[1] + start[0] - e.clientX
    }
  }
  tripRail.ondragstart = (e) => e.preventDefault()
  window.addEventListener('pointerup', () => (start = null))
}
const destinations = $('.carousel')
// Observe whole sections so horizontally clipped cards also load before a swipe.
if (destinations && !navigator.connection?.saveData) {
  const previewImages = '.art[style*="--placeholder"] > img'
  const upcoming = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      upcoming.unobserve(entry.target)
      for (const img of $$(previewImages, entry.target)) img.loading = 'eager'
    }
  }, {rootMargin: '2800px 0px'})
  for (const section of $$('main[data-page="/"] > [data-section]')) {
    if (section.querySelector(previewImages)) upcoming.observe(section)
  }
}
if (destinations) {
  const slides = Array.from(destinations.children)
  const center = slide => $('[data-name*="(active)"]', slide)
  const side = (slide, direction) => $(direction > 0 ? '[data-name*="(next)"]' : '[data-name*="(previous)"]', slide)
  let index = slides.findIndex(slide => !slide.hidden)
  let queued = 0
  let moving = false
  const adjacent = step => (index + step + slides.length) % slides.length

  // Let the hero load first. Warm the two neighbouring slides as the gallery approaches.
  function warmNeighbours() {
    if (navigator.connection?.saveData) return
    const compact = matchMedia('(width < 1024px)').matches
    for (const step of [-1, 1]) {
      const next = slides[adjacent(step)]
      for (const img of $$('img', compact ? center(next) : next)) img.loading = 'eager'
    }
  }
  const nearby = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    nearby.disconnect()
    warmNeighbours()
  }, { rootMargin: '450px 0px' })
  nearby.observe(destinations)

  async function slideCards(from, to, step) {
    const duration = 560
    const easing = 'cubic-bezier(.42,0,.2,1)'
    const animations = []
    function move(node, start, end, time = duration, delay = 0) {
      animations.push(node.animate([start, end], { duration: time, delay, easing, fill: 'both' }))
    }
    const active = center(to)
    const preview = side(from, step)
    const caption = slide => $('[data-name="Active destination"] > .copy', slide)
    const cta = slide => $('[data-name="Active destination"] > .pill', slide)
    const button = cta(to)
    const buttonBounds = button.getBoundingClientRect()
    const buttonOffset = (cta(from).getBoundingClientRect().top - buttonBounds.top) / (buttonBounds.height / button.offsetHeight)
    const shift = x => ({ transform: 'translateX(' + x + 'px)' })
    const distance = preview.offsetWidth
      ? Math.abs(preview.offsetLeft + preview.offsetWidth / 2 - active.offsetLeft - active.offsetWidth / 2)
      : active.offsetWidth + 12
    if (preview.offsetWidth) {
      // Scale uniformly and crop the sides to match the narrower preview without stretching the photo.
      const scale = preview.offsetHeight / active.offsetHeight
      const crop = (active.offsetWidth - preview.offsetWidth / scale) / 2
      const position = dir => ({
        transform: 'translateX(' + dir * distance + 'px) scale(' + (dir ? scale : 1) + ')',
        clipPath: 'inset(0px ' + (dir ? crop : 0) + 'px round 26px)',
      })
      move(center(from), position(0), position(-step))
      move(active, position(step), position(0))
      // The design uses separate crops for previews. Blend them only at the ends.
      move(active, { opacity: 0 }, { opacity: 1 }, 140)
      move(center(from), { opacity: 1 }, { opacity: 0 }, 150, duration - 150)
      move(preview, shift(0), shift(-step * distance))
      move(side(to, -step), shift(step * distance), shift(0))
      const edge = step * (preview.offsetWidth + 24)
      move(side(from, -step), shift(0), shift(-edge))
      move(side(to, step), shift(edge), shift(0))
    } else {
      move(center(from), shift(0), shift(-step * distance))
      move(active, shift(step * distance), shift(0))
      // Allow for different amounts of wrapped text on phones.
      move(to, { height: from.offsetHeight + 'px' }, { height: to.offsetHeight + 'px' })
    }
    // The caption and map are separate Figma layers anchored to opposite edges of the photo.
    const inset = preview.offsetWidth ? (active.offsetWidth - preview.offsetWidth) / 2 : 0
    for (const slide of [from, to]) {
      const entering = slide === to
      for (const node of $$('[data-name="Location caption"], [data-name="Tanzania map"], [data-name="Map corner"]', slide)) {
        if (!node.offsetWidth) continue
        const edge = node.dataset.name === 'Location caption' ? inset : -inset
        const offset = (entering ? step : -step) * distance + edge
        const end = shift(offset / (parseFloat(getComputedStyle(node).zoom) || 1))
        move(node, entering ? end : shift(0), entering ? shift(0) : end)
        if (entering) move(node, { opacity: 0 }, { opacity: 1 }, 240, 290)
        else move(node, { opacity: 1 }, { opacity: 0 }, 135)
      }
    }
    move(caption(from), { opacity: 1 }, { opacity: 0 }, 120)
    move(caption(to), { opacity: 0 }, { opacity: 1 }, 220, 270)
    move(button, { translate: '0 ' + buttonOffset + 'px' }, { translate: '0 0' }, 320)
    await Promise.allSettled(animations.map(animation => animation.finished))
    for (const animation of animations) animation.cancel()
  }

  // Keep navigation responsive even when the full-size image is still downloading.
  function preparePhoto(from, to, step) {
    const photo = $('img', center(to))
    const art = photo.parentElement
    if (photo.naturalWidth && photo.complete || art.classList.contains('loading-photo')) return
    const preview = $('img', side(from, step))
    art.classList.add('loading-photo')
    if (preview.naturalWidth) art.style.backgroundImage = 'url("' + preview.currentSrc + '")'
    photo.addEventListener('load', async () => {
      if (!reduceMotion.matches) {
        const fade = photo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
        await fade.finished.catch(() => {})
      }
      art.classList.remove('loading-photo')
      art.style.removeProperty('background-image')
    }, { once: true })
    photo.loading = 'eager'
  }

  async function destination(direction) {
    queued = (queued + direction) % slides.length
    if (moving) return
    moving = true
    while (queued) {
      const step = Math.sign(queued)
      queued -= step
      const from = slides[index]
      index = adjacent(step)
      const to = slides[index]
      preparePhoto(from, to, step)
      const focused = from.contains(document.activeElement)
      from.classList.add('departing')
      from.inert = true
      to.hidden = false
      if (focused) $(step > 0 ? '[data-name="Next"]' : '[data-name="Previous"]', to).focus({ preventScroll: true })
      if (!reduceMotion.matches) await slideCards(from, to, step)
      from.hidden = true
      from.classList.remove('departing')
      from.inert = false
      warmNeighbours()
    }
    moving = false
  }

  let touch, swiped = false
  destinations.addEventListener('pointerdown', e => {
    swiped = false
    touch = e.pointerType === 'touch' && e.isPrimary && e.target.closest('[data-name="Carousel"]') ? e : null
  })
  destinations.addEventListener('pointercancel', () => { touch = null })
  destinations.addEventListener('pointerup', e => {
    if (touch?.pointerId !== e.pointerId) return
    const dx = touch.clientX - e.clientX
    const dy = touch.clientY - e.clientY
    touch = null
    swiped = Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.4)
    if (swiped) destination(Math.sign(dx))
  })
  destinations.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    destination(e.key === 'ArrowRight' ? 1 : -1)
  })
  destinations.addEventListener('click', e => {
    // A swipe on the active image should not also follow its destination link.
    if (swiped && e.detail) {
      e.preventDefault()
      return
    }
    const button = e.target.closest('[data-action=destination]')
    if (button) destination(Number(button.dataset.value))
  })
}
function advance(el, step) {
  const box = el.closest('[data-photos]'),
    set = box.dataset.photos.split(',').map(photo => photo.startsWith('/') || photo.startsWith('https://cdn.sanity.io/') ? photo : '/media/' + photo)
  const img = $('img', box),
    at = set.indexOf(img.getAttribute('src'))
  const next = (at + step + set.length) % set.length
  if (box.dataset.photoSrcsets) img.srcset = JSON.parse(box.dataset.photoSrcsets)[next] || ''
  img.src = set[next]
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches)
    img.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' })
  img.alt = JSON.parse(box.dataset.descriptions || '[]')[next] || ('Itinerary photo ' + (next+1))
  img.removeAttribute('style')
  const status = $('[data-slide-status]', box)
  if (status) status.textContent = (next + 1) + ' of ' + set.length
  $$('[data-name^=Dot]', box)
    .filter((t) => t.dataset.name !== 'Dots')
    .forEach((d, i) => {
      if (d.hasAttribute('data-active')) d.dataset.active = String(i === next)
      else d.style.opacity = i === next ? '1' : '.45'
    })
}

for (const gallery of $$('.adventure-slides.slides')) {
  let touch
  gallery.addEventListener('pointerdown', event => {
    touch = event.pointerType === 'touch' && event.isPrimary && !event.target.closest('button')
      ? event
      : null
  })
  gallery.addEventListener('pointercancel', () => { touch = null })
  gallery.addEventListener('pointerup', event => {
    if (touch?.pointerId !== event.pointerId) return
    const dx = touch.clientX - event.clientX
    const dy = touch.clientY - event.clientY
    touch = null
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.4)) advance(gallery, Math.sign(dx))
  })
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]')
  if (!b) return
  const { action, value } = b.dataset
  switch (action) {
    case 'plan':
      // A collapsed contact link cannot receive the native dialog's return focus.
      if (nav?.contains(b) && menu?.offsetWidth) menu.focus({ preventScroll: true })
      plan(value)
      break
    case 'tab':
      if (fields.length) fields[0].selectedIndex = tabs.indexOf(b)
      filter(tabs.indexOf(b))
      break
    case 'reset':
      fields.forEach((f) => (f.selectedIndex = 0))
      if (sort) sort.selectedIndex = 0
      filter()
      break
    case 'Search':
      filter(fields[0].selectedIndex)
      $('.empty').closest('.section').scrollIntoView()
      break
    case 'photo':
      viewPhoto(photos.indexOf(b))
      break
    case 'slide':
      advance(b, +value)
      break
    case 'testimonial-scroll': {
      const rail = document.getElementById(b.getAttribute('aria-controls'))
      const max = rail.scrollWidth - rail.clientWidth
      if (max <= 0) break
      const forward = Number(value) > 0
      const step = $('.card', rail).getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap)
      const start = rail.scrollLeft
      const next = forward ? (start >= max - 2 ? 0 : start + step) : (start < 2 ? max : start - step)
      rail.scrollTo({ left: next, behavior: reduceMotion.matches ? 'instant' : 'smooth' })
      break
    }
    case 'Previous trips':
    case 'Next trips': {
      const max = tripRail.scrollWidth - tripRail.clientWidth,
        forward = action === 'Next trips'
      const step = $('.card', tripRail).offsetWidth + 24
      tripRail.scrollTo({
        left: forward
          ? tripRail.scrollLeft >= max - 2
            ? 0
            : tripRail.scrollLeft + step
          : tripRail.scrollLeft < 2
            ? max
            : tripRail.scrollLeft - step,
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      })
      break
    }
  }
})
const map = $('[data-name="Your route"] [data-name=Map]')
if (map) {
  const controls = $$(
    ':scope > [data-name="Expand map"],:scope > [data-name="Zoom"],:scope > [data-name="Fit route"]',
    map,
  )
  const canvas = document.createElement('div')
  canvas.className = 'map-canvas'
  Array.from(map.children)
    .filter((el) => !controls.includes(el))
    .forEach((el) => canvas.append(el))
  map.prepend(canvas)
  let scale = 1
  const expanded = document.createElement('dialog')
  expanded.className = 'map-dialog'
  expanded.setAttribute('aria-label', 'Route map')
  document.body.append(expanded)
  const holder = map.parentElement
  const expand = controls.find((c) => c.dataset.name === 'Expand map')
  expanded.onclose = () => {
    holder.prepend(map)
    expand.firstElementChild?.nextElementSibling?.replaceChildren('Expand map')
    expand.ariaLabel = 'Expand map'
    expand.focus()
  }
  for (const button of [
    ...controls.filter((t) => t.dataset.name !== 'Zoom'),
    ...$$('[data-name^="Zoom "]', map),
  ]) {
    button.tabIndex = 0
    button.role = 'button'
    button.ariaLabel = button.dataset.name
    button.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        button.click()
      }
    }
    button.onclick = () => {
      switch (button.dataset.name) {
        case 'Expand map':
          if (expanded.open) expanded.close()
          else {
            expanded.append(map)
            $('.copy', button).textContent = 'Close map'
            button.ariaLabel = 'Close map'
            expanded.showModal()
          }
          break
        case 'Zoom in':
          scale = Math.min(2.5, scale + 0.25)
          break
        case 'Zoom out':
          scale = Math.max(0.85, scale - 0.25)
          break
        default:
          scale = 1
      }
      canvas.style.transform = 'scale(' + scale + ')'
    }
  }
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
if (!reduceMotion.matches) {
  // Animate content inside each section so anchor positions and sticky bars stay fixed.
  const targets = `
    .section > :is([data-name="Heading"], [data-name="Text"], [data-name="Photos"], .picture),
    .section h2, .card, .carousel, .questions > details, .explore-links,
    [data-name="Animals"] > *, [data-name="Animal guide"] > *, [data-name="Guide cards"] > *,
    [data-name^="Reason /"], [data-name^="Offer /"], [data-name^="Step 0"],
    [data-name="Photo collage"], [data-name="Days"] > [data-name^="Day "],
    .journey-content section > :is(h2, p, .rates, .journey-cta),
    .adventure-overview > div, .adventure-route > :is(h2, p),
    .itinerary-sidebar > :is(.adventure-route-map, aside),
    .adventure-day-list > :is(details, .adventure-outline),
    .adventure-price-panels > div, .adventure-more-heading,
    .journey-card, .journey-layout li, .field-gallery button
  `
  const observer = new IntersectionObserver(entries => {
    const siblings = new Map()
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const node = entry.target
      observer.unobserve(node)
      if (node.matches(':focus-within') || node.closest('.listing')) continue
      // Stagger only siblings entering together, never queue a whole page of cards.
      const index = siblings.get(node.parentElement) || 0
      siblings.set(node.parentElement, index + 1)
      // Keep the destination link readable as the carousel photos enter the viewport.
      const layer = node === destinations ? $(':scope > div:not([hidden]) [data-name="Carousel"]', node) : node
      if (index) layer.style.setProperty('--stagger', Math.min(index, 3) * 55 + 'ms')
      layer.classList.add('reveal')
    }
  })
  for (const node of $$(targets)) {
    if (node.closest('.sticky, .nav, [data-section="Hero"]') || node.parentElement.closest(targets)) continue
    if (node.getBoundingClientRect().top >= innerHeight) observer.observe(node)
  }
  reduceMotion.addEventListener('change', () => {
    observer.disconnect()
    for (const node of $$('.reveal')) node.classList.remove('reveal')
  }, { once: true })
}
document.documentElement.dataset.ready = 'true'
