// People, vehicles and traffic.
'use strict';

const waxTex = () => canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 32 + 16, y = j * 32 + 16; g.fillStyle = (i + j) % 2 ? '#8f8f8f' : '#d9d9d9'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = '#6f6f6f'; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); } });
const SKIN = ['#3b2416', '#4a2d1b', '#5a3721', '#6b4429', '#2f1c12', '#7a5033'];
const CLOTH = ['#c23b2e', '#2f6ea5', '#f0b62c', '#2f9a62', '#c23a78', '#f1ece0', '#e86a2a', '#3b3f5c', '#7a4a8c', '#1f7a7a', '#d9d3c4', '#8a2f3c'];
const TROUSER = ['#22314a', '#2d2a28', '#5a5146', '#3b4a3a', '#6b5a48', '#1d2226'];

class Crowd {
  constructor(scene, n) {
    this.n = n; const mat = new THREE.MeshLambertMaterial({ color: '#fff' }), wax = new THREE.MeshLambertMaterial({ map: waxTex() });
    const cyl = (a, b, h, y, s = 8) => { const g = new THREE.CylinderGeometry(a, b, h, s, 1); g.translate(0, y, 0); return g; };
    const merge = l => { const p = [], q = [], u = []; for (const g0 of l) { const g = g0.index ? g0.toNonIndexed() : g0; p.push(...g.attributes.position.array); q.push(...g.attributes.normal.array); u.push(...g.attributes.uv.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; };
    const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 10, 8); g.scale(sx, sy, sz); g.translate(x, y, z); return g; }, bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
    const torso = merge([(() => { const g = cyl(.235, .175, .5, .27, 10); g.scale(1, 1, .62); return g; })(), ball(.1, -.2, .47, 0, 1, .8, .9), ball(.1, .2, .47, 0, 1, .8, .9), ball(.19, 0, .02, 0, 1, .6, .7)]);
    const parts = { torso: [torso, mat, 1], print: [torso.clone(), wax, 1], thigh: [merge([cyl(.09, .07, .44, -.21)]), mat, 2], shin: [merge([cyl(.066, .048, .42, -.2)]), mat, 2], shoe: [merge([bx(.1, .08, .25, 0, -.42, .05)]), mat, 2], arm: [merge([cyl(.056, .046, .29, -.14), ball(.055, 0, -.29, 0)]), mat, 2], fore: [merge([cyl(.042, .034, .25, -.13), ball(.047, 0, -.28, 0, .8, 1.2, .9)]), mat, 2],
      head: [merge([ball(.115, 0, .13, 0, .92, 1.16, 1), cyl(.05, .06, .12, 0), ball(.022, 0, .115, .115)]), mat, 1], eyes: [merge([ball(.014, -.04, .15, .102), ball(.014, .04, .15, .102)]), mat, 1], hair: [merge([(() => { const g = new THREE.SphereGeometry(.124, 10, 6, 0, 6.283, 0, 1.75); g.scale(.95, 1.1, 1.02); g.rotateX(-.35); g.translate(0, .155, -.012); return g; })()]), mat, 1],
      wrap: [merge([ball(.13, 0, .23, -.03, 1.05, .75, 1.15), ball(.075, .05, .32, -.07)]), wax, 1], hat: [merge([(() => { const g = new THREE.SphereGeometry(.135, 12, 6, 0, 6.283, 0, 1.57); g.translate(0, .185, 0); return g; })(), cyl(.16, .16, .015, .185, 12)]), mat, 1], skirt: [merge([cyl(.19, .27, .72, -.33, 10)]), wax, 1], load: [merge([bx(.42, .3, .32, 0, .5, 0), cyl(.1, .1, .05, .33)]), mat, 1] };
    this.p = {}; for (const k in parts) { const [g, m, c] = parts[k], im = new THREE.InstancedMesh(g, m, n * c); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = !['eyes', 'hair', 'shoe'].includes(k); im.count = n * c; scene.add(im); this.p[k] = im; for (let i = 0; i < n * c; i++) im.setColorAt(i, new THREE.Color('#fff')); }
    this.look = []; this.base = new THREE.Matrix4(); this.m = new THREE.Matrix4(); this.t = new THREE.Matrix4(); this.zero = new THREE.Matrix4().makeScale(0, 0, 0); this.eul = new THREE.Euler(); this.hip = new THREE.Matrix4(); this.vis = [];
  }
  dress(i, o) {
    const c = new THREE.Color(), set = (k, j, col) => { this.p[k].setColorAt(j, c.set(col)); this.p[k].instanceColor.needsUpdate = true; }; this.look[i] = o;
    set('torso', i, o.top); set('print', i, o.top); set('skirt', i, o.legs); set('head', i, o.skin); set('eyes', i, '#f4efe8'); set('hair', i, '#17120f'); set('wrap', i, o.hat || o.top); set('hat', i, o.hat || '#fff'); set('load', i, o.loadCol || '#c9a46a');
    for (const s of [0, 1]) { const j = i * 2 + s; set('thigh', j, o.skirt ? o.skin : o.legs); set('shin', j, o.skirt ? o.skin : o.legs); set('shoe', j, '#1c1a19'); set('arm', j, o.top); set('fore', j, o.skin); }
  }
  randomLook(r) { const skirt = r() < .5, top = pick(r, CLOTH); return { skin: pick(r, SKIN), top, legs: skirt ? (r() < .6 ? top : pick(r, CLOTH)) : pick(r, TROUSER), skirt, hat: skirt && r() < .65 ? (r() < .7 ? top : pick(r, CLOTH)) : null, scale: .93 + r() * .13, load: skirt && r() < .22, loadCol: pick(r, ['#f2c316', '#c9a46a', '#3a78b8', '#d8412f', '#7fb23a']) }; }
  hide(i) { if (this.vis[i] === false) return; this.vis[i] = false; for (const k in this.p) { const im = this.p[k], d = im.count / this.n; for (let s = 0; s < d; s++) im.setMatrixAt(i * d + s, this.zero); im.instanceMatrix.needsUpdate = true; } }
  // pose: 0 walking or standing, 1 sitting on a motorbike, 2 talking with hands
  put(i, x, y, z, a, phase, amp, pose = 0, lean = 0) {
    const o = this.look[i], S = o.scale || 1, M = this.m, T = this.t, B = this.base, sit = pose === 1; this.vis[i] = true;
    const rot = (parent, px, py, pz, rx, rz = 0) => { this.eul.set(rx, 0, rz); T.makeRotationFromEuler(this.eul); T.setPosition(px, py, pz); return M.multiplyMatrices(parent, T); };
    B.makeRotationY(a); T.makeScale(S, S, S); B.multiply(T); B.setPosition(x, y + (sit ? -.12 : Math.abs(Math.sin(phase)) * .035 * amp), z);
    const hip = this.hip.copy(rot(B, 0, .9, 0, lean + amp * .06)), P = this.p, set = (k, j) => P[k].setMatrixAt(j, M);
    rot(hip, 0, 0, 0, 0); set(o.skirt ? 'print' : 'torso', i); P[o.skirt ? 'torso' : 'print'].setMatrixAt(i, this.zero); rot(hip, 0, .52, 0, -lean * .6 - amp * .05); set('head', i); set('eyes', i); if (o.skirt && o.hat) { set('wrap', i); P.hair.setMatrixAt(i, this.zero); P.hat.setMatrixAt(i, this.zero); } else { P.wrap.setMatrixAt(i, this.zero); if (o.hat) { set('hat', i); } else P.hat.setMatrixAt(i, this.zero); set('hair', i); } if (o.load && !sit) set('load', i); else P.load.setMatrixAt(i, this.zero);
    if (o.skirt && !sit) { rot(B, 0, .92, 0, -Math.sin(phase) * .05 * amp); set('skirt', i); } else P.skirt.setMatrixAt(i, this.zero);
    for (const s of [0, 1]) {
      const g = s ? 1 : -1, j = i * 2 + s, sw = Math.sin(phase + (s ? Math.PI : 0)), th = sit ? -1.25 : -sw * (o.skirt ? .42 : .62) * amp, kn = sit ? 1.5 : Math.max(0, Math.cos(phase + (s ? Math.PI : 0))) * .85 * amp + .04;
      rot(B, g * (sit ? .14 : .095), .9, 0, th, sit ? g * .22 : 0); set('thigh', j); const K = Crowd.k.copy(M); rot(K, 0, -.43, 0, kn); set('shin', j); set('shoe', j);
      const talk = pose === 2 ? Math.sin(phase * 1.3 + s * 2) * .3 : 0, load = o.load && !sit && s, ar = sit ? -1.05 : load ? -2.75 : sw * .6 * amp + (pose === 2 ? -.5 + talk : 0), fo = sit ? -.35 : load ? -.35 : -.18 - .45 * amp - (pose === 2 ? .9 + talk : 0);
      rot(hip, g * .245, .47, 0, ar, load ? -.32 : g * .09); set('arm', j); K.copy(M); rot(K, 0, -.29, 0, fo); set('fore', j);
    }
  }
  flush() { for (const k in this.p) this.p[k].instanceMatrix.needsUpdate = true; }
}
Crowd.k = new THREE.Matrix4();

