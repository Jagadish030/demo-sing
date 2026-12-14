import 'lenis/dist/lenis.css';
import './style.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createSequence, createRain } from './monsoon.js';
import { createTilt } from './tilt.js';
import { setupRing } from './v2/ring.js';
import { createParticleName } from './v2/particles.js';

gsap.registerPlugin(ScrollTrigger);
// phones: the address bar showing/hiding must not re-measure pinned sections mid-scroll
ScrollTrigger.config({ ignoreMobileResize: true });

/* ===================== EDITABLE CONTENT ===================== */
// Reels shown in the horizontal strip. Files live in public/media/video.
const REELS = [
  { src: '/media/video/reel-1.mp4', poster: '/media/video/reel-1.webp', title: 'Singing in the drizzle' },
  { src: '/media/video/reel-2.mp4', poster: '/media/video/reel-2.webp', title: 'Dancing in the rain' },
  { src: '/media/video/reel-3.mp4', poster: '/media/video/reel-3.webp', title: 'Never skip the low quality video', wide: true, focus: '50% 40%' },
  { src: '/media/video/reel-4.mp4', poster: '/media/video/reel-4.webp', title: 'Oh My Sweety', wide: true, focus: '55% 50%' },
  { src: '/media/video/reel-5.mp4', poster: '/media/video/reel-5.webp', title: 'But in Telugu', wide: true, focus: '60% 50%' },
];

// Photos for the drag gallery
const GALLERY = [
  { img: 'monsoon-umbrella', caption: 'Monsoon days', alt: 'Sreeja under a black umbrella in the rain, wearing yellow' },
  { img: 'dupatta-twirl', caption: 'Purple days', alt: 'Sreeja holding out her purple dupatta' },
  { img: 'waterfall', caption: 'Waterfall trail', alt: 'Sreeja smiling in front of green hills and a waterfall' },
  { img: 'pink-green', caption: 'Festive best', alt: 'Sreeja in a pink kurta with a green dupatta' },
  { img: 'city-heritage', caption: 'City walks', alt: 'Sreeja in a striped top in front of a heritage hotel' },
  { img: 'portrait-smile', caption: 'Hello there', alt: 'Portrait of Sreeja smiling against a grey wall' },
  { img: 'wall-lean', caption: 'Between takes', alt: 'Sreeja leaning on a stone wall in purple' },
];
/* ============================================================ */

const root = document.documentElement;
// works both locally (/) and on GitHub Pages (/demo-sing/)
const asset = (p) => import.meta.env.BASE_URL + p.replace(/^\//, '');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMobile = matchMedia('(max-width: 860px)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const cssVar = (name) => parseFloat(getComputedStyle(root).getPropertyValue(name));
// v2.html sets data-variant="v2": same site plus the new features. index.html is untouched by them.
const V2 = root.dataset.variant === 'v2';

/* ---------- helpers ---------- */
function splitChars(el, { mask = false } = {}) {
  const text = el.textContent;
  el.textContent = '';
  el.setAttribute('aria-hidden', 'true');
  return [...text].map((ch) => {
    const c = document.createElement('span');
    c.className = 'char';
    c.textContent = ch === ' ' ? ' ' : ch;
    if (mask) {
      const m = document.createElement('span');
      m.className = 'char-mask';
      m.appendChild(c);
      el.appendChild(m);
    } else el.appendChild(c);
    return c;
  });
}
function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  return words.map((w, i) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = w;
    el.appendChild(s);
    if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    return s;
  });
}
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/* ---------- ribbon (WebGL, loaded after the intro starts so the first paint stays fast) ---------- */
let ribbon = null;
function loadRibbon() {
  import('./ribbon.js').then(({ createRibbon }) => {
    try {
      ribbon = createRibbon($('.ribbon'), { reduced });
      ribbon.setTheme(root.dataset.theme, true);
      ribbon.setAlt(root.dataset.mood === 'monsoon');
      requestAnimationFrame(() => $('.ribbon').classList.add('is-ready'));
    } catch (e) { $('.ribbon').remove(); }
  }).catch(() => $('.ribbon').remove());
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
let scrollVel = 0;
function onScroll(y, limit, vel) {
  scrollVel = vel;
  ribbon?.setScroll(limit ? y / limit : 0, vel * 60);
  updateNav(y);
}
if (lenis) lenis.on('scroll', (l) => onScroll(l.scroll, l.limit, l.velocity));
else window.addEventListener('scroll', () => onScroll(scrollY, document.documentElement.scrollHeight - innerHeight, 0), { passive: true });

$$('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else if (target === 0) window.scrollTo(0, 0);
    else target.scrollIntoView();
  });
});

/* ---------- nav ---------- */
const nav = $('.nav');
let lastY = 0;
function updateNav(y) {
  nav.classList.toggle('is-scrolled', y > 40);
  if (y > lastY + 4 && y > 500) nav.classList.add('is-hidden');
  else if (y < lastY - 4) nav.classList.remove('is-hidden');
  lastY = y;
}

