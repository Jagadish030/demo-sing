// The silk ribbon: chiffon in Dream, neon strands in Neon.
// One shader handles both looks; uTheme blends 0 (dream) to 1 (neon).
import {
  WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  Mesh, Color, Vector2, NormalBlending, AdditiveBlending, DoubleSide,
} from 'three';

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uTheme;
  uniform float uVel;
  uniform float uScroll;
  uniform vec2  uMouse;
  uniform float uAspect;
  uniform float uPhase;
  uniform float uAmp;
  uniform float uWidth;
  uniform float uY;
  uniform float uAudio;
  uniform float uFocus;
  varying vec2  vUv;
  varying float vFacing;
  varying float vTwist;

  void main() {
    vUv = uv;
    float span = 2.6 * uAspect + 1.0;
    float x = (uv.x - 0.5) * span;

    float t = uTime * 0.35 + uPhase;
    float s = uScroll;
    float freq = 1.1 + 0.25 * sin(uPhase);

    // ribbon centre line: layered waves, moved by scroll and stirred by scroll speed
    float amp = uAmp * (1.0 + uAudio * 1.1);
    float cy = uY * (1.0 - uFocus * 0.7)
      + sin(x * freq + t + s * 2.2) * 0.42 * amp
      + sin(x * 2.3 - t * 1.3 + uPhase * 2.0) * (0.14 + uAudio * 0.18) * amp
      + sin(s * 3.1 + uPhase) * 0.25;
    cy += sin(x * 3.5 + t * 2.0) * 0.12 * uVel;
    cy += sin(x * 6.0 - t * 5.0 + uPhase) * 0.08 * uAudio;

    // pull toward the cursor
    float mx = uMouse.x * (span * 0.5);
    float pull = exp(-pow((x - mx) * 1.1, 2.0));
    cy += (uMouse.y * 1.1 - cy) * pull * 0.35;

    float cz = sin(x * 0.8 + t * 0.7) * 0.35;

    // twist the ribbon along its length
    float twist = x * 0.9 + t * 0.8 + uPhase + pull * 1.2 + uVel * 0.6;
    float w = uWidth * mix(1.0, 0.28, uTheme) * (1.0 + uAudio * 0.9);
    float across = (uv.y - 0.5) * w;
    vec3 pos = vec3(x, cy + across * cos(twist), cz + across * sin(twist));

    vFacing = cos(twist);
    vTwist = twist;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform float uTheme;
  uniform float uTime;
  uniform vec3  uDreamA;
  uniform vec3  uDreamB;
  uniform vec3  uDreamC;
  uniform vec3  uNeonA;
  uniform vec3  uNeonB;
  uniform float uAlpha;
  uniform float uAudio;
  uniform float uPresence;  // gentle extra visibility (v2 hum mode)
  uniform float uAlt;       // 0 = normal palette, 1 = Monsoon teal/silver
  varying vec2  vUv;
  varying float vFacing;
  varying float vTwist;

  void main() {
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);

    // Dream: iridescent chiffon with soft sheen and fine weave lines
    float sheen = pow(abs(vFacing), 3.0);
    float irid = 0.5 + 0.5 * sin(vTwist * 1.7 + vUv.x * 6.0 + uTime * 0.2);
    vec3 dream = mix(uDreamA, uDreamB, irid);
    dream = mix(dream, uDreamC, smoothstep(0.55, 1.0, vUv.y) * 0.45);
    dream += sheen * 0.22;
    float weave = 0.94 + 0.06 * sin(vUv.y * 180.0);
    dream *= weave;
    float side = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
    float dreamA = side * (0.30 + 0.35 * abs(vFacing) + uAudio * 0.25 + uPresence * 0.18) * uAlpha;

    // Neon: bright core with a soft glow falloff
    float d = abs(vUv.y - 0.5) * 2.0;
    float core = smoothstep(0.16, 0.0, d);
    float glow = exp(-d * 4.2) * 0.75;
    vec3 neonCol = mix(uNeonA, uNeonB, 0.5 + 0.5 * sin(vUv.x * 5.0 + uTime * 0.6));
    vec3 altCol = mix(vec3(0.25, 0.76, 0.79), vec3(0.78, 0.86, 0.9), 0.5 + 0.5 * sin(vUv.x * 4.0 + uTime * 0.5));
    neonCol = mix(neonCol, altCol, uAlt);
    vec3 neon = (neonCol * glow + mix(vec3(1.0, 0.92, 1.0), vec3(0.9, 1.0, 1.0), uAlt) * core) * (1.0 + uAudio * 1.4 + uPresence * 0.35);
    float neonA = clamp(glow + core, 0.0, 1.0);

    vec3 col = mix(dream, neon, uTheme);
    float a = mix(dreamA, neonA, uTheme) * edge;
    gl_FragColor = vec4(col, a);
  }
