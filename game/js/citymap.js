// The real map of one downtown: streets as a graph, building outlines, water and terrain. Units are metres. +x is east, +z is south.
'use strict';
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const pick = (r, a) => a[Math.floor(r() * a.length)];

class CityMap {
  constructor(id, rec) {
    this.id = id; const un = f => { const a = new Float32Array(f.length); for (let i = 0; i < a.length; i++) a[i] = f[i] / 10; return a; };
    this.nodes = []; this.edges = []; this.buildings = []; this.far = []; this.water = []; this.streams = []; this.paths = []; this.rails = []; this.trees = []; this.walls = []; this.pts = []; this.poi = {}; this.railBridge = []; this.area = { green: [], wood: [], pitch: [], paved: [] };
    const all = [];
    for (const r of rec) switch (r[0]) {
      case 'city': [, , this.lon, this.lat, this.HX, this.HZ, this.FAR, this.count, this.measured] = r; break;
      case 'dem': this.dn = r[1]; this.ds = r[2]; this.d0 = r[3]; this.dem = un(r.slice(4)); break;
      case 'horizon': this.hz = { n: r[1], s: r[2], o: r[3], y: un(r.slice(4)) }; break;
      case 'water': this.water.push({ y: r[1] / 10, p: un(r[2]), holes: r[3].map(un) }); break;
      case 'stream': this.streams.push(un(r[1])); break;
      case 'n': this.nodes.push({ x: r[1] / 10, z: r[2] / 10, l: r[3] / 10, e: [] }); break;
      case 'e': this.edges.push({ a: r[1], b: r[2], c: r[3], w: r[4] / 10, o: r[5], hi: r[6], dirt: r[7], main: r[8], n: r[9], p: un(r[10]) }); break;
      case 'path': this.paths.push({ w: r[1] / 10, p: un(r[2]) }); break;
      case 'rail': this.rails.push(un(r[2])); break;
      case 'railbridge': this.railBridge.push(un(r[1])); break;
      case 'b': case 'f': { const b = { k: r[1], h: r[2] / 10, est: r[3], n: r[4], p: un(r[5]), box: r[6] ? [r[6][0] / 10, r[6][1] / 10, r[6][2] / 10, r[6][3] / 10, r[6][4]] : null, holes: (r[7] || []).map(un), lo: (r[8] || 0) / 10, top: r[9] || '' }; all.push(b); (r[0] === 'b' ? this.buildings : this.far).push(b); break; }
      case 'poi': this.poi[r[1]] = { code: r[1], x: r[2] / 10, z: r[3] / 10, a: r[4], b: r[5] >= 0 ? all[r[5]] : null, bx: r[6] / 10, bz: r[7] / 10 }; break;
      case 'tree': this.trees.push([r[1] / 10, r[2] / 10]); break;
      case 'wall': this.walls.push({ k: r[1], p: un(r[2]) }); break;
      case 'pt': this.pts.push({ k: r[1], x: r[2] / 10, z: r[3] / 10, n: r[4] }); break;
      default: if (this.area[r[0]]) this.area[r[0]].push(un(r[1]));
    }
    this.edges.forEach((e, i) => { e.i = i; const p = e.p, n = p.length / 2; e.s = new Float32Array(n); for (let k = 1; k < n; k++) e.s[k] = e.s[k - 1] + Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); e.L = e.s[n - 1]; e.la = this.nodes[e.a].l; e.lb = this.nodes[e.b].l; this.nodes[e.a].e.push(i); this.nodes[e.b].e.push(i); });
    // spatial index: 24 m cells of road pieces, wall pieces and building outlines
    this.C = 24; this.road = new Map(); this.wallH = new Map(); this.polyH = new Map(); const add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    const line = (m, x0, z0, x1, z1, pad, v) => { const C = this.C, a = Math.floor((Math.min(x0, x1) - pad) / C), b = Math.floor((Math.max(x0, x1) + pad) / C), c = Math.floor((Math.min(z0, z1) - pad) / C), d = Math.floor((Math.max(z0, z1) + pad) / C); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const px = (i + .5) * C, pz = (j + .5) * C, [q] = CityMap.near(px, pz, x0, z0, x1, z1); if (q < C * .71 + pad) add(m, i * 4096 + j, v); } };
    this._line = line; this._add = add;
    for (const e of this.edges) for (let k = 0; k < e.s.length - 1; k++) line(this.road, e.p[k * 2], e.p[k * 2 + 1], e.p[k * 2 + 2], e.p[k * 2 + 3], 14, [e, k]);
    this.solids = []; for (const b of this.buildings) if (b.k !== 'part' && b.k !== 'roof') this.solid(b.p, b);
    for (const w of this.water) for (const p of [w.p, ...w.holes]) for (let k = 0, n = p.length / 2; k < n; k++) { const j = (k + 1) % n, a = [p[k * 2], p[k * 2 + 1], p[j * 2], p[j * 2 + 1]]; if (Math.min(Math.abs(a[0]), Math.abs(a[2])) < this.HX + 60 && Math.min(Math.abs(a[1]), Math.abs(a[3])) < this.HZ + 60) line(this.wallH, ...a, 0, a); }
    this.pillars = []; for (const e of this.edges) if (e.hi) for (let s = 10; s < e.L - 6; s += 26) { const q = this.at(e, s), l = this.liftAt(e, s); if (l < 3) continue; for (const f of e.w > 8 ? [-.3, .3] : [0]) { const x = q.x - q.dz * f * e.w, z = q.z + q.dx * f * e.w; if (this.nearest(x, z, g => !g.hi && g.w / 2 + .9 > this.gap)) continue; this.pillars.push([x, z, l, Math.atan2(q.dx, q.dz)]); this.solidBox(x, z, .7, .7, 0); } }
  }
  static near(x, z, x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz, t = l ? clamp(((x - x0) * dx + (z - z0) * dz) / l, 0, 1) : 0, px = x0 + dx * t, pz = z0 + dz * t; return [Math.hypot(x - px, z - pz), px, pz, t]; }
  solid(p, b) { const s = { p, b }, n = p.length / 2; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < n; k++) { const j = (k + 1) % n; this._line(this.wallH, p[k * 2], p[k * 2 + 1], p[j * 2], p[j * 2 + 1], 0, [p[k * 2], p[k * 2 + 1], p[j * 2], p[j * 2 + 1]]); x0 = Math.min(x0, p[k * 2]); x1 = Math.max(x1, p[k * 2]); z0 = Math.min(z0, p[k * 2 + 1]); z1 = Math.max(z1, p[k * 2 + 1]); } const C = this.C; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) this._add(this.polyH, i * 4096 + j, s); this.solids.push(s); }
  solidBox(x, z, w, d, a = 0) { const c = Math.cos(a) / 2, s = Math.sin(a) / 2; this.solid(new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [x + i * w * c + j * d * s, z - i * w * s + j * d * c]))); }
  key(x, z) { return Math.floor(x / this.C) * 4096 + Math.floor(z / this.C); }
  h(x, z) { const n = this.dn, u = clamp((x - this.d0) / this.ds, 0, n - 1.001), v = clamp((z - this.d0) / this.ds, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, D = this.dem, k = j * n + i; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + n] * (1 - a) + D[k + n + 1] * a) * b; }
  // a point and direction along a street
  at(e, s, o = {}) { const S = e.s, p = e.p; let k = 0; const n = S.length - 2; while (k < n && S[k + 1] < s) k++; const L = S[k + 1] - S[k] || 1, t = clamp((s - S[k]) / L, 0, 1); o.dx = (p[k * 2 + 2] - p[k * 2]) / L; o.dz = (p[k * 2 + 3] - p[k * 2 + 1]) / L; o.x = lerp(p[k * 2], p[k * 2 + 2], t); o.z = lerp(p[k * 2 + 1], p[k * 2 + 3], t); return o; }
  liftAt(e, s) { return e.hi ? lerp(e.la, e.lb, clamp(s / e.L, 0, 1)) : 0; }
  // nearest street piece that passes the test; the distance is left in this.gap while testing
  nearest(x, z, ok, max = 40) { let best = null, bd = max; const R = Math.ceil(Math.max(0, max - 14) / this.C), i0 = Math.floor(x / this.C), j0 = Math.floor(z / this.C); for (let i = i0 - R; i <= i0 + R; i++) for (let j = j0 - R; j <= j0 + R; j++) { const l = this.road.get(i * 4096 + j); if (l) for (const [e, k] of l) { const p = e.p, q = CityMap.near(x, z, p[k * 2], p[k * 2 + 1], p[k * 2 + 2], p[k * 2 + 3]); this.gap = q[0]; if (q[0] < bd && (!ok || ok(e))) { bd = q[0]; best = { e, d: q[0], x: q[1], z: q[2], s: e.s[k] + q[3] * (e.s[k + 1] - e.s[k]), k }; } } } return best; }
  deck(x, z, y) { const l = this.road.get(this.key(x, z)); if (!l) return null; let best = null, bd = 9; for (const [e, k] of l) { if (!e.hi) continue; const p = e.p, q = CityMap.near(x, z, p[k * 2], p[k * 2 + 1], p[k * 2 + 2], p[k * 2 + 3]); if (q[0] > e.w / 2 + .5) continue; const s = e.s[k] + q[3] * (e.s[k + 1] - e.s[k]), Y = this.h(x, z) + this.liftAt(e, s); if (Math.abs(Y - y) < Math.min(2.2, bd)) { bd = Math.abs(Y - y); best = { e, y: Y, s, d: q[0], px: q[1], pz: q[2] }; } } return best; }
  // height of whatever is under your feet: the ground, or the bridge you are already on
  surface(x, z, y) { const g = this.h(x, z); if (y === undefined) return g; const d = this.deck(x, z, y); return d && d.y > g ? d.y : g; }
  inside(p, x, z) { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const zi = p[i * 2 + 1], zj = p[j * 2 + 1]; if (zi > z !== zj > z && x < (p[j * 2] - p[i * 2]) * (z - zi) / (zj - zi) + p[i * 2]) c = !c; } return c; }
  solidAt(x, z) { const l = this.polyH.get(this.key(x, z)); if (l) for (const s of l) if (this.inside(s.p, x, z)) return s; return null; }
  blocked(x, z) { return !!this.solidAt(x, z); }
  wet(x, z) { for (const w of this.water) if (this.inside(w.p, x, z) && !w.holes.some(h => this.inside(h, x, z))) return w; return null; }
  // pushes a circle out of every wall it touches; on a bridge it keeps you between the parapets
  collide(p, rad) {
    let hit = false; if (p.y !== undefined && p.y > this.h(p.x, p.z) + 1.1) { const d = this.deck(p.x, p.z, p.y); if (d) { const m = Math.max(.4, d.e.w / 2 - rad); if (d.d > m) { const n = this.nodes; let free = false; for (const v of [d.e.a, d.e.b]) if (Math.hypot(n[v].x - p.x, n[v].z - p.z) < d.e.w / 2 + 2) free = true; if (!free) { p.x = d.px + (p.x - d.px) / d.d * m; p.z = d.pz + (p.z - d.pz) / d.d * m; hit = true; } } return this.edge(p) || hit; } }
    for (let it = 0; it < 2; it++) {
      const s = this.solidAt(p.x, p.z); if (s) { hit = true; const q = s.p, n = q.length / 2; let b = null; for (let k = 0; k < n; k++) { const j = (k + 1) % n, r = CityMap.near(p.x, p.z, q[k * 2], q[k * 2 + 1], q[j * 2], q[j * 2 + 1]); if (!b || r[0] < b[0]) b = r; } const d = b[0] || .001; p.x = b[1] + (b[1] - p.x) / d * rad; p.z = b[2] + (b[2] - p.z) / d * rad; continue; }
      const C = this.C; let any = false; for (let i = Math.floor((p.x - rad) / C); i <= Math.floor((p.x + rad) / C); i++) for (let j = Math.floor((p.z - rad) / C); j <= Math.floor((p.z + rad) / C); j++) { const l = this.wallH.get(i * 4096 + j); if (l) for (const w of l) { const r = CityMap.near(p.x, p.z, w[0], w[1], w[2], w[3]); if (r[0] < rad - .001) { any = hit = true; const d = r[0] || .001; p.x = r[1] + (p.x - r[1]) / d * rad; p.z = r[2] + (p.z - r[2]) / d * rad; } } } if (!any) break;
    }
    return this.edge(p) || hit;
  }
  edge(p) { const a = this.HX - 8, b = this.HZ - 8; if (Math.abs(p.x) <= a && Math.abs(p.z) <= b) return false; p.x = clamp(p.x, -a, a); p.z = clamp(p.z, -b, b); this.atEdge = true; return true; }
  zone(x) { return x < -this.HX / 3 ? 0 : x > this.HX / 3 ? 2 : 1; }
  street(x, z) { const r = this.nearest(x, z, e => e.n && !e.hi, 30); return r ? r.e.n : ''; }
  // shortest way along the streets, as a list of points
  route(ax, az, bx, bz) {
    const ok = e => e.main && e.c < 8, A = this.nearest(ax, az, ok, 160), B = this.nearest(bx, bz, ok, 160); if (!A || !B) return [[ax, az], [bx, bz]]; const cut = (e, s0, s1) => { const o = []; const f = s0 <= s1; for (let k = 0; k < e.s.length; k++) if (e.s[k] > Math.min(s0, s1) + .1 && e.s[k] < Math.max(s0, s1) - .1) o.push([e.p[k * 2], e.p[k * 2 + 1]]); return f ? o : o.reverse(); };
    if (A.e === B.e) return [[ax, az], [A.x, A.z], ...cut(A.e, A.s, B.s), [B.x, B.z], [bx, bz]];
    const N = this.nodes, n = N.length, D = this._D || (this._D = new Float32Array(n)), F = this._F || (this._F = new Int32Array(n)); D.fill(1e9); F.fill(-1); const heap = [], push = (d, v) => { let i = heap.length; heap.push([d, v]); while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
    const H = v => Math.hypot(N[v].x - bx, N[v].z - bz), end = new Map([[B.e.a, B.s], [B.e.b, B.e.L - B.s]]); let best = 1e9, last = -1; for (const [v, d] of [[A.e.a, A.s], [A.e.b, A.e.L - A.s]]) if (d < D[v]) { D[v] = d; push(d + H(v), v); }
    while (heap.length) { const [f, v] = pop(); if (f >= best) break; const d = D[v]; if (f > d + H(v) + .01) continue; if (end.has(v) && d + end.get(v) < best) { best = d + end.get(v); last = v; } for (const i of N[v].e) { const e = this.edges[i]; if (!ok(e)) continue; const u = e.a === v ? e.b : e.a, q = d + e.L * (e.c > 6 ? 1.6 : 1); if (q < D[u] - 1e-4) { D[u] = q; F[u] = i; push(q + H(u), u); } } }
    if (last < 0) return [[ax, az], [bx, bz]]; const legs = []; let v = last; while (F[v] >= 0) { const e = this.edges[F[v]], back = e.b === v, pts = []; for (let k = 0; k < e.s.length; k++) pts.push([e.p[k * 2], e.p[k * 2 + 1]]); if (!back) pts.reverse(); legs.unshift(pts); v = back ? e.a : e.b; }
    return [[ax, az], [A.x, A.z], ...cut(A.e, A.s, v === A.e.a ? 0 : A.e.L), ...legs.flat(), ...cut(B.e, last === B.e.a ? 0 : B.e.L, B.s), [B.x, B.z], [bx, bz]];
  }
}
if (typeof module !== 'undefined') module.exports = { CityMap, rng, clamp, lerp, pick };