/* ---------- theme switch ---------- */
const toggle = $('.theme-toggle');
const themeMeta = $('meta[name="theme-color"]');
function syncToggleLabel() {
  const t = root.dataset.theme;
  const monsoon = root.dataset.mood === 'monsoon';
  toggle.setAttribute('aria-label', monsoon ? 'Leave the Monsoon theme' : t === 'neon' ? 'Switch to dream theme' : 'Switch to neon theme');
  themeMeta.setAttribute('content', monsoon ? '#0B1B20' : t === 'neon' ? '#0E0716' : '#F3EEF8');
}
syncToggleLabel();

function applyTheme(next, mood = null) {
  root.dataset.theme = next;
  localStorage.setItem('vws-theme', next);
  if (mood) { root.dataset.mood = mood; localStorage.setItem('vws-mood', mood); }
  else { delete root.dataset.mood; localStorage.removeItem('vws-mood'); }
  syncToggleLabel();
  ribbon?.setTheme(next);
  ribbon?.setAlt(mood === 'monsoon');
  rain?.setTheme(next);
  liquid?.setTheme(next);
  fitFooterName();
  readKineticVars();
  particleName?.resample();
  document.dispatchEvent(new CustomEvent('vws:theme', { detail: { theme: next, mood } }));
}
// whole-page circular reveal from (x, y)
function switchTheme(next, x, y, mood = null) {
  if (!document.startViewTransition || reduced) {
    applyTheme(next, mood);
    ScrollTrigger.refresh();
    return;
  }
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('is-switching');
  const vt = document.startViewTransition(() => applyTheme(next, mood));
  vt.ready.catch(() => {});
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 1000, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
    );
  });
  vt.finished.catch(() => {}).finally(() => {
    root.classList.remove('is-switching');
    ScrollTrigger.refresh();
  });
}
toggle.addEventListener('click', (e) => {
  // from the hidden Monsoon theme the toggle always returns to Dream
  const next = root.dataset.mood ? 'dream' : root.dataset.theme === 'neon' ? 'dream' : 'neon';
  const r = toggle.getBoundingClientRect();
  switchTheme(next, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
});

/* ---------- hero: kinetic name ---------- */
const heroLines = $$('.hero__line');
const heroChars = heroLines.flatMap((l) => splitChars(l, { mask: true }));
const kin = { baseW: 0, baseD: 0, peakW: 0, peakD: 0, hold: false };
function readKineticVars() {
  kin.baseW = cssVar('--d-wght'); kin.baseD = cssVar('--d-wdth');
  kin.peakW = cssVar('--d-peak-wght'); kin.peakD = cssVar('--d-peak-wdth');
  heroChars.forEach((c) => { c._w = kin.baseW; c._d = kin.baseD; });
}
readKineticVars();

const pointer = { x: -9999, y: -9999, active: false };
window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; }, { passive: true });
document.addEventListener('pointerleave', () => { pointer.active = false; });

const hero = $('.hero');
let heroVisible = true;
new IntersectionObserver(([en]) => { heroVisible = en.isIntersecting; }).observe(hero);

if (!reduced) {
  let tt = 0;
  gsap.ticker.add((time, dt) => {
    if (!heroVisible || kin.hold) return;
    tt += dt / 1000;
    let px = pointer.x, py = pointer.y;
    // touch screens: a slow wandering "virtual finger" keeps the letters breathing
    if (!finePointer || !pointer.active) {
      const r = $('.hero__title').getBoundingClientRect();
      px = r.left + r.width * (0.5 + 0.45 * Math.sin(tt * 0.6));
      py = r.top + r.height * (0.5 + 0.4 * Math.sin(tt * 0.9 + 1));
    }
    const radius = Math.max(innerWidth * 0.22, 180);
    for (const c of heroChars) {
      const b = c.getBoundingClientRect();
      const dx = px - (b.left + b.width / 2), dy = py - (b.top + b.height / 2);
      const f = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
      const e = f * f * (3 - 2 * f);
      const tw = kin.baseW + (kin.peakW - kin.baseW) * e;
      const td = kin.baseD + (kin.peakD - kin.baseD) * e;
      c._w += (tw - c._w) * 0.14;
      c._d += (td - c._d) * 0.14;
      c.style.fontVariationSettings = `'wght' ${c._w.toFixed(1)}, 'wdth' ${c._d.toFixed(1)}`;
    }
  });
}

// hero frame tilts toward the cursor
const frame = $('.hero__frame');
if (!reduced && finePointer) {
  const rx = gsap.quickTo(frame, 'rotationX', { duration: 0.8, ease: 'power3' });
  const ry = gsap.quickTo(frame, 'rotationY', { duration: 0.8, ease: 'power3' });
  window.addEventListener('pointermove', (e) => {
    if (!heroVisible) return;
    ry(((e.clientX / innerWidth) - 0.5) * 18);
    rx(-((e.clientY / innerHeight) - 0.5) * 14);
  }, { passive: true });
}

