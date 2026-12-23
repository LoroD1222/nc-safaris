import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
export const frames = JSON.parse(fs.readFileSync('frames.json'))
export const store = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2))
export const key = (id) => id.replace(':', '-')
export const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
}
export async function launch() {
  const root = path.resolve('..')
  if (!fs.existsSync(root + '/.next/BUILD_ID')) throw Error('Run npm run build first')
  const portProbe = http.createServer()
  portProbe.listen(0,'127.0.0.1')
  await once(portProbe,'listening')
  const port = portProbe.address().port
  portProbe.close()
  await once(portProbe,'close')
  const base = 'http://127.0.0.1:' + port
  const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{
    cwd: root,stdio:'inherit', env:{...process.env,RESEND_API_KEY:'disabled',ENQUIRY_FROM:'disabled',ENQUIRY_TO:'disabled'}
  })
  const stop=()=>server.kill()
  process.once('exit',stop)
  try {
    for(let i=0;i<100;i++){
      if(server.exitCode!==null)throw Error('Next failed to start')
      const result=await fetch(base+'/api/enquiry/').catch(()=>null)
      if(result?.ok && (await result.json()).enabled===false)break
      if(i===99)throw Error('Missing safe draft mode')
      await new Promise(r=>setTimeout(r,200))
    }
    const browser=await chromium.launch()
    return {base,browser,async close(){await browser.close(); stop(); process.off('exit',stop)}}
  } catch(e){stop();throw e}
}
export async function ready(page) {
  await page.waitForSelector('html[data-ready]', { timeout: 8000 })
  await page.evaluate(async () => {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'))
    await Promise.all([
      document.fonts.ready,
      ...Array.from(document.images, (i) => i.decode().catch(() => {})),
    ])
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
}
export async function difference(left, right, out) {
  const [a, b] = await Promise.all(
    [left, right].map(async (file) =>
      sharp(file).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
    ),
  )
  const width = Math.max(a.info.width, b.info.width),
    height = Math.max(a.info.height, b.info.height)
  const delta = Buffer.alloc(width * height * 3)
  let count = 0,
    sum = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let i = (y * a.info.width + x) * 3,
        j = (y * b.info.width + x) * 3,
        k = (y * width + x) * 3
      let diff =
        x >= a.info.width || y >= a.info.height || x >= b.info.width || y >= b.info.height
          ? 255
          : Math.max(
              Math.abs(a.data[i] - b.data[j]),
              Math.abs(a.data[i + 1] - b.data[j + 1]),
              Math.abs(a.data[i + 2] - b.data[j + 2]),
            )
      if (diff > 32) count++
      sum += diff
      delta[k] = Math.min(255, diff * 3)
      delta[k + 1] = Math.min(255, diff)
      delta[k + 2] = diff
    }
  await sharp(delta, { raw: { width, height, channels: 3 } })
    .png()
    .toFile(out + '-diff.png')
  await sharp({ create: { width: width * 2, height, channels: 3, background: '#eee' } })
    .composite([
      { input: left, left: 0, top: 0 },
      { input: right, left: width, top: 0 },
    ])
    .jpeg({ quality: 89 })
    .toFile(out + '-pair.jpg')
  const pct = +((count * 100) / (width * height)).toFixed(2)
  return {
    pct,
    mean: +(sum / (width * height)).toFixed(2),
    heightDelta: b.info.height - a.info.height,
    severity: pct > 15 ? 'high' : pct > 5 ? 'medium' : 'low',
  }
}