// ---- vehicles ----
const VEH = { // half length, half width, top speed (m/s), pull
  car: { l: 2.1, w: .92, v: 25, a: 9 }, taxi: { l: 2.1, w: .92, v: 24, a: 9 }, bus: { l: 2.7, w: 1.05, v: 20, a: 6.5 }, pickup: { l: 2.45, w: .98, v: 23, a: 8 }, moto: { l: 1, w: .42, v: 23, a: 11 }, suv: { l: 2.4, w: 1.02, v: 22, a: 8 }
};
const vehCache = {};
let VMAT, LMAT;
function profile(pts, width, bevel = .06) { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g; }
function vehicleMesh(type, col, city) {
  VMAT = VMAT || new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: '#3a3a3a' }); LMAT = LMAT || new THREE.MeshBasicMaterial({ vertexColors: true });
  const key = type + col + city; if (!vehCache[key]) {
    const b = new Batch(), li = new Batch(), glass = '#16232b', dark = '#1b1c1e', I = new THREE.Matrix4(), r = rng(key.length * 31 + key.charCodeAt(4));
    const wheel = (x, z, q = .33, w = .22) => { b.cyl(dark, x, q, z, q, w, 0, 0, Math.PI / 2); b.cyl('#b9bdbb', x, q, z, q * .55, w + .03, 0, 0, Math.PI / 2); };
    if (type === 'moto') {
      wheel(0, .62, .3, .1); wheel(0, -.62, .3, .13); b.box(col, 0, .78, .2, .24, .22, .5, 0, .15); b.box('#1d1d1d', 0, .84, -.32, .26, .1, .78); b.box('#6a6e70', 0, .48, 0, .26, .3, .42); b.box('#b9bdbb', .16, .36, -.4, .07, .08, .7); b.box('#8a8f90', 0, .68, .56, .07, .75, .07, 0, -.38); b.box('#1d1d1d', 0, 1.06, .42, .66, .05, .05); b.box(col, 0, .62, .64, .13, .05, .42); li.box('#fff4d6', 0, .9, .62, .16, .16, .06); li.box('#c22', 0, .74, -.76, .14, .07, .04);
    } else {
      const S = VEH[type], L = S.l, W = S.w * 2;
      if (type === 'bus') {
        b.geo(profile([[-L, .38], [L - .1, .38], [L, .5], [L, .95], [L - .15, 1.12], [L - .75, 1.95, L - .82, 2.02], [L - .95, 2.08], [-L + .15, 2.08], [-L, 1.9]], W), I, col); b.box(glass, 0, 1.55, -.35, W + .03, .5, L * 1.62); b.box(glass, 0, 1.58, L - .47, W * .86, .68, .06, 0, -.62); b.box(glass, 0, 1.52, -L - .07, W * .8, .5, .06);
        for (const z of [-1.9, -.9, .1, 1.05]) b.box(col, 0, 1.55, z, W + .05, .52, .1);
        if (city === 'lag') for (const y of [.86, 1.1]) b.box('#15171a', 0, y, -.05, W + .05, .09, L * 1.96); else if (city === 'nai') for (let i = 0; i < 16; i++) b.box(pick(r, ['#F5C518', '#fff', '#1b998b', '#f46036', '#ff4f9a', '#15171a', '#6E9EEA']), 0, .62 + r() * .6, -2.3 + i * .29, W + .05 + r() * .01, .1 + r() * .32, .16 + r() * .3, 0, r() * 1.4 - .7); else b.box(city === 'kin' ? '#1c4fa0' : '#b5302a', 0, .98, -.05, W + .05, .26, L * 1.95);
        for (const x of [-.7, .7]) b.box('#8f9694', x, 2.18, -.5, .05, .06, 3.2); for (let i = 0; i < 4; i++) b.box('#8f9694', 0, 2.2, -1.9 + i * .9, 1.5, .05, .05); if (r() < .8) { b.box('#c9a46a', -.2, 2.42, -1.2, .8, .42, .8); b.box('#3a78b8', .4, 2.36, -.4, .5, .3, .7); }
      } else {
        const H = type === 'suv' ? .22 : 0, sh = type === 'pickup'; b.geo(profile([[-L, .34 + H], [L, .34 + H], [L + .04, .66 + H], [L - .18, .84 + H], [L - 1.1, .95 + H], [-L + .3, .95 + H], [-L, .82 + H]], W, .09), I, col);
        const c0 = sh ? -.1 : type === 'suv' ? -L + .15 : -L + .42, top = 1.46 + H * 1.3; b.geo(profile([[c0, .92 + H], [L - 1.05, .92 + H], [L - 1.72, top], [c0 + (type === 'suv' ? .12 : .5), top]], W - .24, .05), I, glass); b.box(col, 0, top + .03, (L - 1.72 + c0 + .4) / 2, W - .3, .07, Math.abs(L - 1.72 - c0 - .3)); for (const x of [-1, 1]) { b.box(col, x * (W / 2 - .13), 1.18 + H, (c0 + L - 1.4) / 2 + .05, .05, .6, .09); b.box(col, x * (W / 2 + .06), 1.02 + H, L - 1.3, .16, .12, .1); b.box('#2a2a2a', x * (W / 2 + .005), .62 + H, -.1, .02, .02, L * 1.5); }
        if (sh) { b.box('#2a2a2a', 0, .98, -1.3, W - .3, .04, 2); for (const x of [-1, 1]) b.box(col, x * (W / 2 - .08), 1.12, -1.35, .08, .34, 2.1); b.box(col, 0, 1.12, -L + .06, W - .1, .34, .08); b.box('#c9a46a', 0, 1.3, -1.5, 1.2, .55, 1.1); }
        if (type === 'taxi') { b.box('#f1ece0', 0, top + .2, -.1, .5, .24, .2); if (city !== 'yao') b.box('#1c4fa0', 0, .78, 0, W + .02, .12, L * 1.8); } b.box('#2a2c2e', 0, .44 + H, L + .02, W * .9, .16, .12); b.box('#2a2c2e', 0, .44 + H, -L - .02, W * .9, .16, .12);
      }
      const q = type === 'bus' ? .36 : type === 'suv' ? .42 : .33; for (const x of [-1, 1]) for (const z of [-1, 1]) wheel(x * (S.w - .1), z * (L - .78), q); const y = type === 'bus' ? .78 : type === 'suv' ? .92 : .7; for (const x of [-1, 1]) { li.box('#fff4d6', x * (S.w - .26), y, L + .03, .32, .15, .06); li.box('#d8231a', x * (S.w - .2), y, -L - .03, .24, .15, .06); } b.box('#f1ece0', 0, .5, L + .09, .5, .13, .02); b.box('#f2c316', 0, .55, -L - .09, .5, .13, .02);
    }
    const body = b.mesh(VMAT), lamps = li.mesh(LMAT, false, false); vehCache[key] = [body.geometry, lamps.geometry];
  }
  const g = new THREE.Group(), [a, l] = vehCache[key], m = new THREE.Mesh(a, VMAT); m.castShadow = true; g.add(m, new THREE.Mesh(l, LMAT)); return g;
}