/* ---------- v2: hero name made of particles ---------- */
const particleName = V2 && !reduced
  ? createParticleName({
    hero, title: $('.hero__title'), lines: heroLines, cssVar, mobile: isMobile,
    // pause the breathing letters while particles stand in for them, so both shapes match exactly
    hold(on, { reset = false } = {}) {
      kin.hold = on;
      if (on && reset) heroChars.forEach((c) => {
        c._w = kin.baseW; c._d = kin.baseD;
        c.style.fontVariationSettings = `'wght' ${kin.baseW}, 'wdth' ${kin.baseD}`;
      });
    },
  })
  : null;
if (particleName) $('.hero__title').classList.add('is-particle-hidden');

/* ---------- preloader + intro ---------- */
document.body.classList.add('is-loading');
lenis?.stop();
const loader = $('.loader');
const ready = Promise.race([
  Promise.all([document.fonts.ready, new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r)))]),
  new Promise((r) => setTimeout(r, 3500)),
]);

const loadTl = gsap.timeline();
loadTl.to('.loader__buti', { rotation: 360, duration: 2.4, ease: 'none', repeat: -1 }, 0)
  .fromTo('.loader__bar span', { scaleX: 0 }, { scaleX: 0.85, duration: 1.6, ease: 'power2.out' }, 0);

ready.then(() => {
  loadRibbon();
  const tl = gsap.timeline({
    onComplete: () => {
      loader.classList.add('is-done');
      document.body.classList.remove('is-loading');
      lenis?.start();
      loadTl.kill();
      $('.hero__title').classList.add('is-in');
    },
  });
  if (reduced) {
    tl.to(loader, { autoAlpha: 0, duration: 0.3 });
    return;
  }
  tl.to('.loader__bar span', { scaleX: 1, duration: 0.35, ease: 'power2.inOut' })
    .to('.loader__inner', { yPercent: -40, autoAlpha: 0, duration: 0.6, ease: 'power3.in' }, '+=.05')
    .to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, '-=.15')
    .fromTo('.loader__curve path', { attr: { d: 'M0,0 L1000,0 L1000,0 Q500,0 0,0 Z' } },
      { attr: { d: 'M0,0 L1000,0 L1000,0 Q500,120 0,0 Z' }, duration: 0.55, ease: 'power2.in' }, '<')
    .to('.loader__curve path', { attr: { d: 'M0,0 L1000,0 L1000,0 Q500,0 0,0 Z' }, duration: 0.55, ease: 'power2.out' }, '>')
    .add(particleName
      ? gsap.timeline().call(() => { particleName.reveal(); })
      : gsap.from(heroChars, { yPercent: 115, rotation: 10, duration: 1.2, ease: 'expo.out', stagger: 0.035 }), '-=.75')
    .from('.hero__frame-inner', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.3, ease: 'expo.inOut' }, '<.1')
    .from('.hero__video', { scale: 1.5, duration: 1.8, ease: 'expo.out' }, '<.3')
    .from('.hero__tag', { scale: 0, rotation: -30, duration: 0.9, ease: 'back.out(2)' }, '<.6')
    .from(['.hero__intro', '.hero__ctas > *'], { y: 30, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, '<-.2')
    .from('.nav > *', { y: -20, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06 }, '<');
});

/* ---------- split text for scroll scenes ---------- */
splitWords($('.about__statement'));
splitChars($('.footer__name'));

/* the footer name always fills the width exactly, whatever the theme's letter widths are */
const footerName = $('.footer__name');
function fitFooterName() {
  footerName.style.fontSize = '';
  const avail = footerName.clientWidth;
  footerName.style.display = 'inline-block';
  const natural = footerName.getBoundingClientRect().width;
  footerName.style.display = '';
  if (!natural) return;
  const current = parseFloat(getComputedStyle(footerName).fontSize);
  footerName.style.fontSize = `${Math.min(current * (avail / natural) * 0.97, 272)}px`; // small margin for italic overhang
}
fitFooterName();
document.fonts.ready.then(fitFooterName);
addEventListener('resize', fitFooterName);

/* ---------- scroll-driven scenes ---------- */
const mm = gsap.matchMedia();

