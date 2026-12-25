// Check the final build against a previous matrix after a scrollbar-only CSS change.
import {launch,ready} from './browser.mjs'
import {measure} from './visual-inspect.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const qa='../qa/visual/'
const read=file=>JSON.parse(fs.readFileSync(qa+file))
const m=read('manifest.json'),contracts=read('contract.json')
const baseline=read('runs/'+process.argv[2]+'/run-1/report.json')
const dir=qa+'runs/layout-'+Date.now()
fs.mkdirSync(dir,{recursive:true})
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const rows=[],host=await launch(),paths=m.pages.map(p=>p.route)
try{
  const page=await host.browser.newPage({reducedMotion:'reduce',deviceScaleFactor:1})
  for(const p of m.pages){
    await page.goto(host.base+p.route,{waitUntil:'domcontentloaded'})
    for(const width of m.widths){
      await page.setViewportSize({width,height:m.height})
      await ready(page)
      const {boxes,issues,warnings,counts}=await page.evaluate(measure,{p,expected:contracts[p.route],paths,direct:false})
      const previous=baseline.rows.find(r=>r.width===width&&r.route===p.route)
      const changed=boxes.filter((b,i)=>JSON.stringify(b)!==JSON.stringify(previous.boxes[i]))
      rows.push({route:p.route,width,node:p.frameId,issues,warnings,counts,changed})
    }
    console.log(p.route,rows.length,rows.filter(r=>r.issues.length||r.changed.length).length)
    fs.writeFileSync(dir+'/results.json',JSON.stringify({commit,source:baseline.commit,rows},null,1))
  }
}finally{await host.close()}
if(rows.some(r=>r.issues.length||r.changed.length))process.exitCode=1
