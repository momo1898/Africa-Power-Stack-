// Vehicles, traffic and the people who walk about.
'use strict';

// Cars left along the kerb, drawn together.
class Kerbside {
  constructor(city, scene, n) {
    const m = city.map, r = rng(41), list = {}, cols = ['#d9d5ca', '#8b908f', '#33506e', '#6f2a28', '#26282a', '#b9b1a0', '#2f5a48', '#a8a49a'], roads = m.edges.filter(e => e.main && !e.hi && e.L > 26 && e.c > 1 && e.c < 7 && e.w > 5.4), q = {}, used = []; this.meshes = [];
    for (let t = 0, c = 0; t < n * 6 && c < n && roads.length; t++) { const e = pick(r, roads), f = r() < .5 ? 1 : -1; let s = 9 + r() * Math.max(1, e.L - 18); for (let k = 0; k < 4 && s < e.L - 9; k++, s += 5.6) { m.at(e, s, q); const o = f * (e.w / 2 + .35), x = q.x - q.dz * o, z = q.z + q.dx * o, a = Math.atan2(q.dx, q.dz) + (f > 0 ? 0 : Math.PI); if (Math.abs(x) > city.HX - 5 || Math.abs(z) > city.HZ - 5 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < 5)) continue; let ok = !m.nearest(x, z, g => g !== e && m.gap < g.w / 2 + 1.6); for (const k in city.poi) if (Math.hypot(city.poi[k].x - x, city.poi[k].z - z) < 24) ok = false; for (const [u, v] of [[1, 2.2], [-1, 2.2], [1, -2.2], [-1, -2.2]]) if (m.blocked(x + Math.cos(a) * u + Math.sin(a) * v, z - Math.sin(a) * u + Math.cos(a) * v)) ok = false; if (!ok) continue; used.push([x, z]); const ty = r() < .16 ? 'suv' : r() < .12 ? 'pickup' : 'car'; (list[ty] = list[ty] || []).push([x, z, a, pick(r, cols)]); m.solidBox(x, z, 1.75, 4.1, a); c++; } }
    const M = vehMats(); this.scene = scene; this.R = city.low ? 120 : 230; this.sets = Object.keys(list).map(ty => ({ at: list[ty].map(([x, z, a, col]) => { const p = Math.atan2(city.h(x + Math.sin(a) * 2, z + Math.cos(a) * 2) - city.h(x - Math.sin(a) * 2, z - Math.cos(a) * 2), 4), u = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-p, a, 0, 'YXZ')); return [x, z, u.setPosition(x, city.h(x, z) + .03, z), new THREE.Color(col)]; }), ims: [false, true].map(far => far && vehicleGeo.low ? null : vehicleGeo(ty, '#ffffff', city.id, far || vehicleGeo.low).map((g, i) => { if (!g || i === 5) return null; const im = new THREE.InstancedMesh(g, M[i], list[ty].length); im.frustumCulled = false; im.castShadow = i === 0; im.receiveShadow = i < 3; for (let k = 0; k < list[ty].length; k++) im.setColorAt(k, Kerbside.white); scene.add(im); this.meshes.push(im); return im; })), ty }));
    this.list = this.sets.flatMap(s => s.at.map(([x, z, mat]) => ({ type: s.ty, x, z, a: 0, v: 0, mat }))); city.cars = this; this.focus(0, 0);
  }
  // only the parked cars near the viewer are drawn, and the closest of them in full detail
  focus(x, z) { if (this.q && Math.hypot(x - this.q[0], z - this.q[1]) < 18) return; this.q = [x, z]; for (const { at, ims } of this.sets) { const n = [0, 0]; for (const [a, b, u, c] of at) { const d = Math.hypot(a - x, b - z); if (d > this.R) continue; const k = d > 58 && ims[1] ? 1 : 0; ims[k].forEach((im, i) => { if (!im) return; im.setMatrixAt(n[k], u); im.setColorAt(n[k], i === 0 ? c : i === 3 ? Kerbside.grey : Kerbside.white); }); n[k]++; } ims.forEach((l, k) => { if (l) for (const im of l) if (im) { im.count = n[k]; im.visible = n[k] > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; } }); } }
  dispose() { for (const m of this.meshes) { this.scene.remove(m); m.dispose(); } }
}

