// Score retained first-run captures against a single locked reference revision.
import {difference} from './browser.mjs'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import {createHash} from 'node:crypto'
const root='../qa/visual/runs/'
const src=root+process.argv[2]
const read=f=>JSON.parse(fs.readFileSync(f))
const m=read('../qa/visual/manifest.json')
const job=root+'aligned-before-'+Date.now()
const orig=read(src+'/run-1/report.json')
const rows=[],md=['# Original website against locked Figma PNGs','', 'Source captures from '+process.argv[2]]
for(const p of m.pages.filter(x=>x.reference)){
 const row=orig.rows.find(r=>r.route===p.route&&r.width===p.reference.width)
 const {file,sha256}=p.reference
 if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==sha256)throw Error(file)
 const evidence=[]
 const folder='run-1/'+(p.route.slice(1,-1).replaceAll('/','__')||'home')
 fs.mkdirSync(job+'/'+folder,{recursive:true})
 md.push('','## '+p.route+' · '+p.frameId,'')
 for(const [i,e] of row.states.find(s=>s.state==='default').evidence.entries()){
   const ref=i?p.sections.find(x=>x.name===e.name)?.ref:p.reference
   if(!ref)continue
   const site=path.relative(job,src+'/'+e.site)
   const prefix=folder+'/'+i,reference=prefix+'-figma.png'
   if(i)await sharp(file).extract({left:ref.x,top:ref.y,width:ref.width,height:ref.height}).png().toFile(job+'/'+reference)
   else fs.copyFileSync(file,job+'/'+reference)
   const {pct}=await difference(job+'/'+reference,src+'/'+e.site,job+'/'+prefix)
   const pair=prefix+'-pair.jpg',diff=prefix+'-diff.png'
   evidence.push({...e,node:ref.id||p.frameId,site,reference,referenceSize:[ref.width,ref.height],pair,diff,pct})
   md.push('- '+e.name+' '+pct+'% [website](../'+site+') [reference](../'+reference+') [pair](../'+pair+') [diff](../'+diff+')')
 }
 rows.push({route:p.route,width:row.width,node:p.frameId,sha256,states:[{state:'default',evidence}]})
 console.log(p.route,evidence.length,evidence[0].pct)
}
fs.writeFileSync(job+'/run-1/report.json',JSON.stringify({source:process.argv[2],commit:orig.commit,dirty:orig.dirty,rows},null,1))
fs.writeFileSync(job+'/run-1/report.md',md.join('\n'))