mm.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 861px)' }, (ctx) => {
  const { motion, desktop } = ctx.conditions;
  if (!motion) {
    $$('.about__statement .word').forEach((w) => (w.style.opacity = 1));
    return;
  }

  // Hero: the name pulls apart as you scroll away
  gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
    .to(heroLines[0], { xPercent: -18, ease: 'none' }, 0)
    .to(heroLines[1], { xPercent: 10, ease: 'none' }, 0)
    .to(heroLines[2], { xPercent: 14, ease: 'none' }, 0)
    .to('.hero__frame-inner', { yPercent: -18, rotation: desktop ? -5 : 0, scale: 0.92, ease: 'none' }, 0)
    .to('.hero__video', { scale: 1.35, ease: 'none' }, 0)
    .to('.hero__foot', { yPercent: -40, autoAlpha: 0, ease: 'none' }, 0);

  // About: words light up, photos peel off the deck
  const words = $$('.about__statement .word');
  const cards = $$('.deck-card').reverse(); // top card first
  cards.forEach((c, i) => gsap.set(c, { rotation: (i % 2 ? 1 : -1) * (3 + i * 2.5), zIndex: 10 + cards.length - i }));

  const aboutTl = gsap.timeline({
    scrollTrigger: {
      // pinned on every screen size: the section holds still until every photo has peeled off and the text is lit
      trigger: '.about', start: 'top top', end: desktop ? '+=170%' : '+=220%',
      scrub: 0.8, pin: '.about__pin', anticipatePin: 1,
    },
  });
  aboutTl.to(words, { opacity: 1, stagger: 0.1, ease: 'none', duration: 0.4 }, 0);
  cards.slice(0, -1).forEach((c, i) => {
    aboutTl.to(c, {
      xPercent: 70 + i * 12, yPercent: -150, rotation: 24 + (i % 2 ? 10 : -6),
      ease: 'power2.in', duration: 1,
    }, 0.4 + i * 1.1)
      .to(c, { autoAlpha: 0, duration: 0.3, ease: 'none' }, 0.4 + i * 1.1 + 0.7);
  });
  aboutTl.from('.about__facts li', { x: -30, autoAlpha: 0, stagger: 0.3, duration: 0.6 }, 1.2);

  // Footer: letters rise as the page ends
  const fChars = $$('.footer__name .char');
  gsap.from(fChars, {
    yPercent: 100, rotation: 6, ease: 'none', stagger: 0.04,
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: 0.6, refreshPriority: -1 },
  });

  // Big headings drift sideways with scroll
  $$('.gallery__title, .contact__title').forEach((el) => {
    gsap.fromTo(el, { x: () => innerWidth * 0.08 }, {
      x: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 40%', scrub: true, refreshPriority: -1 },
    });
  });
});

/* ---------- marquee driven by scroll velocity ---------- */
$$('.marquee__row').forEach((row) => {
  const track = row.querySelector('.marquee__track');
  for (let i = 0; i < 2; i++) row.appendChild(track.cloneNode(true));
  const dir = Number(row.dataset.dir);
  let x = 0, boost = 1, sign = 1;
  if (reduced) return;
  gsap.ticker.add((t, dt) => {
    const w = track.offsetWidth;
    if (!w) return;
    if (Math.abs(scrollVel) > 0.1) sign = Math.sign(scrollVel);
    boost += (1 + Math.min(Math.abs(scrollVel) * 0.35, 8) - boost) * 0.08;
    x -= dir * sign * boost * dt * 0.06;
    x = ((x % w) + w) % w - w;
    row.style.transform = `translate3d(${x}px,0,0) skewX(${(-scrollVel * 0.25 * dir).toFixed(2)}deg)`;
  });
});

/* ---------- reels ---------- */
const track = $('.reels__track');
const playIcon = '<svg viewBox="0 0 14 16" fill="currentColor"><path d="M0 0l14 8-14 8z"/></svg>';
REELS.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = r.wide ? 'reel reel--wide' : 'reel';
  b.dataset.cursor = 'Play';
  b.dataset.index = i;
  b.setAttribute('aria-label', `Play reel: ${r.title}`);
  b.innerHTML = `
    <video src="${asset(r.src)}" poster="${asset(r.poster)}" muted loop playsinline preload="metadata"${r.focus ? ` style="object-position:${r.focus}"` : ''}></video>
    <span class="reel__play" aria-hidden="true">${playIcon}</span>
    <span class="reel__meta"><span class="reel__title">${r.title}</span><span class="reel__len"></span></span>`;
  const v = b.querySelector('video');
  v.addEventListener('loadedmetadata', () => { b.querySelector('.reel__len').textContent = fmtTime(v.duration); });
  v.addEventListener('error', () => { v.removeAttribute('src'); }, { once: true });
  track.appendChild(b);
});
const reelEls = $$('.reel');

// play previews only while visible
const vio = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    const v = en.target.querySelector('video');
    if (en.isIntersecting && !reduced) v.play().catch(() => {});
    else v.pause();
  });
}, { threshold: 0.55 });
if (!V2) reelEls.forEach((el) => vio.observe(el));
if (V2) setupRing({ section: $('.reels'), track, cards: reelEls, mm, lenis, finePointer });

