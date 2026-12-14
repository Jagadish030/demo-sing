// v2: musical notes trail the cursor (and burst from taps on phones).
// Drawn as real engraved-style notes on a canvas, coloured by the current theme.

const TYPES = ['quarter', 'eighth', 'sixteenth', 'beamed', 'eighth', 'beamed'];

function notePath(ctx, type, u) {
  // u = note-head width. Origin sits at the centre of the (first) note head.
  const head = (x, y) => {
    ctx.moveTo(x + u * 0.62, y);
    ctx.ellipse(x, y, u * 0.62, u * 0.43, -0.42, 0, Math.PI * 2);
  };
  const stem = (x, y, h) => ctx.rect(x + u * 0.5, y - h, u * 0.11, h + u * 0.05);
  const flag = (x, top, drop) => {
    const sx = x + u * 0.61;
    ctx.moveTo(sx, top + drop);
    ctx.bezierCurveTo(sx + u * 0.15, top + drop + u * 0.55, sx + u * 1.05, top + drop + u * 0.75, sx + u * 0.75, top + drop + u * 1.9);
    ctx.bezierCurveTo(sx + u * 0.95, top + drop + u * 1.05, sx + u * 0.35, top + drop + u * 0.85, sx, top + drop + u * 0.78);
    ctx.closePath();
  };
  ctx.beginPath();
  const h = u * 3.1;
  if (type === 'beamed') {
    const x2 = u * 2.1, y2 = -u * 0.45;
    head(0, 0); head(x2, y2);
    stem(0, 0, h); stem(x2, y2, h);
    // beam: a slanted thick bar across the stem tops
    const t1 = -h, t2 = y2 - h;
    ctx.moveTo(u * 0.5, t1); ctx.lineTo(x2 + u * 0.61, t2); ctx.lineTo(x2 + u * 0.61, t2 + u * 0.42); ctx.lineTo(u * 0.5, t1 + u * 0.42);
    ctx.closePath();
  } else {
    head(0, 0);
    stem(0, 0, h);
    if (type === 'eighth' || type === 'sixteenth') flag(0, -h, 0);
    if (type === 'sixteenth') flag(0, -h, u * 0.62);
  }
}

export function createNoteTrail({ reduced, finePointer }) {
  if (reduced) return { setTheme() {} };
  const canvas = document.createElement('canvas');
  canvas.className = 'note-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, raf = 0, lastX = null, lastY = 0, dist = 0;
  const notes = [];
  let pal = {};

  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const theme = document.documentElement.dataset.theme;
    const monsoon = document.documentElement.dataset.mood === 'monsoon';
    pal = {
      a: cs.getPropertyValue('--accent').trim(),
      b: cs.getPropertyValue('--accent-2').trim(),
      glow: theme === 'neon',
      glowCol: monsoon ? 'rgba(79,209,197,.85)' : 'rgba(255,62,165,.85)',
      shadow: 'rgba(91,40,140,.28)',
    };
  }
  readPalette();
  document.addEventListener('vws:theme', () => requestAnimationFrame(readPalette));

  function size() {
    dpr = Math.min(devicePixelRatio, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  size();
  addEventListener('resize', size);

  function spawn(x, y, vx = 0, vy = 0, big = false) {
    if (notes.length > 40) notes.shift();
    notes.push({
      x, y, type: TYPES[(Math.random() * TYPES.length) | 0],
      u: (big ? 10 : 7) + Math.random() * (big ? 6 : 5),
      vx: vx * 0.25 + (Math.random() - 0.5) * 30,
      vy: vy * 0.25 - 40 - Math.random() * 40,
      rot: (Math.random() - 0.5) * 0.7, vr: (Math.random() - 0.5) * 1.6,
      t: 0, life: 1.3 + Math.random() * 0.6, sway: Math.random() * Math.PI * 2,
    });
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min((now - (frame.last || now)) / 1000, 0.05);
    frame.last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i];
      n.t += dt;
      if (n.t > n.life) { notes.splice(i, 1); continue; }
      n.vy -= 10 * dt;               // drift upward, like a sound rising
      n.x += (n.vx + Math.sin(n.t * 3 + n.sway) * 18) * dt;
      n.y += n.vy * dt;
      n.rot += n.vr * dt;
      const k = n.t / n.life;
      const alpha = Math.min(1, n.t / 0.12) * (1 - k * k);
      const scale = 0.6 + Math.min(1, n.t / 0.25) * 0.4;

      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.rot);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(-n.u, n.u, n.u * 2.5, -n.u * 3.5);
      g.addColorStop(0, pal.a); g.addColorStop(1, pal.b);
      notePath(ctx, n.type, n.u);
      if (pal.glow) { ctx.shadowColor = pal.glowCol; ctx.shadowBlur = 16; }
      else { ctx.shadowColor = pal.shadow; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; }
      ctx.fillStyle = g;
      ctx.fill();
      // glossy highlight on the note head
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath();
      ctx.ellipse(-n.u * 0.18, -n.u * 0.14, n.u * 0.24, n.u * 0.11, -0.42, 0, Math.PI * 2);
      ctx.fillStyle = pal.glow ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.55)';
      ctx.fill();
      ctx.restore();
    }
    raf = notes.length ? requestAnimationFrame(frame) : 0;
    if (!raf) frame.last = 0;
  }

  const blocked = () => document.body.classList.contains('is-playing') || document.body.classList.contains('menu-open');
  if (finePointer) {
    addEventListener('pointermove', (e) => {
      if (blocked()) return;
      if (lastX === null) { lastX = e.clientX; lastY = e.clientY; return; }
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      dist += Math.hypot(dx, dy);
      if (dist > 70) { dist = 0; spawn(e.clientX + 10, e.clientY + 10, dx * 8, dy * 8); }
      lastX = e.clientX; lastY = e.clientY;
    }, { passive: true });
  } else {
    addEventListener('pointerdown', (e) => {
      if (blocked() || e.target.closest('.gallery__strip')) return;
      for (let i = 0; i < 4; i++) spawn(e.clientX, e.clientY, (Math.random() - 0.5) * 300, -Math.random() * 200, true);
    }, { passive: true });
  }
  return { setTheme: readPalette };
}
