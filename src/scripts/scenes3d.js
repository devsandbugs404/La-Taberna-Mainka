// Escenas 3D de Taberna Mianka (Three.js), todo procedural: sin modelos externos.
//  · initTarta  → portada: tarta de queso vasca que se reconstruye porción a porción
//  · initBurger → brasa: hamburguesa de entraña que se monta capa a capa
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ------------------------------------------------------------------ utilidades */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeOutBack = (x) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ruido de valor 3D + fbm (determinista)
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const fade = (t) => t * t * (3 - 2 * t);
function noise3(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const c = (a, b, d) => hash(xi + a, yi + b, zi + d);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), xf), x10 = lerp(c(0, 1, 0), c(1, 1, 0), xf);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), xf), x11 = lerp(c(0, 1, 1), c(1, 1, 1), xf);
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf);
}
function fbm(x, y, z = 0, oct = 4) { let a = 0.5, f = 1, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

// Las texturas se pre-renderizan una vez (modo "bake") y se sirven como WebP:
// public/3d/hd/*.webp (escritorio) y public/3d/sd/*.webp (móvil).
const BAKE = typeof window !== 'undefined' && !!window.__BAKE;
export const baked = {};
let texSet = 'hd';
let pending = [];
function canvasTexture(name, w, h, fn, { srgb = true, repeat = false } = {}) {
  let t;
  if (BAKE) {
    const W = w * 2, Hh = h * 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const ctx = cv.getContext('2d'); const img = ctx.createImageData(W, Hh); const d = img.data;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const c = fn(x / W, y / Hh); const i = (y * W + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    baked[name] = cv;
    t = new THREE.CanvasTexture(cv);
  } else {
    t = new THREE.Texture();
    const img = new Image();
    img.decoding = 'async';
    pending.push(new Promise((res) => {
      img.onload = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { t.image = img; t.needsUpdate = true; res(); }); };
      img.onerror = () => res();
    }));
    img.src = `/3d/${texSet}/${name}.webp`;
  }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const texturesReady = () => { const p = Promise.all(pending); pending = []; return p; };
const nextFrame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));

/* ------------------------------------------------------------------ calidad según dispositivo */
export function detectTier() {
  if (/[?&]hq/.test(location.search)) return 'high';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 820;
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if ((coarse || small) && (mem <= 3 || cores <= 4)) return 'low';
  if (coarse || small) return 'mid';
  if (mem <= 4 || cores <= 4) return 'mid';
  return 'high';
}
const TIERS = {
  high: { dpr: 2, minDpr: 1, shadow: 2048, soft: true, tex: 'hd' },
  mid: { dpr: 1.75, minDpr: 0.85, shadow: 1024, soft: true, tex: 'sd' },
  low: { dpr: 1.3, minDpr: 0.7, shadow: 1024, soft: false, tex: 'sd' },
};

// geometría a partir de triángulos con la normal exterior conocida
function buildPart(positions, uvs, tris, outward) {
  const idx = [];
  const P = (i) => new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [a, b, c] of tris) {
    const pa = P(a); ab.subVectors(P(b), pa); ac.subVectors(P(c), pa); n.crossVectors(ab, ac);
    const o = outward(pa);
    if (n.dot(o) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function gridTris(nu, nv, off = 0) {
  const t = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = off + i * (nv + 1) + j, b = a + 1, c = a + (nv + 1), d = c + 1;
    t.push([a, c, b], [b, c, d]);
  }
  return t;
}

/* ------------------------------------------------------------------ renderer común (uno solo) */
let shared = null;
function getShared() {
  if (shared) return shared;
  const tier = detectTier(); const cfg = TIERS[tier];
  texSet = cfg.tex;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = cfg.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const dprMax = Math.min(cfg.dpr, window.devicePixelRatio || 1);
  shared = { renderer, env, tier, cfg, owner: null, dpr: dprMax, dprMax, ema: 16.7, slow: 0, fast: 0 };
  renderer.setPixelRatio(shared.dpr);
  return shared;
}
// resolución adaptativa: baja si el dispositivo no llega a ~50 fps, sube si va sobrado
function governor(dtMs) {
  const g = shared; if (!g || g.tier === 'high' && /[?&]hq/.test(location.search)) return;
  g.ema += (dtMs - g.ema) * 0.08;
  if (g.ema > 21) { g.slow++; g.fast = 0; } else if (g.ema < 15.5) { g.fast++; g.slow = 0; } else { g.slow = g.fast = 0; }
  let next = g.dpr;
  if (g.slow > 45 && g.dpr > g.cfg.minDpr) next = Math.max(g.cfg.minDpr, g.dpr - 0.2);
  else if (g.fast > 180 && g.dpr < g.dprMax) next = Math.min(g.dprMax, g.dpr + 0.15);
  if (next !== g.dpr) { g.dpr = next; g.slow = g.fast = 0; g.renderer.setPixelRatio(next); g.owner?.size(); }
}

function makeStage(container, { fov = 30 } = {}) {
  const g = getShared(); const { renderer } = g;
  const scene = new THREE.Scene();
  scene.environment = g.env;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(g.cfg.shadow, g.cfg.shadow);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc89a, 1.4); rim.position.set(5, 3, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x5a2a14, 0.55));

  const stage = {
    renderer, scene, camera, key, container,
    size() {
      const w = container.clientWidth || 1, h = container.clientHeight || 1;
      if (g.owner === stage) {
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      }
      camera.aspect = w / h; camera.updateProjectionMatrix();
    },
    attach() {
      if (g.owner === stage && renderer.domElement.parentNode === container) return;
      g.owner = stage;
      container.appendChild(renderer.domElement);
      stage.size();
    },
    render(dt) { if (g.owner !== stage) stage.attach(); governor(dt * 1000); renderer.render(scene, camera); },
  };
  stage.size();
  new ResizeObserver(() => stage.size()).observe(container);
  return stage;
}

function shadowCatcher(y, size = 30, opacity = 0.28) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
  return m;
}

