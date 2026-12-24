'use client'
import { useState } from 'react'
import './serengeti-gallery.css'

const photos = [
  ['4a80aa5170fad1fc-v2', 'Lions next to our jeep', '125.12%', '-25.02%', '181.82%', '133.93%', '0%', '-24.11%'],
  ['f3146becf110b3b9-v2', 'Wildebeest at the river', '125.12%', '-6.26%', '142.86%', '105.23%', '-7.14%', '-5.23%'],
  ['a05b64830bd5ce42-v2', 'Lionesses on the road', '249.93%', '-69.98%', '105.26%', '154.89%', '0%', '-46.47%'],
  ['85c7eeadadef521d-v2', 'Balloon over the plains', '250.23%', '-50.05%', '125%', '184.15%', '-18.75%', '-36.83%'],
  ['8e7ce86235664585-v2', 'Zebra in the evening light', '348.96%', '-157.03%', '117.65%', '241.7%', '0%', '-132.94%'],
]

export function SerengetiGallery(){
  const [index,select] = useState(0)
  const next = (step:number) => select(i=>(i+step+photos.length)%photos.length)
  return <div className="park-gallery" role="region" aria-label="Serengeti photos" onKeyDown={event=>{
    if (event.key==='ArrowRight' || event.key==='ArrowLeft') {
      event.preventDefault()
      next(event.key==='ArrowRight'?1:-1)
    }
  }}>
    <div className="park-view">
      {photos.map(([file,label,height,top],i)=><img key={file} src={'/media/'+file+'.webp'} alt={label}
        aria-hidden={i!==index} loading="lazy" style={{height,top}}/>)}
      <div aria-live="polite" aria-atomic="true">
        <strong>{photos[index][1]}</strong>
        <span>{index+1} of {photos.length}</span>
      </div>
      <img className="park-corner" alt="" src="/media/07fc1bd993039656.svg" width="161" height="99"/>
      <button aria-label="Previous photo" onClick={()=>next(-1)}><img alt="" src="/media/f0a85a7516df242c.svg"/></button>
      <button aria-label="Next photo" onClick={()=>next(1)}><img alt="" src="/media/27bff8c4ca8e64a1.svg"/></button>
    </div>
    <div className="park-thumbs">
      {photos.map(([file,label,,,width,height,left,top],i)=><button key={file} aria-label={label}
        onClick={()=>select(i)} aria-pressed={index===i}>
        <img src={'/media/'+file+'.webp'} alt="" loading="lazy" style={{width,height,left,top}}/>
      </button>)}
      <a href="/gallery/" data-node-id="I173:3673;173:3540"><img src="/media/0879012c154bf10d.svg" alt=""/>All photos</a>
    </div>
  </div>
}
