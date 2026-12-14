// v2 extras: phone menu, hum-to-the-ribbon, hidden Monsoon theme, note cursor.
import { gsap } from 'gsap';
import { ribbon, lenis, switchTheme, reduced, finePointer, isMobile, asset } from '../main.js';
import { createNoteTrail } from './notes.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;

/* ---------- phone menu ---------- */
const menu = $('.menu');
const menuBtn = $('.nav__menu');
let menuOpen = false;
function openMenu() {
  if (menuOpen) return;
  menuOpen = true;
  const r = menuBtn.getBoundingClientRect();
  menu.style.setProperty('--mx', `${r.left + r.width / 2}px`);
  menu.style.setProperty('--my', `${r.top + r.height / 2}px`);
  menu.hidden = false;
  document.body.classList.add('menu-open');
  menuBtn.setAttribute('aria-expanded', 'true');
  menuBtn.querySelector('span').textContent = 'Close';
  menuBtn.setAttribute('aria-label', 'Close menu');
  lenis?.stop();
  gsap.fromTo(menu, { clipPath: 'circle(0% at var(--mx) var(--my))' }, { clipPath: 'circle(150% at var(--mx) var(--my))', duration: reduced ? 0 : 0.8, ease: 'expo.inOut' });
  gsap.fromTo('.menu__link', { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, stagger: 0.06, duration: 0.7, delay: 0.25, ease: 'expo.out' });
  gsap.fromTo('.menu__foot > *', { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.06, duration: 0.6, delay: 0.5 });
  $('.menu__link').focus();
}
function closeMenu(immediate = false) {
  if (!menuOpen) return;
  menuOpen = false;
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.querySelector('span').textContent = 'Menu';
  menuBtn.setAttribute('aria-label', 'Open menu');
  document.body.classList.remove('menu-open');
  lenis?.start();
  const done = () => { menu.hidden = true; };
  if (immediate || reduced) { done(); return; }
  gsap.to(menu, { clipPath: 'circle(0% at var(--mx) var(--my))', duration: 0.6, ease: 'expo.inOut', onComplete: done });
}
menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
// close first (capture phase) so the shared smooth-scroll link handler can then scroll
menu.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) closeMenu(); }, true);
addEventListener('keydown', (e) => {
  if (!menuOpen) return;
  if (e.key === 'Escape') { closeMenu(); menuBtn.focus(); }
  if (e.key === 'Tab') {
    const f = [menuBtn, ...$$('a, button', menu)];
    const i = f.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
    e.preventDefault(); f[next].focus();
  }
});
// each link shows its photo as you touch or hover it
const menuPhoto = $('.menu__photo img');
$$('.menu__link').forEach((a) => {
  const show = () => {
    const src = asset(a.dataset.photo);
    if (menuPhoto.getAttribute('src') === src) return;
    gsap.to(menuPhoto, { autoAlpha: 0, scale: 1.06, duration: 0.18, onComplete: () => {
      menuPhoto.src = src;
      gsap.to(menuPhoto, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'expo.out' });
    } });
  };
  a.addEventListener('pointerenter', show);
  a.addEventListener('focus', show);
  a.addEventListener('touchstart', show, { passive: true });
});
matchMedia('(min-width: 761px)').addEventListener('change', (e) => { if (e.matches) closeMenu(true); });

/* ---------- hum to the ribbon (visitor's own mic, live only) ---------- */
const micBtn = $('.mic');
const micLabel = $('.mic__label', micBtn);
const micFloat = $('.mic-float');
let mic = null;
async function startMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an); // not connected to the speakers: nothing is played back or recorded
    const data = new Uint8Array(an.fftSize);
    const bars = $$('.mic__bars i, .mic-float .mic__bars i');
    let level = 0;
    const tick = () => {
      an.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const d = (data[i] - 128) / 128; sum += d * d; }
      const rms = Math.sqrt(sum / data.length);
      level += (Math.min(rms * 6, 1) - level) * 0.35;
      // the ribbon answers, but is capped so it never takes over the page
      ribbon?.setAudio(level * 0.7);
      bars.forEach((b, i) => { b.style.transform = `scaleY(${0.2 + Math.min(1, level * (1.4 - i * 0.18)) * 0.8})`; });
      mic.raf = requestAnimationFrame(tick);
    };
    mic = { stream, ctx, raf: 0 };
    tick();
    ribbon?.setPresence(1);
    micBtn.setAttribute('aria-pressed', 'true');
    micLabel.textContent = 'Listening, tap to stop';
    document.body.classList.add('is-humming');
  } catch (e) {
    micLabel.textContent = e.name === 'NotAllowedError' ? 'Mic access was blocked' : 'No microphone found';
    setTimeout(() => { micLabel.textContent = 'Hum to the ribbon'; }, 2600);
  }
}
function stopMic() {
  if (!mic) return;
  cancelAnimationFrame(mic.raf);
  mic.stream.getTracks().forEach((t) => t.stop());
  mic.ctx.close();
  mic = null;
  ribbon?.setAudio(0);
  ribbon?.setPresence(0);
  micBtn.setAttribute('aria-pressed', 'false');
  micLabel.textContent = 'Hum to the ribbon';
  document.body.classList.remove('is-humming');
}
if (navigator.mediaDevices?.getUserMedia && !reduced) {
  micBtn.hidden = false;
  micBtn.addEventListener('click', () => (mic ? stopMic() : startMic()));
  micFloat.addEventListener('click', stopMic);
  // the floating "Listening" pill appears once the hero button is off screen
  new IntersectionObserver(([en]) => micFloat.classList.toggle('is-shown', !en.isIntersecting)).observe(micBtn);
  addEventListener('pagehide', stopMic);
  // the reel player takes over the ribbon while it plays
  new MutationObserver(() => { if (document.body.classList.contains('is-playing')) stopMic(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

/* ---------- hidden Monsoon theme: type "sing", or tap the logo five times ---------- */
const toast = $('.toast');
function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  gsap.fromTo(toast, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'expo.out' });
  gsap.to(toast, { y: 20, autoAlpha: 0, duration: 0.5, delay: 4.2, onComplete: () => { toast.hidden = true; } });
}
function unlockMonsoon(x = innerWidth / 2, y = innerHeight / 2) {
  if (root.dataset.mood === 'monsoon') return;
  switchTheme('neon', x, y, 'monsoon');
  showToast('You found the hidden Monsoon theme. Use the theme switch to leave it.');
}
let typed = '';
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, [contenteditable]') || e.key.length !== 1) return;
  typed = (typed + e.key.toLowerCase()).slice(-4);
  if (typed === 'sing') unlockMonsoon();
});
let taps = 0, tapTimer = 0;
$('.nav__logo').addEventListener('click', (e) => {
  taps++;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { taps = 0; }, 1400);
  if (taps >= 5) { e.preventDefault(); e.stopImmediatePropagation(); taps = 0; unlockMonsoon(e.clientX, e.clientY); }
}, true);

/* ---------- music-note cursor ---------- */
createNoteTrail({ reduced, finePointer });