/* ================================================================== TARTA DE QUESO */
const R = 1.1, H = 0.72;
const topY = (r, th) => {
  const rn = r / R;
  const x = Math.cos(th) * rn * 2.6, z = Math.sin(th) * rn * 2.6;
  return H + 0.09 * smooth(0.45, 0.93, rn) - 0.035 * (1 - rn) + 0.035 * (fbm(x + 4, z + 9, 1, 3) - 0.5) - 0.06 * smooth(0.965, 1, rn);
};
const sideR = (th, y) => R * (1 + 0.018 * (fbm(Math.cos(th) * 3 + 7, Math.sin(th) * 3, y * 4, 3) - 0.5) - 0.012 * (1 - y / H));

function wedgeGeometry(t0, tl) {
  const NA = Math.max(8, Math.round((tl / (Math.PI * 2)) * 140)), NR = 22, NY = 14;
  const parts = [];
  // tapa (quemada)
  {
    const pos = [], uv = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
      const r = (i / NR) * R, th = t0 + (j / NA) * tl;
      pos.push(Math.cos(th) * r, topY(r, th), Math.sin(th) * r);
      uv.push(0.5 + 0.5 * (r / R) * Math.cos(th), 0.5 + 0.5 * (r / R) * Math.sin(th));
    }
    parts.push(buildPart(pos, uv, gridTris(NR, NA), () => new THREE.Vector3(0, 1, 0)));
  }
  // lateral
  {
    const pos = [], uv = [];
    for (let j = 0; j <= NA; j++) for (let k = 0; k <= NY; k++) {
      const th = t0 + (j / NA) * tl; const yt = topY(R, th); const y = (k / NY) * yt; const r = sideR(th, y);
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      uv.push((((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2), y / (H + 0.1));
    }
    parts.push(buildPart(pos, uv, gridTris(NA, NY), (p) => new THREE.Vector3(p.x, 0, p.z)));
  }
  // corte (crema)
  for (const [th, sign] of [[t0, -1], [t0 + tl, 1]]) {
    const pos = [], uv = [];
    for (let i = 0; i <= NR; i++) for (let k = 0; k <= NY; k++) {
      const r = (i / NR) * (i === NR ? sideR(th, 0) : R); const y = (k / NY) * topY(r, th);
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      uv.push(r / R, y / (H + 0.1));
    }
    const o = new THREE.Vector3(-Math.sin(th) * sign, 0, Math.cos(th) * sign);
    parts.push(buildPart(pos, uv, gridTris(NR, NY), () => o));
  }
  // base
  {
    const pos = [], uv = [];
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= NA; j++) {
      const r = (i / 2) * R, th = t0 + (j / NA) * tl;
      pos.push(Math.cos(th) * r, 0, Math.sin(th) * r); uv.push(0.5, 0.5);
    }
    parts.push(buildPart(pos, uv, gridTris(2, NA), () => new THREE.Vector3(0, -1, 0)));
  }
  // grupos: 0 tapa · 1 lateral · 2 corte · 3 corte · 4 base
  return mergeGeometries(parts, true);
}

