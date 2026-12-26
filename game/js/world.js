// Builds one city: ground, roads, buildings, landmark, lamps, sky and water. Units are metres. +z is south, +x is east.
'use strict';
THREE.ColorManagement.enabled = true;

const GRID = { nx: 6, nz: 5, pitch: 76, road: 12, walk: 3.5, size: 640 };
const HX = GRID.nx * GRID.pitch / 2, HZ = GRID.nz * GRID.pitch / 2;
const roadX = i => -HX + i * GRID.pitch, roadZ = j => -HZ + j * GRID.pitch;
const blockC = (i, j) => [roadX(i) + GRID.pitch / 2, roadZ(j) + GRID.pitch / 2];

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const pick = (r, a) => a[Math.floor(r() * a.length)];

// Collects many small shapes into one mesh, so a whole city draws in a few calls.
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  geo(g, m, color, uv) {
    const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv;
    const v = Batch.v, nm = Batch.nm.getNormalMatrix(m), col = Batch.col.set(color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b);
      if (uv) this.u.push(uv[0] + U.getX(i) * uv[2], uv[1] + U.getY(i) * uv[3]); else this.u.push(0, 0);
    }
    return this;
  }
  at(g, color, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, uv) {
    Batch.e.set(rx, ry, rz); Batch.q.setFromEuler(Batch.e);
    return this.geo(g, Batch.m.compose(Batch.a.set(x, y, z), Batch.q, Batch.b.set(sx, sy, sz)), color, uv);
  }
  box(color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.at(G.box, color, x, y, z, w, h, d, ry, rx, rz); }
  cyl(color, x, y, z, r, h, ry = 0, rx = 0, rz = 0) { return this.at(G.cyl, color, x, y, z, r, h, r, ry, rx, rz); }
  mesh(mat, cast = true, recv = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; this.p = this.n = this.c = this.u = null; return m;
  }
}
Batch.v = new THREE.Vector3(); Batch.a = new THREE.Vector3(); Batch.b = new THREE.Vector3(); Batch.nm = new THREE.Matrix3(); Batch.m = new THREE.Matrix4();
Batch.q = new THREE.Quaternion(); Batch.e = new THREE.Euler(0, 0, 0, 'YXZ'); Batch.col = new THREE.Color();

const G = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl: new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(), taper: new THREE.CylinderGeometry(.55, 1, 1, 8).toNonIndexed(),
  cone: new THREE.ConeGeometry(1, 1, 8).toNonIndexed(), ball: new THREE.IcosahedronGeometry(1, 1), quad: new THREE.PlaneGeometry(1, 1).toNonIndexed(),
  dome: new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(),
  gable: (() => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); return g; })()
};

function canvasTex(w, h, draw, repeat = true, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
// Facade tiles come in pairs: what you see by day, and which windows glow by night.
function facadePair(kind) {
  const W = 512, H = 512, r = rng(kind.length * 977 + kind.charCodeAt(0)), lit = [];
  const map = canvasTex(W, H, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,40,20,${r() * .05})`; g.fillRect(r() * W, r() * H, 4 + r() * 50, 6 + r() * 110); }
    if (kind === 'apt') {
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
        const x = a * 128, y = b * 128; g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + 118, 128, 10); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, y + 114, 128, 4);
        const balcony = (a + b) % 3 === 0; g.fillStyle = '#5a5148'; g.fillRect(x + 28, y + 26, 72, balcony ? 88 : 62); g.fillStyle = r() < .3 ? '#3c5a68' : '#27343c'; g.fillRect(x + 33, y + 31, 62, balcony ? 83 : 52);
        g.fillStyle = 'rgba(190,220,230,.28)'; g.beginPath(); g.moveTo(x + 33, y + 31); g.lineTo(x + 64, y + 31); g.lineTo(x + 33, y + 72); g.fill();
        g.fillStyle = '#d8d2c4'; g.fillRect(x + 62, y + 31, 4, balcony ? 83 : 52);
        if (balcony) { g.fillStyle = 'rgba(40,40,40,.75)'; for (let k = 0; k < 10; k++) g.fillRect(x + 16 + k * 10, y + 84, 3, 32); g.fillRect(x + 14, y + 82, 100, 4); if (r() < .7) { g.fillStyle = pick(r, ['#c8443a', '#3b77b5', '#e8b53a', '#4c9a6a']); g.fillRect(x + 24 + r() * 40, y + 86, 20, 24); } }
        else if (r() < .5) { g.fillStyle = '#d5d8d6'; g.fillRect(x + 92, y + 72, 28, 20); g.fillStyle = '#8b9290'; g.fillRect(x + 96, y + 76, 14, 12); }
        if (r() < .62) lit.push([x + 33, y + 31, 62, balcony ? 50 : 52]);
      }
    } else if (kind === 'office') {
      for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) {
        const x = a * 64, y = b * 64, s = r(); g.fillStyle = `rgb(${52 + s * 34},${86 + s * 40},${104 + s * 44})`; g.fillRect(x, y, 64, 64); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 4, y + 4, 24, 40);
        g.fillStyle = '#d9dedd'; g.fillRect(x, y + 48, 64, 16); g.fillStyle = 'rgba(20,30,34,.7)'; g.fillRect(x, y, 3, 64); if (r() < .5) lit.push([x + 4, y + 2, 58, 44]);
      }
    } else if (kind === 'fins') {
      for (let b = 0; b < 8; b++) { const y = b * 64; g.fillStyle = '#d8c3a4'; g.fillRect(0, y, W, 64); g.fillStyle = '#4a4038'; g.fillRect(0, y + 16, W, 34); for (let a = 0; a < 16; a++) { g.fillStyle = '#e4d2b4'; g.fillRect(a * 32, y, 9, 64); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(a * 32 + 9, y, 4, 64); if (r() < .4) lit.push([a * 32 + 13, y + 18, 18, 30]); } }
    } else if (kind === 'shop') {
      const cols = ['#c5452f', '#2f6ea5', '#e0a526', '#3f8a5a', '#7a4a8c', '#d8703a'];
      for (let a = 0; a < 4; a++) {
        const x = a * 128, open = r() < .75; g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 128, 150); g.fillStyle = pick(r, cols); g.fillRect(x + 6, 150, 116, 362); g.fillStyle = open ? '#2a2119' : '#8f9694'; g.fillRect(x + 16, 180, 96, 332);
        if (!open) { g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 16; k++) g.fillRect(x + 16, 184 + k * 20, 96, 5); }
        else { for (let s = 0; s < 4; s++) { g.fillStyle = '#6b5136'; g.fillRect(x + 18, 250 + s * 52, 92, 6); for (let k = 0; k < 9; k++) { g.fillStyle = pick(r, ['#e8c14a', '#d7503c', '#5aa7c9', '#f1ead8', '#6bb06a', '#e58ab0']); const hh = 16 + r() * 18; g.fillRect(x + 20 + k * 10, 250 + s * 52 - hh, 8, hh); } } lit.push([x + 16, 180, 96, 332]); }
      }
    } else if (kind === 'house') {
      g.fillStyle = 'rgba(80,50,30,.32)'; g.fillRect(0, 440, W, 72); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, W, 26);
      for (const x of [50, 330]) { g.fillStyle = '#f3efe4'; g.fillRect(x, 150, 132, 160); g.fillStyle = '#2b3a40'; g.fillRect(x + 10, 160, 112, 140); g.fillStyle = '#e8e2d4'; for (let k = 1; k < 6; k++) g.fillRect(x + 10 + k * 19, 160, 4, 140); g.fillRect(x + 10, 226, 112, 4); lit.push([x + 10, 160, 112, 140]); }
      g.fillStyle = '#6a3f26'; g.fillRect(212, 140, 92, 372); g.fillStyle = '#8a5a38'; g.fillRect(222, 154, 32, 160); g.fillRect(262, 154, 32, 160); g.fillStyle = '#e2c15a'; g.fillRect(288, 330, 8, 12);
    } else if (kind === 'tin') {
      for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,.17)'; g.fillRect(x, 0, 5, H); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 8, 0, 3, H); }
      for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(130,60,25,${.1 + r() * .25})`; g.fillRect(r() * W, r() * H, 20 + r() * 80, 20 + r() * 70); }
      g.fillStyle = '#4a3423'; g.fillRect(70, 190, 100, 322); g.fillStyle = pick(r, ['#b94b3a', '#3f7fa3']); g.fillRect(80, 200, 80, 312); g.fillStyle = '#2a2a26'; g.fillRect(300, 210, 110, 100); lit.push([304, 214, 102, 92], [80, 200, 40, 312]);
    }
  });
  const glow = canvasTex(W, H, g => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (const [x, y, w, h] of lit) { g.fillStyle = pick(r, ['#ffd48a', '#ffe7b8', '#ffc56b', '#e8f1ff', '#ffdca0']); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h * .75, w, h * .25); } });
  return { map, glow };
}
const FACADES = {};
const TILE = { apt: [12, 12.8], office: [16, 25.6], fins: [24, 27.2], shop: [16, 3.8], house: [9, 3.6], tin: [6.5, 3.2] };

const SKY = { // hour: zenith, horizon, sun colour, sun strength, ambient sky, ambient ground, ambient strength
  0: ['#070b1c', '#1a2038', '#8fa6d8', .28, '#3b4a78', '#1c1a22', .42], 5: ['#0d1430', '#33304a', '#8fa6d8', .25, '#46527e', '#221e24', .45], 6.3: ['#3f5f98', '#f0a878', '#ffb27a', .9, '#8fa3cf', '#5a4636', .7],
  8: ['#3f7fc4', '#dfe3da', '#ffe9c4', 2.1, '#bcd4ee', '#8a7458', .95], 13: ['#2f74c0', '#cfdfe6', '#fff6e2', 2.5, '#c6dcf2', '#927a5c', 1], 16.5: ['#3a74b4', '#f0dcb4', '#ffe0a8', 2.3, '#c4d0e0', '#927252', .95],
  18.1: ['#33508e', '#ff9d56', '#ff9a4c', 1.8, '#a898b8', '#7a5238', .8], 19: ['#1a2450', '#c0585a', '#d87a6a', .5, '#66689a', '#3a2c34', .6], 20: ['#0a1026', '#262a48', '#8fa6d8', .28, '#414f80', '#201d26', .46], 24: ['#070b1c', '#1a2038', '#8fa6d8', .28, '#3b4a78', '#1c1a22', .42]
};
const SKY_H = Object.keys(SKY).map(Number).sort((a, b) => a - b);

