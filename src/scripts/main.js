import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isDesktop = () => innerWidth > 960;
const YEAR = new Date().getFullYear();
const fmt = new Intl.NumberFormat('es-ES');

document.documentElement.classList.add('js');

/* ---------------- Scroll suave ---------------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function goTo(target, opts = {}) {
  if (lenis) return lenis.scrollTo(target, { duration: 1.6, ...opts });
  const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY + (opts.offset || 0);
  window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
}

/* ---------------- Utilidades de texto ---------------- */
function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); return; }
          const w = document.createElement('span');
          w.className = 'rw';
          const inner = document.createElement('span');
          inner.textContent = part;
          w.append(inner);
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') {
        walk(child);
      }
    });
  };
  walk(el);
  return $$('.rw > span', el);
}

/* ---------------- Preloader ---------------- */
function preloader(done) {
  const loader = $('[data-loader]');
  if (!loader || reduce) { loader?.remove(); done(); return; }
  document.body.classList.add('is-loading');
  lenis?.stop();
  const yearEl = $('[data-loader-year]');
  const o = { v: 1987 };
  gsap.set(loader, { clipPath: 'inset(0 0 0% 0)' });
  const tl = gsap.timeline({
    onComplete() {
      loader.remove();
      document.body.classList.remove('is-loading');
      lenis?.start();
      ScrollTrigger.refresh();
    },
  });
  tl.from('.loader__logo path', { opacity: 0, y: 14, stagger: 0.08, duration: 0.6, ease: 'power3.out' })
    .to(o, { v: YEAR, duration: 1.5, ease: 'power2.inOut', onUpdate: () => { yearEl.textContent = Math.round(o.v); } }, 0.15)
    .to('[data-loader-bar]', { scaleX: 1, duration: 1.5, ease: 'power2.inOut' }, 0.15)
    .to('.loader__inner', { y: -40, opacity: 0, duration: 0.5, ease: 'power3.in' }, '+=0.15')
    .to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' }, '-=0.15')
    .add(done, '-=0.6');
}

/* ---------------- Portada: la taberna ----------------
   Foto de la barra con entrada de cine (la imagen "enfoca" y se asienta) y
   parallax suave al bajar. Sin fijados: la portada tiene que ser instantánea. */
function heroIntro() {
  if (reduce) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.fromTo('.hero__media img', { scale: 1.18, filter: 'brightness(0.4)' }, { scale: 1, filter: 'brightness(1)', duration: 2.4, ease: 'power3.out', clearProps: 'filter' }, 0)
    .from('.hero__t1 > span', { yPercent: 110, duration: 1.3 }, 0.25)
    .from('.hero__char > span', { yPercent: 110, duration: 1.5, stagger: 0.06 }, 0.3)
    .from('.site-header__inner > *', { opacity: 0, y: -16, duration: 1, stagger: 0.06 }, 0.3)
    .from('.hero__kicker, .hero__meta > *, .hero__down', { opacity: 0, y: 24, duration: 1, stagger: 0.08 }, 0.7);
}

function heroScroll() {
  if (reduce) return;
  const st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('.hero__media', { yPercent: 22, ease: 'none', scrollTrigger: st });
  gsap.to('.hero__inner', { yPercent: -18, opacity: 0, ease: 'none', scrollTrigger: { ...st, end: 'bottom 30%' } });
}

