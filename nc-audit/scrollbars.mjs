import {launch} from './browser.mjs'
import {chromium} from 'playwright'
import fs from 'node:fs'
const host=await launch()
const run='../qa/visual/runs/scrollbars-'+Date.now()
fs.mkdirSync(run,{recursive:true})
console.log(run)
const browser=await chromium.launch({ignoreDefaultArgs:['--hide-scrollbars']})
const all=JSON.parse(fs.readFileSync('../qa/visual/manifest.json')).pages
const cases=process.argv.includes('--all')?all:all.filter((_,i)=>[0,2,6,14,17,34,50].includes(i))
const rows=[]
const css=process.env.CANDIDATE&&fs.readFileSync(process.env.CANDIDATE)
const widths=[360,390,430,768,1024,1101,1280,1440,1512,1920]
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  if(css)await page.route('**/site.css',r=>r.fulfill({contentType:'text/css',body:css}))
  for(const {route} of cases){
    await page.goto(host.base+route,{waitUntil:'domcontentloaded',timeout:60000})
    await page.waitForSelector('html[data-ready]')
    await page.evaluate(()=>document.fonts.ready)
    for(const width of widths){
      await page.setViewportSize({width,height:875})
      const row=await page.evaluate(()=>({route:location.pathname,width:innerWidth,client:document.documentElement.clientWidth,
        content:document.documentElement.scrollWidth,main:document.querySelector('main').getBoundingClientRect().width}))
      rows.push(row)
      if(width===1280&&['/','/destinations/serengeti/','/gallery/from-the-field/'].includes(route))
        await page.screenshot({path:run+'/'+(route.split('/').filter(Boolean).at(-1)||'home')+'.png'})
    }
    fs.writeFileSync(run+'/results.json',JSON.stringify(rows,null,1))
    if(rows.length===widths.length)console.table(rows)
  }
}finally{await browser.close();await host.close()}
const failures=rows.filter(r=>r.content>r.client||r.client===r.width)
console.log(rows.length,'native scrollbar checks, failures',failures.length)
if(failures.length){console.log(failures.slice(0,4));process.exitCode=1}
