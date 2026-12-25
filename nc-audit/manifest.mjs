// Run explicitly on handoff only. Never regenerate during comparison.
import {frames,key} from './browser.mjs'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFileSync as read,writeFileSync as write,readdirSync,statSync} from 'node:fs'
import sharp from 'sharp'
const json=p=>JSON.parse(read(p))
const out='../qa/visual/'
const paths=[...read('../.next/server/app/sitemap.xml.body','utf8').matchAll(/<loc>([^<]+)/g)].map(m=>new URL(m[1]).pathname)
const trips=json('../data/trips.json')
const design=read(out+'frames.txt','utf8')
const actions=read(out+'interactions.txt','utf8').split('\n')
const copy=Object.assign({},...readdirSync('reference').filter(n=>n.startsWith('copy-')).map(n=>json('reference/'+n)))
const manifest={fileKey:'TPnB5Qrjf8BMFHVnenI6qQ',source:'NC Safaris original 1x exports. File dates are local export timestamps in UTC. No separate state or phone page PNGs supplied.',
  tolerance:{channel:32,percent:5,provisional:true},widths:[1512,360,390,430,768,1024,1280,1440,1920],height:900,
  states:'default is required at the frame width. Other states have no full-page reference. Menu is compact-only. See interactions.txt for component triggers.',
  pages:[]}