/* ---------------- La caña (fotografía) ---------------- */
function cana() {
  const stage = $('.cana__stage');
  if (!stage) return;
  const pour = $('.cana__pour', stage);
  const pourImg = $('.cana__pour img', stage);
  const glass = $('.cana__glass', stage);
  const linesDom = $$('[data-cana-line]', stage);
  const order = [0, 2, 1, 3].map((i) => linesDom[i]);

  if (reduce) {
    gsap.set(glass, { autoAlpha: 0 });
    gsap.set(linesDom, { autoAlpha: 0 });
    gsap.set([order[0], order[1]], { autoAlpha: 1 });
    return;
  }

  gsap.set(order, { autoAlpha: 0, yPercent: 40 });
  gsap.set(glass, { autoAlpha: 0, y: 90, scale: 0.9, filter: 'blur(14px)' });
  gsap.set(pour, { clipPath: 'inset(14% 22% 14% 22% round 4px)' });
  gsap.set(pourImg, { scale: 1.35 });

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: stage, start: 'top top', end: '+=360%', pin: true, scrub: 0.9 },
  });
  // 1 · el grifo: se abre el encuadre y la cámara se aleja
  tl.to(pour, { clipPath: 'inset(0% 0% 0% 0% round 4px)', duration: 2.2, ease: 'power2.inOut' }, 0)
    .to(pourImg, { scale: 1.02, duration: 3, ease: 'power1.out' }, 0)
  // 2 · cambio de foco: el grifo se desenfoca y entra la caña
    .to(pour, { filter: 'blur(16px) brightness(0.35)', scale: 1.06, duration: 1.6, ease: 'power2.inOut' }, 3)
    .to(glass, { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.6, ease: 'power3.out' }, 3.2)
  // 3 · nos metemos en la espuma
    .to(order[3], { autoAlpha: 0, duration: 0.4 }, 6.2)
    .to(glass, { scale: 9, y: '-8vh', duration: 2.4, ease: 'power3.in' }, 6.4)
    .to(pour, { autoAlpha: 0, duration: 0.8 }, 6.6)
    .to('[data-cana-fade]', { opacity: 1, duration: 0.7, ease: 'power1.in' }, 8.1);
  order.forEach((line, i) => {
    const t = 0.6 + i * 1.45;
    tl.to(line, { autoAlpha: 1, yPercent: 0, duration: 0.55, ease: 'power3.out' }, t);
    if (i < order.length - 1) tl.to(line, { autoAlpha: 0, yPercent: -40, duration: 0.5, ease: 'power2.in' }, t + 1.2);
  });
}

