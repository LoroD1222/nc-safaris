// Runs inside the page. The content snapshot and the handoff are independent assertions.
export function measure({p,expected,direct,paths}) {
  const issues=[], deviations=[], warnings=[],boxes=[],links=[]
  const all=(s,n=document)=>Array.from(n.querySelectorAll(s))
  const norm=s=>s.replace(/\s+/g,' ').trim()
  const visible=n=>n.getClientRects().length&&n.getBoundingClientRect().width>0&&getComputedStyle(n).visibility!=='hidden'
  const main=document.querySelector('main')
  if(p.frameId && main.querySelector(':scope > .explore-links'))issues.push('Unexpected navigation above the Figma footer')
  if(document.documentElement.scrollWidth>document.documentElement.clientWidth)issues.push('Horizontal overflow '+document.documentElement.scrollWidth)
  if(all('h1').length!==1)issues.push('Missing or duplicate H1')
  if(!document.fonts.check('16px "DM Sans"')||!document.fonts.check('40px Caprasimo'))issues.push('Fonts not ready')
  let prev
  for(const {name,selector,ref} of p.sections){
    const nodes=all(selector)
    const el=nodes[0]
    if(nodes.length!==1||!visible(el)){issues.push('Missing or duplicate '+selector);continue}
    if(prev && !(prev.compareDocumentPosition(el)&4))issues.push('Order '+name)
    if(name!=='Header')prev=el
    const b=el.getBoundingClientRect()
    const box={name,x:Math.round(b.x),y:Math.round(b.y+scrollY),width:Math.round(b.width),height:Math.round(b.height)}
    boxes.push(box)
    if(direct&&ref)for(const key of ['x','y','width','height'])if(box[key]!==ref[key])issues.push(name+' '+key+' '+box[key]+' expected '+ref[key])
  }
  // Leaflet injects tile images and its own controls once the map enters the viewport.
  const get=(s,fn)=>all(s,main).filter(n=>!n.closest('[data-map-runtime]')).map(fn)
  const actual={headings:get('h1,h2,h3',n=>norm(n.textContent)),body:get('p,.copy',n=>norm(n.textContent)),
    actions:get('a,button,summary',n=>[norm(n.textContent),n.getAttribute('href')||n.dataset.action||n.tagName]),
    photos:get('.art > img,.journeys img,.park-gallery img',i=>[i.getAttribute('src'),i.getAttribute('style')])}
  for(const action of p.navigation||[]){
    const link=main.querySelector(action.selector)?.closest('a')
    if(!link)issues.push('Prototype CTA missing '+action.id)
    else if(direct&&(link.pathname.replace(/\/$/,'')||'/')!==action.destination)
      deviations.push(['CTA',action.id,'destination',action.destination,link.pathname])
  }
  for(const k in actual){
    // Hydration can reorder DOM children (map, menu). Preserve duplicate counts.
    const counts=new Map()
    for(const [values,d] of [[expected[k],1],[actual[k],-1]])for(const value of values){
      const key=JSON.stringify(value)
      counts.set(key,(counts.get(key)||0)+d)
    }
    for(const [v,d] of counts)if(d)issues.push(k+(d>0?' missing ':' unexpected ')+v.slice(0,150))
  }
  const sectionText=new Map()
  if(direct)for(const c of expected.content){
    const section=all('[data-section]').find(n=>n.dataset.section===c.section)
    if(!section)continue
    if(!sectionText.has(section))sectionText.set(section,norm(section.textContent))
    const v=norm(c.text)
    const matched=section.querySelector('[data-node-id="'+c.id+'"]')
    if(matched ? norm(matched.textContent)!==v : !sectionText.get(section).includes(v)){
      deviations.push([c.section,c.id,'copy',v])
      continue
    }
    const el=matched
    if(el&&visible(el)&&c.family){
      const css=getComputedStyle(el)
      if(!css.fontFamily.includes(c.family)||Math.abs(parseFloat(css.fontSize)-c.size)>0.5)
        deviations.push([c.section,c.id,'type',v,css.fontFamily,css.fontSize,c.family,c.size])
      if(el.scrollHeight>Math.max(c.height,el.clientHeight)+6)warnings.push('Wrapping '+c.id+' '+v.slice(0,45))
    }
  }
  for(const img of all('img[src]')){
    if(!img.naturalWidth||!img.complete||!img.hasAttribute('alt'))issues.push('Image or alt '+img.getAttribute('src'))
    if(visible(img)&&img.closest('.art')&&!img.closest('.safari-opening')){
      const b=img.getBoundingClientRect(),parent=img.parentElement.getBoundingClientRect()
      if(b.width+2<parent.width||b.height+2<parent.height)warnings.push('Crop '+img.getAttribute('src'))
    }
  }
  for(const a of all('main a[href]')){
    if(a.origin!==location.origin)continue
    const path=a.pathname.replace(/\/?$/,'/')
    links.push(path)
    if(!paths.includes(path))issues.push('Unknown link '+path)
    if(a.hash&&a.pathname===location.pathname&&!document.getElementById(a.hash.slice(1)))issues.push('Missing anchor '+a.hash)
  }
  for(const n of all('.copy,h1,h2,h3,p,button,summary,main a').filter(visible)){
    if(!n.clientWidth||n.closest('select')||!norm(n.textContent))continue
    const css=getComputedStyle(n)
    if((n.scrollWidth>n.clientWidth+3&&/hidden|clip/.test(css.overflowX))||(n.scrollHeight>n.clientHeight+3&&/hidden|clip/.test(css.overflowY)))
      issues.push('Clipping '+(n.dataset.name||n.tagName)+' '+norm(n.textContent).slice(0,42))
    const r=n.getBoundingClientRect()
    if(n.matches('.copy,h1,h2,h3,p')&&(r.left < -2||r.right>innerWidth+2)&&!n.closest('[data-name=Track],[data-name=Animals],[data-name="Animal guide"],.sticky,[data-name="Trips slider (drag)"],[data-name=Map],.testimonial-rail,.adventure-related-grid'))warnings.push('Outside '+norm(n.textContent).slice(0,46))
  }
  const controls=all('main a,main button,main summary,main select').filter(visible)
  // An offscreen tab or card inside a scroll rail cannot overlap a visible control.
  const rects=controls.map(n=>{
    let {left,right,top,bottom}=n.getBoundingClientRect()
    for(let parent=n.parentElement;parent&&parent!==main;parent=parent.parentElement){
      const {overflowX,overflowY}=getComputedStyle(parent)
      if(overflowX==='visible'&&overflowY==='visible')continue
      const clip=parent.getBoundingClientRect()
      if(overflowX!=='visible'){
        left=Math.max(left,clip.left)
        right=Math.min(right,clip.right)
      }
      if(overflowY!=='visible'){
        top=Math.max(top,clip.top)
        bottom=Math.min(bottom,clip.bottom)
      }
    }
    return {left,right,top,bottom,width:Math.max(0,right-left),height:Math.max(0,bottom-top)}
  })
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
    const a=controls[i],b=controls[j],r=rects[i],s=rects[j]
    if(a.contains(b)||b.contains(a))continue
    // The film is a background hit area. The prototype deliberately straddles card edges with arrows.
    if(a.matches('.film-surface')||b.matches('.film-surface'))continue
    if(a.closest('.carousel')&&b.closest('.carousel')&&
      [a,b].some(n=>n.matches('[data-name="Next"],[data-name="Previous"]'))&&
      [a,b].some(n=>n.matches('[data-name^="Card /"]')))continue
    const dx=Math.min(r.right,s.right,innerWidth)-Math.max(r.left,s.left,0)
    const dy=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)
    if(dx>5&&dy>5&&dx*dy>.28*Math.min(r.width*r.height,s.width*s.height))
      issues.push('Controls overlap '+[a,b].map(n=>n.dataset.name||norm(n.textContent).slice(0,28)).join(' / '))
  }
  return {boxes,issues:[...new Set(issues)],deviations,warnings:[...new Set(warnings)],links:[...new Set(links)],counts:{controls:controls.length,images:document.images.length,links:links.length,copy:actual.body.length,design:direct?expected.content.length:0}}
}
