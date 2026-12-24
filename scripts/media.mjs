import fs from 'node:fs'
import sharp from 'sharp'
import imageVersions from '../data/image-versions.json' with { type: 'json' }
const root = '.work/source/'
for (const file of fs.readdirSync(root)) {
  const name = file.replace('.png', '.webp')
  const dest = 'public/media/' + (imageVersions[name] || name)
  if (fs.existsSync(dest)) continue
  try {
    if (file.endsWith('.svg')) fs.copyFileSync(root + file, dest)
    else
      await sharp(root + file)
        .resize({ width: 2000, withoutEnlargement: true })
        .webp({ quality: 89 })
        .toFile(dest)
  } catch (e) {
    console.warn(file, e.message)
  }
}