if (!V2) mm.add('(prefers-reduced-motion: no-preference)', () => {
  const dist = () => Math.max(track.scrollWidth - innerWidth, 0);
  const skew = gsap.quickTo(reelEls, 'skewX', { duration: 0.5, ease: 'power3' });
  const rot = gsap.quickTo(reelEls, 'rotationY', { duration: 0.6, ease: 'power3' });
  gsap.to(track, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: '.reels', start: 'top top', end: () => `+=${dist() + innerHeight * 0.3}`,
      pin: true, scrub: 0.9, invalidateOnRefresh: true,
      onUpdate: (self) => {
        const v = gsap.utils.clamp(-12, 12, self.getVelocity() / -250);
        skew(v); rot(v * 0.8);
        gsap.set('.reels__progress span', { scaleX: self.progress });
      },
      onScrubComplete: () => { skew(0); rot(0); },
    },
  });
  // cards bob slightly out of line so the strip feels alive
  reelEls.forEach((el, i) => gsap.set(el, { y: i % 2 ? '4%' : '-4%' }));
});

/* ---------- monsoon: scroll plays the spin, rain thickens ---------- */
const monsoonEl = $('.monsoon');
const loadBar = $('.monsoon__load');
const seq = createSequence($('.monsoon__frames'), {
  mobile: isMobile,
  onProgress: (p) => {
    loadBar.firstElementChild.style.transform = `scaleX(${p})`;
    if (p >= 1) loadBar.classList.add('is-done');
  },
});
const rain = createRain($('.monsoon__rain'), { mobile: isMobile, reduced });
rain.setTheme(root.dataset.theme);
new IntersectionObserver(([en], obs) => { if (en.isIntersecting) { seq.load(); obs.disconnect(); } }, { rootMargin: '150% 0px' }).observe(monsoonEl);
new IntersectionObserver(([en]) => (en.isIntersecting ? rain.start() : rain.stop())).observe(monsoonEl);
const lineA = splitWords($('.monsoon__line--a'));
const lineB = splitWords($('.monsoon__line--b'));
addEventListener('pointermove', (e) => rain.setWind(((e.clientX / innerWidth) - 0.5) * 0.3), { passive: true });

if (reduced) seq.set(0.45);
mm.add({ motion: '(prefers-reduced-motion: no-preference)', desktop: '(min-width: 861px)' }, (ctx) => {
  const { motion, desktop } = ctx.conditions;
  if (!motion) return;
  // rain: builds in, holds, then eases off as the scene leaves
  const rainAt = (p) => (p < 0.2 ? p / 0.2 : p > 0.85 ? 1 - ((p - 0.85) / 0.15) * 0.7 : 1);
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: monsoonEl, start: 'top top', end: '+=260%', pin: true, scrub: 0.6,
      onUpdate: (self) => { seq.set(self.progress); rain.setIntensity(rainAt(self.progress)); },
      onLeaveBack: () => rain.setIntensity(0),
    },
  });
  if (desktop) tl.fromTo('.monsoon__stage', { scale: 0.62, rotation: -4 }, { scale: 1, rotation: 0, duration: 0.25, ease: 'power2.out' }, 0);
  else tl.fromTo('.monsoon__stage', { clipPath: 'inset(10% 8% 10% 8% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.22, ease: 'power2.out' }, 0);
  tl.fromTo(lineA, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, stagger: 0.04, duration: 0.12, ease: 'power3.out' }, 0.14)
    .fromTo(lineB, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, stagger: 0.04, duration: 0.12, ease: 'power3.out' }, 0.42)
    .to(['.monsoon__line--a', '.monsoon__line--b'], { yPercent: -30, autoAlpha: 0, duration: 0.12, ease: 'power2.in' }, 0.86)
    .to('.monsoon__stage', { scale: desktop ? 0.9 : 1, duration: 0.14 }, 0.86);
});

/* ---------- liquid photos (loaded when the gallery is near), with an on/off switch ---------- */
let liquid = null;
const liquidToggle = $('[data-liquid-toggle]');
const savedLiquid = localStorage.getItem('vws-liquid');
let liquidOn = savedLiquid ? savedLiquid === 'on' : !reduced;
const syncLiquidUI = () => liquidToggle.setAttribute('aria-checked', String(liquidOn));
new IntersectionObserver(([en], obs) => {
  if (!en.isIntersecting) return;
  obs.disconnect();
  import('./liquid.js').then(({ createLiquid }) => {
    try {
      liquid = createLiquid(strip, gItems, { reduced });
      liquid.setTheme(root.dataset.theme);
      liquid.setEnabled(liquidOn);
      liquidToggle.hidden = false;
      syncLiquidUI();
      if (reduced) galRender();
    } catch (e) { /* no WebGL: plain photos stay */ }
  });
}, { rootMargin: '100% 0px' }).observe($('.gallery'));
liquidToggle.addEventListener('click', () => {
  liquidOn = !liquidOn;
  localStorage.setItem('vws-liquid', liquidOn ? 'on' : 'off');
  syncLiquidUI();
  liquid?.setEnabled(liquidOn);
  if (reduced) galRender();
});