const browser=await chromium.launch()
const tab=await browser.newPage()
const contracts={}
try{
for(const route of paths){
  const path=route.replace(/\/$/,'')||'/'
  const f=frames.find(f=>f.path===path)
  const trip=trips.find(t=>t.path===path)
  const usesItineraryFrame=trip && !f
  const states=['default','menu','enquiry']
  const sections=[]
  const add=(name,selector,ref=null)=>sections.push({name,selector,ref})
  const p={route,frameId:f?.id||null,reference:null,sections,states,missing:f?'All non-default states and widths other than 1512':'No dedicated page or state export'}
  const content=[]
  if(f){
    const file='reference/'+key(f.id)+'-current.png', meta=await sharp(file).metadata()
    if(!design.includes('id="'+f.id+'" name="'+f.name+'"')||meta.width!==f.width||meta.height!==f.height)throw Error(file)
    p.reference={file,exported:statSync(file).mtime.toISOString(),sha256:createHash('sha256').update(read(file)).digest('hex'),width:f.width,height:f.height,state:'default'}
    p.interactions=actions.filter(s=>s.includes('top-level '+f.id+' ')).length
    p.navigation=actions.filter(s=>s.includes('top-level '+f.id+' ')&&s.includes('NAVIGATE_TO')).map(s=>{
      const id=s.match(/@ node ([^ ]+)/)[1]
      const destination=frames.find(frame=>frame.id===s.split(' ').at(-1)).path
      const selector=id==='I96:802;96:524' ? '.carousel [data-name="Destination=Serengeti"] .pill' : '[data-node-id="'+id+'"]'
      return {id,selector,destination}
    })
    const {rows,dict}=json('reference/'+key(f.id)+'.json')
    const nav=rows.find(r=>r[2]==='Nav'),parent=rows[nav[0]]
    if(nav[0]) add('Header','nav.nav',{id:nav[1],x:nav[4]+parent[4],y:nav[5]+parent[5],width:nav[6],height:nav[7]})
    for(const s of f.sections)add(s.name,'#s'+key(s.id),s)
    for(const row of rows.filter(r=>r[3]==='TEXT' && copy[r[1]])){
      let top=row
      while(top[0]>0)top=rows[top[0]]
      const font=dict[dict[row[8]].runs?.[0]?.[1]]
      content.push({section:top[2],id:row[1],name:row[2],text:copy[row[1]],family:font?.fontName?.family,size:font?.fontSize,height:row[7]})
    }
    if(f.sections.some(s=>s.name==='FAQ'))states.push('faq')
    if(path==='/')states.push('tarangire','kilimanjaro','zanzibar','ngorongoro','trips')
    if(['/safaris','/reviews','/destinations'].includes(path))states.push('filtered')
    if(path==='/gallery')states.push('gallery')
    if(trip||f.id==='114:655')states.push('map','daily')
    if(path==='/destinations/serengeti'){
      states.push('photo2','photo3','photo4','photo5')
      content.splice(content.findIndex(c=>c.id==='I122:1608;17:9'),1)
      content.push({section:'Overview',id:'173:3524',text:'Lions next to our jeep'},{section:'Overview',id:'173:3544',text:'All photos'})
      add('Photo gallery','.park-gallery')
    }
    if(path==='/')add('Destination slider','.carousel')
    if(path==='/'||path==='/destinations/serengeti'){
      const home=path==='/'
      const nodes=home?['96:500','96:569','96:638','96:707','96:431']:['173:3522','173:3545','173:3568','173:3591','173:3614']
      const names=home?['default','tarangire','kilimanjaro','zanzibar','ngorongoro']:['default','photo2','photo3','photo4','photo5']
      p.components={}
      for(const [index,id] of nodes.entries()){
        const file='reference/'+key(id)+'.png'
        const {width,height}=await sharp(file).metadata()
        p.components[names[index]]={id,file,width,height,selector:home?'.carousel':'.park-gallery',sha256:createHash('sha256').update(read(file)).digest('hex'),exported:statSync(file).mtime.toISOString()}
      }
      const component=sections.pop()
      sections.splice(sections.findIndex(s=>s.name===(home?'Destinations':'Overview'))+1,0,component)
    }
  } else {
    add('Header','nav.nav')
    if(path==='/plan-your-trip')add('Planner','main > section')
    else {
      add('Hero','.journey-hero')
      if(trip){
        add('Trip navigation','.trip-scroll')
        add('Overview','#overview')
        add(trip.days.length ? 'Day by day' : 'Route overview','#route')
        add('Route map','.adventure-route-map')
        add('Quote','.journey-layout aside')
        add('Price','#price')
        states.push('map')
        if(trip.days.length)states.push('daily')
        add('More','#more')
      }else for(let i=1;i<=(path==='/itineraries'?3:1);i++)add('Content '+i,'.journey-content > section:nth-of-type('+i+')')
    }
    if(usesItineraryFrame){
      add('CTA','#s114-1145')
      p.templateReference={id:'114:655',route:'/safaris/northern-serengeti-river-crossing/'}
    }else add('Explore','.explore-links')
    add('Footer','main > footer')
    if(path==='/gallery/from-the-field')states.push('gallery')
  }
  // The original published contract is separate from Figma and cannot supply a visual pass.
  const html=read('../.next/server/app/'+(path==='/'?'index':path.slice(1))+'.html','utf8')
  const contract=await tab.evaluate(html=>{
    const main=new DOMParser().parseFromString(html,'text/html').querySelector('main')
    main.querySelectorAll('noscript').forEach(node=>node.remove())
    const norm=s=>s.replace(/\s+/g,' ').trim()
    const get=(selector,fn)=>Array.from(main.querySelectorAll(selector),fn)
    return {headings:get('h1,h2,h3',n=>norm(n.textContent)),body:get('p,.copy',n=>norm(n.textContent)),
      actions:get('a,button,summary',n=>[norm(n.textContent),n.getAttribute('href')||n.dataset.action||n.tagName]),
      photos:get('.art > img,.journeys img,.park-gallery img',i=>[i.getAttribute('src'),i.getAttribute('style')])}
  },html)
  contracts[route]={...contract,content}
  manifest.pages.push(p)
}
}finally{await browser.close()}
write(out+'manifest.json',JSON.stringify(manifest,null,2)+'\n')
write(out+'contract.json',JSON.stringify(contracts,null,1)+'\n')
console.log(paths.length,'routes',manifest.pages.filter(p=>p.reference).length,'PNG references')
