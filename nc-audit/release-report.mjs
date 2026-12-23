import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>JSON.parse(fs.readFileSync(p+'.json'))
const data=read('results/responsive/checks'),frames=read('frames')
const local=read('results/local/results'), tests=read('results/quality')
const web=fs.existsSync('results/preview/results.json')?read('results/preview/results'):null
const cmp=read('results/compare')
const widths=[320,360,375,390,414,430,768,820,1024,1280,1440,1512,1920]
const link=(path,label)=>fs.existsSync(path)?'<a href="'+path+'">'+label+'</a>':'Pending'
const interval=a=>Math.min(...a)+'–'+Math.max(...a)
const range=(rows,key)=>interval(rows.map(r=>r[key]))
const perf=source=>[390,1512].map(w=>{
 const a=source.runs.filter(r=>r.width===w&&r.lcp)
 if(!a.length)return ''
 const rows=a.map(r=>Math.max(...r.events,0)).sort((x,y)=>x-y)
 return '<tr><td>'+w+' px</td><td>'+a.length+'</td><td>'+range(a,'lcp')+' ms</td><td>'+Math.max(...a.map(r=>r.cls)).toFixed(3)+'</td><td>'+rows[Math.ceil(rows.length*.75)-1]+' ms</td><td>'+interval(a.map(r=>Math.round(r.bytes/1000)))+' kB</td><td>'+interval(a.map(r=>Math.round(r.js/1000)))+' kB</td></tr>'
}).join('')
const table=s=>'<div class="scroll"><table><tr><th>Width</th><th>Pages</th><th>LCP</th><th>Max CLS</th><th>Interaction p75</th><th>Transfer</th><th>JS</th></tr>'+perf(s)+'</table></div>'
const rows=frames.map((f,i)=>{
 const a=data.filter(s=>s.index===i)
 const flags=a.flatMap(s=>[...s.warnings,...s.issues,...s.clips,...(s.axe||[])])
 const cell=widths.map(w=>link('results/responsive/'+i+'-'+w+'.jpg',w)).join(' · ')
 return '<tr><td>'+f.path+'</td><td>'+a.length+'</td><td>'+flags.length+'</td><td>'+cmp[i].pct+'%</td><td>'+link('results/responsive/sheet-'+i+'.jpg','Strip')+'</td><td>'+cell+'</td></tr>'
}).join('')
const forms=fs.existsSync('results/local/forms.json')?read('results/local/forms'):null
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NC Safaris · Release checks</title>
<style>${fs.readFileSync('template.html','utf8').split('<style>')[1].split('</style>')[0]}
td{min-width:75px}td:first-child{overflow-wrap:anywhere;min-width:185px}td:last-child{min-width:260px}.scroll{max-width:100%}table{min-width:800px}header{background:#fff;padding:16px;border-radius:15px}</style>
<main><header><img src="../public/media/155182aad753fb97.webp" width="110" alt="NC Safaris"><a href="REPORT.html">Visual comparison and 15 design rounds</a><a href="../RELEASE.md">Release notes</a></header>
<h1>Production readiness</h1>
<p>The Next.js build serves 14 pre-rendered pages and a server-side enquiry endpoint. The production domain and WordPress site have not been changed.</p>
<div class="stats"><div><strong>${data.length}</strong>Layout checks</div><div><strong>${data.reduce((n,d)=>n+d.sections.length,0)}</strong>Section measurements</div><div><strong>${tests.list.flatMap(t=>t.checks).filter(t=>t.ok).length}</strong>Browser checks passed</div><div><strong>${tests.failures.length}</strong>Suite failures</div></div>
<h2>Responsive evidence</h2>
<p>Each strip shows all 13 widths. Open an individual width for a full-page capture. The difference column compares the original 1512 px Figma export with the desktop build. No corresponding phone or tablet frame was supplied.</p>
<div class="scroll"><table><tr><th>Route</th><th>Widths</th><th>Flags</th><th>Difference</th><th>All</th><th>Captures in pixels</th></tr>${rows}</table></div>
<p>${link('results/responsive/checks.json','All section measurements')} · ${link('results/quality.json','Core tests')} · ${link('results/controls.json','Control sweep')}</p>
<p>Corrections include keyboard focus on the wildlife rails, the 375 px WhatsApp label and enough space for the seasonal badge. Inspect Ngorongoro at 360 px ${link('results/baseline/7-360.jpg','before')} and ${link('results/responsive/7-360.jpg','after')}.</p>
<h2>Enquiries</h2>
<p>${forms?'The production endpoint rejected invalid input with HTTP '+forms.bad+' and returned HTTP '+forms.disabled+' for a valid request without credentials. Browser tests at '+forms.results.map(r=>r.width).join(', ')+' px simulated delivery acceptance, rate limiting and errors.':'The email draft flow remains in place.'} No live message was sent.</p>
<p>${link('results/local/forms.json','Form checks')} · ${[429,503,202].map((v,i)=>link('results/local/mock-390-'+v+'.png',['Mock rate limit','Mock service failure','Mock acceptance'][i])).join(' · ')}</p>
<h2>Local production measurements</h2>${table(local)}
<p>Each page opened in a fresh Chromium context. The transfer sample precedes forced image loading. The interaction column is the 75th percentile across pages of each page’s longest recorded Event Timing duration during the scripted menu and form flow. These are laboratory observations. Field INP requires real visitor data. No network or CPU throttling was applied.</p>
<p>${link('results/local/results.json','Local results')}</p>
<h2>Vercel preview</h2>${web?table(web)+'<p>'+web.runs.length+' browser runs, '+web.errors.length+' with recorded errors. '+link('results/preview/results.json','Preview results')+'</p>':'<p>Preview browser evidence is pending.</p>'}
</main></html>`
fs.writeFileSync('PRODUCTION.html',page)