function cakeMaterials() {
  const burntA = hex(0x160803), burntB = hex(0x4a220b), amber = hex(0x9a5418), gold = hex(0xd99a45), cream = hex(0xf2e2bb);
  const top = canvasTexture('cake-top', 1024, 1024, (u, v) => {
    const x = (u - 0.5) * 2, y = (v - 0.5) * 2, r = Math.hypot(x, y);
    const n = fbm(u * 7, v * 7, 0, 5), m = fbm(u * 22 + 3, v * 22, 2, 3);
    const ridge = 1 - Math.abs(fbm(u * 5 + 11, v * 5, 4, 4) * 2 - 1);
    let c = mix(hex(0x6b3210), burntA, smooth(0.3, 0.72, n));
    c = mix(c, hex(0xb56a24), smooth(0.6, 0.85, n) * 0.7 + smooth(0.72, 0.95, m) * 0.35);
    c = mix(c, burntA, smooth(0.82, 0.98, ridge) * 0.85);
    c = mix(c, burntA, smooth(0.8, 1, r) * 0.6);
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
  const topBump = canvasTexture('cake-top-bump', 512, 512, (u, v) => { const g = Math.round(255 * (0.6 * fbm(u * 9, v * 9, 1, 5) + 0.4 * (1 - Math.abs(fbm(u * 5 + 11, v * 5, 4, 4) * 2 - 1)))); return [g, g, g]; }, { srgb: false });
  const side = canvasTexture('cake-side', 1024, 256, (u, v) => {
    const y = 1 - v; // 0 abajo → 1 arriba
    const n = fbm(u * 26, y * 4, 3, 5), m = fbm(u * 70, y * 10, 7, 4), streak = fbm(u * 120, y * 1.2, 2, 3);
    let c = mix(gold, amber, smooth(0.25, 0.6, n));
    c = mix(c, burntB, smooth(0.45, 0.8, n));
    c = mix(c, burntA, smooth(0.6, 0.9, m) * 0.8);
    c = mix(c, cream, smooth(0.72, 0.9, fbm(u * 18 + 5, y * 5, 9, 4)) * (1 - y) * 0.75);
    c = mix(c, burntA, smooth(0.6, 1, y + (n - 0.5) * 0.3) * 0.9);
    c = c.map((k) => k * (0.85 + 0.3 * streak));
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
  const cut = canvasTexture('cake-cut', 512, 512, (u, v) => {
    const y = 1 - v; const n = fbm(u * 14, y * 14, 5, 4);
    const bub = noise3(u * 90, y * 90, 3) > 0.86 ? 0.88 : 1;
    let c = mix(hex(0xf6e2ad), hex(0xedcf8e), smooth(0.2, 0.9, u * 0.6 + n * 0.5));
    c = c.map((k) => k * bub * (0.97 + 0.06 * n));
    c = mix(c, amber, smooth(0.9, 0.97, y) * 0.9);
    c = mix(c, burntA, smooth(0.965, 1, y));
    c = mix(c, gold, smooth(0.93, 0.99, u) * 0.8);
    c = mix(c, amber, smooth(0, 0.05, 0.05 - y) * 0.6);
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
  const cutBump = canvasTexture('cake-cut-bump', 256, 256, (u, v) => { const g = Math.round(255 * (noise3(u * 60, v * 60, 3) > 0.86 ? 0.2 : 0.5 + 0.3 * fbm(u * 12, v * 12))); return [g, g, g]; }, { srgb: false });
  const topM = new THREE.MeshPhysicalMaterial({ map: top, bumpMap: topBump, bumpScale: 5, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.4 });
  const sideM = new THREE.MeshStandardMaterial({ map: side, bumpMap: topBump, bumpScale: 2, roughness: 0.62 });
  const cutM = new THREE.MeshPhysicalMaterial({ map: cut, bumpMap: cutBump, bumpScale: 1.4, roughness: 0.78, sheen: 0.4, sheenColor: new THREE.Color(0xfff1cf) });
  return [topM, sideM, cutM, cutM, sideM];
}

function paperMesh() {
  const g = new THREE.CircleGeometry(R * 1.62, 160, 0, Math.PI * 2);
  // subdividir con anillos para poder arrugar
  const rg = new THREE.RingGeometry(0.0001, R * 1.62, 180, 48);
  const p = rg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), a = Math.atan2(y, x);
    const ra = R * (1.35 + 0.35 * fbm(Math.cos(a) * 2 + 3, Math.sin(a) * 2, 4, 3));
    const lift = 0.62 * Math.pow(smooth(R * 0.98, ra, r), 1.3) * (0.6 + 0.8 * fbm(Math.cos(a) * 3, Math.sin(a) * 3, 8, 2));
    const crease = (Math.abs(Math.sin(a * 11 + fbm(a * 3, r * 2, 1) * 9)) - 0.5) * 0.13 * smooth(R, R * 1.6, r) + (Math.abs(Math.sin(a * 23 + r * 6)) - 0.5) * 0.04 * smooth(R, R * 1.6, r);
    const crinkle = (fbm(x * 5, y * 5, 2, 5) - 0.5) * 0.08 * smooth(R * 0.95, R * 1.2, r);
    const pull = r > R ? 1 - 0.1 * smooth(R, R * 1.6, r) : 1;
    p.setXYZ(i, x * pull, y * pull, lift + crease + crinkle);
  }
  rg.computeVertexNormals();
  g.dispose();
  const tex = canvasTexture('paper', 512, 512, (u, v) => {
    const n = fbm(u * 30, v * 30, 9, 3);
    let c = mix(hex(0xefe3cc), hex(0xd9c6a4), n);
    const spot = fbm(u * 6 + 2, v * 6, 4, 4);
    c = mix(c, hex(0xb87532), smooth(0.7, 0.85, spot) * 0.55);
    return c.map(Math.round);
  });
  const m = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.72, side: THREE.DoubleSide, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = true; m.castShadow = true;
  return m;
}

/* ---------- productos de la casa */
function remolinoTex() {
  return canvasTexture('remolino', 512, 128, (u, v) => {
    const n = fbm(u * 40, v * 6, 1, 4);
    let c = mix(hex(0xf6c45a), hex(0xe7a133), n);
    c = mix(c, hex(0xb5621a), smooth(0.72, 1, v + (n - 0.5) * 0.3));
    c = mix(c, hex(0x7c3a0e), smooth(0.88, 1, v) * 0.7);
    c = mix(c, hex(0xc0531c), smooth(0.68, 0.85, fbm(u * 90, v * 20, 4, 2)) * 0.35);
    return c.map(Math.round);
  }, { repeat: true });
}
function croqueta(seed = 1) {
  const geo = new THREE.CapsuleGeometry(0.16, 0.2, 14, 32);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); const n = v.clone().normalize();
    const d = (fbm(v.x * 18 + seed, v.y * 18, v.z * 18, 3) - 0.5) * 0.06 + (hash(i, seed, 3) - 0.5) * 0.018;
    v.addScaledVector(n, d); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const tex = canvasTexture(`croqueta-${seed}`, 256, 256, (u, v) => { const n = fbm(u * 30, v * 30, seed, 4); let c = mix(hex(0xa75a1d), hex(0x5e2a0c), smooth(0.3, 0.8, n)); c = mix(c, hex(0xd89647), smooth(0.68, 0.88, fbm(u * 70, v * 70, 3, 2)) * 0.55); return c.map(Math.round); });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, bumpMap: tex, bumpScale: 4 }));
  m.castShadow = true;
  return m;
}
/* ================================================================== HAMBURGUESA */
function resample(pts, n) {
  const seg = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); tot += d; }
  const out = [];
  for (let k = 0; k <= n; k++) {
    let d = (k / n) * tot, i = 0;
    while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
    const t = seg[i] ? d / seg[i] : 0;
    out.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]);
  }
  return out;
}
function lathe(profile, segs = 72, n = 48) {
  return new THREE.LatheGeometry(resample(profile, n).map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), segs);
}
function colorize(geo, fn) {
  const p = geo.attributes.position; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] = (c[0] / 255) ** 2.2; col[i * 3 + 1] = (c[1] / 255) ** 2.2; col[i * 3 + 2] = (c[2] / 255) ** 2.2; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
