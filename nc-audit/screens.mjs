import {launch,frames,ready,store} from './browser.mjs'
import {inspect} from './checks.mjs'
import fs from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
const host=await launch()
const widths=[360,375,414,430,820,1920,320,390,768,1024,1280,1440,1512]
const dir='results/'+(process.argv[2]||'responsive')
fs.mkdirSync(dir,{recursive:true})
const rows=[]
const queue=frames.map((frame,index)=>({frame,index}))
function clipping(){
 const flags=[]
 for(const el of document.querySelectorAll('.copy')) {
  let r=el.getBoundingClientRect()
  if(!r.width||getComputedStyle(el).visibility==='hidden'||el.closest('[data-name=Track],[data-name=Animals],[data-name="Animal guide"],[data-name="Links"],[data-name=Map],.carousel'))continue
  const range=document.createRange()
  range.selectNodeContents(el)
  const t=range.getBoundingClientRect()
  if(!t.width)continue
  for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
   let css=getComputedStyle(p)
   if(css.overflowX==='auto'||css.overflowX==='scroll'||css.overflowY==='auto')break
   if(css.overflowX==='visible'&&css.overflowY==='visible')continue
   const b=p.getBoundingClientRect()
   const cut=Math.max(t.right-b.right,b.left-t.left,t.bottom-b.bottom,b.top-t.top)
   if(cut>5){flags.push([el.textContent.slice(0,27),p.dataset.name,Math.round(cut)]); break}
  }
 }
 return flags
}
async function worker(){
 while(queue.length){
  const {index,frame}=queue.shift()
  const context=await host.browser.newContext({viewport:{width:360,height:900},reducedMotion:'reduce'})
  const page=await context.newPage()
  try{
   await page.goto(host.base+frame.path)
   for(const width of widths){
    await page.setViewportSize({width,height:900})
    await ready(page)
    const check=await page.evaluate(inspect)
    const clips=await page.evaluate(clipping)
    const row={index,width,sections:check.boxes,issues:check.issues,warnings:check.warnings,clips}
    if(check.boxes.map(b=>b.name).join('|')!==frame.sections.map(s=>s.name).join('|'))row.issues.push('section order')
    if(width===390||width===820){
     const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa']).analyze()
     row.axe=audit.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])
    }
    await page.screenshot({path:dir+'/'+index+'-'+width+'.jpg',fullPage:true,type:'jpeg',quality:84,timeout:60000})
    rows.push(row)
    store(dir+'/checks.json',rows)
    if(row.issues.length||row.warnings.length||row.clips.length||row.axe?.length)console.log(index,width,JSON.stringify([row.issues,row.warnings,row.clips,row.axe]).slice(0,230))
   }
   console.log('complete',frame.path,rows.length)
  } finally {await context.close()}
 }
}
try{await Promise.all([worker(),worker(),worker()])}finally{await host.close()}
if(rows.some(r=>r.issues.length)||rows.length!==widths.length*frames.length)process.exitCode=1
