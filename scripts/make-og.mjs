// Builds the link-preview image (public/og.jpg, 1200x630) and the home-screen icon.
// Text is converted to vector paths with the site's own font so it renders exactly.
import opentype from 'opentype.js';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const fontFile = (w, style) => readFileSync(`node_modules/@fontsource/anybody/files/anybody-latin-${w}-${style}.woff`);
const toAB = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const light = opentype.parse(toAB(fontFile(300, 'italic')));
const body = opentype.parse(toAB(fontFile(300, 'normal')));

const W = 1200, H = 630;
const path = (font, text, x, y, size, fill) => `<path d="${font.getPath(text, x, y, size).toPathData(2)}" fill="${fill}"/>`;

const buti = (cx, cy, r, fill) => {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315].map((a) =>
    `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${r * 0.23}" ry="${r * 0.4}" transform="rotate(${a} ${cx} ${cy})" fill="${fill}"/>`).join('');
  return petals + `<circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="#F3EEF8"/><circle cx="${cx}" cy="${cy}" r="${r * 0.11}" fill="${fill}"/>`;
};

// arch-shaped photo, right side
const photoW = 380, photoH = 520, photoX = 760, photoY = 56;
const photo = await sharp('public/media/img/pink-green-1400.webp')
  .resize(photoW, photoH, { fit: 'cover', position: 'top' })
  .composite([{
    input: Buffer.from(`<svg width="${photoW}" height="${photoH}"><path d="M0,${photoW / 2} A${photoW / 2},${photoW / 2} 0 0 1 ${photoW},${photoW / 2} L${photoW},${photoH - 28} Q${photoW},${photoH} ${photoW - 28},${photoH} L28,${photoH} Q0,${photoH} 0,${photoH - 28} Z" fill="#fff"/></svg>`),
    blend: 'dest-in',
  }])
  .png().toBuffer();

const bg = `
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="60"/></filter>
    <linearGradient id="silk" x1="0" x2="1">
      <stop offset="0" stop-color="#C9A8F0" stop-opacity="0"/>
      <stop offset=".3" stop-color="#C9A8F0" stop-opacity=".7"/>
      <stop offset=".7" stop-color="#F7BFD3" stop-opacity=".7"/>
      <stop offset="1" stop-color="#F7BFD3" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="#F3EEF8"/>
  <circle cx="220" cy="120" r="220" fill="#E3D2F6" filter="url(#blur)"/>
  <circle cx="980" cy="560" r="260" fill="#F6C9D8" filter="url(#blur)"/>
  <circle cx="620" cy="300" r="160" fill="#EAD9F7" filter="url(#blur)"/>
  <path d="M-40,420 C200,300 420,520 640,380 S1040,250 1260,340" stroke="url(#silk)" stroke-width="70" fill="none" opacity=".55"/>
  <path d="M-40,470 C220,380 460,560 700,430 S1060,320 1260,400" stroke="url(#silk)" stroke-width="22" fill="none" opacity=".6"/>
</svg>`;

const textLayer = `
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  ${path(light, 'Vibe', 64, 210, 168, '#2B1638')}
  ${path(light, 'With', 150, 360, 168, '#7B3FBF')}
  ${path(light, 'Sreeja', 64, 510, 168, '#2B1638')}
  ${path(body, 'Film songs and covers, one reel at a time.', 68, 575, 26, '#66547A')}
  ${buti(720, 96, 26, '#A9782A')}
</svg>`;

await sharp(Buffer.from(bg))
  .composite([
    { input: photo, left: photoX, top: photoY },
    { input: Buffer.from(textLayer), left: 0, top: 0 },
  ])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile('public/og.jpg');

// iPhone / Android home-screen icon
const icon = readFileSync('public/favicon.svg', 'utf8').replace('<svg ', '<svg width="132" height="132" ');
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#F3EEF8' } })
  .composite([{ input: Buffer.from(icon), left: 24, top: 24 }])
  .png().toFile('public/apple-touch-icon.png');

console.log('built public/og.jpg and public/apple-touch-icon.png');