/* ---------------- Historia ---------------- */
function historia() {
  const track = $('[data-hist-track]');
  if (!track) return;
  const panels = $$('[data-hist-panel]', track);
  const riverBg = $('[data-river]');
  const mm = gsap.matchMedia();

  mm.add({ desktop: '(min-width: 961px)', mobile: '(max-width: 960px)' }, (ctx) => {
    if (reduce) return;
    if (ctx.conditions.desktop) {
      const dist = () => track.scrollWidth - innerWidth;
      const len = riverBg.getTotalLength();
      gsap.set(riverBg, { strokeDasharray: len, strokeDashoffset: len });
      const tween = gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: { trigger: '.hist__pin', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true },
      });
      gsap.to(riverBg, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.hist__pin', start: 'top top', end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true } });
      panels.forEach((p) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 82%', toggleActions: 'play none none reverse' } });
        tl.from($$('.hist__ych > span', p), { yPercent: 110, rotate: 8, duration: 1, stagger: 0.06, ease: 'expo.out' })
          .from($('.hist__dot', p), { scale: 0, duration: 0.6, ease: 'back.out(3)' }, 0.2)
          .from([$('h3', p), $('p:not(.hist__year)', p)], { y: 30, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 0.25);
      });
    } else {
      panels.forEach((p) => {
        gsap.from([...$$('.hist__ych > span', p)], { yPercent: 110, duration: 1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 80%' } });
        gsap.from([$('h3', p), $('p:not(.hist__year)', p)], { y: 24, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 80%' } });
      });
    }
  });

  // contadores
  const counters = $$('[data-count]');
  const run = () => counters.forEach((el) => {
    const target = +el.dataset.count;
    if (reduce) { el.textContent = fmt.format(target); return; }
    const o = { v: 0 };
    gsap.to(o, { v: target, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.textContent = fmt.format(Math.round(o.v)); } });
  });
  ScrollTrigger.create({ trigger: '.stats', start: 'top 85%', once: true, onEnter: run });
}

/* ---------------- Las famosas (escenario + cortinilla) ---------------- */
// Curva de cobertura medida en la referencia (Smoothie Slider)
const CT = [0, 0.031, 0.134, 0.206, 0.278, 0.34, 0.412, 0.485, 0.546, 0.583, 0.62, 0.69, 0.79, 0.85, 0.93, 1];
const CC = [0, 0.006, 0.012, 0.023, 0.047, 0.07, 0.105, 0.158, 0.246, 0.55, 0.825, 0.9, 0.94, 0.956, 0.975, 1];
function cover(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  let i = 1;
  while (CT[i] < t) i++;
  const k = (t - CT[i - 1]) / (CT[i] - CT[i - 1]);
  return CC[i - 1] + (CC[i] - CC[i - 1]) * (k * k * (3 - 2 * k));
}
const FACTORS = { word: 0.4, shadow: 0.3, product: 0.15, pieces: 0.55, corner: 0.75 };

function famosas() {
  const fam = $('[data-fam]');
  if (!fam) return;
  const stage = $('.fam__stage', fam);
  const slides = $$('[data-fam-slide]', fam);
  const tabs = $$('[data-fam-tab]', fam);
  const underline = $('[data-fam-underline]', fam);
  const bar = $('[data-fam-progress]', fam);
  const n = slides.length;
  const HOLD = 1, TRANS = 0.7, U = n * HOLD + (n - 1) * TRANS;
  const layers = slides.map((s) => Object.fromEntries($$('[data-layer]', s).map((l) => [l.dataset.layer, l])));

  // ---- palabra gigante: que quepa siempre
  const fitWords = () => slides.forEach((s) => {
    const span = $('.fam__word span', s);
    span.style.setProperty('--word-size', '100px');
    const w = span.getBoundingClientRect().width || 1;
    const size = Math.min((100 * innerWidth * 0.94) / w, innerHeight * (isDesktop() ? 0.46 : 0.3));
    span.style.setProperty('--word-size', `${size.toFixed(1)}px`);
  });

  // ---- pestañas
  let active = -1;
  const setTab = (i) => {
    if (i === active) return;
    active = i;
    tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i ? 'true' : 'false'));
    const t = tabs[i];
    underline.style.width = `${t.offsetWidth}px`;
    underline.style.transform = `translateX(${t.offsetLeft}px)`;
  };

  // ---- movimiento de cámara por plato (h = 0..1 mientras el plato está en foco)
  const imgs = slides.map((sl) => $('[data-fam-img]', sl));
  const rul = {
    name: $('[data-ruleta-name]', slides[2]),
    item: $('[data-ruleta-item]', slides[2]),
    price: $('[data-ruleta-price]', slides[2]),
    full: $('[data-ruleta-full]', slides[2]),
    state: '',
  };
  const RUL = {
    mianka: { name: 'Ruleta Mianka', price: '42', items: ['Lacón', 'Croquetones', 'Rabas', 'Setas', 'Alitas', 'Chorizo', 'Tigres'], full: 'Lacón, croquetones, rabas del Cantábrico, setas, alitas de pollo, chorizo frito y tigres. Recomendada para 3 personas.' },
    mar: { name: 'Ruleta del Mar', price: '44', items: ['Langostinos', 'Navajas', 'Volandeiras', 'Chipirones'], full: 'Langostinos salvajes, navajas, volandeiras y chipirones. Recomendada para 3 personas.' },
  };

  function micro(i, h) {
    const img = imgs[i];
    if (!img) return;
    const e = h - 0.5;
    if (i === 0) {
      // el pincho gira despacio y se acerca, como en un plano de producto
      img.style.transform = `translate3d(${(e * -40).toFixed(1)}px, ${(e * -30).toFixed(1)}px, 0) rotate(${(-6 + h * 12).toFixed(2)}deg) scale(${(0.94 + h * 0.12).toFixed(3)})`;
    } else if (i === 1) {
      img.style.transform = `translate3d(0, ${(e * -36).toFixed(1)}px, 0) rotate(${(-5 + h * 9).toFixed(2)}deg) scale(${(0.95 + h * 0.08).toFixed(3)})`;
    } else if (i === 2) {
      // la mesa gira como una ruleta
      const rot = -h * 300;
      img.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${(0.96 + Math.sin(h * Math.PI) * 0.05).toFixed(3)})`;
      const side = h < 0.55 ? 'mianka' : 'mar';
      const data = RUL[side];
      const local = side === 'mianka' ? h / 0.55 : (h - 0.55) / 0.45;
      const idx = Math.min(data.items.length - 1, Math.floor(clamp(local) * data.items.length));
      const key = side + idx;
      if (key !== rul.state) {
        if (!rul.state.startsWith(side)) {
          rul.name.textContent = data.name; rul.price.textContent = data.price; rul.full.textContent = data.full;
        }
        rul.item.textContent = data.items[idx];
        rul.state = key;
      }
    } else if (i === 3) {
      // empujón de cámara hacia la yema
      img.style.transformOrigin = '58% 56%';
      img.style.transform = `rotate(${(4 - h * 8).toFixed(2)}deg) scale(${(0.94 + h * 0.18).toFixed(3)})`;
    }
  }

  function render(p) {
    const pos = p * U;
    const W = stage.clientWidth;
    const xs = slides.map(() => ({ word: 0, shadow: 0, product: 0, pieces: 0, corner: 0 }));
    const cs = slides.map(() => 0);
    for (let j = 0; j < n - 1; j++) {
      const start = (j + 1) * HOLD + j * TRANS;
      const t = clamp((pos - start) / TRANS);
      const c = cover(t);
      slides[j].style.clipPath = c > 0 ? `inset(0 ${(c * 100).toFixed(3)}% 0 0)` : '';
      cs[j] = c;
      const k = (() => { const x = clamp((t - 0.5) / 0.42); return 1 - (1 - x) * (1 - x); })();
      for (const key in FACTORS) {
        xs[j][key] += -c * 0.14 * W;
        xs[j + 1][key] += (1 - k) * FACTORS[key] * W;
      }
    }
    slides.forEach((s, i) => {
      // solo se pintan la diapositiva de arriba y la que asoma debajo
      const show = cs[i] < 1 && (i === 0 || cs[i - 1] > 0);
      const vis = show ? '' : 'hidden';
      if (s.style.visibility !== vis) s.style.visibility = vis;
      if (!show) return;
      for (const key in layers[i]) layers[i][key].style.transform = `translate3d(${xs[i][key].toFixed(1)}px,0,0)`;
      const h = i === 0
        ? clamp(pos / (HOLD + TRANS * 0.5))
        : clamp((pos - (i * (HOLD + TRANS) - TRANS * 0.5)) / (HOLD + TRANS));
      micro(i, h);
    });
    const nearest = Math.round((pos - HOLD / 2) / (HOLD + TRANS));
    setTab(clamp(nearest, 0, n - 1));
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  fitWords();
  document.fonts?.ready.then(() => { fitWords(); setTab(Math.max(0, active)); });
  addEventListener('resize', () => { fitWords(); const a = active; active = -1; setTab(Math.max(0, a)); });

  if (reduce) {
    fam.classList.add('fam--static');
    slides.forEach((s, i) => micro(i, 0.7));
    setTab(0);
    return;
  }

  const st = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => '+=' + innerHeight * n * 1.5,
    pin: true,
    onUpdate: (self) => render(self.progress),
    onRefresh: (self) => render(self.progress),
  });
  render(0);

  tabs.forEach((t, i) => t.addEventListener('click', () => {
    const pos = i * (HOLD + TRANS) + HOLD * 0.55;
    goTo(st.start + (pos / U) * (st.end - st.start));
  }));
}

/* ---------------- Cintas ---------------- */
function belts() {
  const rows = $$('[data-belt]');
  if (!rows.length || reduce) return;
  let on = false;
  const state = rows.map((el) => ({ el, dir: +el.dataset.belt, x: 0, half: el.scrollWidth / 2 }));
  addEventListener('resize', () => state.forEach((r) => { r.half = r.el.scrollWidth / 2; }));
  ScrollTrigger.create({ trigger: '.belts', start: 'top bottom', end: 'bottom top', onToggle: (s) => { on = s.isActive; if (on) state.forEach((r) => { r.half = r.el.scrollWidth / 2; }); } });
  gsap.ticker.add(() => {
    if (!on) return;
    const v = lenis ? lenis.velocity : 0;
    const d = lenis && lenis.direction ? lenis.direction : 1;
    state.forEach((r) => {
      const half = r.half;
      r.x -= r.dir * d * (0.7 + Math.min(Math.abs(v) * 0.3, 14));
      if (r.x <= -half) r.x += half;
      if (r.x > 0) r.x -= half;
      r.el.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0) skewX(${clamp(-v * 0.35, -10, 10).toFixed(2)}deg)`;
    });
  });
}

