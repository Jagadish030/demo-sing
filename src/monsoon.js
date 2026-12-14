// Monsoon scene: an image sequence of Sreeja spinning in the rain that plays as you scroll,
// with a rain layer that thickens as the scene takes over the screen.

const FRAME_COUNT = 96;
const framePath = (i) => `${import.meta.env.BASE_URL}media/seq/${String(i + 1).padStart(3, '0')}.webp`;

export function createSequence(canvas, { mobile = false, onProgress } = {}) {
  const ctx = canvas.getContext('2d');
  const step = mobile ? 2 : 1; // phones load every other frame
  const frames = new Array(FRAME_COUNT).fill(null);
  let loaded = 0, wanted = 0, current = 0, drawn = -1, started = false;

  function size() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    drawn = -1;
    draw();
  }

  // nearest frame that has already loaded, so scrubbing never shows a blank
  function nearest(i) {
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  }

  function draw() {
    const i = Math.round(current);
    const img = nearest(i);
    if (!img || (i === drawn && img.complete)) return;
    const cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    drawn = frames[i] ? i : -1;
  }

  function load() {
    if (started) return;
    started = true;
    // coarse pass first (every 8th frame) so the whole spin is scrubbable fast, then fill in
    const order = [];
    for (let pass of [8, 4, 2, 1]) {
      for (let i = 0; i < FRAME_COUNT; i += pass) if (i % step === 0 && !order.includes(i)) order.push(i);
    }
    wanted = order.length;
    let k = 0;
    const next = () => {
      if (k >= order.length) return;
      const i = order[k++];
      const img = new Image();
      img.decoding = 'async';
      img.onload = img.onerror = () => {
        if (img.naturalWidth) frames[i] = img;
        loaded++;
        onProgress?.(loaded / wanted);
        drawn = -1;
        draw();
        next();
      };
      img.src = framePath(i);
    };
    for (let c = 0; c < 6; c++) next(); // six parallel requests
  }

  size();
  window.addEventListener('resize', size);

  return {
    load,
    set(progress) {
      current = Math.max(0, Math.min(FRAME_COUNT - 1, progress * (FRAME_COUNT - 1)));
      draw();
    },
    resize: size,
  };
}

export function createRain(canvas, { mobile = false, reduced = false } = {}) {
  const ctx = canvas.getContext('2d');
  const max = mobile ? 110 : 240;
  const drops = [];
  const ripples = [];
  let w = 0, h = 0, dpr = 1, intensity = 0, wind = 0, windT = 0, running = false, theme = 'dream', raf = 0;

  function size() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio, 1.75);
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  function spawn(d = {}, fresh = false) {
    d.z = 0.35 + Math.random() * 0.65;          // depth: nearer drops are longer, faster, brighter
    d.x = Math.random() * (w + 200) - 100;
    d.y = fresh ? Math.random() * h : -40 - Math.random() * h * 0.3;
    d.len = 10 + d.z * 26;
    d.speed = 520 + d.z * 900;
    d.floor = h * (0.72 + Math.random() * 0.28);
    d.hue = Math.random();
    return d;
  }
  for (let i = 0; i < max; i++) drops.push(spawn({}, true));

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - (frame.last || now)) / 1000, 0.05);
    frame.last = now;
    wind += (windT - wind) * Math.min(dt * 2, 1);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const neon = theme === 'neon';
    ctx.globalCompositeOperation = neon ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';

    const active = Math.round(max * intensity);
    for (let i = 0; i < active; i++) {
      const d = drops[i];
      d.y += d.speed * dt;
      d.x += wind * d.speed * dt;
      if (d.y > d.floor) {
        if (ripples.length < 40 && d.z > 0.6) ripples.push({ x: d.x, y: d.floor, r: 0, a: 0.5 * d.z, hue: d.hue });
        spawn(d);
      }
      const dx = wind * d.len, a = 0.18 + d.z * 0.45;
      if (neon) {
        const c = d.hue < 0.5 ? '255,62,165' : d.hue < 0.8 ? '178,102,255' : '120,210,255';
        ctx.strokeStyle = `rgba(${c},${a * 0.35})`;
        ctx.lineWidth = 3.2 * d.z;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - dx, d.y - d.len); ctx.stroke();
        ctx.strokeStyle = `rgba(255,235,255,${a})`;
        ctx.lineWidth = 0.9 * d.z;
      } else {
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 1.1 * d.z;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - dx, d.y - d.len); ctx.stroke();
        ctx.strokeStyle = `rgba(123,63,191,${a * 0.35})`;
        ctx.lineWidth = 0.6 * d.z;
      }
      ctx.beginPath(); ctx.moveTo(d.x + 0.5, d.y); ctx.lineTo(d.x - dx + 0.5, d.y - d.len); ctx.stroke();
    }

    // splash rings
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += dt * 38; r.a -= dt * 0.9;
      if (r.a <= 0) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = neon
        ? `rgba(${r.hue < 0.5 ? '255,62,165' : '178,102,255'},${r.a})`
        : `rgba(255,255,255,${r.a})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }

  size();
  window.addEventListener('resize', size);

  return {
    setIntensity(v) { intensity = reduced ? 0 : Math.max(0, Math.min(1, v)); },
    setWind(v) { windT = v; },
    setTheme(t) { theme = t; },
    start() { if (running || reduced) return; running = true; frame.last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, canvas.width, canvas.height); },
    resize: size,
  };
}