/* ---------- phone tilt, with an on/off switch ---------- */
const tiltToggle = $('[data-tilt-toggle]');
if (!finePointer && !reduced) {
  const tRX = gsap.quickTo(frame, 'rotationX', { duration: 0.8, ease: 'power3' });
  const tRY = gsap.quickTo(frame, 'rotationY', { duration: 0.8, ease: 'power3' });
  const tTX = gsap.quickTo('.hero__title', 'x', { duration: 1, ease: 'power3' });
  const tilt = createTilt({
    onTilt: (x, y) => {
      tRY(x * 16); tRX(-y * 12); tTX(-x * 14);
      ribbon?.setPointer(x, -y);
      rain.setWind(x * 0.35);
    },
    onReset: () => { tRY(0); tRX(0); tTX(0); ribbon?.setPointer(0, 0); rain.setWind(0); },
  });
  if (tilt.supported) {
    const label = $('.hero__tilt-label', tiltToggle);
    const sync = () => {
      tiltToggle.setAttribute('aria-checked', String(tilt.on));
      label.textContent = 'Tilt effect';
    };
    tiltToggle.hidden = false;
    // Android: on unless the visitor turned it off. iPhone: off until tapped (it has to ask permission).
    if (!tilt.needsPermission && localStorage.getItem('vws-tilt') !== 'off') {
      // try now; if the browser wants a tap first, switch on at the first touch anywhere
      tilt.enable().then((ok) => {
        sync();
        if (ok) return;
        addEventListener('pointerdown', (e) => {
          if (tilt.on || e.target.closest('[data-tilt-toggle]') || localStorage.getItem('vws-tilt') === 'off') return;
          tilt.enable().then(sync);
        }, { once: true });
      });
    }
    tiltToggle.addEventListener('click', async () => {
      if (tilt.on) {
        tilt.disable();
        localStorage.setItem('vws-tilt', 'off');
        sync();
        return;
      }
      const ok = await tilt.enable();
      if (ok) { localStorage.setItem('vws-tilt', 'on'); sync(); }
      else label.textContent = 'Tilt needs motion access';
    });
    sync();
  }
}

/* ---------- lightbox ---------- */
const lb = $('.lightbox');
const lbMedia = $('.lightbox__media');
const lbVideo = $('video', lbMedia);
const lbCaption = $('.lightbox__caption');
let lbFrom = null;

function targetRect(ratio) {
  // wide clips are only 720px wide at source, so don't blow them up past ~960px
  const maxH = innerHeight * 0.84, maxW = Math.min(innerWidth * 0.9, ratio > 1 ? 960 : Infinity);
  let h = maxH, w = h * ratio;
  if (w > maxW) { w = maxW; h = w / ratio; }
  return { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h };
}
function openReel(card) {
  const r = REELS[card.dataset.index];
  const prev = card.querySelector('video');
  const ratio = prev.videoWidth ? prev.videoWidth / prev.videoHeight : 9 / 16;
  const from = card.getBoundingClientRect();
  lbFrom = card;
  lbVideo.src = asset(r.src);
  lbVideo.poster = asset(r.poster);
  lbVideo.currentTime = prev.currentTime || 0;
  lbCaption.textContent = r.title;
  lb.hidden = false;
  lenis?.stop();
  const to = targetRect(ratio);
  gsap.fromTo('.lightbox__bg', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 });
  gsap.fromTo(lbMedia,
    { left: from.left, top: from.top, width: from.width, height: from.height },
    { ...to, duration: reduced ? 0 : 0.9, ease: 'expo.inOut' });
  gsap.fromTo(['.lightbox__caption', '.lightbox__close'], { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, delay: 0.5, duration: 0.5, stagger: 0.08 });
  lbVideo.muted = false;
  lbVideo.play().catch(() => {});
  document.body.classList.add('is-playing');
  ribbon?.setFocus(true);
  startAudio();
  $('.lightbox__close').focus();
}