class Traffic {
  constructor(city, scene, n, beamTex) {
    this.city = city; this.scene = scene; this.cars = []; this.r = rng(77); const mix = []; for (const k in city.cfg.cars) for (let i = 0; i < city.cfg.cars[k]; i++) mix.push(k);
    this.beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: '#ffe9b8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < n; i++) { const type = mix[(i * 7) % mix.length], c = city.cfg, col = type === 'taxi' ? c.taxi : type === 'bus' ? pick(this.r, c.bus) : type === 'moto' ? pick(this.r, ['#c23b2e', '#2f6ea5', '#15171a']) : pick(this.r, ['#e9e4d8', '#8f9694', '#33506e', '#7a2c2c', '#2b2b2b', '#c9c0ae']); const o = { type, col, mesh: this.make(type, col), v: 0, stuck: 0, ghost: 0, x: 0, z: 0, a: 0 }; this.cars.push(o); this.spawn(o, null, 0); }
  }
  make(type, col) { const m = vehicleMesh(type, col, this.city.id), b = new THREE.Mesh(G.quad, this.beamMat); b.rotation.x = -Math.PI / 2; b.scale.set(7, 13, 1); b.position.set(0, .12, VEH[type].l + 6); m.add(b); m.beam = b; this.scene.add(m); return m; }
  lane(i, j, d) { return [roadX(i), roadZ(j)]; }
  spawn(o, near, min) {
    for (let k = 0; k < 30; k++) { const v = this.r() < .5; let i = Math.floor(this.r() * (v ? 7 : 6)), j = Math.floor(this.r() * (v ? 5 : 6)); const d = v ? (this.r() < .5 ? [0, 1] : [0, -1]) : (this.r() < .5 ? [1, 0] : [-1, 0]); if (d[0] < 0) i++; if (d[1] < 0) j++; if (i > 6 || j > 5) continue; o.i = i; o.j = j; o.d = d; o.s = 10 + this.r() * 50; o.turn = null; this.pos(o); const dist = near ? Math.hypot(o.x - near.x, o.z - near.z) : 99; if (dist > min && dist < 195 && !this.cars.some(c => c !== o && c.d && Math.hypot(c.x - o.x, c.z - o.z) < 9)) return; }
  }
  pos(o) {
    const off = 2.9 * this.city.cfg.side;
    if (o.turn) { const [p0, p1, p2, L] = o.turn, t = clamp(o.s / L, 0, 1), u = 1 - t; o.x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]; o.z = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]; const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dz = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]); if (dx || dz) o.a = Math.atan2(dx, dz); }
    else { const [dx, dz] = o.d; o.x = roadX(o.i) + dx * o.s - dz * off; o.z = roadZ(o.j) + dz * o.s + dx * off; o.a = Math.atan2(dx, dz); }
  }
  next(o) {
    const [dx, dz] = o.d, ni = o.i + dx, nj = o.j + dz, off = 2.9 * this.city.cfg.side, opts = [[dx, dz], [dx, dz], [-dz, dx], [dz, -dx]].filter(([a, b]) => ni + a >= 0 && ni + a <= 6 && nj + b >= 0 && nj + b <= 5), n = pick(this.r, opts);
    const X = roadX(ni), Z = roadZ(nj), q = 8, p0 = [X - dx * q - dz * off, Z - dz * q + dx * off], p2 = [X + n[0] * q - n[1] * off, Z + n[1] * q + n[0] * off], st = n[0] === dx && n[1] === dz, p1 = st ? [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2] : [dx ? p2[0] : p0[0], dx ? p0[1] : p2[1]];
    o.turn = [p0, p1, p2, Math.max(4, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]))]; o.after = { i: ni, j: nj, d: n }; o.s = 0; o.st = st;
  }
  update(dt, focus, others, night) {
    this.beamMat.opacity = night * .5;
    for (const o of this.cars) {
      const spec = VEH[o.type]; let goal = o.turn && !o.st ? 5 : o.type === 'bus' ? 9 : 11; const fx = Math.sin(o.a), fz = Math.cos(o.a); let block = false;
      const see = (x, z, rad, soft) => { const dx = x - o.x, dz = z - o.z, f = dx * fx + dz * fz; if (f < .5 || f > 13 + o.v * .5) return; const s = Math.abs(dx * fz - dz * fx); if (s < rad + spec.w * .9) { const gap = f - spec.l - rad - 1.2; goal = Math.min(goal, Math.max(0, gap * 1.1)); if (gap < 1.4) block = true; } };
      if (o.ghost <= 0) { for (const c of this.cars) if (c !== o && Math.abs(c.x - o.x) < 20 && Math.abs(c.z - o.z) < 20) { const same = Math.cos(c.a - o.a); if (same > -.5) see(c.x, c.z, VEH[c.type].l * (same > .7 ? 1 : .8)); } }
      for (const q of others) see(q.x, q.z, q.r);
      if (!o.turn && o.s > GRID.pitch - 22 && o.ghost <= 0) { const X = roadX(o.i + o.d[0]), Z = roadZ(o.j + o.d[1]); for (const c of this.cars) if (c !== o && c.turn && Math.abs(c.x - X) < 9 && Math.abs(c.z - Z) < 9 && Math.abs(Math.cos(c.a - o.a)) < .8) { goal = Math.min(goal, Math.max(0, (GRID.pitch - 11 - o.s) * .9)); if (goal < 1) block = true; } }
      o.v += clamp(goal - o.v, -22 * dt, 5 * dt); if (o.v < .05) o.v = 0; o.stuck = block && o.v < .5 ? o.stuck + dt : 0; if (o.stuck > 5) { o.ghost = 3; o.stuck = 0; } o.ghost -= dt; o.s += o.v * dt;
      if (o.turn) { if (o.s >= o.turn[3]) { const s = o.s - o.turn[3]; Object.assign(o, o.after); o.turn = null; o.s = 8 + s; } } else if (o.s >= GRID.pitch - 8) this.next(o);
      this.pos(o); if (Math.hypot(o.x - focus.x, o.z - focus.z) > 200) this.spawn(o, focus, 105);
      const c = this.city, y = c.h(o.x, o.z), p = c.cfg.hill ? Math.atan2(c.h(o.x + fx * 2, o.z + fz * 2) - c.h(o.x - fx * 2, o.z - fz * 2), 4) : 0; o.y = y; o.mesh.position.set(o.x, y, o.z); o.mesh.rotation.set(-p, o.a, 0, 'YXZ'); o.mesh.beam.visible = night > .05;
    }
  }
  dispose() { for (const o of this.cars) this.scene.remove(o.mesh); }
}

