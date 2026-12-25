// Exercise all rendered link activations locally. No cross-origin navigations or submissions.
import { launch } from './browser.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir='../qa/visual/runs/journeys-'+Date.now()
mkdirSync(dir,{recursive:true})
console.log(dir)
const manifest=JSON.parse(readFileSync('../qa/visual/manifest.json'))
const host=await launch()
const results=[], errors=[], targets=new Set()
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const persist=()=>writeFileSync(dir+'/checks.json',JSON.stringify({commit,results,errors},null,1))
try{
  const page=await host.browser.newPage({viewport:{width:1512,height:900},reducedMotion:'reduce'})
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>errors.push([page.url(),e.message]))
  await page.route('**/api/enquiry/**',r=>r.fulfill({json:{enabled:false}}))
  for(const spec of manifest.pages){
    const row={route:spec.route,links:[],buttons:[],anchors:[]}
    results.push(row)
    try{
      await page.goto(host.base+spec.route,{waitUntil:'domcontentloaded'})
      await page.waitForSelector('html[data-ready]')
      // Listen after the application. Observe activation, then prevent all browser hand-offs.
      row.links=await page.evaluate(()=>{
        const list=[]
        let hit
        function record(e){
          const a=e.target.closest('a')
          if(!a)return
          hit={name:a.innerText.trim().slice(0,60)||a.ariaLabel||a.querySelector('img')?.alt,target:a.getAttribute('href'),cancelled:e.defaultPrevented}
          e.preventDefault()
        }
        document.addEventListener('click',record)
        for(const a of document.querySelectorAll('main a[href]')){
          hit=null
          a.click()
          list.push(hit||{target:a.getAttribute('href'),cancelled:true})
        }
        document.removeEventListener('click',record)
        return list
      })
      for(const link of row.links){
        if(link.cancelled||!link.target?.match(/^(\/|https:\/\/|mailto:|tel:|#)/))errors.push([spec.route,link])
        if(link.target?.startsWith('/'))targets.add(link.target)
      }
      for(const a of await page.locator('main .sticky a[href^="#"]').all()){
        const anchor=await a.getAttribute('href')
        await a.click()
        assert.equal(new URL(page.url()).hash,anchor)
        assert(await page.locator(anchor).isVisible())
        row.anchors.push(anchor)
      }
      // Verify all short enquiry and lightbox triggers, including each migrated itinerary and photo.
      const triggers=page.locator('main [data-action=plan]:visible, main [data-action=photo]:visible')
      for(const c of await triggers.all()){
        const [name,action,value]=await c.evaluate(n=>[n.dataset.name||n.innerText||n.querySelector('img')?.alt,n.dataset.action,n.dataset.value])
        await c.focus()
        await c.press('Enter')
        const dialog=page.locator(action==='plan'?'#planner':'#viewer')
        await dialog.waitFor({state:'visible'})
        if(action==='plan'){
          const trip=await dialog.locator('[name=trip]').inputValue()
          assert(trip.trim()&&(!value||value===trip))
        }else{
          assert.equal(await dialog.locator('img').getAttribute('alt'),await c.locator('img').getAttribute('alt'))
          await dialog.locator('img').evaluate(img=>img.decode())
        }
        await page.keyboard.press('Escape')
        assert(await c.evaluate(n=>n===document.activeElement),'focus '+name)
        row.buttons.push({name,action,value})
      }
    }catch(e){errors.push([spec.route,e.message.slice(0,280)]);await page.keyboard.press('Escape')}
    persist()
    console.log(spec.route,row.links.length,row.buttons.length,row.anchors.length,errors.length)
  }
  for(const target of targets){
    const res=await page.request.get(host.base+target)
    if(!res.ok())errors.push([target,res.status()])
    await res.dispose()
  }
  // Interrupt the opening on scroll, then reverse the destination slider during movement.
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto(host.base+'/',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('html[data-ready]')
  await page.mouse.wheel(0,700)
  await page.locator('.safari-opening').waitFor({state:'hidden'})
  const gallery=page.locator('.carousel')
  await gallery.scrollIntoViewIfNeeded()
  const next=gallery.locator('[data-name=Next]:visible')
  await next.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await gallery.locator('[data-name="Destination=Serengeti"]:not(.departing)').waitFor({state:'visible'})
  await gallery.locator('.departing').waitFor({state:'detached'})
  assert.equal(await gallery.locator(':scope > div:not([hidden])').count(),1)
  await gallery.screenshot({path:dir+'/reverse.png'})
  console.log('Opening interrupted and carousel reversed',targets.size,'unique internal destinations checked')
}catch(e){errors.push(['interruption',e.message.slice(0,300)])}
finally{persist();await host.close()}
if(errors.length){console.error(errors.slice(0,4));process.exitCode=1}