/* ---------------- Carta ---------------- */
function carta() {
  $$('.carta__title').forEach((t) => {
    if (reduce) { t.classList.add('is-in'); return; }
    ScrollTrigger.create({ trigger: t, start: 'top 88%', once: true, onEnter: () => t.classList.add('is-in') });
  });
  const platos = $$('[data-plato]');
  if (!reduce) {
    gsap.set(platos, { opacity: 0, y: 26 });
    gsap.set($$('.plato__dots'), { scaleX: 0 });
    ScrollTrigger.batch(platos, {
      start: 'top 92%',
      once: true,
      onEnter: (els) => {
        gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out' });
        gsap.to(els.map((e) => $('.plato__dots', e)), { scaleX: 1, duration: 1.1, stagger: 0.07, ease: 'expo.out', delay: 0.15 });
      },
    });
  }
  const index = $('.carta__index');
  const links = $$('[data-carta-link]');
  $$('[data-carta-sec]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 45%', end: 'bottom 45%',
      onToggle: (self) => {
        if (!self.isActive) return;
        links.forEach((l) => l.classList.toggle('is-active', l.dataset.cartaLink === sec.dataset.cartaSec));
        const a = links.find((l) => l.dataset.cartaLink === sec.dataset.cartaSec);
        if (a && index.scrollWidth > index.clientWidth) index.scrollTo({ left: a.offsetLeft - 24, behavior: 'smooth' });
      },
    });
  });
}