function displace(geo, amp, freq, seed = 0, mask) {
  const p = geo.attributes.position; geo.computeVertexNormals(); const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = mask ? mask(x, y, z) : 1;
    const d = (fbm(x * freq + seed, y * freq, z * freq, 4) - 0.5) * amp * k;
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

function burgerParts() {
  const BR = 1.0;
  // pan de abajo: corteza fuera, miga arriba
  const bunCrust = (u, v, seed) => { const n = fbm(u * 40, v * 8, seed, 4); let c = mix(hex(0xc8781f), hex(0x8f4510), smooth(0.25, 0.85, n)); c = mix(c, hex(0xe7a54a), smooth(0.7, 0.95, fbm(u * 70, v * 14, 3, 2)) * 0.4); return c; };
  const bottomGeo = lathe([[0, 0], [0.6 * BR, 0], [0.88 * BR, 0.02], [0.98 * BR, 0.08], [1.02 * BR, 0.18], [1.0 * BR, 0.27], [0.96 * BR, 0.3], [0.6 * BR, 0.31], [0, 0.31]], 120, 70);
  displace(bottomGeo, 0.02, 3, 1);
  colorize(bottomGeo, (x, y, z) => {
    const r = Math.hypot(x, z); const isCrumb = y > 0.285 && r < 0.95;
    const n = fbm(x * 6, y * 6, z * 6, 4);
    if (isCrumb) return mix(hex(0xf1d9a6), hex(0xd9b276), fbm(x * 14, z * 14, 2, 4)).map((k) => k * (0.9 + 0.15 * noise3(x * 40, z * 40)));
    return mix(hex(0xd88a2c), hex(0x96490f), smooth(0.3, 0.8, n));
  });
  const bunBottom = new THREE.Mesh(bottomGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, clearcoat: 0.2 }));

  // carne: entraña de vaca vieja
  const pattyGeo = lathe([[0, 0], [0.9, 0], [1.06, 0.03], [1.1, 0.14], [1.07, 0.25], [0.92, 0.29], [0, 0.3]], 140, 70);
  displace(pattyGeo, 0.08, 4.5, 4);
  displace(pattyGeo, 0.025, 16, 8);
  colorize(pattyGeo, (x, y, z) => {
    const n = fbm(x * 5, y * 5, z * 5, 5), m = fbm(x * 16, y * 16, z * 16, 3);
    let c = mix(hex(0x5a2614), hex(0x2a110a), smooth(0.3, 0.75, n));
    c = mix(c, hex(0x8a4424), smooth(0.66, 0.85, m) * 0.6);
    c = mix(c, hex(0x140806), smooth(0.6, 0.85, fbm(x * 3 + 4, y * 9, z * 3, 3)) * 0.75);
    return c;
  });
  const patty = new THREE.Mesh(pattyGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.4 }));

  // cheddar ahumado fundido
  const chGeo = new THREE.PlaneGeometry(2.0, 2.0, 60, 60); chGeo.rotateX(-Math.PI / 2); chGeo.rotateY(0.35);
  {
    const p = chGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); const r = Math.hypot(x, z);
      const over = Math.max(0, r - 0.98);
      p.setY(i, -over * over * 1.7 - over * 0.25 + (fbm(x * 3, z * 3, 6) - 0.5) * 0.03);
      if (over > 0) { const s = 1 - over * 0.12; p.setX(i, x * s); p.setZ(i, z * s); }
    }
    chGeo.computeVertexNormals();
  }
  const cheese = new THREE.Mesh(chGeo, new THREE.MeshPhysicalMaterial({ color: 0xf39a12, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.5, sheenColor: new THREE.Color(0xffd27a), side: THREE.DoubleSide }));

  // bacon crujiente
  const baconTex = canvasTexture('bacon', 512, 128, (u, v) => {
    const stripe = Math.sin(v * Math.PI * 5 + fbm(u * 8, v * 3, 1) * 3);
    let c = mix(hex(0x9c2a1a), hex(0x5a150c), fbm(u * 20, v * 5, 4, 4));
    c = mix(c, hex(0xf0c9a2), smooth(0.55, 0.85, stripe) * 0.85);
    c = mix(c, hex(0x3a0d06), smooth(0.85, 1, Math.abs(v - 0.5) * 2) * 0.6);
    return c.map(Math.round);
  });
  const bacon = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(2.1, 0.36, 90, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.07 * Math.sin(x * 7 + k * 2) + 0.03 * Math.sin(x * 17 + y * 4) + (fbm(x * 4, y * 4, k) - 0.5) * 0.04); }
    g.computeVertexNormals(); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: baconTex, roughness: 0.48, clearcoat: 0.4, side: THREE.DoubleSide }));
    m.rotation.y = -0.6 + k * 0.55; m.position.set((k - 1) * 0.12, 0.02 * k, (k - 1) * 0.25); m.scale.set(0.95, 1, 1);
    bacon.add(m);
  }

  // mermelada casera de bacon y cebolla caramelizada
  const jamGeo = new THREE.SphereGeometry(0.86, 96, 48); jamGeo.scale(1, 0.16, 1);
  displace(jamGeo, 0.18, 5, 9);
  const jamTex = canvasTexture('jam', 256, 256, (u, v) => { const n = fbm(u * 30, v * 30, 7, 4); let c = mix(hex(0x6e2c0c), hex(0x3a1406), n); c = mix(c, hex(0xc4762a), smooth(0.72, 0.9, fbm(u * 50, v * 50, 2, 3)) * 0.7); return c.map(Math.round); });
  const jam = new THREE.Mesh(jamGeo, new THREE.MeshPhysicalMaterial({ map: jamTex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 }));

  // pan brioche de mantequilla con sésamo
  const topTex = canvasTexture('bun-top', 512, 256, (u, v) => {
    const crumb = mix(hex(0xf1d9a6), hex(0xe2bf80), fbm(u * 60, v * 20, 2, 4));
    let c = bunCrust(u, v, 7);
    c = mix(c, hex(0x6e300b), smooth(0.0, 0.35, 0.35 - v) * 0.0);
    c = mix(c, crumb, smooth(0.9, 0.95, v));
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
  const prof = [[0, 0], [0.9 * BR, 0], [1.02 * BR, 0.035]];
  for (let i = 0; i <= 28; i++) { const a = (i / 28) * (Math.PI / 2); prof.push([Math.max(0.0001, Math.cos(a) * 1.05 * BR), 0.09 + Math.sin(a) * Math.pow(Math.sin(a), 0.15) * 0.7]); }
  prof.push([0, 0.79]);
  const topGeo = lathe(prof, 96);
  displace(topGeo, 0.03, 2.5, 3);
  const bunTop = new THREE.Mesh(topGeo, new THREE.MeshPhysicalMaterial({ map: topTex, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color(0xffd9a0) }));
  // sésamo
  const seedGeo = new THREE.SphereGeometry(0.03, 10, 8); seedGeo.scale(1, 0.45, 0.6);
  const seeds = new THREE.InstancedMesh(seedGeo, new THREE.MeshStandardMaterial({ color: 0xf6e7c2, roughness: 0.5 }), 90);
  const rr = mulberry(42), mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 90; i++) {
    const a = rr() * Math.PI * 2, el = Math.acos(1 - rr() * 0.75);
    const nrm = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
    const pos = new THREE.Vector3(nrm.x * 1.04, 0.08 + nrm.y * 0.72, nrm.z * 1.04).addScaledVector(nrm, 0.012);
    qq.setFromUnitVectors(up, nrm).multiply(new THREE.Quaternion().setFromAxisAngle(up, rr() * 6));
    mtx.compose(pos, qq, new THREE.Vector3(1, 1, 1)); seeds.setMatrixAt(i, mtx);
  }
  bunTop.add(seeds);

  const layers = [
    { obj: bunBottom, y: 0, label: 'Pan brioche de mantequilla' },
    { obj: patty, y: 0.3, label: 'Vaca vieja madurada · 180 g' },
    { obj: cheese, y: 0.6, label: 'Cheddar ahumado' },
    { obj: bacon, y: 0.66, label: 'Bacon crujiente' },
    { obj: jam, y: 0.78, label: 'Mermelada casera de bacon' },
    { obj: bunTop, y: 0.84, label: 'Brioche con sésamo' },
  ];
  layers.forEach((l) => l.obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }));
  return layers;
}

