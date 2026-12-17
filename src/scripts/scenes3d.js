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

function canvasTexture(w, h, fn, { srgb = true, repeat = false } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(w, h); const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = fn(x / w, y / h); const i = (y * w + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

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

/* ------------------------------------------------------------------ renderer común */
function makeStage(container, { fov = 30, maxDpr = 1.75 } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  if (small) maxDpr = Math.min(maxDpr, 1.5);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc89a, 1.4); rim.position.set(5, 3, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x5a2a14, 0.55));

  const resize = () => {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(container);
  return { renderer, scene, camera, key, resize };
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
  const top = canvasTexture(1024, 1024, (u, v) => {
    const x = (u - 0.5) * 2, y = (v - 0.5) * 2, r = Math.hypot(x, y);
    const n = fbm(u * 7, v * 7, 0, 5), m = fbm(u * 22 + 3, v * 22, 2, 3);
    const ridge = 1 - Math.abs(fbm(u * 5 + 11, v * 5, 4, 4) * 2 - 1);
    let c = mix(hex(0x6b3210), burntA, smooth(0.3, 0.72, n));
    c = mix(c, hex(0xb56a24), smooth(0.6, 0.85, n) * 0.7 + smooth(0.72, 0.95, m) * 0.35);
    c = mix(c, burntA, smooth(0.82, 0.98, ridge) * 0.85);
    c = mix(c, burntA, smooth(0.8, 1, r) * 0.6);
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
  const topBump = canvasTexture(512, 512, (u, v) => { const g = Math.round(255 * (0.6 * fbm(u * 9, v * 9, 1, 5) + 0.4 * (1 - Math.abs(fbm(u * 5 + 11, v * 5, 4, 4) * 2 - 1)))); return [g, g, g]; }, { srgb: false });
  const side = canvasTexture(1024, 256, (u, v) => {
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
  const cut = canvasTexture(512, 512, (u, v) => {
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
  const cutBump = canvasTexture(256, 256, (u, v) => { const g = Math.round(255 * (noise3(u * 60, v * 60, 3) > 0.86 ? 0.2 : 0.5 + 0.3 * fbm(u * 12, v * 12))); return [g, g, g]; }, { srgb: false });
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
  const tex = canvasTexture(512, 512, (u, v) => {
    const n = fbm(u * 30, v * 30, 9, 3);
    let c = mix(hex(0xefe3cc), hex(0xd9c6a4), n);
    const spot = fbm(u * 6 + 2, v * 6, 4, 4);
    c = mix(c, hex(0xb87532), smooth(0.7, 0.85, spot) * 0.55);
    return c.map(Math.round);
  });
  const m = new THREE.Mesh(rg, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.75, side: THREE.DoubleSide, transmission: 0.25, thickness: 0.04 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.receiveShadow = true; m.castShadow = true;
  return m;
}

/* ---------- productos de la casa */
function remolino() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.5, 12), new THREE.MeshStandardMaterial({ color: 0xd9b57f, roughness: 0.8 }));
  stick.castShadow = true; g.add(stick);
  // espiral continua (helicoide) cortada de una patata
  const turns = 9, NU = 520, NV = 10, len = 1.85, rIn = 0.03, rOut = 0.36;
  const pos = [], uv = [];
  for (let i = 0; i <= NU; i++) {
    const t = i / NU, th = t * turns * Math.PI * 2;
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
  const tex = canvasTexture(512, 128, (u, v) => {
    const n = fbm(u * 40, v * 6, 1, 4);
    let c = mix(hex(0xf6c45a), hex(0xe7a133), n);
    c = mix(c, hex(0xb5621a), smooth(0.72, 1, v + (n - 0.5) * 0.3));
    c = mix(c, hex(0x7c3a0e), smooth(0.88, 1, v) * 0.7);
    c = mix(c, hex(0xc0531c), smooth(0.68, 0.85, fbm(u * 90, v * 20, 4, 2)) * 0.35);
    return c.map(Math.round);
  }, { repeat: true });
  const spiral = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.4, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color(0xffd080) }));
  spiral.castShadow = true; g.add(spiral);
  return g;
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
  const tex = canvasTexture(256, 256, (u, v) => { const n = fbm(u * 30, v * 30, seed, 4); let c = mix(hex(0xa75a1d), hex(0x5e2a0c), smooth(0.3, 0.8, n)); c = mix(c, hex(0xd89647), smooth(0.68, 0.88, fbm(u * 70, v * 70, 3, 2)) * 0.55); return c.map(Math.round); });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, bumpMap: tex, bumpScale: 4 }));
  m.castShadow = true;
  return m;
}
function cana() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.22, 0.95, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 1, thickness: 0.04, ior: 1.4, transparent: true, opacity: 0.3, side: THREE.DoubleSide, envMapIntensity: 1.4 }));
  const baseG = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 48), glass.material);
  baseG.position.y = -0.47;
  const beer = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.21, 0.74, 48), new THREE.MeshPhysicalMaterial({ color: 0xd88a10, roughness: 0.12, transmission: 0.1, thickness: 0.6, ior: 1.33, emissive: 0x6a2c00, emissiveIntensity: 0.3, clearcoat: 0.8 }));
  beer.position.y = -0.07;
  const foamGeo = new THREE.CylinderGeometry(0.27, 0.262, 0.2, 48, 4);
  const fp = foamGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i); if (y > 0.09) fp.setY(i, y + 0.05 * fbm(fp.getX(i) * 8, fp.getZ(i) * 8) + 0.03); }
  foamGeo.computeVertexNormals();
  const foam = new THREE.Mesh(foamGeo, new THREE.MeshPhysicalMaterial({ color: 0xfff6e4, roughness: 0.95, sheen: 1, sheenColor: new THREE.Color(0xffffff) }));
  foam.position.y = 0.4;
  [glass, baseG, beer, foam].forEach((m) => { m.castShadow = true; g.add(m); });
  return g;
}