class City {
  constructor(id, scene, lowDetail) {
    const cfg = this.cfg = CITIES[id]; this.id = id; this.scene = scene; this.r = rng(id.charCodeAt(0) * 7919 + id.charCodeAt(1));
    this.group = new THREE.Group(); scene.add(this.group);
    this.boxes = []; this.hash = new Map(); this.poi = {}; this.night = 0; this.power = [1, 1, 1, 1]; this.spots = { queue: [], stall: [], park: [], people: [] };
    this.shoreN = cfg.water === 'N' ? -HZ - 34 : -9e9; this.shoreS = cfg.water === 'S' ? HZ + 34 : 9e9;
    this.solid = new Batch(); this.fac = {}; this.sign = new Batch(); this.lampB = [new Batch(), new Batch(), new Batch()]; this.poolB = [new Batch(), new Batch(), new Batch()]; this.wires = []; this.stallLights = new Batch();
    this.texSize = lowDetail ? 2048 : 4096;
    this.makeGround(); this.makeBlocks(); this.makeStreets(); this.makeFar(); this.finish();
  }
  h(x, z) {
    const e = Math.max(Math.abs(x), Math.abs(z)), a = this.cfg.hill;
    let y = a ? a * (Math.sin(x * .0125 + 1) * Math.cos(z * .0135 + .4) + .45 * Math.sin(x * .019 + z * .014)) * clamp((310 - e) / 50, 0, 1) : 0;
    if (z < this.shoreN) y -= clamp((this.shoreN - z) * .22, 0, 5); if (z > this.shoreS) y -= clamp((z - this.shoreS) * .22, 0, 5);
    return y;
  }
  zone(x, z) { return x < -HX / 3 ? 0 : x > HX / 3 ? 2 : 1; }
  solidBox(x, z, w, d) {
    const b = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; this.boxes.push(b);
    for (let i = Math.floor(b.x0 / 20); i <= Math.floor(b.x1 / 20); i++) for (let j = Math.floor(b.z0 / 20); j <= Math.floor(b.z1 / 20); j++) { const k = i * 1000 + j; if (!this.hash.has(k)) this.hash.set(k, []); this.hash.get(k).push(b); }
  }
  // Pushes a circle out of every building it touches. Returns true if it hit something.
  collide(p, rad) {
    let hit = false;
    for (let i = Math.floor((p.x - rad) / 20); i <= Math.floor((p.x + rad) / 20); i++) for (let j = Math.floor((p.z - rad) / 20); j <= Math.floor((p.z + rad) / 20); j++) {
      const l = this.hash.get(i * 1000 + j); if (!l) continue;
      for (const b of l) {
        const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= rad * rad) continue; hit = true;
        if (d2 > 1e-6) { const d = Math.sqrt(d2); p.x = cx + dx / d * rad; p.z = cz + dz / d * rad; }
        else { const l = p.x - b.x0, r = b.x1 - p.x, t = p.z - b.z0, q = b.z1 - p.z, m = Math.min(l, r, t, q); if (m === l) p.x = b.x0 - rad; else if (m === r) p.x = b.x1 + rad; else if (m === t) p.z = b.z0 - rad; else p.z = b.z1 + rad; }
      }
    }
    const lx = HX + 22, z0 = Math.max(-HZ - 24, this.shoreN + 4), z1 = Math.min(HZ + 24, this.shoreS - 4);
    if (p.x < -lx || p.x > lx || p.z < z0 || p.z > z1) { p.x = clamp(p.x, -lx, lx); p.z = clamp(p.z, z0, z1); hit = true; }
    return hit;
  }
  blocked(x, z) { const l = this.hash.get(Math.floor(x / 20) * 1000 + Math.floor(z / 20)); return !!l && l.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1); }

  makeGround() {
    const N = this.texSize, S = GRID.size, k = N / S, r = this.r, cfg = this.cfg, X = v => (v + S / 2) * k;
    this.groundTex = canvasTex(N, N, g => {
      const rect = (c, x, z, w, d) => { g.fillStyle = c; g.fillRect(X(x), X(z), w * k, d * k); };
      g.fillStyle = cfg.grass; g.fillRect(0, 0, N, N);
      const blot = (n, cols, x0, z0, w, d, rad) => { for (let i = 0; i < n; i++) { g.fillStyle = pick(r, cols); g.beginPath(); g.ellipse(X(x0 + r() * w), X(z0 + r() * d), (rad * (.3 + r())) * k, (rad * (.3 + r())) * k, r() * 3, 0, 7); g.fill(); } };
      blot(900, ['rgba(40,60,20,.10)', 'rgba(200,190,120,.09)', 'rgba(150,100,60,.10)'], -S / 2, -S / 2, S, S, 9);
      if (cfg.water) { const z = cfg.water === 'N' ? -S / 2 : this.shoreS - 12; rect('#c9b083', -S / 2, z, S, S / 2 - HZ - 22); }
      rect(cfg.soil, -HX - 16, -HZ - 16, HX * 2 + 32, HZ * 2 + 32);
      for (let i = 0; i < GRID.nx; i++) for (let j = 0; j < GRID.nz; j++) {
        const [x, z] = blockC(i, j), t = cfg.map[j][i], H = GRID.pitch / 2 - GRID.road / 2, poor = t === 't';
        rect(poor ? cfg.dirt : '#b9b2a4', x - H, z - H, H * 2, H * 2);
        if (!poor) { g.fillStyle = 'rgba(0,0,0,.10)'; for (let q = -H; q < H; q += 1.6) { g.fillRect(X(x + q), X(z - H), 1, H * 2 * k); g.fillRect(X(x - H), X(z + q), H * 2 * k, 1); } }
        const I = H - GRID.walk; rect(t === 'p' || t === 'L' ? cfg.grass : poor || t === 'r' ? cfg.dirt : cfg.soil, x - I, z - I, I * 2, I * 2);
        blot(26, ['rgba(60,35,15,.06)', 'rgba(255,240,210,.06)'], x - I, z - I, I * 2, I * 2, 3.4);
        if (t === 'S') { rect('#b98a58', x - 24, z + 4, 48, 22); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .3 * k; g.strokeRect(X(x - 21), X(z + 6), 42 * k, 18 * k); }
        if (t === 'p') { g.strokeStyle = '#c9ae84'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(X(x - I), X(z - I)); g.bezierCurveTo(X(x), X(z - 20), X(x - 5), X(z + 20), X(x + I), X(z + I)); g.moveTo(X(x - I), X(z + I)); g.quadraticCurveTo(X(x + 3), X(z + 3), X(x + I), X(z - I)); g.stroke(); }
        if (t === 'L') { g.fillStyle = '#d3c8b2'; g.beginPath(); g.arc(X(x), X(z), 27 * k, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,90,60,.35)'; g.lineWidth = .5 * k; for (let q = 6; q < 27; q += 5) { g.beginPath(); g.arc(X(x), X(z), q * k, 0, 7); g.stroke(); } }
        if ('GJBOPCF'.includes(t)) rect('#c9c0ae', x - 20, z + 14, 40, I - 14);
      }
      const L = HX * 2 + GRID.road, D = HZ * 2 + GRID.road, w = GRID.road, asphalt = '#4b4a49';
      for (let i = 0; i <= GRID.nx; i++) rect(asphalt, roadX(i) - w / 2, -HZ - w / 2, w, D);
      for (let j = 0; j <= GRID.nz; j++) rect(asphalt, -HX - w / 2, roadZ(j) - w / 2, L, w);
      const spot = (x, z, a, b) => { g.beginPath(); g.ellipse(X(x), X(z), a * k, b * k, r() * 3, 0, 7); g.fill(); };
      for (let i = 0; i < 2600; i++) { const v = r() < .55, q = v ? roadX(Math.floor(r() * (GRID.nx + 1))) : -HX + r() * HX * 2, s = v ? -HZ + r() * HZ * 2 : roadZ(Math.floor(r() * (GRID.nz + 1))), off = (r() - .5) * w * .95; g.fillStyle = r() < .6 ? 'rgba(20,20,22,.07)' : 'rgba(190,150,110,.07)'; spot(v ? q + off : q, v ? s : s + off, .2 + r() * .9, .2 + r() * .8); }
      for (let i = 0; i < 90; i++) { const v = r() < .5, x = v ? roadX(Math.floor(r() * 7)) + (r() - .5) * 9 : -HX + r() * HX * 2, z = v ? -HZ + r() * HZ * 2 : roadZ(Math.floor(r() * 6)) + (r() - .5) * 9; g.globalAlpha = .45; g.fillStyle = cfg.dirt; spot(x, z, .3 + r() * .5, .3 + r() * .4); } g.globalAlpha = 1;
      g.strokeStyle = 'rgba(190,150,110,.55)'; g.lineWidth = .7 * k; // dust along the kerb
      for (let i = 0; i < GRID.nx; i++) for (let j = 0; j < GRID.nz; j++) { const [x, z] = blockC(i, j), H = GRID.pitch / 2 - w / 2; g.strokeRect(X(x - H), X(z - H), H * 2 * k, H * 2 * k); }
      g.fillStyle = 'rgba(240,235,215,.78)';
      const seg = GRID.pitch - w - 8;
      for (let i = 0; i <= GRID.nx; i++) for (let j = 0; j < GRID.nz; j++) for (let q = 0; q < seg; q += 7) if (r() < .9) g.fillRect(X(roadX(i) - .09), X(roadZ(j) + w / 2 + 4 + q), .18 * k, 3 * k);
      for (let j = 0; j <= GRID.nz; j++) for (let i = 0; i < GRID.nx; i++) for (let q = 0; q < seg; q += 7) if (r() < .9) g.fillRect(X(roadX(i) + w / 2 + 4 + q), X(roadZ(j) - .09), 3 * k, .18 * k);
      for (let i = 0; i <= GRID.nx; i++) for (let j = 0; j <= GRID.nz; j++) for (let q = -5; q <= 5; q += 1.4) {
        const x = roadX(i), z = roadZ(j); if (j > 0) g.fillRect(X(x + q - .35), X(z - w / 2 - 3), .7 * k, 2.4 * k); if (j < GRID.nz) g.fillRect(X(x + q - .35), X(z + w / 2 + .6), .7 * k, 2.4 * k);
        if (i > 0) g.fillRect(X(x - w / 2 - 3), X(z + q - .35), 2.4 * k, .7 * k); if (i < GRID.nx) g.fillRect(X(x + w / 2 + .6), X(z + q - .35), 2.4 * k, .7 * k);
      }
    }, false);
    const geo = new THREE.PlaneGeometry(S, S, 128, 128); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, this.h(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
    const m = this.ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: this.groundTex })); m.receiveShadow = true; this.group.add(m);
    const c = document.createElement('canvas'); c.width = c.height = 640; c.getContext('2d').drawImage(this.groundTex.image, 0, 0, 640, 640); this.mapCanvas = c;
  }

  wall(kind, zone, color, x, y, z, w, h, d, floors) {
    const key = kind + zone, b = this.fac[key] || (this.fac[key] = new Batch()), [tw, th] = TILE[kind], unit = { apt: 4, office: 8, fins: 16, shop: 4, house: 1, tin: 1 }[kind];
    const uv = len => [Math.floor(this.r() * unit) / unit, 0, Math.max(1, Math.round(len / tw * unit)) / unit, h / th];
    const half = Math.PI / 2;
    b.at(G.quad, color, x, y + h / 2, z + d / 2, w, h, 1, 0, 0, 0, uv(w)); b.at(G.quad, color, x, y + h / 2, z - d / 2, w, h, 1, Math.PI, 0, 0, uv(w));
    b.at(G.quad, color, x + w / 2, y + h / 2, z, d, h, 1, half, 0, 0, uv(d)); b.at(G.quad, color, x - w / 2, y + h / 2, z, d, h, 1, -half, 0, 0, uv(d));
  }
  addSign(n, x, y, z, w, h, ry) { this.sign.at(G.quad, '#ffffff', x, y, z, w, h, 1, ry, 0, 0, [(n % 2) * .5, 1 - (Math.floor(n / 2) + 1) / 8, .5, 1 / 8]); }
  tank(x, y, z) { const s = this.solid, c = pick(this.r, ['#1d2226', '#2f6cb0', '#1d2226', '#e8e6df']); s.cyl(c, x, y + 1, z, .85, 1.7); s.at(G.cone, c, x, y + 2.05, z, .85, .4, .85); s.box('#6b6a66', x, y + .08, z, 1.9, .16, 1.9); }
  building(x, z, w, d, floors, o = {}) {
    const r = this.r, y = this.h(x, z), zone = o.zone ?? this.zone(x, z), col = o.col || pick(r, this.cfg.walls), s = this.solid, kind = o.kind || 'apt', fh = kind === 'fins' ? 3.4 : 3.2, base = o.noShop ? 0 : 3.8, H = floors * fh;
    s.box('#8a8274', x, y - 2.4, z, w + .5, 5, d + .5);
    if (base) this.wall('shop', zone, col, x, y, z, w, base, d);
    this.wall(kind, zone, col, x, y + base, z, w, H, d);
    const t = y + base + H; s.box(o.roof || '#a49c8c', x, t + .1, z, w, .3, d); s.box(col, x, t + .5, z + d / 2 - .12, w, .9, .24); s.box(col, x, t + .5, z - d / 2 + .12, w, .9, .24); s.box(col, x + w / 2 - .12, t + .5, z, .24, .9, d); s.box(col, x - w / 2 + .12, t + .5, z, .24, .9, d);
    if (w > 7) { s.box(col, x + (r() - .5) * w * .4, t + 1.4, z - d * .2, 3, 2.6, 3); this.tank(x + w * .28, t + .2, z + d * .22); if (r() < .6) this.tank(x + w * .28 - 2.3, t + .2, z + d * .22); if (r() < .45) { s.box('#e8e8e4', x - w * .3, t + 1.1, z + d * .3, .08, 1.9, .08); s.at(G.dome, '#dfe2e0', x - w * .3, t + 1.8, z + d * .3, .7, .25, .7, 0, 1, 0); } }
    if (base) {
      const acol = ['#c23b2e', '#2f6ea5', '#e2a72a', '#3f8a5a', '#efe8d8'];
      for (const f of [1, -1]) for (let q = -w / 2 + 2; q < w / 2 - 1.5; q += 4) { if (r() < .7) s.box(pick(r, acol), x + q, y + 3.05, z + f * (d / 2 + .8), 3.6, .09, 1.7, 0, f * .22); if (r() < .45) this.addSign(Math.floor(r() * 12), x + q, y + 3.65, z + f * (d / 2 + .06), 3.7, .92, f > 0 ? 0 : Math.PI); }
      s.box('#d9d2c2', x, y + base, z, w + .5, .22, d + .5);
    }
    this.solidBox(x, z, w, d); return t;
  }
  house(x, z, w, d, ry) {
    const r = this.r, y = this.h(x, z), s = this.solid, col = pick(r, this.cfg.walls), roof = pick(r, ['#9a4a32', '#7d3f2e', '#5f7480', '#8b5a3a', '#3f6e5a']), two = r() < .3, H = two ? 6.6 : 3.5; if (ry) [w, d] = [d, w];
    s.box('#857b6b', x, y - 1.4, z, w + .6, 3, d + .6); this.wall('house', this.zone(x, z), col, x, y, z, w, H, d);
    if (r() < .75) { const a = w >= d; s.at(G.gable, roof, x, y + H, z, (a ? d : w) + 1.6, 2.1, (a ? w : d) + 1.6, a ? Math.PI / 2 : 0); } else { s.box('#b4ab9a', x, y + H + .15, z, w + .8, .3, d + .8); this.tank(x + w * .2, y + H + .3, z); }
    this.solidBox(x, z, w, d);
  }
  shack(x, z, w, d) {
    const r = this.r, y = this.h(x, z), s = this.solid, col = pick(r, ['#c4a585', '#9fb0b5', '#b98863', '#d6c39a', '#8fa79b', '#c77f5c']), H = 2.7 + r() * .5, ry = (r() - .5) * .08;
    this.wall('tin', this.zone(x, z), col, x, y - .3, z, w, H + .3, d); s.box(pick(r, this.cfg.tin), x, y + H + .22, z, w + .9, .12, d + .9, ry, .08 * (r() < .5 ? 1 : -1));
    for (let i = 0; i < 2; i++) if (r() < .6) s.box(pick(r, ['#5d5b56', '#8a4b33', '#444']), x + (r() - .5) * w * .7, y + H + .42, z + (r() - .5) * d * .6, .5, .25, .5, r());
    if (r() < .2) s.cyl('#ddd', x + w * .3, y + H + .9, z, .03, 1.6); this.solidBox(x, z, w, d);
  }
  tree(x, z, big = 1) {
    const r = this.r, t = this.cfg.trees, q = r(), y = this.h(x, z), s = this.solid, green = pick(r, ['#4d7a35', '#5c8a3c', '#3f6b33', '#6b9440']);
    if (q < t.palm) { const H = (6 + r() * 4) * big, lean = (r() - .5) * .12; s.at(G.taper, '#8a7357', x, y + H / 2, z, .28, H, .28, 0, 0, lean); const tx = x - Math.sin(lean) * H * .5, ty = y + H; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r() * .3, l = 1.6 + r() * .4; for (let k = 0; k < 3; k++) { const dd = .75 + k * l * .8, dy = .5 - k * k * .42; s.box(green, tx + Math.cos(a) * dd, ty + dy, z + Math.sin(a) * dd, l, .07, .62 - k * .14, -a, 0, .28 - k * .42); } } s.at(G.ball, '#7a6436', tx, ty - .1, z, .4, .4, .4); }
    else if (q < t.palm + t.flat) { const H = (4.6 + r() * 2) * big; s.at(G.taper, '#6d5a45', x, y + H / 2, z, .26, H, .26); for (let i = 0; i < 4; i++) { const a = r() * 6.3, d = r() * 2; s.at(G.ball, green, x + Math.cos(a) * d, y + H + r() * .7, z + Math.sin(a) * d, 2.6 + r(), .5 + r() * .2, 2.4 + r(), r() * 3); } }
    else { const H = (3 + r() * 1.6) * big; s.at(G.taper, '#6a5440', x, y + H / 2, z, .32, H, .32); for (let i = 0; i < 5; i++) { const a = r() * 6.3, d = r() * 1.5; s.at(G.ball, i % 2 ? green : pick(r, ['#41692f', '#547f39']), x + Math.cos(a) * d, y + H + .8 + r() * 1.7, z + Math.sin(a) * d, 1.7 + r() * .7, 1.3 + r() * .6, 1.7 + r() * .7, r() * 3); } }
  }
  fence(x0, z0, x1, z1, col = '#d9cfba', h = 1.7) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 8)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + dx * t, z = z0 + dz * t, y = this.h(x, z); if (Math.abs(dx) > Math.abs(dz)) { this.solid.box(col, x, y + h / 2 - .4, z, L / n + .02, h + .8, .25); this.solidBox(x, z, L / n, .5); } else { this.solid.box(col, x, y + h / 2 - .4, z, .25, h + .8, L / n + .02); this.solidBox(x, z, .5, L / n); } } }
  columns(n, x, y, z, span, h, r = .5, col = '#efe8d8') { for (let i = 0; i < n; i++) { const q = x - span / 2 + span * i / (n - 1); this.solid.cyl(col, q, y + h / 2, z, r, h); this.solid.box(col, q, y + h - .15, z, r * 2.6, .3, r * 2.6); this.solid.box(col, q, y + .15, z, r * 2.6, .3, r * 2.6); } }
  flag(x, z, col = ['#3f8a5a', '#f2c316', '#c23b2e']) { const y = this.h(x, z), s = this.solid; s.cyl('#d9d9d4', x, y + 4.5, z, .07, 9); col.forEach((c, i) => s.box(c, x + .55 + i * .9, y + 8.2, z, .9, 1.6, .05, 0, 0, 0)); }

  makeBlocks() {
    const r = this.r, map = this.cfg.map, I = 28.5;
    for (let j = 0; j < GRID.nz; j++) for (let i = 0; i < GRID.nx; i++) {
      const [x, z] = blockC(i, j), t = map[j][i];
      if (t === 'd') { this.building(x - 14, z - 13, 22, 22, 10 + Math.floor(r() * 8), { kind: 'office', col: '#e4eaea' }); this.building(x + 14, z - 14, 20, 20, 6 + Math.floor(r() * 5)); this.building(x - 14, z + 14, 20, 20, 7 + Math.floor(r() * 5), { kind: r() < .5 ? 'office' : 'apt' }); this.building(x + 14, z + 13, 22, 22, 9 + Math.floor(r() * 7), { kind: 'fins', col: '#f2ead8' }); this.tree(x, z + 26); this.tree(x, z - 26); }
      else if (t === 'm') this.midBlock(x, z, -I, I);
      else if (t === 'r') { for (const a of [-1, 1]) for (const b of [-1, 0, 1]) { this.house(x + a * 14 + (r() - .5) * 2, z + b * 18.5, 11 + r() * 3, 9 + r() * 2, r() < .4); if (r() < .8) this.tree(x + a * 24, z + b * 18 + 7); } for (const a of [-1, 1]) { this.fence(x + a * I, z - I, x + a * I, z - 5, pick(r, this.cfg.walls)); this.fence(x + a * I, z + 5, x + a * I, z + I, pick(r, this.cfg.walls)); } this.tree(x, z + (r() - .5) * 40); }
      else if (t === 't') this.tinBlock(x, z, -I, I);
      else if (t === 'p') { for (let n = 0; n < 20; n++) { const a = (r() - .5) * 52, b = (r() - .5) * 52; if (Math.abs(a - b) > 9 && Math.abs(a + b) > 9) this.tree(x + a, z + b, 1.1 + r() * .3); } for (let n = 0; n < 6; n++) { const a = (r() - .5) * 34, b = a + 5; this.solid.box('#7a5638', x + a, this.h(x + a, z + b) + .5, z + b, 2, .12, .6, .8); this.solid.box('#4a4a48', x + a, this.h(x + a, z + b) + .22, z + b, 1.6, .45, .3, .8); } this.spots.park.push([x, z]); }
      else if (t === 'L') this.landmark(x, z);
      else { this.place(t, x, z); const f = 'KSE'.includes(t) ? 0 : 1; if (f) { if ('tr'.includes(map[j][(i + 1) % 6]) || 'tr'.includes(map[j][(i + 5) % 6])) this.tinBlock(x, z, -I, -14); else this.midBlock(x, z, -I, -13); } }
      if (t !== 'L') { if ('CSKEWGJRBOPFU'.includes(t)) this.poi[t] = { code: t, name: this.cfg.poi[t], x, z: z + 31, bx: x, bz: z }; } else this.poi.L = { code: 'L', name: this.cfg.poi.L, x, z: z + 31, bx: x, bz: z };
    }
  }
  midBlock(x, z, z0, z1) {
    const r = this.r, deep = z1 - z0 > 30;
    for (const row of deep ? [z0 + 8, z1 - 8] : [(z0 + z1) / 2]) { let q = -28; while (q < 26) { let w = 9 + r() * 7; if (q + w > 24) w = 28.5 - q; const d = deep ? 15 : z1 - z0; if (w > 6) this.building(x + q + w / 2, z + row, w - .5, d, 1 + Math.floor(r() * (deep ? 5 : 4))); q += w; } }
    if (deep) { this.tree(x - 18, z); this.tree(x + 8, z + 3); if (r() < .6) { this.solid.box('#6d6a62', x + 20, this.h(x + 20, z) + .9, z, 3, 1.8, 1.6); this.solid.cyl('#333', x + 21, this.h(x + 20, z) + 2.4, z, .12, 1.4); } }
  }
  tinBlock(x, z, z0, z1) { const r = this.r; for (let b = z0 + 3.4; b < z1 - 2; b += 7.4) for (let a = -25; a < 27; a += 7.4) { if (r() < .12 || Math.abs(a - 1) < 2) { if (r() < .4) this.tree(x + a, z + b, .8); continue; } this.shack(x + a + (r() - .5), z + b + (r() - .5), 5 + r() * 1.3, 4.6 + r() * 1.2); } for (let k = 0; k < 4; k++) { const a = -20 + r() * 40, b = lerp(z0, z1, .5) + 3.6; for (let n = 0; n < 5; n++) this.solid.box(pick(r, ['#d8483a', '#3a78b8', '#f1ece0', '#e8b53a', '#58a06a']), x + a + n * .8, this.h(x + a, z + b) + 1.7, z + b, .6, .8, .03); } }

  place(t, x, z) {
    const s = this.solid, r = this.r, y = this.h(x, z + 6), Z = 3, w = '#f1ece0';
    if (t === 'C') {
      this.building(x - 6, z, 34, 15, 2, { noShop: 1, col: '#f7f7f3', kind: 'apt', zone: this.zone(x, z) }); s.box('#f7f7f3', x + 17, y + 1.6, z + 9, 9, 3.6, 8); this.solidBox(x + 17, z + 9, 9, 8);
      for (const [a, b, c] of [[x - 6, y + 5.4, z + 7.65], [x + 17, y + 2.4, z + 13.1]]) { s.box('#1f9d63', a, b, c, 2.4, .75, .15); s.box('#1f9d63', a, b, c, .75, 2.4, .15); }
      s.box('#1f9d63', x - 6, y + 2.9, z + 9.4, 9, .22, 4); s.cyl('#ddd', x - 10, y + 1.4, z + 11, .1, 2.9); s.cyl('#ddd', x - 2, y + 1.4, z + 11, .1, 2.9); s.box('#8d9aa0', x - 6, y + 1.2, z + 7.6, 3.4, 2.4, .1);
      this.addSign(12, x + 6, y + 4.6, z + 7.7, 8, 2, 0); this.tree(x + 24, z + 22); this.tree(x - 25, z + 20);
      for (let i = 0; i < 4; i++) { s.box('#2f6ea5', x - 20 + i * 2.2, y + .5, z + 12, 1.8, .1, .6); s.box('#444', x - 20 + i * 2.2, y + .25, z + 12, 1.6, .5, .1); }
    } else if (t === 'S') {
      for (const [a, b] of [[0, -20], [0, -6]]) { const yy = this.h(x, z + b); this.wall('house', this.zone(x, z), '#f3dfb0', x + a, yy, z + b, 50, 3.6, 8); s.box('#2f6ea5', x + a, yy + .5, z + b, 50.1, 1, 8.1); s.box('#857b6b', x, yy - 1.4, z + b, 51, 3, 9); s.at(G.gable, '#8a4630', x + a, yy + 3.6, z + b, 10.5, 2.2, 52, Math.PI / 2); this.solidBox(x + a, z + b, 50, 8); for (let i = 0; i < 9; i++) s.cyl('#f1ece0', x - 24 + i * 6, yy + 1.8, z + b + 5.2, .1, 3.6); }
      this.flag(x - 25, z + 3); for (const a of [-20, 20]) { for (const b of [13, 17]) s.cyl('#fff', x + a, this.h(x + a, z + b) + 1.1, z + b, .06, 2.2); s.box('#fff', x + a, this.h(x + a, z + 15) + 2.2, z + 15, .12, .12, 4.1); }
      this.addSign(13, x, y + 3.2, z + 27.6, 8, 2, 0); s.cyl('#777', x - 3.6, y + 1.8, z + 27.5, .08, 3.8); s.cyl('#777', x + 3.6, y + 1.8, z + 27.5, .08, 3.8); this.tree(x + 25, z + 5, 1.2); this.tree(x + 26, z + 24, 1.1);
    } else if (t === 'K') {
      const cols = ['#d8412f', '#f0b62c', '#2f77b8', '#2f9a62', '#e86a2a', '#c23a78', '#efe8d8'], goods = ['#d8412f', '#f0b62c', '#7fb23a', '#e86a2a', '#7a3f8c', '#c9a46a', '#f2e7cf', '#4f8a3a'];
      const yy = this.h(x, z - 20); for (let i = 0; i < 7; i++) s.cyl('#c9c2b2', x - 25 + i * 8.3, yy + 2.5, z - 12, .16, 5); s.at(G.gable, '#5f8294', x, yy + 4.8, z - 20, 19, 3.2, 54, Math.PI / 2); this.wall('shop', this.zone(x, z), '#f0e2c2', x, yy, z - 24, 52, 4.8, 8); this.solidBox(x, z - 24, 52, 8);
      for (let b = -9; b < 27; b += 7) for (let a = -25; a < 27; a += 4.6) { if (Math.abs(a) < 2.6 || r() < .1) continue; const X = x + a + (r() - .5) * .7, Q = z + b + (r() - .5), h0 = this.h(X, Q), c = pick(r, cols);
        s.cyl('#7a7a76', X, h0 + 1.2, Q, .04, 2.4); if (r() < .72) s.at(G.cone, c, X, h0 + 2.6, Q, 1.9, .75, 1.9, r()); else { s.box(c, X, h0 + 2.4, Q, 3.4, .06, 2.8, 0, .12); }
        s.box('#7d5c3c', X, h0 + .75, Q + .5, 2.6, .1, 1.3); for (const l of [-1.1, 1.1]) s.box('#5d4229', X + l, h0 + .35, Q + .5, .1, .75, 1.1);
        for (let n = 0; n < 7; n++) { const gc = pick(r, goods); s.at(G.ball, gc, X - 1.1 + n * .36, h0 + .92, Q + .5 + (r() - .5) * .6, .2, .16, .2); if (n % 3 === 0) s.box(gc, X - 1 + n * .3, h0 + .95, Q + .1, .4, .34, .36); }
        this.stallLights.at(G.ball, '#ffe2a0', X, h0 + 2.05, Q + .3, .12, .14, .12); this.spots.stall.push([X, Q - .7, 0], [X + .5, Q + 1.9, Math.PI]); this.solidBox(X, Q + .5, 2.4, 1.1); }
      this.addSign(14, x, y + 5.3, z + 28.2, 11, 2.7, 0); for (const a of [-5.8, 5.8]) s.box('#c23b2e', x + a, y + 3.2, z + 28, .5, 6.8, .5); s.box('#c23b2e', x, y + 6.8, z + 28, 12.2, .5, .6);
    } else if (t === 'E') {
      const g = '#9aa4a6', dk = '#4d5558'; for (const a of [-1, 1]) this.fence(x + a * 26, z - 26, x + a * 26, z + 20, '#a9b0ae', 2); this.fence(x - 26, z - 26, x + 26, z - 26, '#a9b0ae', 2); this.fence(x - 26, z + 20, x - 5, z + 20, '#a9b0ae', 2); this.fence(x + 5, z + 20, x + 26, z + 20, '#a9b0ae', 2);
      for (const a of [-16, 0, 16]) { s.box('#6f8579', x + a, y + 1.9, z - 4, 5, 3.4, 3.4); s.box(dk, x + a, y + .1, z - 4, 6, .5, 4.4); for (let i = 0; i < 6; i++) s.box('#5c7066', x + a - 2 + i * .8, y + 1.9, z - 1.9, .12, 2.8, .9); for (const q of [-1.4, 0, 1.4]) { for (let k = 0; k < 4; k++) s.cyl('#8a4a35', x + a + q, y + 3.8 + k * .3, z - 4, .22 - k * .02, .14); s.cyl('#ccc', x + a + q, y + 4.3, z - 4, .05, 1.5); } this.solidBox(x + a, z - 4, 6, 5); }
      for (const b of [-17, 9]) { for (const a of [-22, -7.5, 7.5, 22]) { s.box(g, x + a - .5, y + 5, z + b, .22, 10, .22); s.box(g, x + a + .5, y + 5, z + b, .22, 10, .22); for (let k = 1; k < 9; k++) s.box(g, x + a, y + k * 1.1, z + b, 1.1, .1, .1, 0, 0, k % 2 ? .7 : -.7); } s.box(g, x, y + 10, z + b, 45, .5, .5); for (let i = 0; i < 9; i++) { s.cyl('#8a4a35', x - 20 + i * 5, y + 9.2, z + b, .16, 1.2); this.wires.push([x - 20 + i * 5, y + 8.6, z + b, x - 20 + i * 5, y + (b < 0 ? 5 : 8.4), z + (b < 0 ? -4 : 32), 1]); } }
      s.box(w, x + 17, y + 1.7, z + 14, 12, 3.8, 6); s.box('#8a8274', x + 17, y + 3.7, z + 14, 13, .3, 7); this.solidBox(x + 17, z + 14, 12, 6); s.box('#f2c316', x - 9, y + 1.3, z + 20.2, 1.6, 1.4, .08); s.at(G.cone, '#15171a', x - 9, y + 1.2, z + 20.3, .4, .8, .05);
    } else if (t === 'W') {
      const H = 12; for (const a of [-1, 1]) for (const b of [-1, 1]) s.cyl('#b9c0be', x - 12 + a * 4, y + H / 2, z + 2 + b * 4, .35, H); for (const k of [4, 8]) { s.box('#b9c0be', x - 12, y + k, z + 6, 8, .2, .2); s.box('#b9c0be', x - 12, y + k, z - 2, 8, .2, .2); } s.cyl('#4c93c4', x - 12, y + H + 2.4, z + 2, 6.2, 4.8); s.at(G.cone, '#3a7aa8', x - 12, y + H + 5.6, z + 2, 6.5, 1.7, 6.5); s.cyl('#8fa2a8', x - 12, y + H / 2, z + 2, .3, H); this.solidBox(x - 12, z + 2, 9.4, 9.4);
      s.box('#dfe8ea', x + 12, y + 1.8, z, 14, 4.2, 9); s.box('#4c93c4', x + 12, y + .4, z, 14.1, 1, 9.1); s.box('#5f8294', x + 12, y + 4.1, z, 15, .3, 10); this.solidBox(x + 12, z, 14, 9); s.box('#b9b2a4', x + 4, y + .4, z + 16, 16, .9, 1.4); this.solidBox(x + 4, z + 16, 16, 1.4);
      for (let i = 0; i < 6; i++) { s.cyl('#777', x - 2.5 + i * 2.6, y + 1.2, z + 16, .06, 1); s.box('#c9a227', x - 2.5 + i * 2.6, y + 1.6, z + 16.3, .08, .08, .5); this.spots.queue.push([x - 2.5 + i * 2.6, z + 17.6, Math.PI]); } for (let n = 0; n < 10; n++) this.spots.queue.push([x + 14 - n * 1.5 + (r() - .5) * .5, z + 20.4 + (n % 2) * .8, Math.PI / 2]);
      this.jerry = new Batch(); for (let i = 0; i < 26; i++) { const a = x - 6 + r() * 22, b = z + 18.6 + r() * 4, yy = this.h(a, b); this.jerry.box(pick(r, ['#f2c316', '#f2c316', '#e0a81a', '#3a78b8']), a, yy + .24, b, .34, .48, .24, r() * 3); this.jerry.box('#222', a, yy + .52, b, .08, .08, .08); }
      this.addSign(15, x + 12, y + 3, z + 4.6, 7, 1.75, 0); this.tree(x + 24, z + 22);
    } else if (t === 'G') {
      this.wall('fins', 3, w, x, y + 1, z - 1, 40, 9.5, 14); s.box('#cfc5b0', x, y, z + 1, 44, 2, 20); s.box('#c4b99f', x, y - .4, z + 12, 24, 1.8, 4); s.box(w, x, y + 11, z + 1, 44, 1.2, 19); this.columns(8, x, y + 1, z + 9, 40, 9.6, .55); s.box(w, x, y + 13.4, z, 12, 4, 10); s.at(G.dome, this.id === 'lag' ? '#4f7f6e' : '#b98a3c', x, y + 15.4, z, 5, 4.4, 5); this.solidBox(x, z + .5, 44, 19); this.flag(x - 12, z + 20); this.flag(x + 9, z + 20, ['#2f6ea5', '#f1ece0', '#2f9a62']); this.tree(x - 24, z + 20); this.tree(x + 24, z + 20);
    } else if (t === 'J') {
      this.wall('fins', 3, '#e8dcc2', x, y + 1.2, z - 1, 34, 10, 14); s.box('#c9bd9f', x, y, z + 1, 38, 2.4, 20); s.box('#d8ccb0', x, y - .3, z + 12, 20, 1.8, 3.4); this.columns(6, x, y + 1.2, z + 9, 28, 10, .75, '#e8dcc2'); s.box('#e8dcc2', x, y + 11.8, z + 1, 37, 1.4, 19); s.at(G.gable, '#d3c5a2', x, y + 12.5, z + 1, 37, 5, 19); this.solidBox(x, z + .5, 38, 19);
      s.cyl('#8a6d2f', x, y + 14.4, z + 10.7, .1, 3); s.box('#8a6d2f', x, y + 15.5, z + 10.7, 3.6, .14, .14); for (const a of [-1.7, 1.7]) s.at(G.cone, '#8a6d2f', x + a, y + 14.5, z + 10.7, .6, .5, .3, 0, Math.PI); this.tree(x - 23, z + 21); this.tree(x + 23, z + 21);
    } else if (t === 'R') {
      this.building(x - 6, z, 28, 14, 2, { noShop: 1, col: '#c94f3a', zone: 3 }); const H = 34; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box('#d8412f', x + 17 + a * .8, y + H / 2, z + b * .8, .16, H, .16, 0, -b * .02, a * .02); for (let k = 0; k < 22; k++) { const c = k % 4 < 2 ? '#d8412f' : '#f4f1ea', q = 1.75; s.box(c, x + 17, y + 1 + k * 1.5, z + .8, q, .1, .1, 0, 0, k % 2 ? .7 : -.7); s.box(c, x + 17, y + 1 + k * 1.5, z - .8, q, .1, .1, 0, 0, k % 2 ? -.7 : .7); s.box(c, x + 16.2, y + 1 + k * 1.5, z, .1, .1, q); s.box(c, x + 17.8, y + 1 + k * 1.5, z, .1, .1, q); }
      for (const k of [18, 24, 29]) s.at(G.dome, '#e8e8e4', x + 17, y + k, z + 1, 1.1, .4, 1.1, 0, 1.57); this.solidBox(x + 17, z, 4, 4); this.mast = [x + 17, y + H + .4, z]; s.box('#15171a', x - 6, y + 4.4, z + 7.2, 14, 3, .2); this.radioSign = [x - 6, y + 4.4, z + 7.35]; this.tree(x + 25, z + 20);
    } else if (t === 'B' || t === 'O') {
      const f = t === 'B' ? 13 : 17, X = t === 'B' ? x - 4 : x + 4; const top = this.building(X, z, 24, 18, f, { noShop: 1, kind: 'office', col: t === 'B' ? '#dfe9e4' : '#e9e2d2', zone: 3 }); s.box(t === 'B' ? '#1f7a5a' : '#c08a2a', X, top + 2.6, z, 14, 4.6, 8); s.box(t === 'B' ? '#1f7a5a' : '#c08a2a', X, y + 2, z + 10.6, 13, .5, 4); for (const a of [-5.5, 5.5]) s.cyl('#dcdcd6', X + a, y + .9, z + 12, .2, 2.2);
      for (let i = 0; i < f; i += 2) s.box('#c7cfcd', X, y + 3.2 * i + 3, z, 24.5, .25, 18.5); this.solid.box('#5d6a5a', x + (t === 'B' ? 18 : -18), y + 1, z + 2, 5, 2.4, 3); this.solidBox(x + (t === 'B' ? 18 : -18), z + 2, 5, 3); this.tree(x + 23, z + 21); this.tree(x - 23, z + 21);
    } else if (t === 'P') {
      this.building(x, z, 30, 14, 3, { noShop: 1, col: '#e9eef0', kind: 'office', zone: 3 }); const c = '#e7e2d6'; this.fence(x - 27, z + 22, x - 5, z + 22, c, 2.3); this.fence(x + 5, z + 22, x + 27, z + 22, c, 2.3); this.fence(x - 27, z - 10, x - 27, z + 22, c, 2.3); this.fence(x + 27, z - 10, x + 27, z + 22, c, 2.3); s.box(w, x + 8, y + 1.4, z + 20, 3.6, 3, 3.2); s.box('#2f5f95', x + 8, y + 3, z + 20, 4.4, .25, 4); this.flag(x - 10, z + 14, ['#2f5f95', '#2f5f95', '#f1ece0']); this.flag(x + 14, z + 14, ['#f1ece0', '#6E9EEA', '#6E9EEA']); this.tree(x - 20, z + 16); this.tree(x + 21, z + 13);
    } else if (t === 'F') {
      if (this.id === 'lag') { this.wall('fins', 3, '#f4efe2', x, y, z, 28, 9, 17); s.box('#e8dfc8', x, y + 9.2, z, 29, .6, 18); s.cyl('#f4efe2', x, y + 11, z, 6.4, 3.4); s.at(G.dome, '#2f8a6a', x, y + 12.6, z, 7, 7.4, 7); s.cyl('#e2b33c', x, y + 21, z, .12, 2.4); for (const a of [-18, 18]) { s.cyl('#f4efe2', x + a, y + 11, z + 6, 1.5, 22); s.cyl('#e8dfc8', x + a, y + 17, z + 6, 2.1, .6); s.at(G.dome, '#2f8a6a', x + a, y + 22, z + 6, 1.7, 3, 1.7); this.solidBox(x + a, z + 6, 3, 3); } this.columns(6, x, y, z + 10, 24, 5, .35); s.box('#e8dfc8', x, y + 5.2, z + 10, 27, .5, 4); this.solidBox(x, z + 1, 28, 21); }
      else { const st = this.id === 'nai' ? '#b9a88c' : '#e9dcc4', rf = this.id === 'nai' ? '#5f5148' : '#96452f'; this.wall('fins', 3, st, x, y, z - 2, 18, 9, 24); s.at(G.gable, rf, x, y + 9, z - 2, 20, 7.5, 25); for (const a of this.id === 'yao' ? [-11, 11] : [11]) { s.box(st, x + a, y + 10, z + 9, 6, 21, 6); s.at(new THREE.ConeGeometry(1, 1, 4), rf, x + a, y + 24, z + 9, 4.6, 7, 4.6, Math.PI / 4); s.box('#f4efe2', x + a, y + 28.4, z + 9, .2, 2.6, .2); s.box('#f4efe2', x + a, y + 28.8, z + 9, 1.4, .2, .2); s.box('#3a3128', x + a, y + 16, z + 12.05, 1.6, 3.2, .1); this.solidBox(x + a, z + 9, 6, 6); } s.cyl('#4a7fae', x, y + 10.4, z + 10.1, 1.7, .2, 0, Math.PI / 2); s.box('#5b3a24', x, y + 2, z + 10.1, 3.2, 4.4, .2); this.solidBox(x, z - 2, 18, 24); }
      this.tree(x - 23, z + 20); this.tree(x + 24, z + 21);
    } else if (t === 'U') {
      this.wall('house', this.zone(x, z), '#e8b45a', x, y, z, 32, 6, 16); s.at(new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, 0, Math.PI), '#7f949c', x, y + 5.8, z, 8.6, 33, 4.6, 0, 0, Math.PI / 2); s.box('#d8703a', x, y + 3, z + 8.2, 32, 6.4, .3); const cs = ['#f2c316', '#2f77b8', '#2f9a62', '#c23a78', '#f1ece0', '#15171a']; for (let i = 0; i < 26; i++) s.box(cs[i % 6], x - 15 + i * 1.2, y + 3 + Math.sin(i * .9) * 1.4, z + 8.4, 1.1, 1.1 + (i % 3) * .6, .1, 0, 0, i * .4); s.box('#3a2a1e', x, y + 1.6, z + 8.5, 4, 3.4, .2); this.solidBox(x, z, 32, 17); this.tree(x - 23, z + 20); this.tree(x + 23, z + 18);
    }
  }

  landmark(x, z) {
    const s = this.solid, y = this.h(x, z), id = this.id;
    const strip = (pts, wid, th, col) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), ry = Math.atan2(dx, dz), rx = -Math.asin(dy / L); s.box(col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, wid, th, L * 1.04, ry, rx); } };
    if (id === 'kin') { // four curved concrete legs around a core, with a crown
      const H = 92; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, q = 3.2 + 14 * Math.pow(1 - t, 2.6); pts.push([x + Math.cos(a) * q, y + t * H, z + Math.sin(a) * q]); } strip(pts, 3.4, 2.4, '#cfc6b6'); this.solidBox(x + Math.cos(a) * 16, z + Math.sin(a) * 16, 4, 4); }
      s.at(G.taper, '#b9b0a0', x, y + H * .52, z, 3.2, H * 1.04, 3.2); for (const [k, q] of [[.62, 6.2], [.7, 7.4], [.74, 6.4], [.9, 5]]) s.cyl('#ded6c6', x, y + H * k, z, q, 1.8); s.at(G.taper, '#c9c0b0', x, y + H + 7, z, 1.2, 14, 1.2); s.cyl('#d8412f', x, y + H + 17, z, .25, 7); s.cyl('#bdb4a4', x, y + 1, z, 9, 2.4); this.solidBox(x, z, 13, 13); this.beacon = [x, y + H + 21, z];
    } else if (id === 'lag') { // saddle-roofed theatre
      const n = 56, P = i => { const a = i / n * Math.PI * 2; return [Math.cos(a) * 24, Math.sin(a) * 19, 12 + 7 * Math.cos(2 * a)]; }; const m = new Batch();
      for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), hh = (a[2] + b[2]) / 2; s.box(i % 2 ? '#e9e1cd' : '#d6ccb4', x + mx * .9, y + hh / 2, z + mz * .9, L, hh, 1, ry); s.box('#8a6a4a', x + mx * .955, y + 3, z + mz * .955, .35, hh * 1.1, .7, ry); s.box('#f4eddc', x + mx, y + hh + .5, z + mz, L * 1.08, 1.6, 2.6, ry); }
      const pos = [], cols = []; for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const Q = (i, t) => { const p = P(i); return [x + p[0] * t, y + (p[2] - 12) * t * t + 12.8 - (1 - t) * 2, z + p[1] * t]; }; const a = Q(i, k / 5), b = Q(i + 1, k / 5), c = Q(i + 1, (k + 1) / 5), d = Q(i, (k + 1) / 5); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const roof = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#c9bfa8', side: 2 })); roof.castShadow = true; this.group.add(roof);
      this.solidBox(x, z, 36, 34); this.beacon = [x, y + 22, z]; for (const a of [-26, 26]) for (const b of [-24, 24]) this.tree(x + a, z + b);
    } else if (id === 'nai') { // round tower with a wide crown beside a cone-shaped hall
      const H = 74, b = this.fac.fins3 || (this.fac.fins3 = new Batch()), c = new THREE.CylinderGeometry(9, 9, H, 24, 1, true), X = x - 6, Q = z - 6; b.at(c, '#e2c7a2', X, y + H / 2 + 5, Q, 1, 1, 1, 0, 0, 0, [0, 0, 2.5, H / 27.2]); s.cyl('#a08a70', X, y + 2.5, Q, 7.5, 5); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; s.box('#ead6b6', X + Math.cos(a) * 9.1, y + H / 2 + 5, Q + Math.sin(a) * 9.1, .7, H, .7, -a); }
      s.at(new THREE.CylinderGeometry(13.5, 9.5, 5, 24), '#d9bf98', X, y + H + 7.5, Q); s.cyl('#ead6b6', X, y + H + 10.4, Q, 13.8, 1); s.at(new THREE.CylinderGeometry(6, 11, 4, 24), '#c9ae88', X, y + H + 12.8, Q); s.cyl('#ddd', X, y + H + 20, Q, .2, 12); this.solidBox(X, Q, 17, 17); this.beacon = [X, y + H + 26, Q];
      s.at(new THREE.ConeGeometry(11, 15, 12), '#a8543a', x + 14, y + 9, z + 10); s.at(new THREE.CylinderGeometry(11.6, 9.5, 2.4, 12), '#e2c7a2', x + 14, y + 1.2, z + 10); this.solidBox(x + 14, z + 10, 16, 16); s.box('#6E9EEA', x - 14, y + .3, z + 17, 14, .4, 6); this.tree(x - 24, z + 22); this.tree(x + 25, z - 20); this.tree(x + 12, z - 22);
    } else { // two spiral ramps that rise and become one
      for (let k = 0; k < 2; k++) { const pts = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * Math.PI * 5 + k * Math.PI, q = 15 * Math.pow(1 - t, .8) + .8; pts.push([x + Math.cos(a) * q, y + .8 + t * 33, z + Math.sin(a) * q]); } strip(pts, 3.4, .8, k ? '#e4dccb' : '#cdbf9f'); strip(pts.map(p => [p[0], p[1] + 1.1, p[2]]), .35, 1.1, '#f3ecdc'); }
      s.at(G.taper, '#d8cdb6', x, y + 17, z, 3.4, 34, 3.4); s.at(G.cone, '#c9793a', x, y + 38, z, 1.6, 7, 1.6); this.solidBox(x, z, 22, 22); this.beacon = [x, y + 42, z]; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; this.tree(x + Math.cos(a) * 25, z + Math.sin(a) * 25); }
    }
  }

  makeStreets() {
    const s = this.solid, r = this.r, off = GRID.road / 2 + 1, seg = GRID.pitch / 2; let prev = null;
    const lamp = (x, z, dx, dz) => { const y = this.h(x, z), k = this.zone(x, z); s.cyl('#6f7472', x, y + 3.6, z, .09, 7.4); s.box('#6f7472', x + dx * .9, y + 7.2, z + dz * .9, Math.abs(dx) * 1.9 + .1, .1, Math.abs(dz) * 1.9 + .1); this.lampB[k].box('#ffffff', x + dx * 1.8, y + 7.1, z + dz * 1.8, .7, .16, .45); this.poolB[k].at(G.quad, '#ffcf85', x + dx * 2, this.h(x + dx * 2, z + dz * 2) + .09, z + dz * 2, 17, 17, 1, 0, -Math.PI / 2, 0, [0, 0, 1, 1]); };
    for (let i = 0; i <= GRID.nx; i++) for (let j = 0; j < GRID.nz; j++) for (const q of [.28, .72]) lamp(roadX(i) + off, roadZ(j) + GRID.pitch * q, -1, 0);
    for (let j = 0; j <= GRID.nz; j++) for (let i = 0; i < GRID.nx; i++) lamp(roadX(i) + GRID.pitch * .5, roadZ(j) + off, 0, -1);
    for (let j = 0; j <= GRID.nz; j++) { prev = null; for (let i = 0; i <= GRID.nx * 2; i++) { const x = -HX + i * seg + 9, z = roadZ(j) - off; if (x > HX) break; const y = this.h(x, z); s.at(G.taper, '#6b5138', x, y + 4.3, z, .17, 8.8, .17); s.box('#6b5138', x, y + 8, z, .12, .12, 2); if (r() < .18) s.cyl('#8d9796', x + .5, y + 6.4, z, .38, 1.1); if (prev) for (const q of [-.9, 0, .9]) this.wires.push([prev[0], prev[1] + 8.05, z + q, x, y + 8.05, z + q, .9]); if (r() < .5) this.wires.push([x, y + 7.8, z, x + (r() - .5) * 12, y + 5.5, z - 9, .4]); prev = [x, y]; } }
    for (let i = 0; i < GRID.nx; i++) for (let j = 0; j < GRID.nz; j++) { const [x, z] = blockC(i, j), t = this.cfg.map[j][i]; if (t === 't' || t === 'K') continue; for (const a of [-1, 1]) for (const q of [-20, 12]) if (r() < .5) this.tree(x + a * 30.3, z + q + r() * 6, .75); if (r() < .6 && 'mdr'.includes(t)) this.kiosk(x + (r() < .5 ? -15 : 15), z + 30.6); }
    // civic boards at two corners
    [[1, 2, 0], [4, 3, 1]].forEach(([i, j, n]) => { const x = roadX(i) + 10.5, z = roadZ(j) + 10, y = this.h(x, z); for (const a of [-3, 3]) s.cyl('#5d6362', x + a, y + 3.4, z, .16, 7); s.box('#15171a', x, y + 8, z, 10.4, 5.4, .3); this.boards = this.boards || []; this.boards.push([x, y + 8, z + .18, n]); });
  }
  kiosk(x, z) { const y = this.h(x, z), s = this.solid, c = pick(this.r, ['#2f6ea5', '#d8412f', '#2f9a62', '#f0b62c']); s.box(c, x, y + 1.2, z, 2.6, 2.4, 1.8); s.box('#2a2119', x, y + 1.6, z + .92, 2, .9, .05); s.box('#f1ece0', x, y + 2.5, z + .3, 3.2, .1, 2.6, 0, .12); this.solidBox(x, z, 2.6, 1.8); }

  makeFar() {
    const s = this.solid, r = rng(99 + this.id.charCodeAt(1)), g = this.cfg.grass, id = this.id;
    const outer = new THREE.Mesh(new THREE.RingGeometry(300, 1500, 40, 1), new THREE.MeshLambertMaterial({ color: g })); outer.rotation.x = -Math.PI / 2; outer.position.y = this.cfg.water ? -6 : -.4; this.group.add(outer);
    if (this.cfg.water) { const sgn = this.cfg.water === 'N' ? 1 : -1; const land = new THREE.Mesh(new THREE.PlaneGeometry(2600, 900), new THREE.MeshLambertMaterial({ color: g })); land.rotation.x = -Math.PI / 2; land.position.set(0, -.35, sgn * (450 + 318)); this.group.add(land); for (const a of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(900, 520), land.material); q.rotation.x = -Math.PI / 2; q.position.set(a * (450 + 318), -.35, sgn * 36); this.group.add(q); } }
    // outer neighbourhoods, so the city does not stop at the last road
    for (let n = 0; n < 420; n++) { const a = r() * 6.283, d = 1 + r() * .75, x = Math.cos(a) * (HX + 60) * d * 1.15, z = Math.sin(a) * (HZ + 60) * d * 1.15; if (Math.abs(x) < HX + 30 && Math.abs(z) < HZ + 30) continue; if (z < this.shoreN + 6 || z > this.shoreS - 6) continue; const w = 7 + r() * 9, h = r() < .12 ? 14 + r() * 22 : 3.4 + r() * 5, y = Math.max(this.h(x, z), -.4); if (h > 12) this.wall('apt', this.zone(x, z), pick(r, this.cfg.walls), x, y, z, w, h, w); else { this.wall('house', this.zone(x, z), pick(r, this.cfg.walls), x, y - .5, z, w, h, w * .8); } s.box(h > 12 ? '#a49c8c' : pick(r, this.cfg.tin), x, y + h + .1, z, w + 1, .4, (h > 12 ? w : w * .8) + 1); }
    for (let n = 0; n < 130; n++) { const a = r() * 6.283, x = Math.cos(a) * (HX + 26 + r() * 130), z = Math.sin(a) * (HZ + 26 + r() * 130); if (Math.abs(x) < HX + 14 && Math.abs(z) < HZ + 14) continue; if (z < this.shoreN + 12 || z > this.shoreS - 12) continue; this.tree(x, z, 1.2); }
    const hills = (n, d0, d1, h0, h1, col, arc = [0, 6.283]) => { for (let i = 0; i < n; i++) { const a = arc[0] + (arc[1] - arc[0]) * (i + r() * .6) / n, d = d0 + r() * (d1 - d0), h = h0 + r() * (h1 - h0); s.at(new THREE.SphereGeometry(1, 14, 7, 0, 6.283, 0, Math.PI / 2), pick(r, col), Math.cos(a) * d, -3, Math.sin(a) * d, h * (2 + r()), h, h * (1.8 + r()), r() * 3); } };
    if (id === 'yao') hills(20, 470, 760, 70, 150, ['#3f6e38', '#4a7a3f', '#386234']); if (id === 'nai') hills(9, 800, 950, 60, 120, ['#5f7f72', '#6b8a78'], [2.6, 4.2]); if (id === 'kin') hills(9, 560, 760, 28, 55, ['#6b8a4a', '#5f7f45'], [.2, 2.9]);
    if (id === 'kin') { for (let i = 0; i < 90; i++) { const x = -620 + r() * 1240, z = -650 - r() * 90, h = i === 40 ? 72 : 6 + r() * r() * 34; this.wall(h > 14 ? 'apt' : 'house', 3, pick(r, this.cfg.walls), x, -1, z, 12 + r() * 12, h, 14); } s.box('#6f8a45', 0, -1.6, -720, 1500, 2.4, 200); for (let i = 0; i < 9; i++) { const x = -300 + i * 72 + r() * 30, z = -290 - r() * 200; s.box('#6a4a30', x, -.7, z, 2, .8, 11, r() * 3); } }
    if (id === 'lag') { const z = 420; for (let x = -800; x <= 800; x += 26) { s.box('#a9a59a', x, 1.2, z, 3, 8, 7); } s.box('#c4beb0', 0, 5.8, z, 1700, 1.3, 13); s.box('#dcd6c8', 0, 6.9, z - 6.2, 1700, .9, .4); for (let i = 0; i < 26; i++) s.box(pick(r, ['#F4B400', '#e9e4d8', '#c23b2e', '#33506e']), -700 + i * 54 + r() * 20, 7.4, z + (r() < .5 ? 3 : -3), 5, 2, 2); for (let i = 0; i < 70; i++) { const x = -640 + r() * 1280, h = 18 + r() * r() * 100; this.wall('office', 3, '#dfe6e6', x, -2, 660 + r() * 90, 16 + r() * 14, h, 18); } s.box('#8a9a76', 0, -1.6, 740, 1500, 2, 220);
      for (let i = 0; i < 34; i++) { const x = -260 + r() * 210, q = 246 + r() * 60, y = .3; for (const a of [-1.8, 1.8]) for (const b of [-1.5, 1.5]) s.cyl('#5d4632', x + a, y - 1.5, q + b, .09, 4.4); this.wall('tin', 0, pick(r, ['#c4a585', '#b98863', '#8fa79b']), x, y + .6, q, 4.6, 2.6, 4); s.box(pick(r, this.cfg.tin), x, y + 3.4, q, 5.6, .14, 5, 0, .1); } for (let i = 0; i < 14; i++) s.box('#5b3d28', -280 + r() * 480, -.75, 250 + r() * 110, 1.1, .5, 6, r() * 3); }
    if (id === 'nai') { const z = -HZ - 30; for (let x = -640; x <= 640; x += 32) s.box('#b9b6ae', x, 4.5, z, 2.4, 9.6, 2.4); s.box('#c9c5bb', 0, 9.6, z, 1300, 1.2, 15); for (const a of [-7.3, 7.3]) s.box('#dedad0', 0, 10.7, z + a, 1300, 1.1, .3); for (let i = 0; i < 16; i++) s.box(pick(r, ['#e9e4d8', '#c23b2e', '#33506e', '#2b2b2b']), -600 + i * 76 + r() * 30, 11, z + (r() < .5 ? 3.4 : -3.4), 4.4, 1.5, 1.9); }
  }

  finish() {
    const add = m => { this.group.add(m); return m; };
    const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); add(this.solid.mesh(solidMat));
    this.facMats = [];
    for (const key in this.fac) { const kind = key.slice(0, -1), z = +key.slice(-1), t = FACADES[kind] || (FACADES[kind] = facadePair(kind)); const mat = new THREE.MeshLambertMaterial({ map: t.map, vertexColors: true, emissiveMap: t.glow, emissive: '#ffffff', emissiveIntensity: 0 }); add(this.fac[key].mesh(mat)); this.facMats.push([mat, z, kind]); }
    // signs share one picture
    const cols = [['#c23b2e', '#fff'], ['#f2c316', '#15171a'], ['#2f6ea5', '#fff'], ['#2f9a62', '#fff'], ['#f1ece0', '#c23b2e'], ['#15171a', '#f2c316']], fr = this.id === 'kin' || this.id === 'yao';
    const text = [...this.cfg.signs, fr ? 'CENTRE DE SANTÉ' : 'HEALTH CENTRE', fr ? 'ÉCOLE PUBLIQUE' : 'PUBLIC SCHOOL', this.cfg.poi.K.toUpperCase(), fr ? 'EAU POTABLE' : 'CLEAN WATER'];
    this.signTex = canvasTex(1024, 1024, g => text.forEach((s, i) => { const [bg, fg] = i > 11 ? [['#1f9d63', '#fff'], ['#2f6ea5', '#fff'], ['#c23b2e', '#fff'], ['#3a7aa8', '#fff']][i - 12] : cols[i % 6], x = (i % 2) * 512, y = Math.floor(i / 2) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 494, 110); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 64; do { g.font = `800 ${f}px "Big Shoulders Display","Arial Narrow",sans-serif`; f -= 3; } while (g.measureText(s).width > 460); g.fillText(s, x + 256, y + 68); }), false);
    const sm = this.signMat = new THREE.MeshLambertMaterial({ map: this.signTex, vertexColors: true, emissiveMap: this.signTex, emissive: '#ffffff', emissiveIntensity: 0 }); add(this.sign.mesh(sm, false));
    this.boardMat = []; const msgs = fr ? [['LE BUDGET EST PUBLIC', 'Demandez à le lire.'], ['QUI TIENT LE STYLO ?', 'Suivez l’argent, les ordres, les voix.']] : [['THE BUDGET IS PUBLIC', 'Ask to read it.'], ['WHO HOLDS THE PEN?', 'Follow the money, the orders, the votes.']];
    for (const [x, y, z, n] of this.boards) { const t = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = n ? '#101418' : '#F5C518'; g.fillRect(0, 0, w, h); ['#6E9EEA', '#E3B341', '#B78BE3', '#F0675E', '#F08C4A', '#5DC283'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, h - 72 + i * 12, w, 12); }); g.fillStyle = n ? '#F5C518' : '#101418'; g.textAlign = 'center'; let f = 150; do { g.font = `800 ${f}px "Big Shoulders Display","Arial Narrow",sans-serif`; f -= 4; } while (g.measureText(msgs[n][0]).width > 940); g.fillText(msgs[n][0], w / 2, 220); g.font = '500 50px "IBM Plex Sans",sans-serif'; g.fillStyle = n ? '#F3EEE4' : '#101418'; g.fillText(msgs[n][1], w / 2, 330); }, false); const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 0 })); m.position.set(x, y, z); add(m); this.boardMat.push([m.material, this.zone(x, z)]); }
    if (this.radioSign) { const t = canvasTex(1024, 220, (g, w, h) => { g.fillStyle = '#15171a'; g.fillRect(0, 0, w, h); g.fillStyle = '#F5C518'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 150px "Big Shoulders Display","Arial Narrow",sans-serif'; g.fillText(this.cfg.poi.R.toUpperCase(), w / 2, h / 2 + 10, 960); }, false); const m = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 2.9), new THREE.MeshBasicMaterial({ map: t })); m.position.set(...this.radioSign); add(m); }
    this.lampMat = []; this.poolMat = []; const pool = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.45, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, false); this.poolTex = pool;
    for (let k = 0; k < 3; k++) { const a = new THREE.MeshBasicMaterial({ color: '#8a8a86' }), b = new THREE.MeshBasicMaterial({ map: pool, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); add(this.lampB[k].mesh(a, false, false)); add(this.poolB[k].mesh(b, false, false)); this.lampMat.push(a); this.poolMat.push(b); }
    this.stallMat = new THREE.MeshBasicMaterial({ color: '#5a5448' }); add(this.stallLights.mesh(this.stallMat, false, false)); if (this.jerry) this.jerryMesh = add(this.jerry.mesh(solidMat));
    const wp = []; for (const [x0, y0, z0, x1, y1, z1, sag] of this.wires) { let a = [x0, y0, z0]; for (let i = 1; i <= 6; i++) { const t = i / 6, b = [lerp(x0, x1, t), lerp(y0, y1, t) - sag * 4 * t * (1 - t), lerp(z0, z1, t)]; wp.push(...a, ...b); a = b; } } const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#23211f', transparent: true, opacity: .75 })));
    for (const [p, c] of [[this.mast, '#ff4a3a'], [this.beacon, '#ff4a3a']]) if (p) { const m = new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 6), new THREE.MeshBasicMaterial({ color: c, fog: false })); m.position.set(...p); add(m); (this.blinks = this.blinks || []).push(m); }
    if (this.cfg.water) {
      this.waterMat = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Color('#2f5a5e') }, sky: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() } }]),
        vertexShader: 'varying vec3 w;\n#include <fog_pars_vertex>\nvoid main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 mvPosition=viewMatrix*p;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
        fragmentShader: 'uniform float t;uniform vec3 deep,sky,sun,sunC;varying vec3 w;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){vec2 p=w.xz;float d=length(cameraPosition-w),k=1./(1.+d*.012);vec3 n=normalize(vec3((sin(p.x*.35+t)+sin(p.x*.9-p.y*.6+t*1.7)*.6+sin(p.y*2.1+p.x*1.3+t*2.3)*.35)*.07*k,1.,(cos(p.y*.4+t*.9)+cos(p.y*1.1+p.x*.5-t*1.4)*.6)*.07*k));vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(dot(n,v),0.),3.);float s=pow(max(dot(reflect(-v,n),sun),0.),90.);gl_FragColor=vec4(mix(deep*(.25+length(sky)*.6),sky,.18+.72*f)+sunC*s*.8,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n#include <fog_fragment>\n}' });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2600, 640), this.waterMat); m.rotation.x = -Math.PI / 2; m.position.set(0, -1.1, this.cfg.water === 'N' ? this.shoreN - 316 : this.shoreS + 316); add(m);
    }
    this.solid = this.fac = this.sign = this.lampB = this.poolB = this.stallLights = this.jerry = null;
  }

  // light: 0 to 100. The lower it is, the fewer of the three feeders stay on, and the cut moves around every few hours.
  setState(hour, needs, dt, t) {
    const L = needs.light, on = L >= 62 ? 3 : L >= 46 ? 2 : L >= 24 ? 1 : 0, turn = Math.floor(hour / 4), was = this.powerOn; this.powerOn = [0, 1, 2].map(k => (k + turn) % 3 < on);
    const n = this.night = clamp(hour < 12 ? (6.6 - hour) / .8 : (hour - 17.9) / .9, 0, 1);
    for (let k = 0; k < 4; k++) { const goal = k === 3 || this.powerOn[k] ? 1 : 0; this.power[k] += clamp(goal - this.power[k], -dt * 3, dt * 1.4); if (goal && this.power[k] < 1 && Math.random() < .3) this.power[k] *= .8; }
    for (const [m, z, kind] of this.facMats) m.emissiveIntensity = n * lerp(kind === 'office' ? .04 : .035, 1.05, this.power[z]);
    for (let k = 0; k < 3; k++) { const p = n * this.power[k]; this.lampMat[k].color.setRGB(.35 + p * 1.3, .35 + p * 1.05, .33 + p * .6); this.poolMat[k].opacity = p * .55; }
    for (const [m, z] of this.boardMat) m.emissiveIntensity = n * this.power[z] * .8; this.signMat.emissiveIntensity = n * (.08 + .42 * (this.power[0] + this.power[1] + this.power[2]) / 3);
    const late = n * (needs.work > 40 ? 1 : .15); this.stallMat.color.setRGB(.35 + late * 1.2, .33 + late * .8, .28 + late * .3); if (this.jerryMesh) this.jerryMesh.visible = needs.water < 55;
    if (this.blinks) this.blinks.forEach((b, i) => b.visible = (t * .8 + i * .4) % 1 < .55 && (i > 0 || needs.voice > 30)); if (this.waterMat) this.waterMat.uniforms.t.value = t;
    return was && this.powerOn.findIndex((v, i) => v !== was[i]);
  }
  dispose() { this.scene.remove(this.group); this.group.traverse(o => { if (o.geometry && o.geometry !== G.box) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) if (o.material[k] && !Object.values(FACADES).some(f => f.map === o.material[k] || f.glow === o.material[k])) o.material[k].dispose(); o.material.dispose(); } }); }
}