/* ================================================================== TOSTA DE BACALAO GRATINADO */
function tostaParts() {
  const shape = new THREE.Shape();
  const pts = 40;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5);
    const x = Math.cos(a) * 1.25 * r, y = Math.sin(a) * 0.62 * r;
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  }
  const breadGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.07, bevelSegments: 4, curveSegments: 48 });
  breadGeo.rotateX(-Math.PI / 2); breadGeo.computeBoundingBox();
  displace(breadGeo, 0.04, 3, 21);
  colorize(breadGeo, (x, y, z) => {
    const top = y > 0.2; const n = fbm(x * 5, y * 5, z * 5, 4);
    if (top) {
      let c = mix(hex(0xe2b066), hex(0xb9772c), fbm(x * 9, z * 9, 3, 4));
      c = mix(c, hex(0x7a3a10), smooth(0.6, 0.85, fbm(x * 4 + 2, z * 4, 6, 3)) * 0.7);
      return c.map((k) => k * (0.88 + 0.18 * noise3(x * 40, z * 40)));
    }
    return mix(hex(0xb8661f), hex(0x6d3510), smooth(0.3, 0.8, n));
  });
  const bread = new THREE.Mesh(breadGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));

  // lascas de bacalao
  const cod = new THREE.Group();
  const flakeBase = new THREE.SphereGeometry(0.24, 28, 16); flakeBase.scale(1.3, 0.38, 0.8);
  const rr = mulberry(77);
  for (let i = 0; i < 11; i++) {
    const g = flakeBase.clone(); displace(g, 0.09, 6, i * 3);
    colorize(g, (x, y, z) => { const l = Math.abs(Math.sin((x + z) * 26 + i)); return mix(hex(0xfbf6ec), hex(0xe9dcc5), smooth(0.6, 1, l) * 0.8 + fbm(x * 9, z * 9, i, 2) * 0.2); });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.3, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) }));
    const a = rr() * Math.PI * 2, r = Math.sqrt(rr());
    m.position.set(Math.cos(a) * r * 0.8, rr() * 0.05, Math.sin(a) * r * 0.34);
    m.rotation.set((rr() - 0.5) * 0.4, rr() * Math.PI, (rr() - 0.5) * 0.4);
    cod.add(m);
  }
  // gratinado
  const grat = new THREE.SphereGeometry(1, 96, 32, 0, Math.PI * 2, 0, Math.PI / 2); grat.scale(1.08, 0.24, 0.54);
  displace(grat, 0.1, 5, 13);
  colorize(grat, (x, y, z) => {
    const n = fbm(x * 6, z * 6, 4, 5), b = fbm(x * 3 + 5, z * 3, 1, 3);
    let c = mix(hex(0xf2c66a), hex(0xd98f2e), n);
    c = mix(c, hex(0xa2531a), smooth(0.5, 0.75, b) * 0.9);
    c = mix(c, hex(0x4e200a), smooth(0.7, 0.88, b) * 0.75);
    c = mix(c, hex(0xfff0c8), smooth(0.8, 0.95, fbm(x * 14, z * 14, 9, 2)) * 0.5);
    return c;
  });
  const gratin = new THREE.Mesh(grat, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 }));
  const all = [bread, cod, gratin];
  all.forEach((o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }));
  return [
    { obj: bread, y: 0, label: 'Pan tostado' },
    { obj: cod, y: 0.3, label: 'Bacalao' },
    { obj: gratin, y: 0.26, label: 'Gratinado' },
  ];
}

/* ================================================================== PAPAS REMOLINO (en trozos) */
function remolinoParts() {
  const turns = 9, len = 1.85, rIn = 0.03, rOut = 0.36, SEG = 9;
  const tex = remolinoTex();
  const rmat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.4, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0xffd080) });
  const parts = [];
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.5, 12), new THREE.MeshStandardMaterial({ color: 0xd9b57f, roughness: 0.8 }));
  stick.castShadow = true;
  parts.push({ obj: stick, y: 0, label: 'Patata natural', stick: true });
  for (let sgi = 0; sgi < SEG; sgi++) {
    const NU = 60, NV = 10, pos = [], uv = [];
    for (let i = 0; i <= NU; i++) {
      const t = (sgi + i / NU) / SEG, th = t * turns * Math.PI * 2;
      const swell = Math.sin(Math.PI * clamp(t * 1.08 - 0.04)) ** 0.6;
      for (let j = 0; j <= NV; j++) {
        const v = j / NV, r = rIn + (rOut * (0.55 + 0.45 * swell) - rIn) * v;
        const wave = 0.03 * Math.sin(th * 3 + v * 4) * v + (fbm(th * 0.7, v * 3, 2, 3) - 0.5) * 0.05 * v;
        pos.push(Math.cos(th) * r, -len / 2 + t * len + (v - 0.5) * 0.09 + wave, Math.sin(th) * r);
        uv.push(t * turns, v);
      }
    }
    const idx = [];
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rmat); m.castShadow = true;
    parts.push({ obj: m, y: 0, label: null });
  }
  return parts;
}

