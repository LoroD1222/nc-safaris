// Inline tiny copies of the same photos for fast scrolling on a cold connection.
// Re-run when the homepage's photography changes.
import sharp from 'sharp'
import {readFileSync,writeFileSync} from 'node:fs'
const home=JSON.parse(readFileSync('data/24-56.json','utf8'))
const files=new Set()
function collect(node){
  if(node.file?.endsWith('.webp') && node.name!=='Logo')files.add(node.file)
  for(const child of node.children||[])collect(child)
}
for(const section of home.children){
  if(!['Hero','Destinations'].includes(section.name))collect(section)
}
const previews={}
for(const file of files) {
  const preview=await sharp('public/media/'+file).resize(64,64,{fit:'inside'}).webp({quality:45}).toBuffer()
  previews[file]=preview.toString('base64')
}
writeFileSync('data/home-previews.json',JSON.stringify(previews,null,2)+'\n')
