'use client'
import { useState } from 'react'
import { photoSources } from '../data/photo-sources'
import './serengeti-gallery.css'

const photos = [
  ['lions-jeep', 'Lions next to our jeep'],
  ['wildebeest-river', 'Wildebeest at the river'],
  ['lionesses-road', 'Lionesses on the road'],
  ['balloon-plains', 'Balloon over the plains'],
  ['zebra-evening', 'Zebra in the evening light'],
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
      {photos.map(([file,label],i)=><img key={file} {...photoSources('serengeti-gallery-'+file+'.webp', '(max-width: 699px) 94vw, 724px')} alt={label}
        aria-hidden={i!==index} loading="lazy" width={724} height={434}/>)}
      <div aria-live="polite" aria-atomic="true">
        <strong>{photos[index][1]}</strong>
        <span>{index+1} of {photos.length}</span>
      </div>
      <img className="park-corner" alt="" src="/media/07fc1bd993039656.svg" width="161" height="99"/>
      <button aria-label="Previous photo" onClick={()=>next(-1)}><img alt="" src="/media/f0a85a7516df242c.svg"/></button>
      <button aria-label="Next photo" onClick={()=>next(1)}><img alt="" src="/media/27bff8c4ca8e64a1.svg"/></button>
    </div>
    <div className="park-thumbs">
      {photos.map(([file,label],i)=><button key={file} aria-label={label}
        onClick={()=>select(i)} aria-pressed={index===i}>
        <img src={'/media/serengeti-thumb-'+file+'.webp'} alt="" loading="lazy" width={110} height={112}/>
      </button>)}
      <a href="/gallery/" data-node-id="I173:3673;173:3540"><img src="/media/0879012c154bf10d.svg" alt=""/>All photos</a>
    </div>
  </div>
}
