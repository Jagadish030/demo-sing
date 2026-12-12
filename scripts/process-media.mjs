// Trims and compresses the raw phone videos into web-ready reels.
// Usage:
//   node scripts/process-media.mjs probe          -> prints durations, sizes, and saves contact-sheet frames
//   node scripts/process-media.mjs                -> builds public/media/video/* using CLIPS below
import ffmpegPath from 'ffmpeg-static';
import sharp from 'sharp';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'assets/videos';
const OUT = 'public/media/video';
const FRAMES = 'scripts/.frames';

// Pick the segment of each raw video to keep (seconds). Edit start/length to taste.
const CLIPS = [
  { file: 'VID_20261212_064719_241.mp4', out: 'reel-1', start: 20, length: 14 },                          // singing outdoors
  { file: 'VID_20261212_064559_281.mp4', out: 'reel-2', start: 4, length: 14 },                           // rain dance on the court
  { file: 'VID_20261212_064529_077.mp4', out: 'reel-3', start: 20, length: 14, crop: '980:938:46:490' },  // black and white, letterboxed
  { file: 'VID_20261212_064728_712.mp4', out: 'reel-4', start: 6, length: 14, crop: '1080:604:0:656' },   // "Oh My Sweety"
  { file: 'VID_20261212_064748_314.mp4', out: 'reel-5', start: 6, length: 14, crop: '1080:448:0:736' },   // "But in Telugu"
];
// Silent loop for the hero frame
const HERO = { file: 'VID_20261212_064719_241.mp4', start: 40, length: 7 };

const ff = (args) => {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(-1500));
  return r.stderr;
};

function probe(file) {
  const r = spawnSync(ffmpegPath, ['-hide_banner', '-i', join(SRC, file)], { encoding: 'utf8' });
  const err = r.stderr;
  const d = err.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const dur = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0;
  const v = err.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  const rot = err.match(/rotation of (-?\d+)/) || err.match(/rotate\s*:\s*(-?\d+)/);
  return { dur, w: v ? +v[1] : 0, h: v ? +v[2] : 0, rotation: rot ? +rot[1] : 0 };
}

if (process.argv[2] === 'probe') {
  rmSync(FRAMES, { recursive: true, force: true });
  mkdirSync(FRAMES, { recursive: true });
  for (const f of readdirSync(SRC).filter((x) => x.endsWith('.mp4'))) {
    const p = probe(f);
    console.log(f, `${p.dur.toFixed(1)}s`, `${p.w}x${p.h}`, `rotation ${p.rotation}`);
    // one frame every ~duration/8 seconds, tiled into a contact sheet
    const step = Math.max(p.dur / 8, 1);
    ff(['-i', join(SRC, f), '-vf', `fps=1/${step.toFixed(2)},scale=240:-2,tile=4x2`, '-frames:v', '1', join(FRAMES, f.replace('.mp4', '.jpg'))]);
  }
  console.log(`Contact sheets in ${FRAMES}`);
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
for (const c of CLIPS) {
  const vfReel = `${c.crop ? `crop=${c.crop},` : ''}scale=720:-2,fps=30`;
  const src = join(SRC, c.file);
  const out = join(OUT, `${c.out}.mp4`);
  ff(['-ss', String(c.start), '-i', src, '-t', String(c.length), '-vf', vfReel,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '112k', '-ac', '2',
    '-af', `afade=t=in:d=0.4,afade=t=out:st=${c.length - 0.6}:d=0.6`,
    '-movflags', '+faststart', out]);
  const jpg = join(OUT, `${c.out}.jpg`);
  ff(['-ss', String(c.start + 0.5), '-i', src, '-frames:v', '1', '-vf', vfReel, '-q:v', '3', jpg]);
  await sharp(jpg).webp({ quality: 78 }).toFile(join(OUT, `${c.out}.webp`));
  rmSync(jpg);
  console.log('built', c.out);
}
ff(['-ss', String(HERO.start), '-i', join(SRC, HERO.file), '-t', String(HERO.length), '-an',
  '-vf', "scale='if(gt(iw,ih),-2,540)':'if(gt(iw,ih),540,-2)',fps=30",
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  join(OUT, 'hero.mp4')]);
console.log('built hero');
execFileSync('node', ['-e', `for (const f of require('fs').readdirSync('${OUT}')) console.log(f, (require('fs').statSync('${OUT}/'+f).size/1e6).toFixed(2)+'MB')`], { stdio: 'inherit' });

// Image sequence for the scroll-played monsoon spin (desktop + a lighter mobile set)
const SEQ = { file: 'VID_20261212_064559_281.mp4', start: 19, length: 6, fps: 16 };
{
  const tmp = join(FRAMES, 'seq');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  ff(['-ss', String(SEQ.start), '-i', join(SRC, SEQ.file), '-t', String(SEQ.length), '-vf', `fps=${SEQ.fps},scale=480:-2`, join(tmp, 'f%03d.png')]);
  const outDir = 'public/media/seq';
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const files = readdirSync(tmp).sort();
  for (let i = 0; i < files.length; i++) {
    await sharp(join(tmp, files[i])).webp({ quality: 52, effort: 6 }).toFile(join(outDir, `${String(i + 1).padStart(3, '0')}.webp`));
  }
  console.log('sequence frames', files.length);
}
