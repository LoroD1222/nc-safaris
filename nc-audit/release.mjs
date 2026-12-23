import { launch, frames, store } from './browser.mjs'
import { chromium } from 'playwright'
import { inspect } from './checks.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const remote=process.env.PREVIEW_URL
const server=remote?{base:new URL(remote).origin,browser:await chromium.launch()}:await launch()
const runs=[],errors=[]
const dir='results/'+(remote?'preview':'local')
fs.mkdirSync(dir,{recursive:true})
const queue=frames.flatMap((f,index)=>[390,1512].map(width=>({f,index,width})))
async function worker(){
 while(queue.length){
  const {f,index,width}=queue.shift()
  const ctx=await server.browser.newContext({viewport:{width,height:900},hasTouch:width===390,reducedMotion:'no-preference'})
  const p=await ctx.newPage()
  const row={path:f.path,width,errors:[]}
  try{
    p.setDefaultTimeout(12000)
    p.on('pageerror',e=>row.errors.push(e.message.slice(0,120)))
    p.on('console',m=>{if(['error','warning'].includes(m.type()))row.errors.push(m.text().slice(0,140))})
    p.on('response',r=>{if(r.status()>=400)row.errors.push(new URL(r.url()).pathname+' '+r.status())})
    await p.addInitScript(()=>{
      window.perf={lcp:0,cls:0,events:[]}
      for(const type of ['largest-contentful-paint','layout-shift','event']){
        const observer=new PerformanceObserver(list=>{
          for(const e of list.getEntries()){
            if(type==='largest-contentful-paint')window.perf.lcp=Math.round(e.startTime)
            if(type==='layout-shift'&&!e.hadRecentInput)window.perf.cls+=e.value
            if(type==='event'&&e.interactionId)window.perf.events.push(e.duration)
          }
        })
        observer.observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})})
      }
    })
    if(remote&&process.env.PREVIEW_ACCESS){
      const result=await p.goto(process.env.PREVIEW_ACCESS)
      assert(result.ok())
    }
    const pageUrl=server.base+f.path+(f.path==='/'?'':'/')
    const response=await p.goto(pageUrl,{waitUntil:'load',timeout:45000})
    assert.equal(response.status(),200)
    assert.equal(new URL(p.url()).origin,server.base)
    for(const header of ['content-security-policy','x-content-type-options','referrer-policy','permissions-policy','x-frame-options'])assert(response.headers()[header],header)
    await p.waitForSelector('html[data-ready]')
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForTimeout(550)
    Object.assign(row,await p.evaluate(()=>{
      const resources=performance.getEntriesByType('resource')
      return {js:resources.filter(x=>x.initiatorType==='script'||x.name.split('?')[0].endsWith('.js')).reduce((a,x)=>a+x.encodedBodySize,0),
        bytes:resources.reduce((a,x)=>a+x.transferSize,performance.getEntriesByType('navigation')[0].transferSize),
        font:document.fonts.check('32px Caprasimo')&&document.fonts.check('16px "DM Sans"'),foreign:[...new Set(resources.filter(x=>new URL(x.name).origin!==location.origin).map(x=>new URL(x.name).origin))]}
    }))
    assert(row.font)
    if(remote||index===0)await p.screenshot({path:dir+'/'+index+'-'+width+'.jpg',quality:85})
    if(width===390){
      await p.locator('.menu').click()
      await p.locator('.nav a[href="/safaris"]').first().waitFor()
      await p.keyboard.press('Escape')
      await p.locator('.nav > [data-name="Links (glass)"]').waitFor({state:'hidden'})
    }
    await p.locator('[data-action=plan]:visible').first().click()
    await p.locator('#planner[open]').waitFor()
    await p.locator('#planner .submit').click()
    assert(await p.locator('#planner form :invalid').count()>0)
    await p.keyboard.press('Escape')
    await p.waitForTimeout(350)
    Object.assign(row,await p.evaluate(()=>window.perf))
    await p.evaluate(async()=>{
      document.querySelectorAll('img[src]').forEach(i=>i.loading='eager')
      await Promise.all([...document.querySelectorAll('img[src]')].map(i=>i.decode()))
    })
    const scan=await p.evaluate(inspect)
    assert.equal(scan.boxes.length,f.sections.length)
    assert.deepEqual(scan.issues,[])
    assert.equal(scan.meta.h1,1)
    assert.equal(scan.meta.canonical,'https://ncsafaris.com'+new URL(pageUrl).pathname)
    row.sections=scan.boxes.length
    if(index===0){
      await p.locator('.nav a[data-name=Logo]').first().waitFor()
      if(width===390)await p.locator('.menu').click()
      await p.locator('.nav a[href="/safaris"]').first().click()
      await p.waitForURL('**/safaris/')
      await p.locator('.nav a[data-name=Logo]').first().click()
      await p.waitForURL(server.base+'/')
    }
  }catch(e){row.errors.push(e.message.split('\n').slice(0,4).join(' ').slice(0,230))}
  finally{
    await ctx.close()
    runs.push(row)
    if(row.errors.length)errors.push([f.path,width,row.errors])
    store(dir+'/results.json',{runs,errors})
    console.log(f.path,width,row.lcp,row.cls,row.errors[0]||'ok')
  }
 }
}
try{await Promise.all([worker(),worker()])}finally{if(remote)await server.browser.close();else await server.close()}
if(errors.length)process.exitCode=1
