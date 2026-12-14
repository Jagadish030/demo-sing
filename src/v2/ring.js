// v2: reels arranged on a 3D ring that turns as you scroll.
// The reel facing you plays; tap a side reel to bring it round, tap the front one to open it.
import { gsap } from 'gsap';

export function setupRing({ section, track, cards, mm, lenis, finePointer }) {
  const n = cards.length;
  const step = 360 / n;
  section.classList.add('reels--ring');
  let rot = 0, front = 0, radius = 400, tiltX = 0;
  const videos = cards.map((c) => c.querySelector('video'));

  function layout() {
    const maxW = Math.max(...cards.map((c) => c.offsetWidth));
    // enough radius that neighbours don't overlap, a bit more for breathing room
    radius = (maxW / 2) / Math.tan(Math.PI / n) * (innerWidth < 760 ? 1.25 : 1.7);
    cards.forEach((c, i) => {
      c.style.marginLeft = `${-c.offsetWidth / 2}px`;
      c.dataset.angle = String(i * step);
    });
    render();
  }

  function render() {
    track.style.transform = `translateZ(${-radius}px) rotateX(${tiltX}deg) rotateY(${rot}deg)`;
    let best = 0, bestCos = -2;
    cards.forEach((c, i) => {
      let a = ((i * step + rot) % 360 + 540) % 360 - 180; // angle from the front, -180..180
      const f = Math.cos((a * Math.PI) / 180);
      if (f > bestCos) { bestCos = f; best = i; }
      // each card turns partly back toward the viewer so side reels stay readable
      c.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px) rotateY(${-a * 0.55}deg)`;
      c.style.opacity = String(0.18 + 0.82 * Math.max(0, f) ** 1.6);
      c.style.filter = `saturate(${0.5 + 0.5 * Math.max(0, f)}) brightness(${0.75 + 0.25 * Math.max(0, f)})`;
      c.style.zIndex = String(Math.round(f * 100) + 100);
      c.classList.toggle('is-front', Math.abs(a) < step / 2);
      c.tabIndex = Math.abs(a) < step / 2 ? 0 : -1;
    });
    if (best !== front) {
      front = best;
      videos.forEach((v, i) => { if (i === front) v.play().catch(() => {}); else v.pause(); });
    }
  }

  // side reel: turn the ring to it instead of opening the player
  track.addEventListener('click', (e) => {
    const card = e.target.closest('.reel');
    if (!card || card.classList.contains('is-front')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const i = cards.indexOf(card);
    const st = ring.st;
    if (!st) return;
    const y = st.start + (st.end - st.start) * (i / (n - 1));
    lenis ? lenis.scrollTo(y, { duration: 1.1 }) : window.scrollTo({ top: y, behavior: 'smooth' });
  }, true);

  const ring = { st: null };
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const tween = gsap.to({ p: 0 }, {
      p: 1, ease: 'none',
      scrollTrigger: {
        trigger: section, start: 'top top', end: () => `+=${innerHeight * 0.75 * (n - 1)}`,
        pin: true, scrub: 0.8, invalidateOnRefresh: true,
        snap: { snapTo: 1 / (n - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' },
        onUpdate: (self) => {
          rot = -self.progress * (n - 1) * step;
          render();
          gsap.set('.reels__progress span', { scaleX: self.progress });
        },
      },
    });
    ring.st = tween.scrollTrigger;
    return () => { ring.st = null; };
  });

  if (finePointer) {
    const tx = gsap.quickTo({ v: 0 }, 'v', {
      duration: 0.8, ease: 'power3',
      onUpdate() { tiltX = this.targets()[0].v; render(); },
    });
    section.addEventListener('pointermove', (e) => tx(((e.clientY / innerHeight) - 0.5) * -8));
    section.addEventListener('pointerleave', () => tx(0));
  }

  addEventListener('resize', layout);
  document.fonts.ready.then(layout);
  layout();
  // first reel starts playing as soon as the section is in view
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting) videos[front].play().catch(() => {});
    else videos.forEach((v) => v.pause());
  }, { threshold: 0.3 }).observe(section);
}