/* the ribbon listens to her voice while a reel plays full-screen */
let audioCtx = null, analyser = null, audioData = null, audioRaf = 0;
function startAudio() {
  if (reduced) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaElementSource(lbVideo);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      audioData = new Uint8Array(analyser.fftSize);
    }
    audioCtx.resume();
  } catch (e) { return; }
  cancelAnimationFrame(audioRaf);
  const tick = () => {
    analyser.getByteTimeDomainData(audioData);
    let sum = 0;
    for (let i = 0; i < audioData.length; i++) { const d = (audioData[i] - 128) / 128; sum += d * d; }
    ribbon?.setAudio(Math.min(Math.sqrt(sum / audioData.length) * 4.5, 1.2));
    audioRaf = requestAnimationFrame(tick);
  };
  tick();
}
function stopAudio() { cancelAnimationFrame(audioRaf); ribbon?.setAudio(0); }
function closeReel() {
  if (lb.hidden) return;
  const card = lbFrom;
  const to = card.getBoundingClientRect();
  lbVideo.pause();
  stopAudio();
  document.body.classList.remove('is-playing');
  ribbon?.setFocus(false);
  gsap.to(['.lightbox__caption', '.lightbox__close'], { autoAlpha: 0, duration: 0.2 });
  gsap.to('.lightbox__bg', { autoAlpha: 0, duration: 0.6, delay: 0.2 });
  gsap.to(lbMedia, {
    left: to.left, top: to.top, width: to.width, height: to.height,
    duration: reduced ? 0 : 0.8, ease: 'expo.inOut',
    onComplete: () => { lb.hidden = true; lbVideo.removeAttribute('src'); lbVideo.load(); lenis?.start(); card.focus(); },
  });
}
reelEls.forEach((el) => el.addEventListener('click', () => openReel(el)));
$('.lightbox__close').addEventListener('click', closeReel);
$('.lightbox__bg').addEventListener('click', closeReel);
addEventListener('keydown', (e) => {
  if (lb.hidden) return;
  if (e.key === 'Escape') closeReel();
  if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === lbVideo ? $('.lightbox__close') : lbVideo).focus(); }
});

/* ---------- drag gallery (infinite, with inertia) ---------- */
const strip = $('.gallery__strip');
strip.dataset.cursor = 'Drag';
GALLERY.forEach((g) => {
  const f = document.createElement('figure');
  f.className = 'g-item';
  f.innerHTML = `<div class="g-item__img"><img src="${asset(`/media/img/${g.img}-720.webp`)}" alt="${g.alt}" draggable="false" loading="lazy"></div>
    <figcaption><svg><use href="#buti"/></svg>${g.caption}</figcaption>`;
  strip.appendChild(f);
});
const gItems = $$('.g-item', strip);
const gImgs = gItems.map((i) => i.querySelector('img'));
const gal = { cur: 0, target: 0, drag: false, startX: 0, startT: 0, vx: 0, lastX: 0, visible: false, w: 0, gap: 0, full: 0, sw: 0 };
function galLayout() {
  gal.w = gItems[0].offsetWidth;
  gal.gap = Math.max(gal.w * 0.14, 24);
  gal.full = (gal.w + gal.gap) * gItems.length;
  gal.sw = strip.offsetWidth;
}
galLayout();
addEventListener('resize', galLayout);
new IntersectionObserver(([en]) => { gal.visible = en.isIntersecting; }).observe(strip);

strip.addEventListener('pointerdown', (e) => {
  gal.drag = true; gal.startX = e.clientX; gal.startT = gal.target; gal.lastX = e.clientX; gal.vx = 0;
  strip.setPointerCapture(e.pointerId);
});
strip.addEventListener('pointermove', (e) => {
  if (!gal.drag) return;
  gal.target = gal.startT + (e.clientX - gal.startX) * 1.3;
  gal.vx = e.clientX - gal.lastX; gal.lastX = e.clientX;
});
const endDrag = () => { if (!gal.drag) return; gal.drag = false; gal.target += gal.vx * 14; };
strip.addEventListener('pointerup', endDrag);
strip.addEventListener('pointercancel', endDrag);
strip.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); gal.target -= e.deltaX; }
}, { passive: false });
strip.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') gal.target -= gal.w + gal.gap;
  if (e.key === 'ArrowLeft') gal.target += gal.w + gal.gap;
});