/* ---------- escena de la portada */
export function initTarta(container, { reduce = false, onReady } = {}) {
  const { renderer, scene, camera } = makeStage(container, { fov: 28 });
  const mats = cakeMaterials();
  const world = new THREE.Group(); scene.add(world);
  const cake = new THREE.Group(); world.add(cake);
  scene.add(shadowCatcher(-0.02, 40, 0.3));

  const paper = paperMesh(); cake.add(paper);

  const N = 8, step = (Math.PI * 2) / N;
  const rnd = mulberry(1987);
  const wedges = [];
  for (let i = 0; i < N; i++) {
    const t0 = Math.PI / 2 - step / 2 + i * step;
    const geo = wedgeGeometry(t0, step);
    const tm = t0 + step / 2;
    const c = new THREE.Vector3(Math.cos(tm) * R * 0.55, H / 2, Math.sin(tm) * R * 0.55);
    geo.translate(-c.x, -c.y, -c.z);
    const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.receiveShadow = true;
    const dir = new THREE.Vector3(Math.cos(tm), 0, Math.sin(tm));
    const ex = {
      pos: c.clone().addScaledVector(dir, 1.6 + rnd() * 1.4).add(new THREE.Vector3((rnd() - 0.5) * 0.8, -0.4 + rnd() * 2.2, (rnd() - 0.5) * 0.6)),
      rot: new THREE.Euler((rnd() - 0.5) * 2.2, (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 2.2),
      delay: rnd() * 0.35,
    };
    m.userData = { home: c, dir, ex, tm };
    cake.add(m); wedges.push(m);
  }

  // productos
  const props = [];
  const addProp = (obj, home, spin, label) => { obj.userData = { home, spin, phase: rnd() * 6, label }; world.add(obj); props.push(obj); return obj; };
  const rem = addProp(remolino(), new THREE.Vector3(1.95, 1.45, -1.9), new THREE.Euler(0.15, 0, -0.55), 'remolino');
  const cr1 = addProp(croqueta(3), new THREE.Vector3(2.55, 0.35, 1.5), new THREE.Euler(0.3, 0.6, 1.45), 'croqueta');
  const cr2 = addProp(croqueta(9), new THREE.Vector3(-1.95, -0.05, 1.9), new THREE.Euler(-0.3, 1.2, 1.3), null);
  const beer = addProp(cana(), new THREE.Vector3(-3.5, -0.35, 0.1), new THREE.Euler(0.12, 0, 0.16), 'cana');
  rem.scale.setScalar(0.85);

  // estado
  const state = { intro: reduce ? 1 : 0, scroll: 0, mx: 0, my: 0, tmx: 0, tmy: 0, visible: true, mobile: false };
  const layout = () => {
    const w = container.clientWidth, h = container.clientHeight;
    state.mobile = w < 760 || w / h < 0.9;
    if (state.mobile) {
      camera.fov = 40; camera.position.set(0, 3.1, 9.4); world.position.set(0, -0.55, 0); world.scale.setScalar(0.92);
      rem.userData.home.set(1.45, 0.95, -1.6); beer.userData.home.set(-1.45, 0.75, -1.3); cr1.userData.home.set(1.3, -0.35, 1.7); cr2.userData.home.set(-1.25, -0.45, 1.9);
    } else {
      camera.fov = 28; camera.position.set(0, 2.75, 8.6); world.position.set(w / h > 1.5 ? 1.15 : 0.6, -0.25, 0); world.scale.setScalar(1);
      rem.userData.home.set(2.05, 1.0, -1.9); beer.userData.home.set(-3.5, -0.35, 0.1); cr1.userData.home.set(2.45, 0.1, 1.5); cr2.userData.home.set(-1.6, -0.55, 2.0);
    }
    camera.lookAt(world.position.x * 0.55, 0.3 + world.position.y, 0);
    camera.updateProjectionMatrix();
  };
  layout();
  new ResizeObserver(layout).observe(container);

  const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), e = new THREE.Euler();
  const tmp = new THREE.Vector3();
  let t = 0;
  const update = (dt) => {
    t += dt;
    state.mx += (state.tmx - state.mx) * 0.06; state.my += (state.tmy - state.my) * 0.06;
    const s = state.scroll;
    // 1 · reconstrucción (intro)
    for (const w of wedges) {
      const { home, ex, dir } = w.userData;
      const k = easeOutBack(clamp((state.intro - ex.delay) / (1 - 0.35)));
      w.position.lerpVectors(ex.pos, home, k);
      qa.setFromEuler(ex.rot); q.identity(); w.quaternion.slerpQuaternions(qa, q, clamp(k));
      // 3 · se deshace al bajar (último tramo del scroll)
      const out = easeInOut(smooth(0.62, 1, s));
      if (out > 0) {
        w.position.addScaledVector(dir, out * (2.4 + ex.delay * 4)).add(tmp.set(0, out * (ex.pos.y - 0.4) * 1.2, out * 1.2));
        e.set(ex.rot.x * out, ex.rot.y * out, ex.rot.z * out); qa.setFromEuler(e); w.quaternion.multiply(qa);
      }
    }
    // 2 · la porción de delante sale hacia ti
    const hero = wedges[0];
    const so = easeInOut(smooth(0.05, 0.45, s)) * (1 - smooth(0.62, 0.8, s) * 0.0);
    if (so > 0) {
      hero.position.add(tmp.set(0.55 * so, 0.75 * so, 1.6 * so));
      e.set(0.35 * so, -1.35 * so, 0.25 * so); qa.setFromEuler(e); hero.quaternion.premultiply(qa);
    }
    paper.scale.setScalar(lerp(0.001, 1, smooth(0.45, 1, state.intro)) * (1 - smooth(0.62, 0.9, s)) + 0.001);
    // giro suave + ratón
    cake.rotation.y = -0.25 + Math.sin(t * 0.25) * 0.05 + state.mx * 0.35 + s * 0.6;
    cake.rotation.x = state.my * 0.12;
    cake.position.y = Math.sin(t * 0.8) * 0.03;
    // productos flotando
    for (const p of props) {
      const { home, spin, phase } = p.userData;
      const pin = easeOutBack(clamp((state.intro - 0.25) / 0.75));
      const away = easeInOut(smooth(0.5, 0.95, s));
      p.position.set(
        home.x * (0.4 + 0.6 * pin) + state.mx * 0.25 * (home.z + 2) + home.x * away * 1.4,
        home.y + Math.sin(t * 0.9 + phase) * 0.09 - state.my * 0.15 * (home.z + 2) + away * (home.y > 0.5 ? 2 : -2),
        home.z,
      );
      p.rotation.set(spin.x + Math.sin(t * 0.6 + phase) * 0.12, spin.y + t * 0.35 + phase, spin.z + Math.cos(t * 0.5 + phase) * 0.08);
      p.visible = pin > 0.001;
      p.scale.setScalar((p === rem ? 0.85 : 1) * Math.max(0.001, pin));
    }
    camera.position.z = (state.mobile ? 9.4 : 8.6) - smooth(0.05, 0.45, s) * 1.1;
  };

  // etiquetas proyectadas (precios)
  const labelTargets = { tarta: () => wedges[0].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.55, 0)), remolino: () => rem.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0.1, 0.9, 0)), croqueta: () => cr1.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)), cana: () => beer.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.75, 0)) };
  const project = (name) => { const v = labelTargets[name](); v.project(camera); return { x: (v.x * 0.5 + 0.5) * container.clientWidth, y: (-v.y * 0.5 + 0.5) * container.clientHeight }; };

  let last = performance.now(), raf = 0, ready = false;
  const loop = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt);
    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady?.(); }
    if (state.visible && !reduce) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    state,
    project,
    setVisible(v) { state.visible = v; if (v && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    pointer(x, y) { state.tmx = x; state.tmy = y; },
    renderOnce() { update(0.016); renderer.render(scene, camera); },
  };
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
  const bottomTex = canvasTexture(512, 256, (u, v) => {
    const crumb = mix(hex(0xf1d9a6), hex(0xe2bf80), fbm(u * 60, v * 20, 2, 4));
    const c = mix(bunCrust(u, v, 1), crumb, smooth(0.62, 0.7, v));
    return c.map((k) => Math.round(clamp(k, 0, 255)));
  });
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
  const cheese = new THREE.Mesh(chGeo, new THREE.MeshPhysicalMaterial({ color: 0xf39a12, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.5, sheenColor: new THREE.Color(0xffd27a), side: THREE.DoubleSide, transmission: 0.08, thickness: 0.1 }));

  // bacon crujiente
  const baconTex = canvasTexture(512, 128, (u, v) => {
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
  const jamTex = canvasTexture(256, 256, (u, v) => { const n = fbm(u * 30, v * 30, 7, 4); let c = mix(hex(0x6e2c0c), hex(0x3a1406), n); c = mix(c, hex(0xc4762a), smooth(0.72, 0.9, fbm(u * 50, v * 50, 2, 3)) * 0.7); return c.map(Math.round); });
  const jam = new THREE.Mesh(jamGeo, new THREE.MeshPhysicalMaterial({ map: jamTex, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 }));

  // pan brioche de mantequilla con sésamo
  const topTex = canvasTexture(512, 256, (u, v) => {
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
    { obj: patty, y: 0.3, label: 'Entraña de vaca vieja · 200 g' },
    { obj: cheese, y: 0.6, label: 'Cheddar ahumado' },
    { obj: bacon, y: 0.66, label: 'Bacon crujiente' },
    { obj: jam, y: 0.78, label: 'Mermelada casera de bacon' },
    { obj: bunTop, y: 0.84, label: 'Brioche con sésamo' },
  ];
  layers.forEach((l) => l.obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }));
  return layers;
}

export function initBurger(container, { reduce = false } = {}) {
  const { renderer, scene, camera } = makeStage(container, { fov: 30 });
  scene.environmentIntensity = 0.45;
  const world = new THREE.Group(); scene.add(world);
  const burger = new THREE.Group(); world.add(burger);
  scene.add(shadowCatcher(-0.01, 40, 0.45));
  const layers = burgerParts();
  layers.forEach((l, i) => { burger.add(l.obj); l.rnd = { rx: (hash(i, 2, 3) - 0.5) * 0.5, rz: (hash(i, 7, 1) - 0.5) * 0.5, ry: (hash(i, 9, 4) - 0.5) * 1.2 }; });
  const fire = new THREE.PointLight(0xff6a1a, 2.2, 5, 1.8); fire.position.set(1.6, 0.2, 1.6); scene.add(fire);

  const state = { p: reduce ? 1 : 0, mx: 0, tmx: 0, visible: false, mobile: false };
  const layout = () => {
    const w = container.clientWidth, h = container.clientHeight;
    state.mobile = w / h < 0.9;
    camera.fov = state.mobile ? 38 : 30;
    camera.position.set(0, 3.2, state.mobile ? 9.5 : 8.6);
    camera.lookAt(0, 1.45, 0); camera.updateProjectionMatrix();
  };
  layout(); new ResizeObserver(layout).observe(container);

  let t = 0;
  const update = (dt) => {
    t += dt;
    state.mx += (state.tmx - state.mx) * 0.06;
    const p = state.p;
    const n = layers.length;
    const gap = 0.46;
    layers.forEach((l, i) => {
      // se monta de abajo arriba: cada capa baja a su sitio en su tramo
      const a = 0.12 + (i / n) * 0.55, b = a + 0.2;
      const k = easeOutBack(clamp((p - a) / (b - a)));
      const exY = l.y + i * gap + 0.4;
      l.obj.position.y = lerp(exY, l.y, k) + (1 - k) * Math.sin(t * 1.1 + i) * 0.04;
      l.obj.rotation.set(l.rnd.rx * (1 - k), l.rnd.ry * (1 - k), l.rnd.rz * (1 - k));
    });
    const press = smooth(0.86, 0.92, p) * (1 - smooth(0.92, 1, p));
    burger.scale.set(1 + press * 0.04, 1 - press * 0.06, 1 + press * 0.04);
    burger.rotation.y = -0.5 + p * 1.6 + t * 0.12 + state.mx * 0.5;
    world.position.y = -0.35;
    world.position.x = state.mobile ? 0.6 : 0;
    const ex = 1 - smooth(0.12, 0.85, p);
    const dist = (state.mobile ? 9.5 : 8.6) + ex * 2.4;
    camera.position.set(0, 3.2 + ex * 0.8, dist);
    camera.lookAt(0, 1.1 + ex * 1.15, 0);
    fire.intensity = 2.2 + Math.sin(t * 9) * 0.35 + Math.sin(t * 23) * 0.2;
  };
  const project = (i) => {
    const l = layers[i]; const v = new THREE.Vector3(); l.obj.getWorldPosition(v);
    v.x -= 1.12; v.y += 0.12; v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * container.clientWidth, y: (-v.y * 0.5 + 0.5) * container.clientHeight, o: 1 - smooth(0.12 + (i / layers.length) * 0.55 + 0.05, 0.12 + (i / layers.length) * 0.55 + 0.18, state.p) };
  };

  let last = performance.now(), raf = 0;
  const loop = (now) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); renderer.render(scene, camera);
    if (state.visible && !reduce) raf = requestAnimationFrame(loop);
  };
  return {
    state, project, labels: layers.map((l) => l.label),
    setVisible(v) { state.visible = v; if (v && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    pointer(x) { state.tmx = x; },
    renderOnce() { update(0.016); renderer.render(scene, camera); },
  };
}

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
