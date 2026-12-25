// Unlike the static comparison, keep below-fold photos pending while inspecting the page.
import {launch,ready} from './browser.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const host=await launch()
const dir='../qa/visual/runs/home-loading-'+Date.now()
fs.mkdirSync(dir,{recursive:true})
console.log(dir)
const {promise,resolve}=Promise.withResolvers()
try{
  const page=await host.browser.newPage({viewport:{width:1080,height:1074},reducedMotion:'reduce',hasTouch:true})
  const delayed=[]
  await page.route('**/media/**/*.webp',async r=>{
    if(!/16d471145c6f6828|155182aad753fb97/.test(r.request().url())){
      delayed.push(r.request().url())
      await promise
    }
    await r.continue()
  })
  await page.goto(host.base+'/',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('html[data-ready]')
  await page.evaluate(()=>document.fonts.ready)
  const rail=page.locator('[data-name="Trips slider (drag)"]')
  await rail.scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>{
    const photos=document.querySelectorAll('[data-name="Trips slider (drag)"] .card > .art > img')
    return photos.length===5 && [...photos].every(i=>i.loading==='eager')
  })
  const guides=page.locator('#s84-218')
  await guides.scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>[...document.querySelectorAll('#s84-218 img')].every(i=>i.loading==='eager'))
  assert(delayed.length>0)
  const snapshots=await page.evaluate(()=>[...document.querySelectorAll('main .art[style*="--placeholder"] > img')].map(i=>({
    section:i.closest('[data-section]').dataset.section,
    preview:getComputedStyle(i).backgroundImage.startsWith('url("data:image/webp'),
    loaded:!!i.naturalWidth,
  })))
  assert(snapshots.every(i=>i.preview&&!i.loaded))
  for(const section of ['Trips and prices','How it works','Guides','Testimonials','CTA','FAQ'])
    assert(snapshots.some(i=>i.section===section),section)
  await page.screenshot({path:dir+'/pending.png'})
  const airport=page.getByText('Which airport should I fly into?',{exact:true})
  await airport.tap()
  assert(await page.locator('details[open] p').isVisible())
  assert(await airport.evaluate(n=>n.closest('details').open))
  resolve()
  await ready(page)
  assert.equal(await page.locator('img[src]').evaluateAll(imgs=>imgs.filter(i=>!i.naturalWidth).length),0)
  await page.locator('details').first().locator('summary').tap()
  const results=[]
  for(const width of [1023,1024,1080,1100,1512]){
    await page.setViewportSize({width,height:1074})
    await ready(page)
    const r=await page.evaluate(()=>{
      const row=s=>new Set([...document.querySelectorAll(s)].map(n=>Math.round(n.getBoundingClientRect().top))).size
      const separate=s=>{
        const rects=[...document.querySelectorAll(s)].map(n=>n.getBoundingClientRect())
        return rects.every((b,i)=>!i||b.left>=rects[i-1].right-1)
      }
      return {width:innerWidth,menu:!!document.querySelector('.menu').offsetWidth,
        facts:row('#s24-80 > .layer'),trust:row('#s88-242 > .layer'),
        guides:separate('[data-name="Guide cards"] > *'),guests:separate('#s35-241 .card'),
        faq:separate('#s35-359 [data-name="Row"] > *'),columns:separate('#s36-364 [data-name="Columns"] > *'),
        nav:!!document.querySelector('main > .explore-links'),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}
    })
    results.push(r)
    assert(!r.nav&&!r.overflow)
    assert.equal(r.menu,width<1024)
    if(width>=1024)assert(r.facts===1&&r.trust===1&&r.guides&&r.guests&&r.faq&&r.columns,JSON.stringify(r))
  }
  fs.writeFileSync(dir+'/results.json',JSON.stringify({snapshots,results},null,2))
  console.log(snapshots.length,'photo previews, slow-loading FAQ and layouts passed',results.map(r=>r.width))
}finally{resolve();await host.close()}