`;

const STRANDS = [
  { phase: 0.0, amp: 1.0, width: 0.95, y: 0.15, alpha: 1.0, dream: ['#C9A8F0', '#F7BFD3', '#FFFFFF'], neon: ['#FF3EA5', '#B266FF'] },
  { phase: 2.1, amp: 0.8, width: 0.7, y: -0.25, alpha: 0.8, dream: ['#B48BE6', '#FFD9C7', '#F3E8FF'], neon: ['#B266FF', '#5EC8FF'] },
  { phase: 4.3, amp: 1.2, width: 0.55, y: 0.45, alpha: 0.65, dream: ['#E8B4DA', '#CDB7F5', '#FFFFFF'], neon: ['#FFC65C', '#FF3EA5'] },
];

export function createRibbon(canvas, { reduced = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const isMobile = matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 5.2);

  const segs = isMobile ? 160 : 320;
  const meshes = STRANDS.map((s) => {
    const geo = new PlaneGeometry(1, 1, segs, 1);
    const mat = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: NormalBlending,
      uniforms: {
        uTime: { value: 0 }, uTheme: { value: 0 }, uVel: { value: 0 }, uScroll: { value: 0 },
        uMouse: { value: new Vector2(0, 0) }, uAspect: { value: 1 },
        uPhase: { value: s.phase }, uAmp: { value: s.amp }, uWidth: { value: s.width }, uY: { value: s.y },
        uAlpha: { value: s.alpha }, uAudio: { value: 0 }, uFocus: { value: 0 }, uPresence: { value: 0 }, uAlt: { value: 0 },
        uDreamA: { value: new Color(s.dream[0]) }, uDreamB: { value: new Color(s.dream[1]) }, uDreamC: { value: new Color(s.dream[2]) },
        uNeonA: { value: new Color(s.neon[0]) }, uNeonB: { value: new Color(s.neon[1]) },
      },
    });
    const m = new Mesh(geo, mat);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  const state = { theme: 0, targetTheme: 0, vel: 0, scroll: 0, mouse: new Vector2(), mouseT: new Vector2(), running: true, audio: 0, audioT: 0, focus: 0, focusT: 0, presence: 0, presenceT: 0, alt: 0, altT: 0 };

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    meshes.forEach((m) => { m.material.uniforms.uAspect.value = w / h; });
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', (e) => {
    state.mouseT.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
  }, { passive: true });

  let last = performance.now();
  let t = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!reduced) t += dt;
    state.theme += (state.targetTheme - state.theme) * Math.min(dt * 3.2, 1);
    state.mouse.lerp(state.mouseT, Math.min(dt * 2.5, 1));
    state.vel *= 0.92;
    state.audio += (state.audioT - state.audio) * Math.min(dt * (state.audioT > state.audio ? 18 : 6), 1);
    state.focus += (state.focusT - state.focus) * Math.min(dt * 2.5, 1);
    state.presence += (state.presenceT - state.presence) * Math.min(dt * 2, 1);
    state.alt += (state.altT - state.alt) * Math.min(dt * 2.5, 1);

    meshes.forEach((m) => {
      const u = m.material.uniforms;
      u.uTime.value = t;
      u.uTheme.value = state.theme;
      u.uVel.value = state.vel;
      u.uScroll.value = state.scroll;
      u.uMouse.value.copy(state.mouse);
      u.uAudio.value = state.audio;
      u.uFocus.value = state.focus;
      u.uPresence.value = state.presence;
      u.uAlt.value = state.alt;
      const blend = state.theme > 0.5 ? AdditiveBlending : NormalBlending;
      if (m.material.blending !== blend) { m.material.blending = blend; m.material.needsUpdate = true; }
    });
    renderer.render(scene, camera);
    if (state.running && !reduced) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  document.addEventListener('visibilitychange', () => {
    const wasRunning = state.running;
    state.running = !document.hidden;
    if (state.running && !wasRunning && !reduced) { last = performance.now(); requestAnimationFrame(frame); }
  });

  return {
    setTheme(name, instant = false) {
      state.targetTheme = name === 'neon' ? 1 : 0;
      if (instant) state.theme = state.targetTheme;
      if (reduced) requestAnimationFrame(frame);
    },
    setAudio(level) { state.audioT = level; },
    setPresence(v) { state.presenceT = v; },
    setAlt(on) { state.altT = on ? 1 : 0; },
    setFocus(on) { state.focusT = on ? 1 : 0; },
    setPointer(x, y) { state.mouseT.set(x, y); },
    setScroll(progress, velocity) {
      state.scroll = progress;
      state.vel = Math.max(state.vel, Math.min(Math.abs(velocity) / 2500, 1.4));
      if (reduced) requestAnimationFrame(frame);
    },
  };
}