class Sky {
  constructor(scene) {
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, night: { value: 0 }, t: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 top,hor,sun,sunC;uniform float night,t;varying vec3 d;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.48));float s=max(dot(v,sun),0.);c+=sunC*(pow(s,700.)*3.+pow(s,24.)*.28+pow(s,5.)*.12)*(1.-night*.75);
if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.5+t*.006;float f=n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;float k=smoothstep(.5,.78,f)*smoothstep(.015,.2,v.y);c=mix(c,mix(hor,sunC,.35)*(1.05-night*.55),k*.72);vec2 q=floor(v.xz/(v.y+.3)*170.);c+=step(.9975,h(q))*night*(1.-k)*.7*smoothstep(.05,.3,v.y);}
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <encodings_fragment>
}` })); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.light = new THREE.DirectionalLight('#fff', 2); this.light.castShadow = true; this.light.shadow.mapSize.set(2048, 2048); const c = this.light.shadow.camera; c.left = c.bottom = -75; c.right = c.top = 75; c.near = 10; c.far = 420; this.light.shadow.bias = -.0006; this.light.shadow.normalBias = .12; scene.add(this.light, this.light.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.hemi); scene.fog = this.fog = new THREE.Fog('#ccc', 90, 900); this.a = new THREE.Color(); this.b = new THREE.Color();
  }
  set(hour, focus, city, t) {
    let i = 0; while (i < SKY_H.length - 2 && SKY_H[i + 1] <= hour) i++; const A = SKY[SKY_H[i]], B = SKY[SKY_H[i + 1]], k = clamp((hour - SKY_H[i]) / (SKY_H[i + 1] - SKY_H[i]), 0, 1), mix = (n, out) => out.copy(this.a.set(A[n])).lerp(this.b.set(B[n]), k);
    mix(0, this.u.top.value); mix(1, this.u.hor.value); mix(2, this.u.sunC.value); mix(2, this.light.color); this.light.intensity = lerp(A[3], B[3], k); mix(4, this.hemi.color); mix(5, this.hemi.groundColor); this.hemi.intensity = lerp(A[6], B[6], k); this.fog.color.copy(this.u.hor.value).lerp(this.u.top.value, .15);
    const day = hour > 5.6 && hour < 19.4, q = day ? (hour - 5.6) / 13.8 * Math.PI : .9, el = day ? Math.max(Math.sin(q), .1) : .75, s = this.u.sun.value.set(day ? Math.cos(q) * .95 : .5, el, .42).normalize(); // rises in the east, sets in the west
    this.u.night.value = city ? city.night : 0; this.u.t.value = t;
    this.light.position.copy(focus).addScaledVector(s, 200); this.light.target.position.copy(focus); this.mesh.position.copy(focus);
    if (city && city.waterMat) { const w = city.waterMat.uniforms; w.sky.value.copy(this.u.hor.value).lerp(this.u.top.value, .45); w.sun.value.copy(s); w.sunC.value.copy(this.light.color).multiplyScalar(Math.min(this.light.intensity, 1.5)); }
  }
}
