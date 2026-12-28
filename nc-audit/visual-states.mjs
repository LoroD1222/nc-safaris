import assert from 'node:assert/strict'
import trips from '../data/trips.json' with { type: 'json' }
export async function exercise(page,p,width,row,capture,only){
  const compact=width<1024
  const trip=trips.find(item=>item.path+'/'===p.route)
  const at=s=>page.locator(s).first()
  const press=async n=>compact?n.tap():n.click()
  const focus=async n=>n.evaluate(e=>e===document.activeElement)
  const escape=()=>page.keyboard.press('Escape')
  const menu=at('.menu')
  const contact=at('nav.nav [data-name="Contact"]')
  const snap=async state=>{
    if(only&&only!==state)return
    await page.evaluate(async()=>{
      window.scrollTo({top:0,behavior:'instant'})
      await Promise.all([...document.querySelectorAll('dialog[open] img,.slides img')]
        .filter(i=>i.src&&!i.closest('[data-map-runtime]')).map(i=>i.decode()))
      await document.fonts.ready
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    })
    await capture(state)
  }
  const run=async (state,fn)=>{
    if(!p.states.includes(state)||only&&state!==only)return
    try{
      await fn()
      row.checks.push(state+' passed')
    }catch(e){
      row.issues.push(state+' '+e.message.slice(0,240))
      await escape()
    }
  }
  if(compact)await run('menu',async()=>{
    await menu.press('Enter')
    assert.equal(await menu.getAttribute('aria-expanded'),'true')
    const first=at('nav.nav [data-name="Links (glass)"] a')
    assert(await focus(first),'first menu link focus')
    assert(await first.evaluate(e=>e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle!=='none'),'visible focus')
    await snap('menu')
    await escape()
    assert(await focus(menu)&&await menu.getAttribute('aria-expanded')==='false','menu Escape return')
  })
  await run('enquiry',async()=>{
    const planner=page.getByRole('region',{name:'Trip planner',exact:true})
    if(p.route==='/plan-your-trip/'){
      await planner.waitFor()
      await snap('enquiry')
      return
    }
    if(compact&&!(await contact.isVisible()))await menu.tap()
    assert.equal(await contact.getAttribute('href'),'/plan-your-trip/')
    await contact.press('Enter')
    await page.waitForURL('**/plan-your-trip/')
    await planner.waitFor()
    await snap('enquiry')
    await page.goBack({waitUntil:'domcontentloaded'})
    await page.waitForSelector('html[data-ready]')
    if(p.route==='/about/'){
      const form=page.getByRole('link',{name:/^Fill in the form/})
      assert.equal(await form.getAttribute('href'),'/plan-your-trip/')
      await press(form)
      await page.waitForURL('**/plan-your-trip/')
      await planner.locator('progress[value="1"]').waitFor()
      await page.goBack({waitUntil:'domcontentloaded'})
      await page.waitForSelector('html[data-ready]')
      for(const [name,protocol] of [['Chat on WhatsApp','https://wa.me/'],['Send an email','mailto:']]){
        const method=at('#s126-2793 a[data-name="'+name+'"]')
        assert((await method.getAttribute('href')).startsWith(protocol),name+' link')
        assert(await method.evaluate(link=>{
          const text=link.querySelector(':scope > [data-name="Text"]')
          const arrow=link.querySelector(':scope > [data-name="Icon"]:last-child')
          const range=document.createRange()
          range.selectNodeContents(text)
          return [...range.getClientRects()].every(rect=>rect.right<=arrow.getBoundingClientRect().left+.5)
        }),name+' text clears the arrow')
      }
    }
    if(p.templateReference?.id==='114:655'){
      const anchor=at('.trip-scroll a[href="#price"]')
      await press(anchor)
      await at('.trip-scroll a[href="#price"][aria-current="location"]').waitFor()
      assert(await at('#price').evaluate(section=>
        section.getBoundingClientRect().top>=document.querySelector('.trip-scroll').getBoundingClientRect().bottom
      ),'Price heading clears the sticky navigation')
      for(const selector of ['.trip-scroll .journey-cta','.journey-layout aside .journey-cta','#price .journey-cta']){
        const trigger=at(selector)
        await press(trigger)
        assert(await at('#planner').isVisible(),'Trip enquiry opens')
        assert.equal(await at('#planner [name=trip]').inputValue(),trip.duration+(trip.duration==='1'?' day':' days')+' · '+trip.title)
        await escape()
        assert(await focus(trigger),'Trip enquiry returns focus to the quote button')
      }
      assert.equal(await page.locator('.adventure-related-grid :is(.card,.journey-card)').count(),3)
      assert.equal(await page.locator('main > .explore-links').count(),0)
      if(width===1512&&trip.title==='Serengeti Adventure'){
        const size=selector=>at(selector).evaluate(el=>{
          const box=el.getBoundingClientRect()
          return [Math.round(box.width),Math.round(box.height)]
        })
        assert.deepEqual(await size('.journey-hero'),[1468,680])
        assert.deepEqual(await size('.trip-scroll'),[1356,88])
        assert.deepEqual(await size('.adventure-related-grid .card'),[420,560])
      }
    }
  })
  await run('faq',async()=>{
    const questions=page.locator('.questions summary')
    for(let j=1;j<=await questions.count();j++){
      await press(questions.nth(j%await questions.count()))
      assert.equal(await page.locator('.questions details[open]').count(),1)
      assert((await at('.questions details[open] p').innerText()).length>10)
      if(j===1)await snap('faq')
    }
  })
  await run('gallery',async()=>{
    const button=at('[data-action=photo]')
    await button.press('Enter')
    const photo=at('#viewer img')
    await photo.waitFor({state:'visible'})
    const src=await photo.getAttribute('src')
    await page.keyboard.press('ArrowRight')
    assert.notEqual(src,await photo.getAttribute('src'))
    await snap('gallery')
    await page.keyboard.press('ArrowLeft')
    assert.equal(src,await photo.getAttribute('src'))
    await escape()
    assert(await focus(button),'photo focus return')
  })
  if(p.states.includes('photo2')){
    const deck=at('.park-gallery')
    const active=async i=>assert.equal(await deck.locator('.park-thumbs button').nth(i).getAttribute('aria-pressed'),'true')
    for(let i=1;i<=4;i++)await run('photo'+(i+1),async()=>{
      await press(deck.locator('.park-thumbs button').nth(i))
      await active(i)
      await snap('photo'+(i+1))
    })
    await deck.locator('[aria-label="Next photo"]').press('Enter')
    await deck.locator('[aria-label="Previous photo"]').press('Enter')
    await deck.locator('.park-thumbs button').first().press('Enter')
    await active(0)
    await page.keyboard.press('ArrowLeft')
    await active(4)
    await page.keyboard.press('ArrowRight')
    await active(0)
    row.checks.push('Five photo choices, next, previous and keyboard wrap')
  }
  await run('filtered',async()=>{
    const tabs=page.locator('[data-action=tab]')
    const reviewCards=p.route==='/reviews/'?page.locator('.review-grid > .card:visible'):null
    const reviews=reviewCards?await reviewCards.evaluateAll(cards=>cards.map(card=>({
      id:card.dataset.nodeId,
      type:card.querySelector('[data-name="Trip"] .copy').textContent.trim().split(',')[0],
    }))):[]
    const reviewIds=()=>reviewCards.evaluateAll(cards=>cards.map(card=>card.dataset.nodeId))
    if(reviewCards){
      const layout=await at('#s115-898 [data-name="Text"]').evaluate(text=>{
        const stars=text.querySelector('[data-name="Five out of five"] .art img').getBoundingClientRect()
        const count=text.querySelector('.copy').getBoundingClientRect()
        return stars.width>0&&stars.height>0&&stars.bottom<=count.top+.5
      })
      assert(layout,'Tripadvisor rating icons clear the review count')
    }
    assert(await tabs.count()>1)
    for(let i=1;i<=await tabs.count();i++){
      const tab=tabs.nth(i%await tabs.count())
      await press(tab)
      assert.equal(await tab.getAttribute('aria-pressed'),'true')
      assert(await page.locator(':is([data-name="Trips"],[data-name="Place cards"],[data-name="Review cards"]) .card:visible').count()>0)
      if(reviewCards){
        const type=['Family','Couple','Friends'][i-1]
        assert.deepEqual(await reviewIds(),reviews.filter(review=>!type||review.type===type).map(review=>review.id))
      }
      if(p.route==='/destinations/' && (await tab.innerText()).trim()==='Beach'){
        const card=page.locator('[data-name="Place / Zanzibar"]')
        assert(await card.isVisible())
        assert(await card.evaluate(el=>{
          const caption=el.querySelector('[data-name="What it is known for"]')
          const corner=el.querySelector('[data-name="Cut-out corner"]').getBoundingClientRect()
          const range=document.createRange()
          range.selectNodeContents(caption)
          const lines=[...range.getClientRects()].filter(rect=>rect.width>0)
          const text=caption.querySelector('span').firstChild
          const place=text.textContent.indexOf('Stone Town')
          if(place<0)return false
          range.setStart(text,place)
          range.setEnd(text,place+'Stone Town'.length)
          return range.getClientRects().length===1 &&
            lines.every(rect=>rect.right<=corner.left+.5)
        }),'Zanzibar caption clears the arrow cutout')
      }
      if(i===1)await snap('filtered')
    }
    for(const select of await page.locator('main select').all()){
      for(let i=1;i<await select.locator('option').count();i++){
        await select.selectOption({index:i})
        assert.equal(await select.evaluate(s=>s.selectedIndex),i)
        if(reviewCards)assert.deepEqual(await reviewIds(),reviews.map(review=>review.id).reverse())
      }
      await select.selectOption({index:0})
      if(reviewCards)assert.deepEqual(await reviewIds(),reviews.map(review=>review.id))
    }
  })
  if(p.route==='/'&&(!only||p.states.includes(only)&&!['enquiry','menu','faq'].includes(only))){
    for(const name of ['Tarangire','Kilimanjaro','Zanzibar','Ngorongoro','Serengeti']){
      await press(at('.carousel [data-name=Next]:visible'))
      const active=at('.carousel [data-name="Destination='+name+'"]')
      await active.waitFor({state:'visible'})
      assert((await active.locator('a').first().getAttribute('href')).includes(name.toLowerCase()))
      if(name!=='Serengeti')await snap(name.toLowerCase())
      row.checks.push('destination '+name)
    }
    await run('trips',async()=>{
      const next=at('[data-name="Next trips"]')
      if(await next.isVisible())await press(next)
      else await at('[data-name="Trips slider (drag)"]').evaluate(el=>el.scrollBy(240,0))
      await page.waitForFunction(()=>document.querySelector('[data-name="Trips slider (drag)"]').scrollLeft>0)
      await snap('trips')
    })
  }
  await run('map',async()=>{
    if(trip){
      const preview=at('.adventure-route-map > .itinerary-map-shell')
      const expand=preview.getByRole('button',{name:'Expand map'})
      await expand.focus()
      await at('.adventure-route-map > [data-map-ready=true]').waitFor()
      await preview.getByRole('button',{name:'Zoom in'}).press('Enter')
      await preview.getByRole('button',{name:'Zoom out'}).press('Enter')
      await preview.getByRole('button',{name:'Fit route'}).press('Enter')
      await expand.press('Enter')
      const dialog=at('.adventure-map-dialog')
      await dialog.locator('[data-map-ready=true]').waitFor()
      const marker=dialog.getByRole('button',{name:/Map stop/}).first()
      await marker.press('Enter')
      if(await dialog.getByRole('button',{name:'Explore this stop →'}).count()){
        await dialog.getByRole('button',{name:'Explore this stop →'}).waitFor({state:'visible'})
      }
      await snap('map')
      await escape()
      await page.waitForFunction(()=>document.activeElement?.textContent.trim()==='Expand map')
      return
    }
    const expand=at('[data-name="Expand map"]')
    for(const name of ['Zoom in','Zoom out','Fit route'])await at('[data-name="'+name+'"]').press('Enter')
    await expand.press('Enter')
    assert(await at('.map-dialog').isVisible())
    await snap('map')
    await escape()
    await page.waitForFunction(()=>document.activeElement?.dataset.name==='Expand map')
  })
  await run('daily',async()=>{
    if(trip){
      const days=page.locator('.adventure-day-list details')
      const toolbar=at('.adventure-day-toolbar')
      await press(toolbar.getByRole('button',{name:'Collapse all days'}))
      assert.equal(await page.locator('.adventure-day-list details[open]').count(),0)
      const dayIndex=Math.min(2,trip.days.length)
      const day=at('.itinerary-day-links').getByRole('button',{name:'Day '+dayIndex,exact:true})
      await press(day)
      assert.equal(await day.getAttribute('aria-current'),'true')
      assert(await days.nth(dayIndex-1).getAttribute('open')!==null)
      await page.waitForFunction(id=>document.activeElement?.closest('details')?.id===id,'adventure-day-'+dayIndex)
      await press(toolbar.getByRole('button',{name:trip.days.length===1 ? 'Collapse all days' : 'Show all days'}))
      if(trip.days.length===1)await press(toolbar.getByRole('button',{name:'Show all days'}))
      assert.equal(await page.locator('.adventure-day-list details[open]').count(),trip.days.length)
    }
    const sliders=await page.locator('.slides:visible').all()
    if(!trip)assert(sliders.length>0)
    for(const s of sliders){
      const img=s.locator('img').first(), src=await img.getAttribute('src')
      await press(s.locator('[data-name=Next]'))
      assert.notEqual(src,await img.getAttribute('src'))
    }
    await snap('daily')
    for(const s of sliders)await press(s.locator('[data-name=Previous]'))
  })
}