Kerbside.white = new THREE.Color('#fff'); Kerbside.grey = new THREE.Color(.25, .25, .25);

class Traffic {
  constructor(city, scene, n, beamTex) {
    this.city = city; this.m = city.map; this.scene = scene; this.cars = []; this.r = rng(77); const mix = []; for (const k in city.cfg.cars) for (let i = 0; i < city.cfg.cars[k]; i++) mix.push(k); const X = city.HX - 12, Z = city.HZ - 12;
    this.can = this.m.edges.map(e => e.main && e.c < 7 && !e.dirt && (() => { const a = this.m.nodes[e.a], b = this.m.nodes[e.b]; return Math.max(Math.abs(a.x), Math.abs(b.x)) < X + 60 && Math.max(Math.abs(a.z), Math.abs(b.z)) < Z + 60; })()); this.roads = this.m.edges.filter(e => this.can[e.i] && e.L > 24); this.pool = this.roads.flatMap(e => Array(Math.ceil(e.L / 45) * (e.c < 5 ? 2 : 1)).fill(e)); this.X = X; this.Z = Z;
    this.beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: '#ffe9b8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < n; i++) { const type = mix[(i * 7) % mix.length], c = city.cfg, col = type === 'taxi' ? c.taxi : type === 'bus' ? pick(this.r, c.bus) : type === 'moto' ? pick(this.r, ['#a83426', '#2b5f91', '#15171a']) : pick(this.r, ['#d9d5ca', '#8b908f', '#33506e', '#6f2a28', '#26282a', '#b9b1a0']); const o = { type, col, mesh: this.make(type, col), v: 0, stuck: 0, ghost: 0, x: 0, z: 0, a: 0, y: 0 }; this.cars.push(o); this.spawn(o, null, 0); }
  }
  make(type, col) { const m = vehicleMesh(type, col, this.city.id), b = new THREE.Mesh(G.quad, this.beamMat); b.rotation.x = -Math.PI / 2; b.scale.set(7, 13, 1); b.position.set(0, .14, VEH[type].l + 6); m.add(b); m.beam = b; this.scene.add(m); return m; }
  // f is +1 when driving from a to b; the lane offset is measured to the right of travel
  lane(e, side) { const s = side; if (e.o) { const n = Math.max(1, Math.floor(e.w / 3.1)), k = Math.floor(this.r() * n); return ((k + .5) / n - .5) * (e.w - .4); } const half = e.w / 2, n = Math.max(1, Math.floor(half / 3.1)), k = Math.floor(this.r() * n); return s * Math.max(.95, (k + .5) / n * half); }
  put(o, e, f, s) { o.e = e; o.f = f; o.s = s; o.off = this.lane(e, this.city.cfg.side); o.turn = null; }
  spawn(o, near, min) { for (let k = 0; k < 40; k++) { const e = pick(this.r, this.pool), f = e.o || this.r() < .5 ? 1 : -1; this.put(o, e, f, 6 + this.r() * (e.L - 12)); this.pos(o); if (Math.abs(o.x) > this.X || Math.abs(o.z) > this.Z) continue; const d = near ? Math.hypot(o.x - near.x, o.z - near.z) : 99; if (near ? d > min && d < 260 : true) if (!this.cars.some(c => c !== o && c.e && Math.hypot(c.x - o.x, c.z - o.z) < 10)) return true; } return false; }
  point(e, f, s, off, q) { this.m.at(e, f > 0 ? s : e.L - s, q); q.dx *= f; q.dz *= f; q.x -= q.dz * off; q.z += q.dx * off; q.l = this.m.liftAt(e, f > 0 ? s : e.L - s); return q; }
  pos(o) { const q = Traffic.q; if (o.turn) { const [p0, p1, p2, L] = o.turn, t = clamp(o.s / L, 0, 1), u = 1 - t; o.x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]; o.z = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]; const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dz = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]); if (Math.abs(dx) + Math.abs(dz) > .01) o.a = Math.atan2(dx, dz); o.lift = lerp(p0[2], p2[2], t); } else { this.point(o.e, o.f, o.s, o.off, q); o.x = q.x; o.z = q.z; o.lift = q.l; const w = Math.atan2(q.dx, q.dz); let d = (w - o.a) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; o.a += Math.abs(d) > 1.2 ? d : d * .35; } }
  cut(e) { return Math.min(e.w / 2 + 3.5, e.L * .42); }
  next(o) {
    const n = this.m.nodes[o.f > 0 ? o.e.b : o.e.a], v = o.f > 0 ? o.e.b : o.e.a, q = {}, r = {}; this.point(o.e, o.f, o.s, o.off, q); const l = []; for (const i of n.e) { const e = this.m.edges[i]; if (e === o.e || !this.can[i]) continue; const f = e.a === v ? 1 : -1; if (e.o && f < 0) continue; this.m.at(e, f > 0 ? Math.min(3, e.L / 2) : e.L - Math.min(3, e.L / 2), r); const c = (r.dx * q.dx + r.dz * q.dz) * f; if (c < -.75) continue; l.push([e, f, Math.max(.08, c + .55) * (e.c < 6 ? 1.6 : 1) * (e.L < 14 ? .5 : 1)]); }
    if (!l.length) return false; let t = this.r() * l.reduce((a, b) => a + b[2], 0), c = l[0]; for (const k of l) if ((t -= k[2]) <= 0) { c = k; break; } const [e, f] = c, off = this.lane(e, this.city.cfg.side), s = this.cut(e); this.point(e, f, s, off, r); const p0 = [q.x, q.z, q.l], p2 = [r.x, r.z, r.l], det = q.dx * r.dz - q.dz * r.dx; let p1 = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2]; if (Math.abs(det) > .12) { const t = ((p2[0] - p0[0]) * r.dz - (p2[1] - p0[1]) * r.dx) / det, m = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]); if (t > 0 && t < m * 1.5) p1 = [p0[0] + q.dx * t, p0[1] + q.dz * t]; }
    o.turn = [p0, p1, p2, Math.max(1.5, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * .5 + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * .5 + Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * .5)]; o.after = [e, f, s, off]; o.s = 0; o.node = v; o.st = q.dx * r.dx + q.dz * r.dz > .8; return true;
  }
  update(dt, focus, others, night) {
    this.beamMat.opacity = night * .4; const city = this.city;
    for (const o of this.cars) {
      const spec = VEH[o.type], fx = Math.sin(o.a), fz = Math.cos(o.a); let goal = (o.turn && !o.st ? 4.6 : o.type === 'bus' ? 9 : 11) * (o.e.c > 5 && !o.turn ? .72 : 1), block = false;
      const see = (x, z, rad, y) => { if (y !== undefined && Math.abs(y - o.y) > 3) return; const dx = x - o.x, dz = z - o.z, f = dx * fx + dz * fz; if (f < .5 || f > 12 + o.v * .5) return; if (Math.abs(dx * fz - dz * fx) < rad * .55 + spec.w * .85 + .25) { const gap = f - spec.l - rad - 1; goal = Math.min(goal, Math.max(0, gap * 1.1)); if (gap < 1.2) block = true; } };
      if (o.ghost <= 0) for (const c of this.cars) if (c !== o && Math.abs(c.x - o.x) < 19 && Math.abs(c.z - o.z) < 19) { const same = Math.cos(c.a - o.a); if (same > -.35) see(c.x, c.z, VEH[c.type].l * (same > .7 ? 1 : .75), c.y); }
      for (const q of others) see(q.x, q.z, q.r, q.y);
      const left = o.turn ? 99 : o.e.L - this.cut(o.e) - o.s; if (left < 11 && o.ghost <= 0) { const v = o.f > 0 ? o.e.b : o.e.a; if (this.m.nodes[v].e.length > 2) { goal = Math.min(goal, 7); for (const c of this.cars) if (c !== o && c.turn && c.node === v && Math.abs(Math.cos(c.a - o.a)) < .75) { goal = Math.min(goal, Math.max(0, left * .8)); if (goal < 1) block = true; } } }
      o.v += clamp(goal - o.v, -20 * dt, 4.5 * dt); if (o.v < .05) o.v = 0; o.stuck = block && o.v < .5 ? o.stuck + dt : 0; if (o.stuck > 5) { o.ghost = 3; o.stuck = 0; } o.ghost -= dt; o.s += o.v * dt; let ok = true;
      if (o.turn) { if (o.s >= o.turn[3]) { const s = o.s - o.turn[3], [e, f, c, off] = o.after; o.e = e; o.f = f; o.off = off; o.turn = null; o.s = c + s; } } else if (left <= 0) ok = this.next(o); if (ok) this.pos(o);
      if (!ok || Math.hypot(o.x - focus.x, o.z - focus.z) > 270 || Math.abs(o.x) > this.X || Math.abs(o.z) > this.Z) if (!this.spawn(o, focus, 120)) this.spawn(o, null, 0);
      const y = city.h(o.x, o.z) + (o.lift || 0) + .03, ex = 1.8, y1 = city.h(o.x + fx * ex, o.z + fz * ex), y0 = city.h(o.x - fx * ex, o.z - fz * ex); let p = Math.atan2(y1 - y0, ex * 2); if (o.e.hi && !o.turn) p += Math.atan2((o.e.lb - o.e.la) * o.f, o.e.L); o.y = y; o.mesh.position.set(o.x, y, o.z); o.mesh.rotation.set(-p, o.a, 0, 'YXZ'); const far = Math.hypot(o.x - focus.x, o.z - focus.z); o.mesh.beam.visible = night > .05 && far < 160; if (o.mesh.lod) o.mesh.lod(far > (o.mesh.isFar ? 58 : 66)); o.brk = o.v < (o.pv || 0) - dt * 1.2 || o.v < .3 ? .25 : (o.brk || 0) - dt; o.pv = o.v; o.mesh.brake.visible = o.brk > 0;
    }
  }
  dispose() { for (const o of this.cars) this.scene.remove(o.mesh); }
}
Traffic.q = {};