/* ================================================================== RULETA MIANKA */
function vmat(opts) { return new THREE.MeshPhysicalMaterial({ vertexColors: true, ...opts }); }
function mk(geo, m) { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; }
function ruletaParts() {
  const parts = [];
  // fuente de barro
  const plateGeo = lathe([[0, 0], [1.45, 0], [1.62, 0.05], [1.72, 0.16], [1.66, 0.18], [1.5, 0.1], [0, 0.09]], 128, 40);
  colorize(plateGeo, (x, y, z) => { const n = fbm(x * 4, y * 4, z * 4, 4); return y > 0.085 && Math.hypot(x, z) < 1.5 ? mix(hex(0x7a3418), hex(0x5c2410), n) : mix(hex(0x8c4220), hex(0x5a2410), n); });
  const plate = mk(plateGeo, vmat({ roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
  parts.push({ obj: plate, label: null, base: true });
  const rr = mulberry(9);
  const place = (i) => { const a = (i / 7) * Math.PI * 2 - Math.PI / 2; return { a, x: Math.cos(a) * 0.95, z: Math.sin(a) * 0.95 }; };
  const group = (i, label, build) => { const g = new THREE.Group(); const { a, x, z } = place(i); g.position.set(x * 1.05, 0.1, z * 1.05); g.rotation.y = -a; g.scale.setScalar(1.3); build(g); parts.push({ obj: g, label, ang: a }); };

  // 1 lacón (lonchas con pimentón)
  group(0, 'Lacón', (g) => {
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.035, 40, 1); geo.scale(1, 1, 0.7);
      const pp = geo.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, pp.getY(i) + 0.06 * Math.sin(x * 5 + k) * Math.cos(z * 4)); } geo.computeVertexNormals();
      colorize(geo, (x, y, z) => { const r = Math.hypot(x / 0.3, z / 0.21); let c = mix(hex(0xe9a99a), hex(0xd6857a), fbm(x * 8, z * 8, k, 3)); c = mix(c, hex(0xf5e3d2), smooth(0.85, 0.97, r)); c = mix(c, hex(0xb5261a), noise3(x * 60, z * 60, k) > 0.8 ? 0.9 : 0); return c; });
      const m = mk(geo, vmat({ roughness: 0.5, clearcoat: 0.4 })); m.position.set((k - 1) * 0.12, k * 0.035, (k - 1) * 0.05); m.rotation.y = k * 0.5; g.add(m);
    }
  });
  // 2 croquetones
  group(1, 'Croquetones', (g) => { for (let k = 0; k < 2; k++) { const c = croqueta(3 + k * 6); c.rotation.set(Math.PI / 2, 0, k * 0.5 + 0.3); c.position.set((k - 0.5) * 0.3, 0.15, 0); g.add(c); } });
  // 3 rabas
  group(2, 'Rabas del Cantábrico', (g) => {
    for (let k = 0; k < 5; k++) {
      const geo = new THREE.TorusGeometry(0.12, 0.05, 14, 28); displace(geo, 0.035, 14, k);
      colorize(geo, (x, y, z) => mix(hex(0xf0c46e), hex(0xc9862e), fbm(x * 20, y * 20, z * 20 + k, 3)));
      const m = mk(geo, vmat({ roughness: 0.75 })); m.position.set((rr() - 0.5) * 0.45, 0.05 + k * 0.03, (rr() - 0.5) * 0.35); m.rotation.set(Math.PI / 2 + (rr() - 0.5) * 0.7, 0, rr() * 3); g.add(m);
    }
  });
  // 4 setas
  group(3, 'Setas', (g) => {
    for (let k = 0; k < 3; k++) {
      const cap = lathe([[0, 0], [0.17, 0.0], [0.2, 0.03], [0.18, 0.08], [0.1, 0.12], [0, 0.13]], 36, 20); displace(cap, 0.02, 8, k);
      colorize(cap, (x, y, z) => { let c = mix(hex(0x6e4424), hex(0x3e2412), fbm(x * 10, y * 10, z * 10, 3)); return mix(c, hex(0x3a7a1e), noise3(x * 50, y * 50, z * 50 + k) > 0.82 ? 0.9 : 0); });
      const m = mk(cap, vmat({ roughness: 0.25, clearcoat: 0.9 })); m.position.set((k - 1) * 0.22, 0.05, (k % 2) * 0.12); m.rotation.set((rr() - 0.5) * 0.6, rr() * 3, (rr() - 0.5) * 0.6); m.scale.setScalar(1.1); g.add(m);
    }
  });
  // 5 alitas
  group(4, 'Alitas de pollo', (g) => {
    for (let k = 0; k < 2; k++) {
      const geo = new THREE.CapsuleGeometry(0.1, 0.32, 10, 20);
      const pp = geo.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); pp.setX(i, pp.getX(i) * (1 + 0.35 * Math.cos(y * 6)) + y * y * 0.6); } geo.computeVertexNormals(); displace(geo, 0.03, 9, k);
      colorize(geo, (x, y, z) => { let c = mix(hex(0xc8701f), hex(0x8a3a10), fbm(x * 9, y * 9, z * 9 + k, 4)); return mix(c, hex(0x4a1c08), smooth(0.72, 0.9, fbm(x * 16, y * 16, z * 16, 2)) * 0.6); });
      const m = mk(geo, vmat({ roughness: 0.3, clearcoat: 0.8 })); m.rotation.set(Math.PI / 2, 0, (k - 0.5) * 0.9); m.position.set((k - 0.5) * 0.28, 0.1, 0); g.add(m);
    }
  });
  // 6 chorizo frito
  group(5, 'Chorizo frito', (g) => {
    for (let k = 0; k < 5; k++) {
      const geo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 28); displace(geo, 0.012, 20, k);
      colorize(geo, (x, y, z) => { const r = Math.hypot(x, z); let c = mix(hex(0xb2321c), hex(0x7a1a0e), fbm(x * 20, y * 20, z * 20, 3)); c = mix(c, hex(0xf2d6c0), noise3(x * 45, z * 45, k) > 0.76 && Math.abs(y) > 0.02 ? 0.85 : 0); return mix(c, hex(0x4a0e06), smooth(0.09, 0.11, r) * 0.7); });
      const m = mk(geo, vmat({ roughness: 0.3, clearcoat: 0.9 })); m.position.set((rr() - 0.5) * 0.4, 0.04 + k * 0.012, (rr() - 0.5) * 0.3); m.rotation.set((rr() - 0.5) * 0.5, 0, (rr() - 0.5) * 0.5); g.add(m);
    }
  });
  // 7 tigres (mejillones rellenos y rebozados)
  group(6, 'Tigres', (g) => {
    for (let k = 0; k < 2; k++) {
      const shell = new THREE.SphereGeometry(0.2, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); shell.scale(1.25, 0.6, 0.62);
      colorize(shell, (x, y, z) => mix(hex(0x1c1f2a), hex(0x2d3346), fbm(x * 14, y * 14, z * 14, 3)));
      const s1 = mk(shell, vmat({ roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }));
      const fill = new THREE.SphereGeometry(0.19, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2); fill.scale(1.18, 0.45, 0.55); displace(fill, 0.04, 12, k);
      colorize(fill, (x, y, z) => mix(hex(0xe39a3e), hex(0xa5571a), fbm(x * 18, y * 18, z * 18 + k, 3)));
      const f1 = mk(fill, vmat({ roughness: 0.8 }));
      const t = new THREE.Group(); t.add(s1, f1); t.position.set((k - 0.5) * 0.36, 0.12, 0); t.rotation.y = k * 0.6; g.add(t);
    }
  });
  return parts;
}