const galStates = [];
function galRender(dt = 16) {
  if (!gal.visible && !reduced) return;
  if (!gal.drag && !reduced) gal.target -= (0.35 + scrollVel * 0.5) * (dt / 16);
  const prev = gal.cur;
  gal.cur += (gal.target - gal.cur) * 0.09;
  const v = gal.cur - prev;
  const wrap = gsap.utils.wrap(-gal.w - gal.gap, gal.full - gal.w - gal.gap);
  galStates.length = 0;
  gItems.forEach((it, i) => {
    const x = wrap(i * (gal.w + gal.gap) + gal.cur);
    const center = (x + gal.w / 2 - gal.sw / 2) / gal.sw; // -0.5..0.5 across the strip
    const y = Math.sin(center * Math.PI) * -30 + (i % 2 ? 20 : -20);
    const rot = center * 8 + gsap.utils.clamp(-10, 10, v * 0.6);
    const scale = 1 - Math.abs(center) * 0.12;
    it.style.transform = `translate3d(${x}px, calc(-50% + ${y}px), 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    gImgs[i].style.transform = `translate3d(${(-center * 14).toFixed(2)}%,0,0)`;
    galStates.push({ x, y, rot, scale, parallax: -center });
  });
  liquid?.render(galStates, dt / 1000, v);
}
if (reduced) { galRender(); addEventListener('resize', () => galRender()); strip.addEventListener('pointermove', () => galRender()); }
else gsap.ticker.add((t, dt) => galRender(dt));

/* ---------- follow rows: preview follows cursor ---------- */
const preview = $('.follow__preview');
const previewImg = $('img', preview);
if (finePointer && !reduced) {
  const px = gsap.quickTo(preview, 'x', { duration: 0.6, ease: 'power3' });
  const py = gsap.quickTo(preview, 'y', { duration: 0.6, ease: 'power3' });
  let lx = 0, shown = null;
  // show/hide always replace each other, so a quick in-and-out can't leave the photo stuck on
  const showPreview = (row) => {
    if (shown === row) return;
    shown = row;
    previewImg.src = asset(row.dataset.preview);
    gsap.to(preview, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)', overwrite: 'auto' });
  };
  const hidePreview = () => {
    if (!shown) return;
    shown = null;
    gsap.to(preview, { autoAlpha: 0, scale: 0.6, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  };
  addEventListener('pointermove', (e) => {
    px(e.clientX); py(e.clientY);
    gsap.to(preview, { rotation: gsap.utils.clamp(-15, 15, (e.clientX - lx) * 0.8), duration: 0.5, overwrite: 'auto' });
    lx = e.clientX;
    // safety net: whatever events were missed, the photo only shows over a row
    const row = e.target.closest?.('.follow__row');
    if (row) showPreview(row); else hidePreview();
  }, { passive: true });
  $$('.follow__row').forEach((row) => {
    row.addEventListener('pointerenter', () => showPreview(row));
    row.addEventListener('pointerleave', hidePreview);
  });
  addEventListener('scroll', () => { if (shown && !shown.matches(':hover')) hidePreview(); }, { passive: true });
  document.addEventListener('pointerleave', hidePreview);
}

/* ---------- copy buttons ---------- */
$$('.contact__copy').forEach((b) => {
  const label = b.textContent;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; }
    catch { b.textContent = 'Copy failed, select the text instead'; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });
});

/* ---------- buttons: fill grows from where the cursor entered ---------- */
$$('.btn').forEach((b) => {
  b.addEventListener('pointerenter', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--bx', `${e.clientX - r.left}px`);
    b.style.setProperty('--by', `${e.clientY - r.top}px`);
  });
  b.addEventListener('pointerleave', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--bx', `${e.clientX - r.left}px`);
    b.style.setProperty('--by', `${e.clientY - r.top}px`);
  });
});

/* ---------- magnetic elements ---------- */
if (finePointer && !reduced) {
  $$('[data-magnetic]').forEach((el) => {
    const xT = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yT = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xT((e.clientX - (r.left + r.width / 2)) * 0.35);
      yT((e.clientY - (r.top + r.height / 2)) * 0.35);
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, .4)', overwrite: true });
    });
  });
}

/* ---------- custom cursor ---------- */
if (finePointer) {
  document.body.classList.add('has-cursor');
  const cur = $('.cursor');
  const dot = $('.cursor__dot');
  const ring = $('.cursor__ring');
  const label = $('.cursor__label');
  const dX = gsap.quickSetter(dot, 'x', 'px'), dY = gsap.quickSetter(dot, 'y', 'px');
  const rX = gsap.quickTo(ring, 'x', { duration: reduced ? 0 : 0.45, ease: 'power3' });
  const rY = gsap.quickTo(ring, 'y', { duration: reduced ? 0 : 0.45, ease: 'power3' });
  addEventListener('pointermove', (e) => { dX(e.clientX); dY(e.clientY); rX(e.clientX); rY(e.clientY); }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const withLabel = e.target.closest('[data-cursor]');
    const hov = e.target.closest('a, button');
    cur.classList.toggle('has-label', !!withLabel);
    cur.classList.toggle('is-hover', !withLabel && !!hov);
    label.textContent = withLabel ? withLabel.dataset.cursor : '';
  });
  document.addEventListener('pointerdown', () => gsap.to(ring, { scale: 0.8, duration: 0.2 }));
  document.addEventListener('pointerup', () => gsap.to(ring, { scale: 1, duration: 0.4, ease: 'back.out(2)' }));
}

// refresh pinned sections once images and fonts settle
addEventListener('load', () => ScrollTrigger.refresh());
document.fonts.ready.then(() => ScrollTrigger.refresh());

/* ---------- v2: particles scatter as the hero scrolls away ---------- */
if (particleName) {
  ScrollTrigger.create({
    trigger: hero, start: 'top top', end: 'bottom top',
    onUpdate: (self) => particleName.setScatter(self.progress),
  });
}

/* ---------- shared with the v2 extras ---------- */
export { ribbon, lenis, rain, scrollVel, switchTheme, V2, reduced, finePointer, isMobile, asset };
