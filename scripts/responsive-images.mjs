import fs from 'node:fs'
import sharp from 'sharp'
const files = fs.readdirSync('public/media').filter((f) => f.endsWith('.webp'))
const sizes = {}
for (const f of files) {
  const input = 'public/media/' + f
  const { width } = await sharp(input).metadata()
  if (width > 840) {
    for (const size of [480, 800]) {
      const dest = 'public/media/' + size + '/' + f
      fs.mkdirSync('public/media/' + size, { recursive: true })
      if (!fs.existsSync(dest)) await sharp(input).resize(size).webp({ quality: 82 }).toFile(dest)
    }
    sizes[f] = width
  }
}
fs.writeFileSync('data/sizes.json', JSON.stringify(sizes))