/* ================================================================== ESCENA GENÉRICA "SE MONTA CON EL SCROLL" */
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const KINDS = {
  tarta: { label: 'Tarta casera de queso · 5,80 €', cam: { d: 6.6, y: 2.7, look: 0.5, fov: 30, exD: 2.2 } },
  burger: { label: 'Hamburguesa de entraña · 13,50 €', cam: { d: 8.4, y: 3.2, look: 1.1, fov: 30, exD: 2.4 } },
  tosta: { label: 'Tosta de bacalao gratinado · 4,30 €', cam: { d: 5.6, y: 2.5, look: 0.25, fov: 30, exD: 1.8 } },
  remolino: { label: 'Papas remolino · 6 €', cam: { d: 5.6, y: 1.0, look: 0.2, fov: 32, exD: 1.6 } },
  ruleta: { label: 'Ruleta Mianka · 42 € · para 3', cam: { d: 5.9, y: 4.1, look: 0.0, fov: 32, exD: 2.0 } },
};

function buildKind(kind) {
  const rnd = mulberry(kind.length * 977);
  const items = [];
  if (kind === 'tarta') {
    const mats = cakeMaterials();
    const paper = paperMesh();
    paper.scale.setScalar(0.92);
    items.push({ obj: paper, home: new THREE.Vector3(0, 0.002, 0), ex: new THREE.Vector3(0, -0.6, 0), exRot: paper.rotation.clone(), scaleIn: true, scaleTo: 0.92, a: 0, b: 0.3 });
    const N = 8, step = (Math.PI * 2) / N;
    for (let i = 0; i < N; i++) {
      const t0 = Math.PI / 2 - step / 2 + i * step, tm = t0 + step / 2;
      const geo = wedgeGeometry(t0, step);
      const c = new THREE.Vector3(Math.cos(tm) * R * 0.55, H / 2, Math.sin(tm) * R * 0.55);
      geo.translate(-c.x, -c.y, -c.z);
      const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.receiveShadow = true;
      const dir = new THREE.Vector3(Math.cos(tm), 0, Math.sin(tm));
      const order = [0, 4, 2, 6, 1, 5, 3, 7].indexOf(i);
      items.push({ obj: m, home: c, ex: c.clone().addScaledVector(dir, 1.5 + rnd() * 1.1).add(new THREE.Vector3(0, 0.8 + rnd() * 1.6, 0)), exRot: new THREE.Euler((rnd() - 0.5) * 2.2, (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 2.2), a: 0.05 + order * 0.06, b: 0.35 + order * 0.06, wedge: i });
    }
  } else if (kind === 'burger') {
    burgerParts().forEach((l, i) => items.push({ obj: l.obj, home: new THREE.Vector3(0, l.y, 0), ex: new THREE.Vector3(0, l.y + i * 0.46 + 0.4, 0), exRot: new THREE.Euler((hash(i, 2, 3) - 0.5) * 0.5, (hash(i, 9, 4) - 0.5) * 1.2, (hash(i, 7, 1) - 0.5) * 0.5), label: l.label, a: 0.08 + i * 0.1, b: 0.28 + i * 0.1 }));
  } else if (kind === 'tosta') {
    tostaParts().forEach((l, i) => items.push({ obj: l.obj, home: new THREE.Vector3(0, l.y, 0), ex: new THREE.Vector3(0, l.y + 0.7 + i * 0.75, 0), exRot: new THREE.Euler((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 0.7), label: l.label, a: 0.08 + i * 0.2, b: 0.32 + i * 0.2 }));
  } else if (kind === 'remolino') {
    const ps = remolinoParts();
    ps.forEach((l, i) => {
      if (l.stick) items.push({ obj: l.obj, home: new THREE.Vector3(), ex: new THREE.Vector3(0, -2.6, 0), exRot: new THREE.Euler(), label: 'El pincho', a: 0.02, b: 0.18 });
      else { const k = i - 1; const a = k * 2.1; items.push({ obj: l.obj, home: new THREE.Vector3(), ex: new THREE.Vector3(Math.cos(a) * (1.4 + rnd()), (k - 4) * 0.35 + 0.3, Math.sin(a) * (1.0 + rnd()) * 0.6), exRot: new THREE.Euler((rnd() - 0.5) * 1.6, (rnd() - 0.5) * 3, (rnd() - 0.5) * 1.6), label: k === 0 ? 'Patata en espiral' : k === 8 ? 'Recién frita' : null, a: 0.14 + k * 0.065, b: 0.32 + k * 0.065 }); }
    });
  } else if (kind === 'ruleta') {
    ruletaParts().forEach((l, i) => {
      if (l.base) { items.push({ obj: l.obj, home: new THREE.Vector3(), ex: new THREE.Vector3(0, -0.8, 0), exRot: new THREE.Euler(), scaleIn: true, a: 0, b: 0.2 }); return; }
      const home = l.obj.position.clone(); const dir = new THREE.Vector3(Math.cos(l.ang), 0, Math.sin(l.ang));
      items.push({ obj: l.obj, home, homeRotY: l.obj.rotation.y, ex: home.clone().addScaledVector(dir, 1.6).add(new THREE.Vector3(0, 1.6 + rnd(), 0)), exRot: new THREE.Euler((rnd() - 0.5) * 1.5, l.obj.rotation.y + (rnd() - 0.5) * 2, (rnd() - 0.5) * 1.5), label: l.label, a: 0.12 + (i - 1) * 0.095, b: 0.3 + (i - 1) * 0.095 });
    });
  }
  return items;
}

export async function initShowcase(container, kind, { reduce = false, onFrame } = {}) {
  const cfg = KINDS[kind];
  const stage = makeStage(container, { fov: cfg.cam.fov });
  const { scene, camera } = stage;
  const root = new THREE.Group(); scene.add(root);
  const spin = new THREE.Group(); root.add(spin);
  scene.add(shadowCatcher(-0.01, 40, kind === 'burger' ? 0.45 : 0.3));
  await nextFrame();
  const items = buildKind(kind);
  items.forEach((it) => { if (!it.homeRot) it.homeRot = it.obj.rotation.clone(); spin.add(it.obj); });
  if (kind === 'tosta') spin.scale.setScalar(1.08);
  await texturesReady();
  await nextFrame();

  const state = { slice: -1, p: reduce ? 1 : 0, mx: 0, tmx: 0, my: 0, tmy: 0, active: false, mobile: false };
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), tmp = new THREE.Vector3(), e = new THREE.Euler();
  let t = 0;
  const layout = () => { state.mobile = container.clientWidth < 520; };
  layout(); new ResizeObserver(layout).observe(container);

  const update = (dt) => {
    t += dt;
    state.mx += (state.tmx - state.mx) * 0.07; state.my += (state.tmy - state.my) * 0.07;
    const p = state.p;
    let built = 0;
    for (const it of items) {
      const k = clamp((p - it.a) / (it.b - it.a));
      const kk = easeOutBack(k);
      built += k;
      it.k = k;
      it.obj.position.lerpVectors(it.ex, it.home, kk);
      if (k < 1) it.obj.position.y += Math.sin(t * 1.2 + it.a * 30) * 0.05 * (1 - k);
      qa.setFromEuler(it.exRot); qb.setFromEuler(it.homeRot); it.obj.quaternion.slerpQuaternions(qa, qb, clamp(kk));
      if (it.scaleIn) it.obj.scale.setScalar(Math.max(0.001, easeOutBack(k)) * (it.scaleTo || 1));
    }
    const done = smooth(0.82, 0.95, p);
    // giro lento, más vivo mientras se monta
    spin.rotation.y = (kind === 'ruleta' ? -0.35 : -0.45) + t * (kind === 'remolino' ? 0.35 : 0.1) + p * (kind === 'ruleta' ? 0.9 : 1.4) + state.mx * 0.45;
    spin.rotation.x = state.my * 0.08;
    if (kind === 'remolino') spin.rotation.z = -0.32;
    if (kind === 'tosta') spin.rotation.x = 0.12 + state.my * 0.08;
    if (kind === 'remolino') { root.position.y = 0.2; }
    // tarta: al final sale hacia ti la porción que mira a cámara, enseñando la crema
    if (kind === 'tarta') {
      const so = easeInOut(smooth(0.76, 1, p));
      if (so <= 0) state.slice = -1;
      else {
        const N = 8, step = (Math.PI * 2) / N;
        if (state.slice < 0) state.slice = ((Math.round(spin.rotation.y / step) % N) + N) % N;
        const w = items.find((i) => i.wedge === state.slice);
        const tm = Math.PI / 2 + state.slice * step;
        w.obj.position.x += Math.cos(tm) * 0.7 * so; w.obj.position.z += Math.sin(tm) * 0.7 * so;
        tmp.set(0, 0.38 * so, 1.0 * so).applyAxisAngle(Y_AXIS, -spin.rotation.y);
        w.obj.position.add(tmp);
        qa.setFromAxisAngle(Y_AXIS, 1.05 * so); w.obj.quaternion.premultiply(qa);
        e.set(0.22 * so, 0, 0); qa.setFromEuler(e); w.obj.quaternion.premultiply(qa);
      }
    }
    // cámara: se aleja mientras las piezas vuelan y se acerca al montarse
    const ex = 1 - smooth(0.05, 0.85, p);
    const c = cfg.cam, mob = state.mobile ? (kind === 'ruleta' ? 1.5 : kind === 'tarta' ? 1.25 : 1.15) : 1;
    camera.position.set(0, c.y + ex * 0.6, (c.d + ex * c.exD) * mob);
    camera.lookAt(0, c.look + ex * (kind === 'burger' ? 1.1 : kind === 'tosta' ? 0.7 : kind === 'remolino' ? 0 : 0.5), 0);
    return done;
  };

  // etiquetas: cada pieza enseña su nombre mientras vuela y la final al terminar
  const labelItems = items.filter((i) => i.label);
  const project = () => {
    const W = container.clientWidth, Hh = container.clientHeight;
    const out = labelItems.map((it) => {
      it.obj.getWorldPosition(tmp); tmp.y += 0.15; tmp.project(camera);
      const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * Hh;
      const o = (1 - smooth(0.55, 1, it.k)) * smooth(it.a - 0.08, it.a, state.p + 0.0001);
      return { text: it.label, x, y, o, side: x < W / 2 ? 'l' : 'r' };
    });
    return { parts: out, final: { text: cfg.label, o: smooth(0.82, 0.95, state.p) } };
  };

  let last = performance.now(), raf = 0;
  const loop = (now) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); stage.render(dt); onFrame?.();
    if (state.active) raf = requestAnimationFrame(loop);
  };
  return {
    state, project, labels: labelItems.map((i) => i.label), finalLabel: cfg.label,
    setActive(v) { state.active = v; if (v) { stage.attach(); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } } },
    pointer(x, y = 0) { state.tmx = x; state.tmy = y; },
    renderOnce() { update(0.016); stage.attach(); stage.render(0.016); onFrame?.(); },
    canvas: () => stage.renderer.domElement,
  };
}

/* ---------- modo "bake": genera todas las texturas para guardarlas como WebP */
export function bakeAll() {
  cakeMaterials(); paperMesh(); croqueta(3); croqueta(9); burgerParts(); remolinoTex();
  return Object.fromEntries(Object.entries(baked).map(([k, cv]) => [k, cv.toDataURL('image/png')]));
}

export function webglOK() {
  if (/[?&]nogl/.test(location.search)) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
