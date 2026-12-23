import fs from 'node:fs'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=f=>JSON.parse(fs.readFileSync(f+'.json'))
const frames=read('frames'),metrics=read('results/compare'),{list,failures}=read('results/quality'),rounds=read('rounds')
const checks=list.flatMap(t=>t.checks),axe=list.flatMap(t=>t.axe||[]),sections=metrics.flatMap(m=>m.sections)
const states=['menu','destination','filtered','faq','map','draft','gallery']
const widths=[1512,768,390]
const base=(f,w)=>'results/'+f.id.replace(':','-')+'/'+w+'/'
const ref=f=>'reference/'+f.id.replace(':','-')+'.png'
function link(url,name){
 if(!fs.existsSync(url))throw Error(url)
 return '<a href="'+url+'">'+name+'</a>'
}
const thumbs = new Map()
for (const frame of frames) {
  const d = base(frame, 1512)
  for (const [i, url] of [ref(frame), d+'page.png', d+'page-diff.png'].entries()) {
    const preview = d+'preview-'+i+'.webp'
    await sharp(url).resize(530,530,{fit:'cover',position:'top'}).webp({quality:88}).toFile(preview)
    thumbs.set(url,preview)
  }
}
const pic=(url,name)=>'<a href="'+url+'"><img loading="lazy" alt="'+name+'" src="'+thumbs.get(url)+'"></a>'
const columns=frames.map((f,i)=>{
 const d=base(f,1512),m=metrics[i],report=list.find(r=>r.width===1512&&r.index===i)
 if(f.path!==m.path||m.sections.length!==f.sections.length)throw Error(f.path)
 const names=widths.map(w=>link(base(f,w)+'page.png',w+' px')).join(' · ')
 const events=widths.flatMap(w=>states.filter(s=>fs.existsSync(base(f,w)+s+'.png')).map(s=>link(base(f,w)+s+'.png',s+' '+w))).join(' · ')
 const details=m.sections.map((s,j)=>'<tr><td>'+s.name+'</td><td>'+s.pct+'%</td><td>'+s.severity+'</td><td>'+s.yDelta+' / '+s.heightDelta+'</td><td>'+widths.map(w=>link(base(f,w)+'section-'+j+'.png',w)).join(' · ')+'</td><td>'+link(d+'section-'+j+'-pair.jpg','Pair')+' · '+link(d+'section-'+j+'-diff.png','Diff')+'</td></tr>').join('')
 return '<article id="page'+i+'"><header><h3>'+report.meta.title.split(' |')[0]+'</h3><strong>'+m.pct+'% changed</strong></header><p>'+f.path+' &nbsp; · &nbsp; '+f.width+' × '+f.height+' &nbsp; · &nbsp; <a href="https://www.figma.com/design/TPnB5Qrjf8BMFHVnenI6qQ/ncsafaris?node-id='+f.id.replace(':','-')+'">Figma frame</a></p><div class="preview">'+[ref(f),d+'page.png',d+'page-diff.png'].map((u,j)=>'<div><b>'+['Reference','Final desktop','Difference'][j]+'</b>'+pic(u,f.name)+'</div>').join('')+'</div><p>'+names+' · '+link(d+'page-pair.jpg','Side by side')+'</p><details><summary>'+m.sections.length+' sections and interactive states</summary><div class="scroll"><table><thead><tr><th>Section</th><th>Changed</th><th>Severity</th><th>Δ Y / H</th><th>Captures</th><th>Desktop</th></tr></thead><tbody>'+details+'</tbody></table></div><p>'+events+'</p></details></article>'
}).join('')
function evidence(path, title) {
  const url = 'results/rounds/'+path+'.png'
  return fs.existsSync(url) ? link(url,title) : title + ' unavailable'
}
const roundRows=rounds.map(([title,body,a,b],i)=>'<tr><td><b>'+(i+1)+'. '+title+'</b></td><td>'+body+'</td><td>'+evidence(a,'Before')+' · '+evidence(b,'After')+'</td></tr>').join('')
const percents=metrics.map(m=>m.pct)
const stats=[['Pages',metrics.length],['Sections',sections.length],['Viewport checks',list.length],['Browser checks passed',checks.filter(c=>c.ok).length+' / '+checks.length],['Failures',failures.length]]
const levels=sections.filter(s=>s.severity!=='low')
const perf=[1512,1280,1024,768,390,320].map(w=>{
 const runs=list.filter(r=>r.width===w)
 const bytes=runs.map(r=>r.bytes/1e6)
 return '<tr><td>'+w+' px</td><td>'+runs.length+'</td><td>'+runs.filter(r=>r.issues.includes('overflow')).length+'</td><td>'+runs.reduce((a,r)=>a+r.errors.length,0)+'</td><td>'+Math.min(...bytes).toFixed(1)+'–'+Math.max(...bytes).toFixed(1)+' MB</td><td>'+Math.max(...runs.map(r=>r.cls)).toFixed(3)+'</td></tr>'
}).join('')
const template=fs.readFileSync('template.html','utf8')
const values={columns,roundRows,perf,stats:stats.map(([title,n])=>'<div><strong>'+n+'</strong>'+title+'</div>').join(''),delta:Math.min(...percents)+'% to '+Math.max(...percents)+'%',heights:metrics.filter(m=>!m.heightDelta).length,axe:axe.length,levels:levels.length,high:sections.filter(s=>s.severity==='high').length,nav:frames.map((f,i)=>'<option value="page'+i+'">'+f.path+'</option>').join(''),flags:[...new Set(list.flatMap(r=>r.warnings))].join(' · ')||'None'}
if (fs.existsSync('results/controls.json')) {
  const sweep = read('results/controls')
  const count = type => sweep.results.flatMap(r => r.actions).filter(a => a.action === type).length
  values.sweep = '<li>A separate desktop check opened and closed '+count('plan')+' enquiry dialogs and '+count('photo')+' photographs across '+sweep.results.length+' routes. It recorded '+sweep.failures.length+' failures. '+link('results/controls.json','See every control tested')+'.</li>'
} else values.sweep = ''
values.months = ['15c','15d'].every(d=>fs.existsSync('results/rounds/'+d+'/5-320.png'))
  ? '<p>At 320 px the calendar clipped the last two months. All twelve now fit. '+link('results/rounds/15c/5-320.png','Before')+' · '+link('results/rounds/15d/5-320.png','After')+'</p>' : ''
fs.writeFileSync('REPORT.html' ,template.replace(/@@(\w+)@@/g,(_,k)=>String(values[k])))
console.log(stats,values.delta,values.levels,values.axe,values.flags)