// Pedestrians walk from corner to corner. Spots at the tap and the stalls are kept busy.
class Peds {
  constructor(city, crowd, from, n, start) { this.city = city; this.crowd = crowd; this.l = []; this.r = rng(5); for (let k = 0; k < n; k++) { const o = { id: from + k, amp: 0, ph: this.r() * 6 }; crowd.dress(o.id, crowd.randomLook(this.r)); o.sp = 1.1 + this.r() * .7; this.l.push(o); this.spawn(o, start, k, 8); } }
  corner(b, k) { const [x, z] = blockC(b[0], b[1]), q = 30.2; return [x + (k === 0 || k === 3 ? -q : q) + (this.r() - .5) * 1.6, z + (k < 2 ? -q : q) + (this.r() - .5) * 1.6]; }
  spawn(o, near, k = 99, min = 50) {
    const S = this.city.spots; o.spot = null; o.talked = false;
    if (k < 14 && S.queue.length) { const q = S.queue[k % S.queue.length]; o.spot = q; o.kind = 'queue'; o.x = q[0]; o.z = q[1]; o.a = q[2]; return; }
    if (k >= 14 && k < 34 && S.stall.length) { const q = S.stall[(k * 5) % S.stall.length]; o.spot = q; o.kind = 'stall'; o.x = q[0]; o.z = q[1]; o.a = q[2]; return; }
    for (let t = 0; t < 20; t++) { o.b = [Math.floor(this.r() * 6), Math.floor(this.r() * 5)]; o.k = Math.floor(this.r() * 4); const p = this.corner(o.b, o.k), q = this.corner(o.b, (o.k + 1) % 4), u = this.r(); o.x = lerp(p[0], q[0], u); o.z = lerp(p[1], q[1], u); o.to = q; o.k = (o.k + 1) % 4; const d = near ? Math.hypot(o.x - near.x, o.z - near.z) : 99; if (!near || (d > min && d < 105)) return; }
  }
  nextTo(o) { if (this.r() < .4) { const [dx, dz, k2] = [[0, -1, 3], [1, 0, 0], [0, 1, 1], [-1, 0, 2]][o.k], b = [o.b[0] + dx, o.b[1] + dz]; if (b[0] >= 0 && b[0] < 6 && b[1] >= 0 && b[1] < 5) { o.b = b; o.k = k2; o.to = this.corner(b, k2); return; } } o.k = (o.k + (this.r() < .5 ? 1 : 3)) % 4; o.to = this.corner(o.b, o.k); }
  update(dt, focus, danger, needs, night) {
    let scare = 0;
    this.l.forEach((o, i) => {
      const dist = Math.hypot(o.x - focus.x, o.z - focus.z); let v = 0, face = null, pose = 0;
      if (danger && danger.v > 4) { const dx = o.x - danger.x, dz = o.z - danger.z, f = dx * danger.fx + dz * danger.fz, s = dx * danger.fz - dz * danger.fx; if (f > -1 && f < 4 + danger.v * .65 && Math.abs(s) < 2.3) { const g = s >= 0 ? 1 : -1; o.dodge = .55; o.dx = danger.fz * g; o.dz = -danger.fx * g; if (f < 3.4 && Math.abs(s) < 1.5) { o.x += o.dx * 1.4; o.z += o.dz * 1.4; if (danger.v > 9) scare++; } } }
      if (o.dodge > 0) { o.dodge -= dt; v = 5.2; o.x += o.dx * v * dt; o.z += o.dz * v * dt; face = Math.atan2(o.dx, o.dz); this.city.collide(o, .3); }
      else if (o.chat > 0) { o.chat -= dt; face = Math.atan2(focus.x - o.x, focus.z - o.z); pose = 2; o.ph += dt * 3; }
      else if (o.spot) { const h = o.kind === 'queue' ? needs.water < 55 : night < .6 || needs.work > 40; o.off = !h; const dx = o.spot[0] - o.x, dz = o.spot[1] - o.z, d = Math.hypot(dx, dz); if (d > .2) { v = 1.4; o.x += dx / d * v * dt; o.z += dz / d * v * dt; face = Math.atan2(dx, dz); } else { face = o.spot[2] + Math.sin(o.ph * .2 + i) * .35; o.ph += dt * .8; pose = o.kind === 'stall' ? 2 : 0; } }
      else { o.off = night > .5 && i % 3 === 0 && needs.safe < 45; const dx = o.to[0] - o.x, dz = o.to[1] - o.z, d = Math.hypot(dx, dz); if (d < .5) this.nextTo(o); else { v = o.sp; o.x += dx / d * v * dt; o.z += dz / d * v * dt; face = Math.atan2(dx, dz); } if (dist > 118) this.spawn(o, focus); }
      if (face !== null) { let da = (face - o.a) % 6.2832; if (da > Math.PI) da -= 6.2832; if (da < -Math.PI) da += 6.2832; o.a = (o.a || 0) + da * Math.min(1, dt * 7) || 0; }
      o.amp = lerp(o.amp, v ? Math.min(1.35, .55 + v * .2) : 0, Math.min(1, dt * 8)); if (v) o.ph += dt * v * 4.2;
      if (o.off || dist > 125) this.crowd.hide(o.id); else this.crowd.put(o.id, o.x, this.city.h(o.x, o.z), o.z, o.a, o.ph, o.amp, pose);
    }); return scare;
  }
}
