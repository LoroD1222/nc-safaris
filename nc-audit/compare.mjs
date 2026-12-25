import {launch,ready,difference} from './browser.mjs'
import {measure} from './visual-inspect.mjs'
import {chromium} from 'playwright'
import {parseArgs} from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import {execFileSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
const qa='../qa/visual/', read=file=>JSON.parse(fs.readFileSync(qa+file))
const m=read('manifest.json'), contracts=read('contract.json')
const {values:o}=parseArgs({options:Object.fromEntries(['base-url','route','width','round','runs','state','tolerance','workers'].map(k=>[k,{type:'string'}]))})
const chosen=(k,d)=>o[k]?o[k].split(','):d
const widths=chosen('width',m.widths).map(Number),paths=m.pages.map(p=>p.route)
const routes=chosen('route',paths).map(r=>r.replace(/\/?$/,'/'))
const runs=Number(o.runs??1),limit=Number(o.tolerance??m.tolerance.percent),workers=Number(o.workers??3)
if(![...widths,runs,workers].every(v=>Number.isInteger(v)&&v>0)||!routes.every(r=>paths.includes(r))||!(limit>=0&&limit<=100)||!/^[\w-]+$/.test(o.round||'review'))throw Error('Check widths, routes, round, runs, workers and tolerance')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const sha=data=>createHash('sha256').update(data).digest('hex')
const host=o['base-url']?{base:new URL(o['base-url']).origin,browser:await chromium.launch(),async close(){await this.browser.close()}}:await launch()
const base=host.base
const stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,6)
const job=qa+'runs/'+(o.round||'review')+'-'+stamp
fs.mkdirSync(job,{recursive:true})
console.log(path.resolve(job))
const config={commit:git('rev-parse','HEAD'),dirty:git('status','--porcelain','--','../app','../data','../public'),base,round:o.round,manifest:sha(fs.readFileSync(qa+'manifest.json')),widths,routes,runs,limit,channel:32,command:process.argv.slice(2)}
const problems=[],checked=new Map(),refs=new Map(),repeat=new Map()
const link=async url=>{
  if(!checked.has(url))checked.set(url,fetch(base+url,{redirect:'manual',signal:AbortSignal.timeout(25000)}).then(r=>{r.body?.cancel();return r.status}).catch(()=>0))
  return checked.get(url)
}
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,1))
const rel=f=>path.relative(job,f)
async function capture(page,p,width,row,folder,state){
  const direct=state==='default'&&p.reference?.width===width
  const component=width===p.reference?.width&&p.components?.[state]
  const ext=direct||component?'png':'jpg'
  const out=folder+'/'+state
  fs.mkdirSync(out,{recursive:true})
  const site=out+'/page.'+ext
  const buf=await page.screenshot({path:site,fullPage:true,animations:'disabled',caret:'hide',timeout:90000,...(ext==='png'?{type:'png'}:{type:'jpeg',quality:91})})
  const image=await sharp(buf).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const ref=direct&&refs.get(p.route)
  const original=ref&&await sharp(ref).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const result={state,direct,sha:sha(buf),evidence:[],component:component?.id}
  row.states.push(result)
  const cut=async (pic,b,file)=>{
    const left=Math.max(0,b.x),top=Math.max(0,b.y),width=Math.min(b.width+b.x,pic.info.width)-left,height=Math.min(b.height+b.y,pic.info.height)-top
    if(width<1||height<1)throw Error('Empty crop '+file)
    const img=sharp(pic.data,{raw:pic.info}).extract({left,top,width,height})
    await (file.endsWith('.png')?img.png({compressionLevel:1}):img.jpeg({quality:92})).toFile(file)
    return [width,height]
  }
  let boxes=row.boxes
  if(state!=='default')boxes=await page.evaluate(sections=>sections.map(({name,selector})=>{
    const r=document.querySelector(selector)?.getBoundingClientRect()
    return r&&{name,x:Math.round(r.x),y:Math.round(r.y+scrollY),width:Math.round(r.width),height:Math.round(r.height)}
  }).filter(Boolean),p.sections)
  for(const [i,b] of [null,...boxes].entries()){
    const spec=b?p.sections.find(s=>s.name===b.name)?.ref:p.reference
    const prefix=out+'/'+(b?'section-'+i:'page'),file=prefix+'.'+ext
    if(b&&(!b.width||!b.height)){row.issues.push(state+' empty '+b.name);continue}
    const size=b?await cut(image,b,file):[image.info.width,image.info.height]
    const e={name:b?.name||'Full page',site:rel(file),size}
    result.evidence.push(e)
    if(component&&b?.name===p.sections.find(s=>s.selector===component.selector)?.name){
      const target=refs.get(component.id)
      if(target){
        const stats=await difference(target,file,prefix)
        Object.assign(e,{node:component.id,reference:rel(target),referenceSize:[component.width,component.height],pair:rel(prefix+'-pair.jpg'),diff:rel(prefix+'-diff.png'),pct:stats.pct})
        if(stats.pct>limit)row.issues.push(state+' '+e.name+' '+e.pct+'% > '+limit+'%')
        // The corner vector extends three pixels beyond the 724px layout in the component export.
        const layoutWidth=component.selector==='.park-gallery'?724:component.width
        if(size[0]!==layoutWidth||size[1]!==component.height)row.issues.push(state+' '+e.name+' layout size '+size.join('x'))
        if(size[0]!==component.width)row.warnings.push(state+' component bounds '+size.join('x')+' vs PNG '+component.width+'x'+component.height)
      }
      continue
    }
    if(!ref||!spec)continue
    const target=b?prefix+'-figma.png':ref
    if(b)await cut(original,spec,target)
    const stats=await difference(target,file,prefix)
    Object.assign(e,{node:spec.id||p.frameId,reference:rel(target),referenceSize:[spec.width,spec.height],pair:rel(prefix+'-pair.jpg'),diff:rel(prefix+'-diff.png'),pct:stats.pct})
    if(stats.pct>limit)row.issues.push(e.name+' '+e.pct+'% > '+limit+'%')
    if(size[0]!==spec.width||size[1]!==spec.height)row.issues.push(e.name+' size '+size.join('x')+' expected '+spec.width+'x'+spec.height)
  }
}
async function check(page,p,width,folder){
  const row={route:p.route,width,node:p.frameId,issues:[],states:[],checks:[],deviations:[],warnings:[]}
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,200))})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  try{
    const res=await page.goto(base+p.route,{waitUntil:'domcontentloaded',timeout:60000})
    if(res.status()!==200||new URL(page.url()).pathname!==p.route)throw Error('HTTP '+res.status()+' or wrong route '+page.url())
    await page.waitForSelector('html[data-ready]',{timeout:30000})
    await ready(page)
    const info=await page.evaluate(measure,{p,expected:contracts[p.route],paths,direct:p.reference?.width===width})
    Object.assign(row,info)
    await Promise.all(info.links.map(async path=>{if(await link(path)!==200)row.issues.push('HTTP link '+path)}))
    const shoot=async state=>capture(page,p,width,row,folder,state)
    if(!o.state||o.state==='default')await shoot('default')
    if(o.state!=='default'){
      const {exercise}=await import('./visual-states.mjs')
      await exercise(page,p,width,row,shoot,o.state)
    }
    if(!row.states.length)row.issues.push('No matching state')
  }catch(e){row.issues.push(e.message.slice(0,450))}
  row.issues.push(...new Set(errors))
  return row
}
try{
 const sitemap=await (await fetch(base+'/sitemap.xml')).text()
 const found=[...sitemap.matchAll(/<loc>([^<]+)/g)].map(m=>new URL(m[1]).pathname)
 if(JSON.stringify([...found].sort())!==JSON.stringify([...paths].sort()))problems.push('Manifest/sitemap drift '+JSON.stringify(found.filter(r=>!paths.includes(r)))+' absent '+paths.filter(r=>!found.includes(r)))
 for(const p of m.pages.filter(p=>routes.includes(p.route))){
   if(p.frameId&&!p.reference){problems.push('Missing mapping '+p.route);continue}
   if(!p.reference||!widths.includes(p.reference.width))continue
   const {file,sha256}=p.reference
   if(!fs.existsSync(file)||sha(fs.readFileSync(file))!==sha256){problems.push('Missing or changed required PNG '+file);continue}
   const target=job+'/'+path.basename(file)
   fs.copyFileSync(file,target)
   refs.set(p.route,target)
   for(const c of Object.values(p.components||{})){
     if(!fs.existsSync(c.file)||sha(fs.readFileSync(c.file))!==c.sha256){problems.push('Missing or changed component PNG '+c.id);continue}
     const original=job+'/'+path.basename(c.file)
     fs.copyFileSync(c.file,original)
     refs.set(c.id,original)
   }
 }
 for(let n=1;n<=runs;n++){
   const dir=job+'/run-'+n
   fs.mkdirSync(dir)
   const queue=widths.flatMap(width=>m.pages.filter(p=>routes.includes(p.route)).map(p=>({p,width})))
   const rows=[]
   const worker=async()=>{
     while(queue.length){
       const {p,width}=queue.shift()
       const folder=dir+'/'+(p.route.slice(1,-1).replaceAll('/','__')||'home')+'-'+width
       fs.mkdirSync(folder)
       const page=await host.browser.newPage({viewport:{width,height:m.height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<1101})
       page.setDefaultTimeout(30000)
       const row=await check(page,p,width,folder)
       await page.close()
       for(const s of row.states){
         const k=[row.route,row.width,s.state].join(' ')
         if(repeat.has(k)&&repeat.get(k)!==s.sha)row.issues.push('Repeat capture differs '+k)
         else repeat.set(k,s.sha)
       }
       rows.push(row)
       write(folder+'/result.json',row)
       console.log(n,rows.length,width,p.route,row.states.length,row.issues.length,row.deviations.length,row.issues[0]?.slice(0,100)||'')
     }
   }
   await Promise.all(Array.from({length:Math.min(workers,queue.length)},worker))
   rows.sort((a,b)=>paths.indexOf(a.route)-paths.indexOf(b.route)||a.width-b.width)
   write(dir+'/report.json',{...config,run:n,evidenceRoot:'../',problems,rows})
   const md=['# NC Safaris · '+config.commit,'','Run '+n+' · '+base+' · '+limit+'% maximum · RGB delta >32',...problems]
   for(const r of rows){
     md.push('','## '+r.route+' · '+r.width+' · '+(r.node||'No frame'),...r.issues.map(s=>'- FAIL '+s),...r.deviations.map(d=>'- Figma difference '+d.join(' · ')),...r.warnings.map(w=>'- Review '+w),...r.checks.map(c=>'- '+c))
     for(const s of r.states){
       md.push('','### '+s.state+' · '+(s.direct?'Direct':s.component?'Component '+s.component:'QA only'),'','|Region|Website|Figma|Difference|Evidence|','|---|---|---|---|---|')
       for(const e of s.evidence)md.push('|'+e.name+'|['+e.size.join('×')+'](../'+e.site+')|'+(e.reference?'['+e.referenceSize.join('×')+'](../'+e.reference+')|'+e.pct+'%|[pair](../'+e.pair+') [diff](../'+e.diff+')':'—|—|—')+'|')
     }
   }
   fs.writeFileSync(dir+'/report.md',md.join('\n')+'\n')
   if(problems.length||rows.some(r=>r.issues.length||r.deviations.length))process.exitCode=1
 }
}finally{await host.close()}
