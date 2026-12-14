// Liquid photos for the drag gallery. One WebGL canvas sits behind the gallery cards and
// draws each photo exactly where its card is; the cursor sends ripples through the image.
// Dream: soft water ripple. Neon: ripple plus a red/blue colour split.
import {
  WebGLRenderer, Scene, OrthographicCamera, PlaneGeometry, ShaderMaterial, Mesh,
  TextureLoader, Vector2, Vector4, NoColorSpace, LinearFilter,
} from 'three';

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const fragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2  uSize;      // plane size in px
  uniform vec2  uImg;       // texture size in px
  uniform vec2  uMouse;     // cursor in plane uv
  uniform float uHover;
  uniform float uTime;
  uniform float uVel;
  uniform float uTheme;
  uniform float uParallax;
  uniform vec4  uRadius;    // top-left, top-right, bottom-right, bottom-left (px)
  varying vec2  vUv;

  float roundedBox(vec2 p, vec2 b, vec4 r) {
    r.xy = (p.x > 0.0) ? r.yz : r.xw;     // pick corner radius by quadrant (y-up)
    r.x  = (p.y > 0.0) ? r.x : r.y;
    vec2 q = abs(p) - b + r.x;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
  }

  vec2 cover(vec2 uv) {
    float pa = uSize.x / uSize.y, ia = uImg.x / uImg.y;
    vec2 s = pa > ia ? vec2(1.0, ia / pa) : vec2(pa / ia, 1.0);
    return (uv - 0.5) * s * 0.86 + 0.5 + vec2(uParallax * 0.07, 0.0);
  }

  void main() {
    vec2 uv = vUv;
    vec2 px = (uv - 0.5) * uSize;

    // ripple rings spreading out from the cursor
    vec2 d = (uv - uMouse) * vec2(uSize.x / uSize.y, 1.0);
    float dist = length(d);
    float ring = sin(dist * 28.0 - uTime * 6.0) * exp(-dist * 4.5);
    vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
    vec2 offset = dir * ring * 0.022 * uHover;

    // dragging bends the photo like fabric
    offset.x += sin(uv.y * 3.14159) * uVel * 0.03;

    vec2 tuv = cover(uv + offset);
    float split = (length(offset) * 1.6 + abs(uVel) * 0.012) * uTheme;
    vec3 col;
    col.r = texture2D(uTex, tuv + vec2(split, 0.0)).r;
    col.g = texture2D(uTex, tuv).g;
    col.b = texture2D(uTex, tuv - vec2(split, 0.0)).b;

    // a little light catches the ripple crests
    col += ring * uHover * mix(0.05, 0.12, uTheme) * mix(vec3(1.0), vec3(1.0, 0.4, 0.8), uTheme);

    float sd = roundedBox(vec2(px.x, px.y), uSize * 0.5, uRadius);
    float alpha = 1.0 - smoothstep(-1.0, 0.5, sd);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createLiquid(strip, items, { reduced = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gallery__liquid';
  canvas.setAttribute('aria-hidden', 'true');
  strip.prepend(canvas);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, -10, 10);
  const loader = new TextureLoader();
  const geo = new PlaneGeometry(1, 1, 1, 1);

  let enabled = true;
  const planes = items.map((it) => {
    const img = it.querySelector('img');
    const mat = new ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true,
      uniforms: {
        uTex: { value: null }, uSize: { value: new Vector2(1, 1) }, uImg: { value: new Vector2(1, 1) },
        uMouse: { value: new Vector2(-2, -2) }, uHover: { value: 0 }, uTime: { value: 0 },
        uVel: { value: 0 }, uTheme: { value: 0 }, uParallax: { value: 0 }, uRadius: { value: new Vector4() },
      },
    });
    loader.load(img.currentSrc || img.src, (tex) => {
      // keep the photo's own colours: the shader writes them straight to the screen
      tex.colorSpace = NoColorSpace;
      tex.minFilter = LinearFilter;
      mat.uniforms.uTex.value = tex;
      mat.uniforms.uImg.value.set(tex.image.width, tex.image.height);
      // only hand the card over to the liquid layer while that layer is switched on
      if (enabled) it.classList.add('is-liquid');
    });
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { it, box: it.querySelector('.g-item__img'), mesh, mat, hover: 0, mouse: new Vector2(-2, -2) };
  });

  let W = 0, H = 0, theme = 0, themeT = 0;
  const pointer = { x: -9999, y: -9999, inside: false };

  function size() {
    W = strip.clientWidth; H = strip.clientHeight;
    renderer.setSize(W, H, false);
    camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H;
    camera.updateProjectionMatrix();
  }
  size();
  window.addEventListener('resize', size);

  strip.addEventListener('pointermove', (e) => {
    const r = strip.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.inside = true;
  });
  strip.addEventListener('pointerleave', () => { pointer.inside = false; });

  // radii in px, read from the live CSS so arches and sharp corners match each theme
  function radii(box) {
    const cs = getComputedStyle(box);
    const p = (v) => Math.min(parseFloat(v) || 0, box.offsetWidth / 2);
    return [p(cs.borderTopLeftRadius), p(cs.borderTopRightRadius), p(cs.borderBottomRightRadius), p(cs.borderBottomLeftRadius)];
  }
  let radiiCache = [];
  function refreshRadii() { radiiCache = planes.map((p) => radii(p.box)); }
  refreshRadii();

  return {
    // state: per item {x, y, rot (deg), scale}, plus figure/box geometry
    render(states, dt, vel) {
      if (!enabled) return;
      theme += (themeT - theme) * Math.min(dt * 4, 1);
      const time = performance.now() / 1000;
      planes.forEach((p, i) => {
        const s = states[i];
        if (!s) return;
        const boxW = p.box.offsetWidth * s.scale, boxH = p.box.offsetHeight * s.scale;
        const figH = p.it.offsetHeight;
        const off = (p.box.offsetHeight / 2 - figH / 2) * s.scale;
        const a = (s.rot * Math.PI) / 180;
        const cx = s.x + p.it.offsetWidth / 2 - Math.sin(a) * off;
        const cy = H / 2 + s.y + Math.cos(a) * off;
        p.mesh.position.set(cx, -cy, 0);
        p.mesh.rotation.z = -a;
        p.mesh.scale.set(boxW, boxH, 1);
        p.mesh.visible = cx > -boxW && cx < W + boxW;

        // cursor into this plane's uv space
        const dx = pointer.x - cx, dy = pointer.y - cy;
        const lx = dx * Math.cos(-a) - dy * Math.sin(-a);
        const ly = dx * Math.sin(-a) + dy * Math.cos(-a);
        const u = lx / boxW + 0.5, v = 0.5 - ly / boxH;
        const over = pointer.inside && u > -0.1 && u < 1.1 && v > -0.1 && v < 1.1;
        p.hover += ((over ? 1 : 0) - p.hover) * Math.min(dt * (over ? 5 : 2.5), 1);
        if (over) p.mouse.lerp(new Vector2(u, v), Math.min(dt * 10, 1));

        const un = p.mat.uniforms;
        un.uSize.value.set(boxW, boxH);
        un.uMouse.value.copy(p.mouse);
        un.uHover.value = reduced ? 0 : p.hover;
        un.uTime.value = time;
        un.uVel.value = reduced ? 0 : Math.max(-1, Math.min(1, vel / 25));
        un.uTheme.value = theme;
        un.uParallax.value = s.parallax;
        const r = radiiCache[i] || [0, 0, 0, 0];
        un.uRadius.value.set(r[0] * s.scale, r[1] * s.scale, r[2] * s.scale, r[3] * s.scale);
      });
      renderer.render(scene, camera);
    },
    setTheme(name) { themeT = name === 'neon' ? 1 : 0; requestAnimationFrame(refreshRadii); setTimeout(refreshRadii, 900); },
    setEnabled(on) {
      enabled = on;
      canvas.style.display = on ? '' : 'none';
      planes.forEach((p) => p.it.classList.toggle('is-liquid', on && !!p.mat.uniforms.uTex.value));
    },
    resize: size,
  };
}
