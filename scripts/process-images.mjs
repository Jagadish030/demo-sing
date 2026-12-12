import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// Maps raw filenames to stable, descriptive names used by the site
const map = {
  '1797086674530.png': 'portrait-smile',
  '1797086679459.png': 'dupatta-twirl',
  '1797086694343.png': 'wall-lean',
  '1797086708621.png': 'waterfall',
  '1797086748656.png': 'monsoon-umbrella',
  '1797086805944.png': 'city-heritage',
  '1797086829614.png': 'pink-green',
};
const src = 'assets/photos';
for (const f of readdirSync(src)) {
  const name = map[f];
  if (!name) continue;
  const img = sharp(join(src, f));
  const meta = await img.metadata();
  for (const w of [1400, 720]) {
    await sharp(join(src, f)).resize({ width: Math.min(w, meta.width) })
      .webp({ quality: 82 }).toFile(`public/media/img/${name}-${w}.webp`);
  }
  console.log(name, meta.width + 'x' + meta.height);
}