/* ---------------- Platos 3D de la carta ----------------
   Cada plato estrella se monta pieza a pieza mientras bajas, dentro de su
   sección. Hay un solo lienzo WebGL para toda la web: lo usa el plato que
   está en pantalla y el resto enseña su foto fija. Las escenas se preparan
   un poco antes de llegar (sin bloquear) y solo se dibuja la que se ve. */
function dishes() {
  const els = $$('[data-dish]');
  if (!els.length) return;
  let mod = null;
  const getMod = () => (mod ||= import('./scenes3d.js'));
  let active = null;
  const all = [];
  const pick = () => {
    const vis = all.filter((d) => d.visible && d.scene);
    const next = vis.find((d) => d === active) || vis[vis.length - 1] || null;
    if (next === active) return;
    if (active) { active.scene.setActive(false); active.stage.classList.remove('is-live'); }
    active = next;
    if (!active) return;
    if (reduce) { active.scene.renderOnce(); } else active.scene.setActive(true);
    active.stage.classList.add('is-live');
  };

  els.forEach((el) => {
    const d = { el, kind: el.dataset.dish, stage: $('.dish__stage', el), scene: null, p: reduce ? 1 : 0, visible: false, labels: [] };
    all.push(d);
    const wrap = $('.dish__labels', d.stage), bar = $('.dish__bar i', el);
    const setP = (p) => { d.p = p; if (d.scene) d.scene.state.p = p; if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`; };
    if (reduce) setP(1);

    const drawLabels = () => {
      const pr = d.scene.project(); const W = d.stage.clientWidth;
      pr.parts.forEach((q, i) => {
        const s = d.labels[i];
        if (q.o < 0.01) { if (s._o !== 0) { s.style.opacity = '0'; s._o = 0; } return; }
        if (!s._w) s._w = s.offsetWidth;
        const left = q.side === 'l';
        if (left !== s._l) { s.classList.toggle('is-l', left); s._l = left; }
        const x = left ? Math.max(q.x - 14, s._w + 6) : Math.min(q.x + 14, W - s._w - 6);
        s.style.opacity = q.o.toFixed(3); s._o = q.o;
        s.style.transform = `translate3d(${x.toFixed(1)}px, ${(q.y - 12).toFixed(1)}px, 0)`;
      });
    };

    const load = () => d.loading ||= (async () => {
      try {
        const m = await getMod();
        if (!m.webglOK()) return;
        d.scene = await m.initShowcase(d.stage, d.kind, { reduce, onFrame: drawLabels });
        d.scene.state.p = d.p;
        d.labels = d.scene.labels.map((t) => { const s = document.createElement('span'); s.className = 'blabel'; s.innerHTML = `<b>${t}</b>`; wrap.appendChild(s); return s; });
        pick();
      } catch (e) { console.warn('3D no disponible', e); }
    })();

    // preparar con margen, dibujar solo en pantalla
    new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) load(); }, { rootMargin: '160% 0px' }).observe(el);
    new IntersectionObserver((en) => { d.visible = en[en.length - 1].isIntersecting; pick(); }, { rootMargin: '-10% 0px' }).observe(el);

    if (!reduce) {
      d.st = ScrollTrigger.create({
        trigger: el,
        start: () => (isDesktop() ? 'center 52%' : 'center 56%'),
        end: '+=120%',
        pin: true,
        scrub: 0.5,
        onUpdate: (st) => setP(st.progress),
      });
      gsap.from($('.dish__copy', el).children, { y: 30, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 75%' } });
    }
    if (finePointer && !reduce) {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        d.scene?.pointer((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
      });
      el.addEventListener('pointerleave', () => d.scene?.pointer(0, 0));
    }
  });
  if (/[?&]poster/.test(location.search)) window.__dishes = all;
}

/* ---------------- Brasa: ascuas, filete y menús ---------------- */
function brasa() {
  const canvas = $('[data-embers]');
  if (canvas && !reduce) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, on = false;
    const parts = [];
    const size = () => {
      dpr = Math.min(1.5, devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const spawn = (p = {}) => Object.assign(p, {
      x: Math.random() * w, y: h + Math.random() * h * 0.3,
      vx: (Math.random() - 0.5) * 0.4, vy: -(0.6 + Math.random() * 1.6),
      r: 0.8 + Math.random() * 2.4, life: 0, max: 220 + Math.random() * 260,
      hue: 18 + Math.random() * 26, wob: Math.random() * Math.PI * 2,
    });
    // ascua pre-dibujada (un degradado por partícula y fotograma era lo más caro)
    const sprites = [24, 40].map((hue) => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, `hsla(${hue},100%,72%,1)`); g.addColorStop(0.35, `hsla(${hue},100%,58%,0.45)`); g.addColorStop(1, `hsla(${hue},100%,50%,0)`);
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
    });
    size();
    for (let i = 0; i < (innerWidth < 700 ? 60 : 120); i++) { const p = spawn(); p.y = Math.random() * h; parts.push(p); }
    addEventListener('resize', size);
    ScrollTrigger.create({ trigger: '.brasa', start: 'top bottom', end: 'bottom top', onToggle: (s) => { on = s.isActive; } });
    gsap.ticker.add(() => {
      if (!on) return;
      const boost = 1 + Math.min(Math.abs(lenis ? lenis.velocity : 0) * 0.12, 4);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        p.life++;
        p.wob += 0.03;
        p.x += p.vx + Math.sin(p.wob) * 0.35;
        p.y += p.vy * boost;
        const a = Math.sin((p.life / p.max) * Math.PI);
        if (p.life > p.max || p.y < -20) spawn(p);
          const sp = sprites[p.hue > 31 ? 1 : 0], R = p.r * 4;
        ctx.globalAlpha = a;
        ctx.drawImage(sp, p.x - R, p.y - R, R * 2, R * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    });
  }

  // foto de la brasa: se abre y se acerca
  if (!reduce && $('.grill__photo')) {
    gsap.fromTo('.grill__photo', { clipPath: 'inset(18% 12% 18% 12% round 8px)' }, { clipPath: 'inset(0% 0% 0% 0% round 8px)', ease: 'power2.out', scrollTrigger: { trigger: '.grill', start: 'top 80%', end: 'center 55%', scrub: 0.8 } });
    gsap.fromTo('.grill__photo img', { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.grill', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.grill__deal', { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.grill__deal', start: 'top 90%' } });
  }

  // menús cerrados: baraja que se reparte
  const cards = $$('[data-menu-card]');
  if (cards.length && !reduce) {
    gsap.set(cards.slice(1), { y: () => innerHeight * 1.1, rotation: (i) => (i % 2 ? 14 : -12) });
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.menus', start: 'top top', end: () => '+=' + innerHeight * (cards.length - 0.4), pin: true, scrub: 0.8, invalidateOnRefresh: true } });
    gsap.from([...$$('.menus__head > *'), cards[0]], { y: 60, opacity: 0, stagger: 0.1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.menus', start: 'top 70%' } });
    cards.slice(1).forEach((c, k) => {
      const i = k + 1;
      tl.to(c, { y: 0, rotation: 0, duration: 1, ease: 'power2.out' }, i);
      cards.slice(0, i).forEach((prev, j) => {
        tl.to(prev, { scale: 1 - (i - j) * 0.05, y: -(i - j) * 28, filter: `brightness(${1 - (i - j) * 0.18})`, duration: 1 }, i);
      });
    });
    tl.to({}, { duration: 0.4 });
  }
}

/* ---------------- Postres ---------------- */
function postres() {
  const stage = $('.postres__stage');
  if (!stage || reduce) return;
  const pin = isDesktop();
  const tl = gsap.timeline({ scrollTrigger: pin
    ? { trigger: stage, start: 'top top', end: '+=140%', pin: true, scrub: 0.8 }
    : { trigger: '.postres__photo', start: 'top 85%', end: 'bottom 30%', scrub: 0.8 } });
  tl.fromTo('.postres__photo', { clipPath: 'inset(16% 16% 16% 16% round 4px)' }, { clipPath: 'inset(0% 0% 0% 0% round 4px)', duration: 1, ease: 'power2.out' }, 0)
    .fromTo('.postres__photo img', { scale: 1.3 }, { scale: 1, duration: 1, ease: 'power2.out' }, 0)
    .to('.postres__photo img', { scale: 1.32, duration: 1.4, ease: 'power1.inOut' }, 1)
    .from($$('[data-postre]'), { y: 24, opacity: 0, stagger: 0.15, duration: 0.6, ease: 'power2.out' }, 0.2)
    .from('.postres__baonza', { opacity: 0, y: 20, duration: 0.5 }, 1.2);
}

/* ---------------- Visítanos + pie ---------------- */
function visit() {
  $$('.reveal-line').forEach((l) => { const s = document.createElement('span'); s.innerHTML = l.innerHTML; l.replaceChildren(s); });
  if (reduce) return;
  gsap.from('.reveal-line > span', { yPercent: 110, rotate: 3, duration: 1.2, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.visit__big', start: 'top 80%' } });
  gsap.from('.visit__tel, .visit__note', { y: 30, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.visit__tel', start: 'top 90%' } });
  gsap.fromTo('.visit__mapimg', { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.visit__map', start: 'top bottom', end: 'bottom 40%', scrub: true } });
  gsap.from('.map__pin', { scale: 0, duration: 0.8, ease: 'back.out(3)', scrollTrigger: { trigger: '.visit__map', start: 'top 70%' } });
  gsap.from('.visit__info > div', { y: 24, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.visit__info', start: 'top 85%' } });
  gsap.from('.foot__word span', { yPercent: 100, duration: 1.2, stagger: 0.06, ease: 'expo.out', scrollTrigger: { trigger: '.foot__word', start: 'top 95%' } });
}

/* ---------------- Titulares palabra a palabra ---------------- */
function revealWords() {
  $$('.reveal-words').forEach((el) => {
    const words = splitWords(el);
    if (reduce) return;
    gsap.from(words, { yPercent: 115, rotate: 5, duration: 1.1, stagger: 0.05, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
}

/* ---------------- Nav, menú móvil, magnéticos ---------------- */
function ui() {
  const nav = $('[data-nav]');
  const beer = $('[data-progress-beer]');
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      beer.style.transform = `scaleY(${self.progress.toFixed(3)})`;
      nav.classList.toggle('is-solid', y > 40);
      if (nav.classList.contains('is-open')) { lastY = y; return; }
      if (Math.abs(y - lastY) < 6) return;
      // baja → se esconde · sube → vuelve
      const hidden = y > lastY && y > 140;
      nav.classList.toggle('is-hidden', hidden);
      document.documentElement.style.setProperty('--hdr', hidden ? '0px' : `${nav.offsetHeight}px`);
      lastY = y;
    },
  });
  // sección activa en el menú
  const navLinks = $$('.site-nav a');
  ['top', 'historia', 'famosas', 'carta', 'menus', 'visitanos'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: (st) => { if (st.isActive) navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + id)); },
    });
  });

  const burger = $('[data-burger]');
  const menu = $('[data-mmenu]');
  const toggle = (open) => {
    menu.classList.toggle('is-open', open);
    nav.classList.toggle('is-open', open);
    if (open) nav.classList.remove('is-hidden');
    burger.setAttribute('aria-expanded', String(open));
    $('b', burger).textContent = open ? 'Cerrar' : 'Menú';
    if (open) lenis?.stop(); else lenis?.start();
  };
  burger.addEventListener('click', () => toggle(!menu.classList.contains('is-open')));

  $$('[data-scrollto]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const target = $(id);
    if (!target) return;
    e.preventDefault();
    toggle(false);
    goTo(id === '#top' ? 0 : target, { offset: -8 });
  }));

  if (finePointer && !reduce) {
    $$('[data-magnetic]').forEach((el) => {
      const mx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      const my = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.25);
        my((e.clientY - r.top - r.height / 2) * 0.25);
      });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }
}

/* ---------------- Arranque ---------------- */
ScrollTrigger.config({ ignoreMobileResize: true });
ui();
revealWords();
heroScroll();
cana();
historia();
famosas();
belts();
carta();
dishes();
brasa();
postres();
visit();
preloader(heroIntro);
document.fonts?.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
