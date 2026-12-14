// v2: the hero name made of particles.
// On load the particles settle out of the air and condense into a solid copy of the name drawn on the
// same canvas (it comes into focus from a soft glow as the dots sink into it). That copy is identical
// to the real text, so handing over to the real (accessible, cursor-reactive) text can't be seen.
// Scrolling away plays it in reverse: the name blurs and breaks up into particles that lift away,
// staying above the intro text and buttons.

// canvas fonts only take width keywords: use the nearest one (the glyph is then stretched to fit exactly)
const STRETCH = [[50, 'ultra-condensed'], [62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'],
  [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded'], [150, 'extra-expanded'], [200, 'ultra-expanded']];
const stretchKeyword = (w) => STRETCH.reduce((b, s) => (Math.abs(s[0] - w) < Math.abs(b[0] - w) ? s : b))[1];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// first shadow in a CSS text-shadow / drop-shadow value: colour and blur
const SHADOW = /(rgba?\([^)]*\)|#[0-9a-f]{3,8})\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/i;

function makeSprite(color, glow) {
  const S = 32, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = glow ? 10 : 3;
  g.beginPath(); g.arc(S / 2, S / 2, 6, 0, Math.PI * 2); g.fill();
  return c;
}

export function createParticleName({ hero, title, lines, cssVar, mobile, hold = () => {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__particles';
  canvas.setAttribute('aria-hidden', 'true');
  hero.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const foot = hero.querySelector('.hero__foot');
  const solid = document.createElement('canvas'); // the name, drawn solid, at screen resolution
  let W = 0, H = 0, dpr = 1, parts = [], sprites = [], neon = false;
  let mode = 'hidden', k = 0, fill = 0, raf = 0, domShown = false, floor = 0;

  function sample() {
    const hr = hero.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio, 2);
    W = hr.width; H = hr.height;
    canvas.width = solid.width = Math.round(W * dpr);
    canvas.height = solid.height = Math.round(H * dpr);
    floor = foot ? foot.getBoundingClientRect().top - hr.top - 16 : H;

    const off = document.createElement('canvas'); // which pixels belong to which line, for particle spots
    off.width = Math.ceil(W); off.height = Math.ceil(H);
    const o = off.getContext('2d', { willReadFrequently: true });
    const sg = solid.getContext('2d');
    sg.setTransform(dpr, 0, 0, dpr, 0, 0);
    sg.clearRect(0, 0, W, H);
    const baseW = cssVar('--d-wght'), baseD = cssVar('--d-wdth');
    neon = document.documentElement.dataset.theme === 'neon';
    const colors = [];

    lines.forEach((line, li) => {
      const cs = getComputedStyle(line);
      const size = parseFloat(cs.fontSize);
      const strokeW = parseFloat(cs.webkitTextStrokeWidth) || 0;
      const outline = strokeW > 0 && (cs.color === 'transparent' || cs.color === 'rgba(0, 0, 0, 0)');
      const color = outline ? cs.webkitTextStrokeColor : cs.color;
      colors[li] = color;
      // the glow the real text has: text-shadow, or the drop-shadow filter on the outlined line
      const sh = SHADOW.exec(outline ? cs.filter : cs.textShadow);
      line.querySelectorAll('.char').forEach((c) => {
        // copy this letter exactly as it is drawn right now: its own weight and width
        const fv = c.style.fontVariationSettings || getComputedStyle(c).fontVariationSettings;
        const w = parseFloat(/wght['"]?\s+([\d.]+)/.exec(fv)?.[1]) || baseW;
        const d = parseFloat(/wdth['"]?\s+([\d.]+)/.exec(fv)?.[1]) || baseD;
        const font = `${cs.fontStyle} ${Math.round(w)} ${stretchKeyword(d)} ${size}px Anybody`;
        o.font = sg.font = font;
        const m = o.measureText(c.textContent);
        const asc = m.fontBoundingBoxAscent ?? size * 0.9, desc = m.fontBoundingBoxDescent ?? size * 0.25;
        const r = c.getBoundingClientRect();
        const base = r.top - hr.top + (r.height - (asc + desc)) / 2 + asc;
        const x = r.left - hr.left;
        // canvas fonts only know a few widths, so stretch the glyph to the letter's real width
        const sx = m.width > 0 ? r.width / m.width : 1;

        o.save(); o.translate(x, base); o.scale(sx, 1);
        o.fillStyle = o.strokeStyle = `rgb(${li + 1},0,0)`; // encode the line in the red channel
        if (outline) { o.lineWidth = Math.max(2, strokeW) / sx; o.strokeText(c.textContent, 0, 0); }
        else o.fillText(c.textContent, 0, 0);
        o.restore();

        sg.save(); sg.translate(x, base); sg.scale(sx, 1);
        if (sh) { sg.shadowColor = sh[1]; sg.shadowBlur = parseFloat(sh[4]); }
        if (outline) { sg.strokeStyle = color; sg.lineWidth = strokeW / sx; sg.strokeText(c.textContent, 0, 0); }
        else { sg.fillStyle = color; sg.fillText(c.textContent, 0, 0); }
        sg.restore();
      });
    });
    sprites = colors.map((c) => makeSprite(c, neon));

    const img = o.getImageData(0, 0, off.width, off.height).data;
    let filled = 0;
    for (let i = 3; i < img.length; i += 16) if (img[i] > 128) filled++;
    const cap = mobile ? 3000 : 6500;
    const step = Math.max(mobile ? 2.6 : 3, Math.sqrt((filled * 4) / cap));
    const cx = W * 0.35;
    parts = [];
    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const i = (Math.floor(y) * off.width + Math.floor(x)) * 4;
        if (img[i + 3] < 128) continue;
        const li = Math.max(0, Math.min(lines.length - 1, Math.round(img[i] - 1)));
        parts.push({
          tx: x, ty: y, li,
          dx: (Math.random() - 0.5) * 0.7 + ((x - cx) / W) * 0.5, // mostly upward, a little outward
          up: 0.45 + Math.random() * 0.85,
          ph: Math.random() * Math.PI * 2,
          wob: 10 + Math.random() * 26,
          d: Math.random() * 0.3 + (x / W) * 0.14 + (1 - y / Math.max(floor, 1)) * 0.08,
          s: step * (0.75 + Math.random() * 0.45),
        });
      }
    }
  }

  function draw(time = performance.now()) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // the solid name: soft and glowing while it forms, sharp when complete
    if (fill > 0.002) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, fill * 1.15);
      const blur = (1 - fill) * 14;
      if (blur > 0.25) ctx.filter = `blur(${blur.toFixed(2)}px)`;
      ctx.drawImage(solid, 0, 0, W, H);
      ctx.restore();
    }
    if (fill >= 0.999) return;
    ctx.globalCompositeOperation = neon ? 'lighter' : 'source-over';
    const R = Math.max(H * 0.75, 360);
    const t = time / 1000;
    const dots = mode === 'intro' ? 1 - fill : 1;
    for (const p of parts) {
      const local = clamp01((k - p.d) / (1 - p.d));
      if (local >= 1) continue;
      const e = local * local * (3 - 2 * local);
      const drift = Math.sin(t * 1.1 + p.ph) * e;
      const x = p.tx + p.dx * e * R + Math.sin(e * 3.2 + p.ph) * p.wob * e + drift * 4;
      const y = p.ty - p.up * e * R + Math.cos(e * 2.4 + p.ph) * p.wob * 0.4 * e;
      // scrolling away: a dot only shows once it has lifted off, so dots never sit on the letters
      const peel = mode === 'intro' ? 1 : smooth(0, 0.08, e);
      const a = Math.pow(1 - e, 1.3) * (1 - smooth(floor - 70, floor, y)) * dots * peel;
      if (a <= 0.01) continue;
      // dots shrink as they sink into the solid name
      const size = p.s * (1 - e * 0.45) * (0.45 + 0.55 * dots) * 2.7;
      ctx.globalAlpha = a;
      ctx.drawImage(sprites[p.li], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function loop() { raf = requestAnimationFrame(loop); draw(); }
  const start = () => { if (!raf) loop(); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  // swap between the real text and the canvas; at the swap both show the same solid name
  function showReal(on) {
    title.style.opacity = on ? '1' : '0';
    canvas.style.opacity = on ? '0' : '1';
    domShown = on;
  }

  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (mode !== 'intro') { sample(); if (!domShown) draw(); } }, 200);
  });

  return {
    reveal() {
      hold(true, { reset: true });
      sample();
      mode = 'intro'; k = 1; fill = 0;
      title.classList.remove('is-particle-hidden');
      showReal(false);
      start();
      return new Promise((resolve) => {
        const t0 = performance.now(), dur = 2600;
        const tick = (now) => {
          const t = clamp01((now - t0) / dur);
          k = Math.pow(1 - t, 2.4);              // fast at first, gently landing
          fill = smooth(0.45, 0.97, t);          // the dots condense into the solid name
          if (t < 1) return requestAnimationFrame(tick);
          k = 0; fill = 1; draw();
          stop();
          showReal(true);
          mode = 'rest';
          hold(false);
          resolve();
        };
        requestAnimationFrame(tick);
      });
    },
    // p: 0..1 progress of the hero leaving the screen
    setScatter(p) {
      if (mode === 'intro') return;
      const next = clamp01(p * 1.45);
      if (next > 0 && domShown) { hold(true); sample(); k = 0; fill = 1; draw(); showReal(false); }
      k = next;
      fill = 1 - smooth(0.02, 0.6, k);           // the name blurs away as its particles peel off
      if (k > 0 && k < 1) start();
      else {
        stop(); draw();
        if (k === 0 && !domShown) { showReal(true); hold(false); }
      }
    },
    resample() { if (mode !== 'intro') { sample(); if (!domShown) draw(); } },
  };
}