// People walk the pavements of the real streets. Spots at the tap and the stalls are kept busy.
class Peds {
  constructor(city, crowd, from, n, start) { this.city = city; this.m = city.map; this.crowd = crowd; this.l = []; this.r = rng(5); this.ok = this.m.edges.map(e => e.main && !e.hi && e.c > 0 && e.c < 8 && e.L > 6); for (let k = 0; k < n; k++) { const o = { id: from + k, amp: 0, ph: this.r() * 6 }; crowd.dress(o.id, crowd.randomLook(this.r)); o.sp = 1.1 + this.r() * .7; this.l.push(o); this.spawn(o, start, k, 6); } }
  goal(o) { const q = this.m.at(o.e, clamp(o.s, 0, o.e.L), Traffic.q), w = o.side * (o.e.w / 2 + o.w); o.tx = q.x - q.dz * w; o.tz = q.z + q.dx * w; }
  spawn(o, near, k = 99, min = 45) {
    const S = this.city.spots; o.spot = null; o.talked = false; if (k < 14 && S.queue.length) { const q = S.queue[k % S.queue.length]; o.spot = q; o.kind = 'queue'; [o.x, o.z, o.a] = q; return; } if (k >= 14 && k < 58 && S.stall.length > k - 14) { const q = S.stall[k - 14]; o.spot = q; o.kind = 'stall'; [o.x, o.z, o.a] = q; return; }
    for (let t = 0; t < 30; t++) { const a = this.r() * 6.283, d = min + this.r() * (105 - min), g = this.m.nearest(near.x + Math.cos(a) * d, near.z + Math.sin(a) * d, e => this.ok[e.i], 40); if (!g) continue; o.e = g.e; o.s = g.s; o.side = this.r() < .5 ? 1 : -1; o.f = this.r() < .5 ? 1 : -1; o.w = .5 + this.r() * 1.5; this.goal(o); o.x = o.tx; o.z = o.tz; o.y = undefined; if (Math.abs(o.x) < this.city.HX - 8 && Math.abs(o.z) < this.city.HZ - 8 && !this.city.blocked(o.x, o.z)) return; }
  }
  turn(o) { const v = o.f > 0 ? o.e.b : o.e.a, n = this.m.nodes[v], l = n.e.filter(i => this.ok[i] && this.m.edges[i] !== o.e); if (!l.length) { o.f *= -1; o.side *= 1; return; } const e = this.m.edges[pick(this.r, l)], f = e.a === v ? 1 : -1, s0 = Math.min(e.w / 2 + 2, e.L * .3); let b = 1e9, bs = 1; for (const sd of [1, -1]) { const q = this.m.at(e, f > 0 ? s0 : e.L - s0, Traffic.q), w = sd * (e.w / 2 + o.w), d = Math.hypot(q.x - q.dz * w - o.x, q.z + q.dx * w - o.z); if (d < b) { b = d; bs = sd; } } o.e = e; o.f = f; o.side = bs; o.s = f > 0 ? s0 : e.L - s0; }
  update(dt, focus, danger, needs, night) {
    let scare = 0; const city = this.city;
    this.l.forEach((o, i) => {
      const dist = Math.hypot(o.x - focus.x, o.z - focus.z); let v = 0, face = null, pose = 0;
      if (danger && danger.v > 4) { const dx = o.x - danger.x, dz = o.z - danger.z, f = dx * danger.fx + dz * danger.fz, s = dx * danger.fz - dz * danger.fx; if (f > -1 && f < 4 + danger.v * .65 && Math.abs(s) < 2.3) { const g = s >= 0 ? 1 : -1; o.dodge = .55; o.dx = danger.fz * g; o.dz = -danger.fx * g; if (f < 3.4 && Math.abs(s) < 1.5) { o.x += o.dx * 1.4; o.z += o.dz * 1.4; if (danger.v > 9) scare++; } } }
      if (o.dodge > 0) { o.dodge -= dt; v = 5.2; o.x += o.dx * v * dt; o.z += o.dz * v * dt; face = Math.atan2(o.dx, o.dz); city.collide(o, .3); }
      else if (o.chat > 0) { o.chat -= dt; face = Math.atan2(focus.x - o.x, focus.z - o.z); pose = 2; }
      else if (o.spot) { const h = o.kind === 'queue' ? needs.water < 55 : night < .6 || needs.work > 40; o.off = !h; if (dist > 190 && i >= 14) { o.off = false; this.spawn(o, focus); return; } const dx = o.spot[0] - o.x, dz = o.spot[1] - o.z, d = Math.hypot(dx, dz); if (d > .2) { v = 1.4; o.x += dx / d * v * dt; o.z += dz / d * v * dt; face = Math.atan2(dx, dz); } else { face = o.spot[2] + Math.sin(o.ph * .2 + i) * .35; o.ph += dt * .8; pose = o.kind === 'stall' ? 2 : 0; } }
      else { o.off = night > .5 && i % 3 === 0 && needs.safe < 45; const s = o.s; o.s += o.f * o.sp * dt; if (o.s <= 1 || o.s >= o.e.L - 1) this.turn(o); this.goal(o); const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz); if (d > 1.2) o.s = s; if (d > .02) { v = Math.min(o.sp * 1.25, d / dt); o.x += dx / d * v * dt; o.z += dz / d * v * dt; if (d > .008) face = Math.atan2(dx, dz); v = o.sp; } if (dist < 60) city.collide(o, .22); if (dist > 118) this.spawn(o, focus); }
      if (face !== null) { let da = (face - (o.a || 0)) % 6.2832; if (da > Math.PI) da -= 6.2832; if (da < -Math.PI) da += 6.2832; o.a = (o.a || 0) + da * Math.min(1, dt * 7) || 0; }
      const g = stride(v); o.amp = lerp(o.amp, g.amp, Math.min(1, dt * 8)); if (v) o.ph += dt * v * 6.28318 / g.len; if (o.off || dist > 125) this.crowd.hide(o.id); else this.crowd.put(o.id, o.x, city.h(o.x, o.z) + .02, o.z, o.a || 0, o.ph, o.amp, pose);
    }); return scare;
  }
}
