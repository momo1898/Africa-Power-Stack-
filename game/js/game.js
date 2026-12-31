// The game: simulation, missions, driving, camera, screens.
'use strict';
{
const $ = id => document.getElementById(id), NK = Object.keys(NEEDS), KEY = 'powerstackcity1', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const touch = matchMedia('(pointer:coarse)').matches; if (touch) { document.body.classList.add('touch'); $('pad').hidden = false; }
const wrapA = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
const DAY = 24, RATE = 0.05; // game hours per real second: one day is eight minutes

// ---------- saved state ----------
const fresh = id => ({ done: {}, trust: 20, push: 0, clock: 17.1, charter: null });
let S = { role: 'elec', city: 'kin', mute: false, c: {} };
const load = d => { try { const o = d && d.c ? d : JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.c) S = Object.assign(S, o); } catch (e) { } if (!CITIES[S.city]) S.city = 'kin'; for (const id in CITIES) S.c[id] = Object.assign(fresh(id), S.c[id]); Sound.on = !S.mute; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
let C = null; // state of the current city

// ---------- simulation: everything follows from the choices made ----------
const fadeOf = (d, now) => clamp(1 - (now - d.t - 12) / 36, 0, 1); // quick fixes hold for half a day, then wear off over a day and a half
function simulate(id, st = S.c[id], now = st.clock) {
  const cfg = CITIES[id], lv = [0, ...cfg.lv], b = { ...cfg.base }, perk = ROLES.find(r => r.id === S.role);
  for (const m of [...MISSIONS[id], { id: 'end', ...FINALE }]) { const d = st.done[m.id]; if (!d) continue; const o = m.opts[d.o]; for (const k in o.l) lv[k] += o.l[k]; const f = o.fade ? fadeOf(d, now) : 1; for (const k in o.n) b[k] = (b[k] || 0) + o.n[k] * f * (k === perk.need && o.n[k] > 0 ? 1.4 : 1); }
  const n = {}; for (const k of NK) n[k] = clamp(WEIGHTS[k].reduce((a, w, i) => a + w * lv[i + 1], 0) + (b[k] || 0), 3, 100);
  const v = NK.map(k => n[k]); return { lv: lv.map(x => clamp(x, 0, 100)), n, well: Math.round(.65 * v.reduce((a, c) => a + c) / 7 + .35 * Math.min(...v)) };
}
let sim = null;
const doneCount = (id = S.city) => MISSIONS[id].filter(m => S.c[id].done[m.id]).length;
const lasting = (id = S.city) => MISSIONS[id].filter(m => S.c[id].done[m.id] && !m.opts[S.c[id].done[m.id].o].fade).length;

// ---------- engine ----------
const canvas = $('view'); let R, film, scene, cam, sky, city, kerbs, wayPts = null, wayT = 0, crowd, peds, traffic, beamTex, wx, mirror, running = false, title = true, paused = false, T = 0, ratio = Math.min(devicePixelRatio || 1, touch ? 1.5 : 2);
const P = { x: 0, z: 0, y: 0, a: 0, v: 0, ph: 0, amp: 0, veh: null, rad: .38 }, view = { yaw: 0, pitch: .24, dist: 5, idle: 9, x: 0, y: 3, z: 0 };
const keys = {}, stick = { x: 0, y: 0 }; let parked = [], suvs = [], items = [], givers = [], checks = [], way = null, mission = null, talking = null, near = null, checkCool = 0, bumpCool = 0;
const vNow = new THREE.Vector3();
function initGL() {
  R = new THREE.WebGLRenderer({ canvas, antialias: touch, powerPreference: 'high-performance' }); film = new Film(R, touch); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, .25, 7000); sky = new Sky(scene, R, touch); cam.layers.enable(1); wx = new Weather(scene, touch); mirror = new Mirror(touch); const beam = canvasTex(64, 128, g => { const im = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const d = (127 - y) / 127, w = .22 + d * .7, u = Math.abs(x - 31.5) / 32 / w, a = Math.max(0, 1 - u * u) * Math.min(1, d * 7) * Math.pow(1 - d, 1.3), i = (y * 64 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); }, false); beamTex = beam;
  addEventListener('resize', size); size();
}
function size() { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 72 : 60; cam.updateProjectionMatrix(); film.size(innerWidth * R.getPixelRatio(), innerHeight * R.getPixelRatio()); mirror.size(innerWidth * R.getPixelRatio(), innerHeight * R.getPixelRatio()); }

// markers: a ring on the ground, a column of light and a floating diamond
const mk = { all: [] };
function marker(col) {
  const g = new THREE.Group(), c = new THREE.Color(col); const t = mk.tex || (mk.tex = canvasTex(4, 64, x => { const q = x.createLinearGradient(0, 64, 0, 0); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 4, 64); }, false));
  const a = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 24, 1, true), new THREE.MeshBasicMaterial({ map: t, color: c, transparent: true, opacity: .34, side: 2, depthWrite: false, fog: false })); a.position.y = 2.5; const b = new THREE.Mesh(new THREE.OctahedronGeometry(.42), new THREE.MeshBasicMaterial({ color: c, fog: false })); b.position.y = 3.1; g.add(a, b); g.b = b; g.a = a; g.visible = false; scene.add(g); return g;
}
function pin(m, x, z, s = 1) { m.visible = true; m.position.set(x, city.surface(x, z, m.py), z); m.scale.set(s, 1, s); }

// ---------- city start ----------
const dressMe = () => { if (crowd) crowd.dress(0, { ...ROLES.find(q => q.id === S.role).look, scale: 1.02 }); };
const rider = r => { let o; do o = crowd.randomLook(r); while (!['m_tee', 'm_shirt', 'm_print', 'm_work', 'f_trouser'].includes(o.model)); return { ...o, load: false, phone: false, hair: r() < .8 ? 'helmet' : o.hair, hatCol: pick(r, ['#a83426', '#2b5f91', '#e2ddd2', '#15171a', '#d9a520']) }; };
function buildCity(id, map) {
  if (city) { city.dispose(); traffic.dispose(); kerbs.dispose(); for (const p of [...parked, ...suvs]) scene.remove(p.mesh); for (const i of items) { dropWho(i); scene.remove(i.mesh); scene.remove(i.mesh.mk); } parked = []; suvs = []; items = []; for (const c of checks) scene.remove(c.mesh); checks = []; }
  city = new City(id, scene, touch, R, map); C = S.c[id]; sim = simulate(id); mission = null; way = null; wayPts = null; P.veh = null; P.y = undefined; view.cd = undefined;
  const r = rng(12); dressMe(); kerbs = new Kerbside(city, scene, touch ? 70 : 210);
  traffic = new Traffic(city, scene, touch ? 16 : 42, beamTex); let rid = 9; for (const c of traffic.cars) if (c.type === 'moto' && rid < 18) { c.rider = rid; crowd.dress(rid, rider(r)); rid++; } for (; rid < 18; rid++) crowd.hide(rid);
  { const s = city.poi[MISSIONS[id][0].at]; peds = new Peds(city, crowd, 18, touch ? 74 : 150, { x: s.x, z: s.z }); }
  givers = MISSIONS[id].map((m, i) => { const p = city.poi[m.at], k = city.kerb(p.x, p.z, -1.7, 1.1), g = { id: i + 1, x: k.x, z: k.z, a: k.in, m }; { const o = crowd.randomLook(rng(i * 37 + id.charCodeAt(0))); crowd.dress(g.id, { skin: o.skin, face: o.face, shoe: o.shoe, hairCol: '#120c09', scale: o.scale, ...WEAR[m.id] }); } return g; });
  const kinds = Object.keys(city.cfg.cars).flatMap(k => k === 'moto' ? [k] : [k, k]);
  'CSKEGJROUWFPBL'.split('').forEach((c, i) => { const p = city.poi[c], type = c === 'K' || c === 'U' ? 'bus' : c === 'W' ? 'pickup' : kinds[i % kinds.length], cf = city.cfg; for (const d of [9, -11, 13, -15, 20, -24]) { const k = city.kerb(p.x, p.z, d, .3), y = city.h(k.x, k.z); if (k.clamped || city.collide({ x: k.x, z: k.z, y }, .9)) continue; park(type, type === 'taxi' ? cf.taxi : type === 'bus' ? cf.bus[0] : pick(r, ['#a83426', '#2b5f91', '#e2ddd2', '#2a7d50', '#c0561f']), k.x, k.z, k.a + (k.sd * cf.side > 0 ? 0 : Math.PI)); break; } });
  for (const c of ['G', 'K']) { const p = city.poi[c], m = city.map, e = m.edges.filter(e => e.main && !e.hi && e.c > 1 && e.c < 6 && e.L > 36 && e.w > 5.5).map(e => [e, Math.abs(Math.hypot(m.at(e, e.L / 2).x - p.x, m.at(e, e.L / 2).z - p.z) - 75)]).sort((a, b) => a[1] - b[1])[0][0], q = m.at(e, e.L / 2), f = -city.cfg.side, w = e.w / 2, a = Math.atan2(q.dx, q.dz), g = new THREE.Group(), b = new Batch(), n = Math.max(3, Math.floor(w / .62)); for (let i = 0; i < n; i++) b.box(i % 2 ? '#f4f1ea' : '#b5302a', .4 + i * .62, .95, 0, .62, .22, .1); b.box('#3a3f42', w + .2, .5, 0, .4, 1, .4); for (const z of [-2, 2]) b.at(G.cone, '#d95a1c', .4, .35, z, .2, .7, .2); g.add(b.mesh(plainMat())); g.position.set(q.x, city.h(q.x, q.z), q.z); g.rotation.y = a + (f > 0 ? Math.PI : 0); scene.add(g); const s = f > 0 ? 1 : -1, ox = -q.dz * s * (w + .9), oz = q.dx * s * (w + .9); checks.push({ x: q.x, z: q.z, px: q.x + ox, pz: q.z + oz, a: Math.atan2(-ox, -oz), mesh: g, id: 7 + checks.length }); crowd.dress(6 + checks.length, { model: 'm_uniform', skin: SKIN[checks.length], top: '#3b5a7a', legs: '#24344a', hair: 'beret', hatCol: '#24344a', wrapCol: '#24344a', shoe: '#15171a', scale: 1.04, beard: .2, heavy: .3 }); }
  const s = city.poi[MISSIONS[id][0].at]; wx.snap('after'); wx.left = 70; wx.auto = true; startAt(s); P.v = 0; for (let i = 0; i < 60; i++) city.setState(C.clock % 24, sim.n, .1, 0); $('pname').textContent = city.cfg.name; save();
}
function startAt(p) { let k = city.kerb(p.x, p.z, -9, .9); if (k.clamped) k = city.kerb(p.x, p.z, 7, .9); P.x = k.x; P.z = k.z; P.y = city.h(k.x, k.z); P.a = Math.atan2(p.x - k.x, p.z - k.z); view.yaw = P.a - .3; view.cd = undefined; }
function park(type, col, x, z, a) { const v = { type, col, x, z, a, v: 0, mesh: vehicleMesh(type, col, city.id), lat: 0 }; const b = new THREE.Mesh(G.quad, traffic.beamMat); b.rotation.x = -Math.PI / 2; b.scale.set(8, 17, 1); b.position.set(0, .16, VEH[type].l + 8); b.visible = false; v.mesh.add(b); v.beam = b; scene.add(v.mesh); parked.push(v); setVeh(v); return v; }
function setVeh(v, roll = 0) { const y = city.surface(v.x, v.z, v.y), f = VEH[v.type].l * .8, fx = Math.sin(v.a) * f, fz = Math.cos(v.a) * f, p = Math.atan2(city.surface(v.x + fx, v.z + fz, y) - city.surface(v.x - fx, v.z - fz, y), f * 2); v.y = y; v.mesh.position.set(v.x, y + .03, v.z); v.mesh.rotation.set(-p, v.a, roll, 'YXZ'); }

// ---------- movement ----------
function input() {
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0); if (Math.hypot(stick.x, stick.y) > .12) { x = stick.x; y = stick.y; } return [x, y];
}
function walk(dt) {
  const [ix, iy] = input(), m = Math.min(1, Math.hypot(ix, iy)), run = keys.shift || keys.run; let goal = 0;
  if (m > .1) { const a = view.yaw + Math.atan2(-ix, iy); P.a += wrapA(a - P.a) * Math.min(1, dt * 11); goal = (run ? 7.4 : 3.4) * m; }
  P.v += (goal - P.v) * Math.min(1, dt * 9); P.x += Math.sin(P.a) * P.v * dt; P.z += Math.cos(P.a) * P.v * dt; city.collide(P, P.rad);
  for (const c of [...traffic.cars, ...parked, ...suvs]) { const s = VEH[c.type], dx = P.x - c.x, dz = P.z - c.z; if (dx * dx + dz * dz > 14 || Math.abs((c.y || 0) - P.y) > 2.5) continue; const fx = Math.sin(c.a), fz = Math.cos(c.a); let f = dx * fx + dz * fz, l = dx * fz - dz * fx; const L = s.l + .3, W = s.w + .3; if (Math.abs(f) < L && Math.abs(l) < W) { if (W - Math.abs(l) < L - Math.abs(f)) l = Math.sign(l || 1) * W; else f = Math.sign(f || 1) * L; P.x = c.x + fx * f + fz * l; P.z = c.z + fz * f - fx * l; } }
  P.y = city.surface(P.x, P.z, P.y); const g = stride(P.v); P.amp += (g.amp - P.amp) * Math.min(1, dt * 9); P.ph += dt * P.v * 6.28318 / g.len;
  crowd.put(0, P.x, P.y, P.z, P.a, P.ph, P.amp, 0, P.v > 5 ? .08 : 0);
}
function drive(dt) {
  const c = P.veh, s = VEH[c.type], [ix, iy] = input(), hb = keys[' '] || keys.brake, prev = c.a; let acc = 0;
  if (iy > .1) acc = (c.v < 0 ? 18 : s.a * (1 - Math.max(0, c.v) / s.v)) * iy; else if (iy < -.1) acc = c.v > .4 ? -20 : (c.v > -7 ? -6 : 0); else acc = -c.v * .55; if (hb) acc -= Math.sign(c.v) * 9; c.v += acc * dt; if (Math.abs(c.v) < .06 && Math.abs(iy) < .1) c.v = 0;
  c.steer = (c.steer || 0) + ((-ix) - (c.steer || 0)) * Math.min(1, dt * 7); const turn = c.steer * clamp(c.v / 6, -1, 1) * (c.type === 'moto' ? 2.3 : 1.85) * (1 - Math.min(.5, Math.abs(c.v) / 60)) * (hb ? 1.45 : 1); c.a += turn * dt;
  c.lat = (c.lat + -wrapA(c.a - prev) * c.v * (hb ? .95 : .32)) * Math.exp(-dt * (hb ? 2.2 : 7)); const fx = Math.sin(c.a), fz = Math.cos(c.a); c.x += (fx * c.v + fz * c.lat) * dt; c.z += (fz * c.v - fx * c.lat) * dt;
  let hit = 0; for (const e of [1, 0, -1]) { const q = { x: c.x + fx * s.l * .62 * e, z: c.z + fz * s.l * .62 * e, y: c.y }, ox = q.x, oz = q.z; if (city.collide(q, s.w + .08)) { const dx = q.x - ox, dz = q.z - oz, d = Math.hypot(dx, dz); c.x += dx; c.z += dz; if (d > .001) hit = Math.max(hit, Math.abs((dx * fx + dz * fz) / d)); if (e) c.a += clamp((dx * fz - dz * fx) * e * .16, -.05, .05); } }
  if (hit > .3) { if (Math.abs(c.v) > 6) bump(Math.abs(c.v)); c.v *= -.18; } else if (hit) c.v *= 1 - dt * 1.4;
  for (const o of [...traffic.cars, ...parked, ...suvs]) { if (o === c) continue; const q = VEH[o.type], dx = c.x - o.x, dz = c.z - o.z; if (dx * dx + dz * dz > 40 || Math.abs((o.y || 0) - c.y) > 2.5) continue; const ofx = Math.sin(o.a), ofz = Math.cos(o.a); for (const e of [.6, -.6]) for (const g of [.6, -.6]) { const ax = c.x + fx * s.l * e - o.x - ofx * q.l * g, az = c.z + fz * s.l * e - o.z - ofz * q.l * g, d = Math.hypot(ax, az), rr = s.w + q.w; if (d < rr && d > .01) { const k = rr - d; c.x += ax / d * k; c.z += az / d * k; const into = -(ax * fx + az * fz) / d * Math.sign(c.v); if (into > .4) { if (Math.abs(c.v) > 6) bump(Math.abs(c.v)); c.v *= .3; } if (parked.includes(o)) { o.x -= ax / d * k * .7; o.z -= az / d * k * .7; city.collide(o, q.w); setVeh(o); } else o.v = 0; } } }
  setVeh(c, c.type === 'moto' ? c.steer * clamp(c.v / 14, 0, 1) * -.42 : c.lat * -.012); P.x = c.x; P.z = c.z; P.y = c.y; P.a = c.a; P.v = Math.abs(c.v);
  if (c.type === 'moto') crowd.put(0, c.x - fx * .3, c.y, c.z - fz * .3, c.a, 0, 0, 1, .22); else crowd.hide(0);
}
function bump(v) { if (bumpCool > 0) return; bumpCool = 2.5; Sound.sfx('bump'); if (v > 9) trust(-1, 'You hit something. Go easy: people live here.'); }
function ride() {
  if (P.veh) { const c = P.veh, w = VEH[c.type].w + .7; if (Math.abs(c.v) > 5) { toast('Slow down first'); return; } c.v = 0; c.lat = 0; c.beam.visible = false; for (const e of [1, -1]) { const q = { x: c.x + Math.cos(c.a) * w * e, z: c.z - Math.sin(c.a) * w * e, y: c.y }; if (!city.blocked(q.x, q.z) || e < 0) { P.x = q.x; P.z = q.z; break; } } P.veh = null; P.v = 0; crowd.vis[0] = true; return; }
  const c = parked.filter(v => Math.hypot(v.x - P.x, v.z - P.z) < 4.4).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (c) { P.veh = c; P.last = c; Sound.sfx('talk'); }
}
function call() { if (P.veh) return; const c = P.last || parked.find(v => v.type !== 'moto'); let k; for (const d of [3, -4, 8, -9]) { k = city.kerb(P.x, P.z, d, -1.5); if (!k.clamped) break; } c.x = k.x; c.z = k.z; c.y = city.h(k.x, k.z); c.a = k.a + (k.sd * city.cfg.side > 0 ? 0 : Math.PI); c.v = 0; setVeh(c); toast('Your ride is on the nearest road'); }

function camera(dt) {
  view.idle += dt; const v = P.veh; if (v && view.idle > 1.2) view.yaw += wrapA(v.a + (v.v < -1 ? 0 : 0) - view.yaw) * Math.min(1, dt * 2.6); else if (!v && view.idle > 2.5 && P.v > 1) view.yaw += wrapA(P.a - view.yaw) * Math.min(1, dt * .7);
  const want = v ? (v.type === 'bus' ? 10 : v.type === 'moto' ? 6 : 7.6) + P.v * .1 : 4.4, h = v ? 1.6 : 1.55; view.dist += (want - view.dist) * Math.min(1, dt * 3); const cp = Math.cos(view.pitch), sx = Math.sin(view.yaw), sz = Math.cos(view.yaw), shoulder = v ? 0 : .5; const bx = P.x - sz * shoulder, bz = P.z + sx * shoulder; let d = view.dist; for (let q = 1; q <= view.dist; q += .5) if (city.blocked(bx - sx * cp * q, bz - sz * cp * q)) { d = Math.max(1.1, q - .7); break; } view.cd = d < (view.cd ?? d) ? d : lerp(view.cd ?? d, d, Math.min(1, dt * 4));
  const x = bx - sx * cp * view.cd, z = bz - sz * cp * view.cd, y = Math.max(P.y + h + Math.sin(view.pitch) * view.cd + (v ? .7 : 0), city.surface(x, z, P.y) + .4), k = 1; view.x = x; view.y = y; view.z = z; cam.position.set(x, y, z); cam.lookAt(bx + sx * 6, P.y + h - Math.sin(view.pitch) * 3.2, bz + sz * 6);
}

// ---------- messages ----------
function toast(t, k = '') { const e = document.createElement('p'); e.className = k; e.textContent = t; $('toast').prepend(e); while ($('toast').children.length > 3) $('toast').lastChild.remove(); setTimeout(() => e.remove(), 4600); }
function trust(d, why) { C.trust = clamp(C.trust + d, 0, 100); if (why) toast(`${why} ${d > 0 ? '+' : '−'}${Math.abs(d)} trust`, d > 0 ? 'good' : 'bad'); }
let sayTimer; const speak = (who, text, more) => { const e = $('say'); e.hidden = false; e.replaceChildren(); const b = document.createElement('b'); b.textContent = who; const p = document.createElement('p'); p.textContent = text; e.append(b, p); if (more) { const m = document.createElement('em'), l = document.createElement('span'); l.className = 'lv'; l.style.setProperty('--c', LEVELS[more[0]].col); l.textContent = LEVELS[more[0]].name; m.append(l, ' ' + more[1]); e.append(m); } clearTimeout(sayTimer); sayTimer = setTimeout(() => e.hidden = true, 7500); };
const chip = l => `<span class="lv" style="--c:${LEVELS[l].col}">${LEVELS[l].name}</span>`;
function open(html, id = '', close) { const o = document.createElement('div'); o.className = 'over'; o.id = id; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.innerHTML = `<div class="card">${html}</div>`; $('layer').replaceChildren(o); paused = true; for (const k in keys) keys[k] = false; o.onEsc = close; const f = o.querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: true }); return o; }
function shut() { $('layer').replaceChildren(); paused = false; canvas.focus({ preventScroll: true }); }

// ---------- missions ----------
const M = () => MISSIONS[S.city], stepNow = () => mission && mission.steps[mission.i];
const finaleOpen = () => doneCount() >= 5 && sim.well >= 55 && !C.done.end;
function finaleMission() { return { id: 'end', ...FINALE, at: 'L', who: 'The neighbourhood', lv: 6, need: 'voice', steps: [{ bus: 4, to: 'L', what: 'delegations', t: 'Bring the four delegations by vehicle' }, { talk: 'L', who: 'The assembly', say: ['We have read the accounts aloud. It took four hours, and nobody left.', 'Now we write the first line.'], t: `Open the assembly at the ${city.cfg.poi.L}` }] }; }
function brief(m) {
  const old = C.done[m.id], html = `<p class="who">${m.who}, ${m.job}</p><h2>${m.title}</h2><div class="lines">${m.say.map(s => `<p>“${s}”</p>`).join('')}</div><div class="trace"><h3>Trace it up the stack</h3>${m.trace.map(([l, t]) => `<div>${chip(l)}<span>${t}</span></div>`).join('')}</div>${old ? `<p style="margin-top:14px;font-weight:600">Last time you chose: ${m.opts[old.o].t}. You can go through it again and decide differently.</p>` : ''}<div class="row"><button class="btn" id="yes">Take it on</button><button class="btn alt" id="no">Not now</button></div>`;
  const o = open(html, 'brief', shut); o.querySelector('#no').onclick = shut; o.querySelector('#yes').onclick = () => { shut(); begin(m); };
}
function begin(m) { mission = { m, steps: m.steps, i: -1, phase: 'steps' }; way = null; advance(); }
const P_ = c => city.poi[c];
function advance() {
  clearItems(); dropSuvs(); mission.i++; const s = stepNow(); if (mission.i > 0) { trust(2); Sound.sfx('done'); } if (!s) { mission.phase = 'choose'; choose(); return; }
  mission.left = null; mission.load = 0;
  if (s.get || s.bus) { const n = s.get || s.bus, c = P_(s.near || s.to), r = rng(Date.now() & 65535), used = []; for (let k = 0; k < n; k++) for (let t = 0; t < 400; t++) { const a = r() * 6.283, d = s.bus ? 70 + r() * (t < 200 ? 260 : 420) : 12 + r() * (t < 200 ? 50 : 90), q = city.kerb(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 0, s.bus ? .7 : 1); if (Math.abs(q.x) > city.HX - 25 || Math.abs(q.z) > city.HZ - 25 || Math.hypot(q.x - c.x, q.z - c.z) > (s.bus ? 520 : 120) || Math.hypot(q.x - c.x, q.z - c.z) < (s.bus ? 50 : 8) || used.some(u => Math.hypot(u[0] - q.x, u[1] - q.z) < (s.bus ? 75 : 11)) || city.collide({ x: q.x, z: q.z, y: city.h(q.x, q.z) }, .45)) continue; used.push([q.x, q.z]); addItem(q.x, q.z, s.bus ? 'people' : 'paper'); break; } }
  if (s.run) { const c = P_(s.run); mission.left = mission.max = Math.round(len(city.map.route(P.x, P.z, c.x, c.z)) / 7.8 + 34); if (s.tail) { const n = 1 + (C.push >= 3 ? 1 : 0); for (let i = 0; i < n; i++) addSuv(i); toast('You are being followed. Keep moving.', 'bad'); } }
}
const len = r => { let L = 0; for (let i = 1; i < r.length; i++) L += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return L; };
function addItem(x, z, kind) { const g = new THREE.Group(), y = city.h(x, z), m = marker(kind === 'people' ? '#5DC283' : '#ffffff'); m.a.scale.set(.42, .8, .42); m.b.visible = false; pin(m, x, z); const b = new Batch(), who = []; if (kind === 'people') { const r = rng(Math.floor(x * 10 + z)); for (let i = 0; i < 3; i++) { const id = PEOPLE + (itemN++ % WAITING); crowd.dress(id, crowd.randomLook(r)); who.push({ id, x: x + i * .8 - .8 + r() * .2, z: z + i % 2 * .55 + r() * .2, a: r() * 6.28 }); } } else { b.box('#fffdf4', 0, 1.2, 0, .62, .82, .05); for (let i = 0; i < 5; i++) b.box('#33506e', 0, 1.45 - i * .12, .03, .42, .03, .03); b.box('#F5C518', 0, 1.2, -.05, .7, .9, .04); } const me = kind !== 'people' ? b.mesh(crowdMat()) : new THREE.Group(); g.add(me); g.position.set(x, y, z); g.me = me; scene.add(g); g.mk = m; items.push({ x, z, kind, who, mesh: g }); }
const WAITING = 18; let PEOPLE = 0, itemN = 0; // people waiting for a lift have their own places in the crowd
function dropWho(i) { for (const w of i.who || []) crowd.hide(w.id); }
function itemPeople() { for (const i of items) for (const w of i.who) { const d = Math.hypot(w.x - P.x, w.z - P.z); if (d > 120) crowd.hide(w.id); else crowd.put(w.id, w.x, city.h(w.x, w.z), w.z, d < 14 ? Math.atan2(P.x - w.x, P.z - w.z) : w.a, 0, 0, w.id % 3 ? 0 : 2); } }
let cm; const crowdMat = () => cm || (cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, emissive: '#1c1c1c' }));
function clearItems() { for (const i of items) { dropWho(i); scene.remove(i.mesh); scene.remove(i.mesh.mk); } items = []; }
function addSuv(i) { const m = city.map, c = m.edges.filter(e => e.main && !e.hi && e.c < 7 && e.L > 12).map(e => { const q = m.at(e, e.L / 2); return [q.x, q.z, Math.hypot(q.x - P.x, q.z - P.z)]; }).filter(q => q[2] > 95 && q[2] < 210 && Math.abs(q[0]) < city.HX - 20 && Math.abs(q[1]) < city.HZ - 20), q = c[(i * 5 + 3) % c.length] || [P.x + 100, P.z]; const s = { type: 'suv', x: q[0], z: q[1], y: city.h(q[0], q[1]), a: 0, v: 0, t: 0, mesh: vehicleMesh('suv', '#17191c', city.id) }; scene.add(s.mesh); suvs.push(s); setVeh(s); }
function dropSuvs() { for (const s of suvs) scene.remove(s.mesh); suvs = []; if (mission) mission.held = 0; }
function chase(dt) {
  let close = false; for (const s of suvs) {
    const d = Math.hypot(P.x - s.x, P.z - s.z); let tx = P.x, tz = P.z; s.t -= dt;
    if (d > 16) { if (s.t <= 0 || !s.path) { s.t = 1.1; s.path = city.map.route(s.x, s.z, P.x, P.z); s.k = 1; } while (s.k < s.path.length - 1 && Math.hypot(s.path[s.k][0] - s.x, s.path[s.k][1] - s.z) < 5 + s.v * .22) s.k++;[tx, tz] = s.path[s.k]; } else s.path = null;
    const want = Math.atan2(tx - s.x, tz - s.z), da = wrapA(want - s.a), top = (P.veh ? 14.8 : 6.2) * (Math.abs(da) > .7 ? .4 : 1) * (d < 7 ? .35 : 1); s.v += clamp(top - s.v, -20 * dt, 7 * dt); s.a += clamp(da, -2.8 * dt, 2.8 * dt); s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt; if (city.collide(s, 1.05)) { s.v *= .86; s.stuck = (s.stuck || 0) + dt; } if (s.v < 1.5 && d > 16) s.stuck = (s.stuck || 0) + dt; else s.stuck = Math.max(0, (s.stuck || 0) - dt * .3); if (s.stuck > 2.4) { const q = city.map.nearest(s.x, s.z, e => e.main && !e.hi, 60); if (q) { s.x = q.x; s.z = q.z; s.a = want; } s.path = null; s.stuck = 0; } setVeh(s); if (d < 7.5 && Math.abs(s.y - P.y) < 3) close = true;
  }
  mission.held = clamp((mission.held || 0) + (close ? dt : -dt * .7), 0, 5); if (mission.held >= 4.2) { trust(-2); fail('They stopped you and kept the papers. You had copies. Try again.'); }
}
function fail(t) { Sound.sfx('fail'); toast(t, 'bad'); mission.i--; const keep = C.trust; advance(); if (mission.i > 0) C.trust = Math.min(C.trust, keep); mission.held = 0; }

function target() {
  if (!mission) { if (way) return { x: way[0], z: way[1], name: 'Your waypoint' }; if (finaleOpen()) { const p = P_('L'); return { x: p.x, z: p.z, name: p.name }; } const l = givers.filter(g => !C.done[g.m.id]).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0] || reopen()[0]; return l ? { x: P_(l.m.at).x, z: P_(l.m.at).z, name: P_(l.m.at).name } : null; }
  if (mission.phase === 'choose') { const p = P_(mission.m.at); return { x: p.x, z: p.z, name: p.name }; }
  const s = stepNow(); if (items.length) { const i = [...items].sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; return { x: i.x, z: i.z, item: i, name: s.what }; } const p = P_(s.go || s.talk || s.run || s.fix || s.to); return { x: p.x, z: p.z, name: p.name };
}
const reopen = () => givers.filter(g => C.done[g.m.id] && g.m.opts[C.done[g.m.id].o].fade);
function missionTick(dt) {
  const t = target(), s = stepNow(); if (!mission) return; const d = t ? Math.hypot(t.x - P.x, t.z - P.z) : 99;
  if (mission.phase !== 'steps') return;
  if (items.length) {
    if (t.item && d < (P.veh ? 6.5 : 2.6)) { if (s.bus && (!P.veh || P.veh.type === 'moto')) { hint('You need a car or a bus for this. Press V to call one.'); } else if (s.bus && P.v > 4) hint('Slow down to pick them up'); else { items = items.filter(i => i !== t.item); dropWho(t.item); scene.remove(t.item.mesh); scene.remove(t.item.mesh.mk); mission.load++; Sound.sfx('pick'); if (!items.length) { if (s.get) advance(); else toast(`Everyone is on board. Head for ${P_(s.to).name}.`, 'good'); } } } }
  else if ((s.go || s.run || s.bus) && d < (P.veh ? 8 : 4) && P.v < 9) advance();
  if (s === stepNow() && mission.left !== null) { mission.left -= dt; if (mission.left <= 0) fail('Too late this time. The clock starts again.'); }
  if (suvs.length) chase(dt);
}
let hintT = 0; const hint = t => { if (T - hintT > 5) { hintT = T; toast(t); } };
function fixGame(done) {
  const o = open(`<h2>Balance the load</h2><p style="margin-top:8px">Stop the needle in the green, three times.</p><div id="gauge"><div id="zone"></div><div id="needle"></div></div><p id="fixn">0 of 3</p><button class="btn" id="hit">Stop</button>`, 'fix', () => { cancelAnimationFrame(raf); shut(); }); let n = 0, x = 0, dir = 1, w = 26, z0 = 40, raf, last = performance.now(); const place = () => { w = 26 - n * 5; z0 = 8 + Math.random() * (84 - w); $('zone').style.left = z0 + '%'; $('zone').style.width = w + '%'; }; place();
  const step = t => { const dt = Math.min(.05, (t - last) / 1000); last = t; x += dir * dt * (68 + n * 20); if (x > 100) { x = 100; dir = -1; } if (x < 0) { x = 0; dir = 1; } if (!$('needle')) return; $('needle').style.left = x + '%'; raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
  $('hit').onclick = () => { if (x > z0 - 1 && x < z0 + w + 1) { n++; Sound.sfx('pick'); if (n === 3) { cancelAnimationFrame(raf); shut(); done(); return; } $('fixn').textContent = `${n} of 3`; place(); } else { Sound.sfx('fail'); $('fixn').textContent = `${n} of 3. Missed, try again.`; } };
}
function choose() {
  const m = mission.m, ord = m.opts.map((o, i) => [o, i]); if (m.id !== 'end') { const k = m.id.charCodeAt(1) + m.id.charCodeAt(0); ord.push(...ord.splice(0, k % 3)); if (k % 2) ord.reverse(); } const can = o => !o.need || C.trust >= o.need;
  const o = open(`<p class="who">${m.title}</p><h2 style="font-size:clamp(26px,4vw,38px)">${m.q}</h2><div class="opts">${ord.map(([q, i]) => `<button data-i="${i}" ${can(q) ? '' : 'disabled'}><b>${q.t}</b>${q.d ? `<span>${q.d}</span>` : ''}${can(q) ? '' : `<u>Needs ${q.need} trust. You have ${Math.floor(C.trust)}.</u>`}</button>`).join('')}</div>${ord.some(([q]) => !can(q)) ? '<div class="row"><button class="btn alt" id="later">Decide later</button><p>Talk with people in the street to earn trust, then come back.</p></div>' : ''}`, 'choose', () => { });
  o.querySelectorAll('[data-i]').forEach(b => b.onclick = () => decide(+b.dataset.i)); const l = o.querySelector('#later'); if (l) l.onclick = () => { shut(); toast('Talk with people nearby, then come back to decide'); };
}
function decide(i) {
  const m = mission.m, o = m.opts[i], before = simulate(S.city), again = !!C.done[m.id]; C.done[m.id] = { o: i, t: C.clock }; C.trust = clamp(C.trust + (m.id === 'end' ? 5 : o.fade ? (i === 1 ? 2 : -4) : 6), 0, 100); if (!again) C.push = clamp(C.push + (o.push || 0), 0, 5); sim = simulate(S.city); mission = null; save(); Sound.sfx(m.id === 'end' ? 'win' : 'done');
  if (m.id === 'end') return ending(o);
  const rows = (a, b, names) => names.filter(([k]) => Math.abs(b[k] - a[k]) >= .5).map(([k, n]) => `<div><span>${n}</span><span class="bar"><i style="width:${b[k]}%;--c:${b[k] >= a[k] ? '#2f9a62' : '#c23b2e'}"></i>${b[k] >= a[k] ? `<s style="width:${a[k]}%;background:#16583a"></s>` : ''}</span><em class="${b[k] >= a[k] ? 'up' : 'dn'}">${b[k] >= a[k] ? '+' : '−'}${Math.round(Math.abs(b[k] - a[k]))}</em></div>`).join('');
  const x = open(`<p class="who">You chose: ${o.t}</p><h2 style="font-size:clamp(24px,3.4vw,34px);line-height:1.12">${o.out}</h2>
  <h3>What moved</h3><div class="flow">${o.f.map(f => { const [ab, k] = f.split(' '), [a, b] = ab.split('>'); return `<span style="--c:${FLOWS[k].col}">${FLOWS[k].name}: ${a === b ? `within ${LEVELS[a].name.toLowerCase()}` : `${LEVELS[a].name} to ${LEVELS[b].name.toLowerCase()}`}</span>`; }).join('')}</div>
  <h3>Daily life${o.fade ? ' (this will wear off)' : ' (this will last)'}</h3><div class="chg">${rows(before.n, sim.n, NK.map(k => [k, NEEDS[k].name]))}</div><h3>How well each level serves people</h3><div class="chg">${rows(before.lv, sim.lv, [1, 2, 3, 4, 5, 6].map(l => [l, LEVELS[l].name]))}</div>
  ${o.push ? `<p style="margin-top:12px;font-weight:600">Pushback rises. Expect to be watched on your next run.</p>` : ''}
  <div class="real">${m.real ? `<b>In the real world</b>${m.real}<small>${m.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(' · ')}</small>` : '<b>Fiction</b>This mission is invented to show how the level works. It is not based on one specific event.'}</div>
  <div class="row"><button class="btn" id="on">Back to the street</button></div>`, 'out', back); x.querySelector('#on').onclick = back;
}
function back() { shut(); if (finaleOpen()) toast(`The city is ready. Go to the ${P_('L').name}.`, 'good'); else if (doneCount() === 6 && !C.done.end) toast('Wellbeing must reach 55. Revisit a decision that wore off.', 'bad'); }
function ending(o) {
  const a = simulate(S.city, fresh(S.city)), all = Object.keys(CITIES).every(k => S.c[k].done.end), nextId = Object.keys(CITIES).find(k => !S.c[k].done.end), kept = lasting();
  const x = open(`<p class="who">${city.cfg.name} city charter, line one</p><h2>${o.t}.</h2><p style="margin-top:14px;font-size:18px;max-width:62ch">Collective wellbeing went from ${a.well} to ${sim.well}. ${kept} of your 6 decisions built something that lasts. The obstacles are still there, and so are the people who now know how to move them.</p><h3>Then and now</h3><div class="chg">${NK.map(k => `<div><span>${NEEDS[k].name}</span><span class="bar"><i style="width:${sim.n[k]}%;--c:#2f9a62"></i><s style="width:${a.n[k]}%;background:#16583a"></s></span><em class="up">${Math.round(sim.n[k])}</em></div>`).join('')}</div>
  <div class="real"><b>Where are you in this?</b>Every mission began with somebody ordinary: a nurse, a driver, a clerk, a student. Find your own place in the stack at <a href="https://africapowerstack.org" target="_blank" rel="noopener">africapowerstack.org</a>. What could someone in your position change?</div>
  <div class="row">${all ? '<p style="font-weight:600">All four cities have a charter.</p>' : `<button class="btn" id="nx">Go to ${CITIES[nextId].name}</button>`}<button class="btn alt" id="st">Stay in ${city.cfg.name}</button></div>`, 'end', shut); x.querySelector('#st').onclick = shut; const n = x.querySelector('#nx'); if (n) n.onclick = () => { $('layer').replaceChildren(); S.city = nextId; go(nextId, true); };
}

// ---------- interact ----------
function findNear() {
  near = null; if (P.v > 6) return; const o = [];
  if (mission && mission.phase === 'choose') { const p = P_(mission.m.at); if (Math.hypot(p.x - P.x, p.z - P.z) < 6) o.push({ t: 'Decide', f: choose }); }
  const s = stepNow(); if (s && !items.length) { const c = s.talk || s.fix; if (c && Math.hypot(P_(c).x - P.x, P_(c).z - P.z) < 6) o.push(s.talk ? { t: `Speak with ${s.who.charAt(0).toLowerCase() + s.who.slice(1)}`, f: () => convo(s) } : { t: 'Start the repair', f: () => fixGame(() => { trust(1, 'The crew cheers.'); advance(); }) }); }
  if (!mission) { if (finaleOpen()) { const p = P_('L'); if (Math.hypot(p.x - P.x, p.z - P.z) < 6) o.push({ t: 'Call the city assembly', f: () => brief(finaleMission()) }); } for (const g of givers) if (Math.hypot(g.x - P.x, g.z - P.z) < 4.6) { const d = C.done[g.m.id]; if (!d || g.m.opts[d.o].fade) o.push({ t: d ? `Revisit: ${g.m.title}` : `Talk to ${g.m.who}`, f: () => brief(g.m) }); } }
  if (!o.length && !P.veh) { const q = peds.l.filter(p => !p.off && Math.hypot(p.x - P.x, p.z - P.z) < 2.5).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (q) o.push({ t: 'Ask how things are', f: () => chat(q) }); }
  for (const c in city.poi) { if (o.length) break; const p = city.poi[c]; if (Math.hypot(p.x - P.x, p.z - P.z) < 4.5) o.push({ t: `Trace ${p.name}`, f: () => stackView(NK.find(k => NEEDS[k].poi === c) || null, { J: 4, U: 5, F: 6, B: 2, O: 2, P: 1, L: 6 }[c]) }); }
  near = o[0] || null;
}
function convo(s) { const x = open(`<p class="who">${s.who}</p><div class="lines">${s.say.map(t => `<p style="font-size:22px">“${t}”</p>`).join('')}</div><div class="row"><button class="btn" id="on">Continue</button></div>`, 'talk', null); x.querySelector('#on').onclick = () => { shut(); advance(); }; }
function chat(p) {
  const w = [...NK].sort((a, b) => sim.n[a] - sim.n[b]), k = w[Math.floor(Math.pow(Math.random(), 1.6) * 7)], v = sim.n[k], line = VOICES[k][v < 42 ? 0 : v < 62 ? 1 : 2], ls = Object.keys(LINKS[k]).map(Number).sort((a, b) => WEIGHTS[k][b - 1] * (105 - sim.lv[b]) - WEIGHTS[k][a - 1] * (105 - sim.lv[a])), l = ls[Math.floor(Math.random() * Math.min(3, ls.length))];
  p.chat = 6; Sound.sfx('talk'); speak(city.cfg.greet[Math.floor(Math.random() * city.cfg.greet.length)], line, [l, LINKS[k][l]]); if (!p.talked) { p.talked = true; if (C.trust < 60) trust(2, 'You listened.'); }
}
function checkpoint(dt) {
  const on = sim.n.safe < 58; checkCool -= dt; checks.forEach((c, i) => { c.mesh.visible = on; if (!on) { crowd.hide(c.id); return; } crowd.put(c.id, c.px, city.h(c.px, c.pz), c.pz, c.a, T + i, 0, 2); if (P.veh && checkCool <= 0 && Math.hypot(P.x - c.x, P.z - c.z) < 7) { checkCool = 45; P.veh.v = 0; const o = open(`<p class="who">Checkpoint</p><h2>“You have something small for us?”</h2><p style="margin-top:10px;font-size:17px">The officer looks tired. The officer has not been paid either.</p><div class="opts"><button id="a"><b>Ask for a written receipt</b><span>It takes a moment. It is your right.</span></button><button id="b"><b>Pay and go</b><span>Quick, and the next driver pays too.</span></button></div>`, 'check', null); o.querySelector('#a').onclick = () => { shut(); if (mission && mission.left) mission.left -= 6; trust(2, 'No receipt, no payment. They wave you on.'); }; o.querySelector('#b').onclick = () => { shut(); trust(-2, 'You paid. The driver behind you saw it.'); }; } });
}

// ---------- stack view, map, pause ----------
function stackView(need, lvl) {
  let sel = need; const draw = () => {
    const weak = [1, 2, 3, 4, 5, 6].filter(l => sel && LINKS[sel][l]).sort((a, b) => WEIGHTS[sel][b - 1] * (105 - sim.lv[b]) - WEIGHTS[sel][a - 1] * (105 - sim.lv[a]))[0];
    const info = { 1: 'Embassies, aid, trade and training from abroad.', 2: 'Banks, funds, mines, telecoms and power firms.', 3: 'The UN, the African Union, regional blocs and their courts.', 4: 'The top office, party, security, courts and treasury.', 5: 'Opposition, street networks and everyone who wants the top job.', 6: 'The foundation. Taxes, work, votes and consent all come from here.' }, fl = [];
    for (const m of [...M(), { id: 'end', ...FINALE }]) { const d = C.done[m.id]; if (d) for (const f of m.opts[d.o].f) if (!fl.includes(f)) fl.push(f); }
    const arcs = fl.slice(-9).map((f, i) => { const [ab, k] = f.split(' '), [a, b] = ab.split('>').map(Number); if (a === b) return ''; const y = l => (l - .5) / 6 * 600, w = 14 + Math.abs(a - b) * 11 + i % 3 * 5; return `<path d="M78 ${y(a) + (i % 3 - 1) * 9} C${78 - w * 1.3} ${y(a)} ${78 - w * 1.3} ${y(b)} 74 ${y(b) + (i % 3 - 1) * 9}" stroke="${FLOWS[k].col}" vector-effect="non-scaling-stroke"/>`; }).join('');
    return `<div style="display:flex;justify-content:space-between;gap:16px;align-items:start"><div><h2>${sel ? `Who shapes ${NEEDS[sel].name.toLowerCase()} here?` : `The stack in ${city.cfg.name}`}</h2><p style="margin-top:6px;color:var(--mute)">${sel ? `Start with “${LEVELS[weak].name}”. It is the biggest gap for ${NEEDS[sel].name.toLowerCase()} right now.` : `Country type: ${city.cfg.type.toLowerCase()}. Bars show how well each level serves people. Pick a part of daily life to trace it.`}</p></div><button class="btn alt" id="x">Close</button></div>
    <div class="sk"><div class="lvls"><svg viewBox="0 0 78 600" preserveAspectRatio="none" aria-hidden="true">${arcs}</svg>${[1, 2, 3, 4, 5, 6].map(l => { const t = sel ? LINKS[sel][l] : info[l], on = sel ? !!t : !lvl || l === lvl; return `<div class="lvl ${on ? '' : 'dim'}" style="--c:${LEVELS[l].col};--in:${(6 - l) * 4}%${sel && l === weak ? ';box-shadow:inset 0 0 0 2px var(--sun)' : ''}"><i style="width:${sim.lv[l]}%"></i><b>${LEVELS[l].name}<em style="font-style:normal">${Math.round(sim.lv[l])}</em></b><span>${t || `Little direct effect on ${NEEDS[sel].name.toLowerCase()}.`}</span></div>`; }).join('')}</div>
    <div class="nl">${NK.map(k => `<button data-n="${k}" aria-pressed="${k === sel}"><span>${NEEDS[k].name}</span><span class="bar"><i style="width:${sim.n[k]}%;--c:${tone(sim.n[k])}"></i></span><em style="font-style:normal">${Math.round(sim.n[k])}</em></button>`).join('')}</div></div>
    <div class="legend">${fl.length ? Object.values(FLOWS).map(f => `<span style="--c:${f.col}">${f.name}</span>`).join('') : '<p>The flows you change will be drawn on the left. Wellbeing counts the average, and gives extra weight to whatever is worst.</p>'}</div>`;
  };
  const o = open('', 'stack', shut), put = () => { o.firstChild.innerHTML = draw(); o.querySelector('#x').onclick = shut; o.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { sel = sel === b.dataset.n ? null : b.dataset.n; lvl = null; put(); o.querySelectorAll('[data-n]').forEach(q => q.dataset.n === b.dataset.n && q.focus()); }); }; put(); o.querySelector('#x').focus({ preventScroll: true });
}
const tone = v => v < 38 ? '#E0443A' : v < 58 ? '#F5C518' : '#3FBF7F';
const MAPW = 1500;
function mapView() {
  const o = open(`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div><h2 style="font-size:34px">${city.cfg.name}: ${city.cfg.area}</h2><p style="color:var(--mute);font-size:15px">The real street map, ${((city.HX * 2) / 1000).toFixed(1)} km across. Click anywhere to set a waypoint. Yellow marks a mission.</p></div><button class="btn alt" id="x">Close</button></div><canvas id="mapc"></canvas><p style="color:var(--mute);font-size:13px;margin-top:8px">Map data © OpenStreetMap contributors, Overture Maps Foundation</p>`, 'map', shut); o.querySelector('#x').onclick = shut; const c = $('mapc'), g = c.getContext('2d'), k = MAPW / (city.HX * 2 + 20), X = x => (x + city.HX + 10) * k, Z = z => (z + city.HZ + 10) * k; c.width = MAPW; c.height = (city.HZ * 2 + 20) * k; const K = city.mapK;
  g.drawImage(city.mapCanvas, (city.mapX - city.HX - 10) * K, (city.mapZ - city.HZ - 10) * K, (city.HX * 2 + 20) * K, (city.HZ * 2 + 20) * K, 0, 0, c.width, c.height);
  const seen = {}; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 14px "IBM Plex Sans",sans-serif'; g.lineJoin = 'round'; for (const e of [...city.map.edges].filter(e => e.n && e.L > 40).sort((a, b) => a.c - b.c || b.L - a.L)) { const q = city.map.at(e, e.L / 2), w = g.measureText(e.n).width; if (w > e.L * k * 1.9 || Math.abs(q.x) > city.HX - 40 || Math.abs(q.z) > city.HZ - 20 || (seen[e.n] || []).some(u => Math.hypot(u[0] - q.x, u[1] - q.z) < 420) || Object.values(seen).flat().some(u => Math.hypot(u[0] - q.x, u[1] - q.z) < 46)) continue; (seen[e.n] = seen[e.n] || []).push([q.x, q.z]); let a = Math.atan2(q.dz, q.dx); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; g.save(); g.translate(X(q.x), Z(q.z)); g.rotate(a); g.strokeStyle = 'rgba(16,20,24,.85)'; g.lineWidth = 4; g.strokeText(e.n, 0, 0); g.fillStyle = '#e8ecef'; g.fillText(e.n, 0, 0); g.restore(); }
  const t = target(); if (t) route(g, t, X, Z, 7);
  for (const q in city.poi) { const p = city.poi[q], gv = givers.find(v => v.m.at === q && !C.done[v.m.id]), x = X(p.x), y = Z(p.z) - 24; g.font = '600 20px "IBM Plex Sans",sans-serif'; const w = g.measureText(p.name).width + 18, hot = gv && !mission; g.fillStyle = hot ? '#F5C518' : 'rgba(16,20,24,.92)'; g.fillRect(x - w / 2, y - 15, w, 30); g.beginPath(); g.moveTo(x - 7, y + 15); g.lineTo(x + 7, y + 15); g.lineTo(x, y + 23); g.fill(); g.fillStyle = hot ? '#101418' : '#F3EEE4'; g.fillText(p.name, x, y + 1); }
  for (const i of items) { g.fillStyle = i.kind === 'people' ? '#5DC283' : '#fff'; g.beginPath(); g.arc(X(i.x), Z(i.z), 9, 0, 7); g.fill(); } me(g, X(P.x), Z(P.z), P.a, 16); c.onclick = e => { const b = c.getBoundingClientRect(); way = [clamp((e.clientX - b.left) / b.width * c.width / k - city.HX - 10, -city.HX, city.HX), clamp((e.clientY - b.top) / b.height * c.height / k - city.HZ - 10, -city.HZ, city.HZ)]; shut(); toast(mission ? 'Waypoint saved for after this mission' : 'Waypoint set'); };
}
function me(g, x, y, a, s) { g.save(); g.translate(x, y); g.rotate(Math.PI - a); g.fillStyle = '#fff'; g.strokeStyle = '#101418'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .75, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .75, s * .8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
function route(g, t, X, Z, w) { if (!wayPts || wayPts.t !== t.x + t.z * 7 || T - wayT > 1.2 || wayT > T) { wayPts = city.map.route(P.x, P.z, t.x, t.z); wayPts.t = t.x + t.z * 7; wayT = T; } g.strokeStyle = '#F5C518'; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(X(P.x), Z(P.z)); for (let i = 1; i < wayPts.length; i++) g.lineTo(X(wayPts[i][0]), Z(wayPts[i][1])); g.stroke(); }
function pause(first) {
  const o = open(`<h2>${first ? 'Controls' : 'Paused'}</h2>${touch ? '<p style="margin-top:10px;font-size:17px">Left stick to move or drive. Drag the right side to look around. Use talks and picks up, Ride gets in or out, Run also works as the brake.</p>' : `<div class="keys">${HELP.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>`}
  <h3>How it works</h3><p>Six people in each city need help, one for each level of the stack. Each mission ends in a decision. Quick fixes wear off after a day or two. Changes to who decides, who pays and who can check will last. Strong options need trust, which you earn by listening and finishing what you start. Finish five missions with wellbeing at 55 or more to call the city assembly.</p>
  <div class="row"><button class="btn" id="on">${first ? 'Got it' : 'Resume'}</button>${first ? '' : `<button class="btn alt" id="snd">Sound: ${S.mute ? 'off' : 'on'}</button><button class="btn alt" id="src">Sources</button>${mission ? '<button class="btn alt" id="ab">Drop mission</button>' : ''}<button class="btn alt" id="rs">Restart ${city.cfg.name}</button><button class="btn alt" id="mn">Change city</button>`}</div>`, 'pause', () => first ? $('layer').replaceChildren() : shut());
  const q = (i, f) => { const b = o.querySelector('#' + i); if (b) b.onclick = f; }; q('on', () => first ? $('layer').replaceChildren() : shut()); q('snd', e => { mute(); e.target.textContent = 'Sound: ' + (S.mute ? 'off' : 'on'); }); q('src', sources); q('ab', () => { clearItems(); dropSuvs(); mission = null; shut(); }); let sure = false; q('rs', e => { if (!sure) { sure = true; e.target.textContent = 'Erase progress here?'; return; } S.c[S.city] = fresh(S.city); $('layer').replaceChildren(); go(S.city, true); }); q('mn', () => { save(); showTitle(); });
}
function sources() { const o = open(`<h2>Sources</h2><p style="margin-top:8px">The six levels, six flows and country types come from the <a href="https://africapowerstack.org" target="_blank" rel="noopener">Africa Power Stack</a>. Scores and weights in the game are design choices, not measurements. Checked on 26 December 2026.</p><h3>The maps</h3><p style="font-size:15px">Streets, building outlines, water, parks and mapped trees are © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, with extra building outlines from Google Open Buildings and Microsoft, all through <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a> (release of 16 December 2026, ODbL). Hills come from the open Terrain Tiles data set. ${Object.keys(CITIES).map(k => `${CITIES[k].name}: ${CITIES[k].area}`).join('. ')}. In ${city.cfg.name}, ${Math.round(city.map.measured / city.map.count * 100)}% of building heights are mapped and the rest are estimated. Fronts, shop signs and most street furniture are invented.</p>${Object.keys(MISSIONS).map(c => `<h3>${CITIES[c].name}</h3>${MISSIONS[c].filter(m => m.real).map(m => `<p style="font-size:15px;margin-top:8px"><b>${m.title}.</b> ${m.real} ${m.src.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(', ')}</p>`).join('')}`).join('')}<div class="row"><button class="btn" id="on">Back</button></div>`, 'sources', () => pause()); o.querySelector('#on').onclick = () => pause(); }
function mute() { S.mute = !S.mute; Sound.start(); Sound.mute(S.mute); save(); }

// ---------- hud ----------
$('needs').innerHTML = NK.map(k => `<div class="need"><span>${NEEDS[k].name}</span><span class="bar"><i id="n-${k}"></i></span></div>`).join(''); $('push').innerHTML = '<span>Pushback</span>' + '<i></i>'.repeat(5);
let hudT = 0, askNow = '', wasOn = null; const set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
function hud(dt) {
  hudT -= dt; const t = target(), s = stepNow(); if (t) { const a = wrapA(Math.atan2(t.x - P.x, t.z - P.z) - view.yaw); $('arrow').style.transform = `rotate(${(-a * 57.3).toFixed(1)}deg)`; }
  if (hudT > 0) return; hudT = .12; const h = C.clock % 24, d = Math.floor(C.clock / 24) + 1; set('pstreet', city.map.street(P.x, P.z)); set('ptime', `Day ${d}, ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h * 60 % 60 / 10) * 10).padStart(2, '0')}`); set('wnum', String(sim.well)); $('trust').innerHTML = `<span>Trust ${Math.floor(C.trust)}</span><span>Missions ${doneCount()} of 6</span>`;
  for (const k of NK) { const e = $('n-' + k); e.style.width = sim.n[k] + '%'; e.style.setProperty('--c', tone(sim.n[k])); } $('push').querySelectorAll('i').forEach((e, i) => e.className = i < Math.round(C.push) ? 'on' : '');
  const D = t ? Math.round(Math.hypot(t.x - P.x, t.z - P.z)) : 0; let g = '', sub = ''; if (!mission) { g = way ? 'Go to your waypoint' : finaleOpen() ? 'Call the city assembly' : t ? (doneCount() < 6 ? 'Someone needs help' : 'Revisit a decision that wore off') : 'Explore the city'; sub = t ? `${t.name}, ${D} m` : C.done.end ? 'The charter is signed.' : ''; } else if (mission.phase === 'choose') { g = 'Earn trust, then return to decide'; sub = `Trust ${Math.floor(C.trust)} of ${mission.m.opts[0].need || 0}. ${t.name}, ${D} m`; } else { g = s.t; sub = items.length ? `${mission.load} of ${s.get || s.bus} ${s.what}, next ${D} m` : `${t.name}, ${D} m`; if (mission.held > .4) sub = 'They are right behind you. Keep moving!'; }
  set('gtext', g); set('gsub', sub); const cl = $('clock'); if (mission && mission.left !== null && mission.phase === 'steps') { cl.hidden = false; const q = Math.max(0, Math.ceil(mission.left)); set('clock', `${Math.floor(q / 60)}:${String(q % 60).padStart(2, '0')}`); cl.style.color = q < 12 ? '#ff6a5e' : ''; } else cl.hidden = true;
  $('speed').hidden = !P.veh; if (P.veh) $('speed').innerHTML = `${Math.round(P.v * 3.6)} <small>km/h</small>`; findNear(); const canRide = P.veh ? P.v < 5 : parked.some(v => Math.hypot(v.x - P.x, v.z - P.z) < 4.4), ask = (near ? `<button class="key" data-k="use"><b>E</b>${near.t}</button>` : '') + (canRide ? `<button class="key" data-k="ride"><b>F</b>${P.veh ? 'Get out' : 'Get in'}</button>` : ''); if (ask !== askNow) { askNow = ask; $('ask').innerHTML = ask; } if (touch) document.querySelector('#btns .main').style.opacity = near ? 1 : .45; mini(t);
}
function mini(t) {
  const c = $('mini'), g = c.getContext('2d'), W = 356, k = 1.75, K = city.mapK; g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(178, 178, 178, 0, 7); g.clip(); g.fillStyle = '#2b3138'; g.fillRect(0, 0, W, W); g.translate(178, 200); g.rotate(view.yaw + Math.PI); g.scale(k, k); g.translate(-P.x, -P.z); const Q = 135, sx = clamp((P.x - Q + city.mapX) * K, 0, city.mapCanvas.width - 1), sz = clamp((P.z - Q + city.mapZ) * K, 0, city.mapCanvas.height - 1), sw = Math.min(Q * 2 * K, city.mapCanvas.width - sx), sh = Math.min(Q * 2 * K, city.mapCanvas.height - sz); g.drawImage(city.mapCanvas, sx, sz, sw, sh, sx / K - city.mapX, sz / K - city.mapZ, sw / K, sh / K); const I = v => v; if (t) route(g, t, I, I, 3.4); const dot = (x, z, col, r) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz), m = 82, q = d > m ? m / d : 1; g.fillStyle = '#101418'; g.beginPath(); g.arc(P.x + dx * q, P.z + dz * q, r + 1.1, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(P.x + dx * q, P.z + dz * q, r, 0, 7); g.fill(); };
  for (const v of parked) if (Math.hypot(v.x - P.x, v.z - P.z) < 80) dot(v.x, v.z, '#6E9EEA', 2.4); if (!mission) for (const q of givers) if (!C.done[q.m.id]) dot(q.x, q.z, '#F5C518', 4); for (const i of items) dot(i.x, i.z, i.kind === 'people' ? '#5DC283' : '#fff', 3.4); for (const s of suvs) dot(s.x, s.z, '#E0443A', 4.4); if (t && !items.length) dot(t.x, t.z, '#F5C518', 5); g.restore(); me(g, 178, 200, Math.PI + (P.a - view.yaw), 15);
}

// ---------- loop ----------
// weather, and what follows from it: umbrellas, spray behind wheels, headlights in the mist
function air(dt, play) {
  wx.update(dt, cam, city, sky, calm); crowd.rain = wx.s.r; crowd.wind.copy(wx.wind); const cars = play && P.veh ? [...traffic.cars, ...suvs, P.veh] : [...traffic.cars, ...suvs]; wx.wheels(cars, dt); if (play) Sound.weather(wx.s.r, wx.s.w * wx.gust, false);
  if (film.on && city.night > .05) { const f = cam.getWorldDirection(vNow), cx = cam.position.x, cz = cam.position.z, h = []; for (const c of cars) { const dx = c.x - cx, dz = c.z - cz, d = Math.hypot(dx, dz); if (d < 70 && (d < 18 || dx * f.x + dz * f.z > 0)) h.push([d - (c === P.veh ? 40 : 0), c]); } h.sort((a, b) => a[0] - b[0]); film.heads = h.slice(0, 3).map(([, c]) => { const x = Math.sin(c.a), z = Math.cos(c.a), l = VEH[c.type].l; return [c.x + x * l, (c.y || 0) + .7, c.z + z * l, x * .997, -.07, z * .997, city.night]; }); } else film.heads = [];
}
let shot = 0; const Qual = { mirror: touch ? 0 : 1, skip: 1 };
function shoot() {
  const wet = wx.pud > .03 || wx.wet > .3, sea = !wet && city.sea !== undefined && nearWater(), go = Qual.mirror && (wet || sea) && cam.position.y - city.h(cam.position.x, cam.position.z) < 60; let ok = false; if (go) { if (shot++ % Qual.skip === 0 || !WU.uMirOn.value.lengthSq()) { mirror.fit(cam, city, sea ? city.sea : undefined); ok = mirror.render(R, scene, cam); } else ok = true; } WU.uMirOn.value.set(ok && !sea ? 1 : 0, ok && sea ? 1 : 0); film.render(scene, cam, city.night, T, sky, wx);
}
let nwT = 0, nw = false; function nearWater() { if (T - nwT > .7 || T < nwT) { nwT = T; nw = false; const p = cam.position; for (let r = 15; r < 190 && !nw; r += 35) for (let a = 0; a < 8; a++) if (city.map.wet(p.x + Math.cos(a * .785) * r, p.z + Math.sin(a * .785) * r)) { nw = true; break; } } return nw; }
let simT = 0, mark = [], lastT = 0, slow = 0, frames = 0;
function tick(dt) {
  T += dt; bumpCool -= dt; C.clock += dt * RATE; C.push = Math.max(0, C.push - dt * RATE / 14 * (C.trust > 50 ? 1.8 : 1)); if (P.veh) drive(dt); else walk(dt); camera(dt); simT -= dt; if (simT < 0) { simT = .5; const old = sim.well; sim = simulate(S.city); if (Math.floor(T / 20) !== Math.floor((T - .5) / 20)) save(); }
  const night = city.night, sees = P.veh ? [{ x: P.x, z: P.z, y: P.y, r: VEH[P.veh.type].l }] : [{ x: P.x, z: P.z, y: P.y, r: .6 }]; traffic.update(dt, P, sees.concat(suvs.map(s => ({ x: s.x, z: s.z, y: s.y, r: 2 }))), night); for (const c of traffic.cars) if (c.rider) crowd.put(c.rider, c.x - Math.sin(c.a) * .3, c.y, c.z - Math.cos(c.a) * .3, c.a, 0, 0, 1, .2);
  const c = P.veh, close = peds.update(dt, P, c ? { x: c.x, z: c.z, v: Math.abs(c.v), fx: Math.sin(c.a) * Math.sign(c.v || 1), fz: Math.cos(c.a) * Math.sign(c.v || 1) } : null, sim.n, night); if (close && bumpCool <= 0) { bumpCool = 3; trust(-1, 'Too close to people on foot.'); }
  for (const g of givers) { const d = Math.hypot(g.x - P.x, g.z - P.z); if (d > 130) crowd.hide(g.id); else crowd.put(g.id, g.x, city.h(g.x, g.z), g.z, d < 12 ? Math.atan2(P.x - g.x, P.z - g.z) : g.a, T * 1.4 + g.id, 0, 2); }
  missionTick(dt); checkpoint(dt); const cut = city.setState(C.clock % 24, sim.n, dt, T); if (cut !== undefined && cut !== false && cut >= 0 && night > .3) toast(city.powerOn[cut] ? `Light returns to ${city.cfg.zones[cut]}` : `Load-shedding: ${city.cfg.zones[cut]} goes dark`, city.powerOn[cut] ? 'good' : 'bad');
  if (c) c.beam.visible = night > .05; mk.goal = mk.goal || marker('#F5C518'); const t = target(); if (city.map.atEdge) { city.map.atEdge = false; hint('This is the edge of the mapped area'); } if (t && !t.item) pin(mk.goal, t.x, t.z, mission ? 1.5 : 1.2); else mk.goal.visible = false; mk.goal.b.position.y = 3.1 + Math.sin(T * 2.4) * .22; mk.goal.b.rotation.y = T * 1.6; { const q = t ? clamp((Math.hypot(t.x - P.x, t.z - P.z) - 6) / 16, 0, 1) : 1; mk.goal.a.material.opacity = .3 * q; mk.goal.a.visible = q > .01; } for (const i of items) if (i.kind === 'paper') { i.mesh.me.rotation.y = T * 1.7; i.mesh.me.position.y = Math.sin(T * 2 + i.x) * .12; }
  itemPeople(); air(dt, true); crowd.flush(cam, dt); city.focus(P.x, P.z, cam); sky.set(C.clock % 24, vNow.set(P.x + Math.sin(view.yaw) * 60, P.y, P.z + Math.cos(view.yaw) * 60), city, T, wx); hud(dt); Sound.update(S.city, !!c, P.v, night > .4 && !city.powerOn[city.zone(P.x, P.z)]);
}
function titleTick(dt) {
  T += dt; const p = city.poi.L, [d, h, look, off] = { kin: [150, 46, 10, 2.6], lag: [190, 74, 22, .4], nai: [205, 62, 42, 2.4], yao: [170, 52, 14, 2] }[S.city], a = off + (calm ? 0 : T * .025), y = p.b ? p.b.ref : city.h(p.x, p.z), cx = p.b ? p.b.cx : p.x, cz = p.b ? p.b.cz : p.z, r = cam.aspect > 1.1 ? 40 : 0; cam.position.set(cx + Math.cos(a) * d, y + h, cz + Math.sin(a) * d); cam.lookAt(cx + Math.sin(a) * r, y + look, cz - Math.cos(a) * r); vNow.set(cx + Math.cos(a) * 40, y, cz + Math.sin(a) * 40);
  traffic.update(dt, { x: cx, z: cz }, [], city.night); for (const c of traffic.cars) if (c.rider) crowd.put(c.rider, c.x - Math.sin(c.a) * .3, c.y, c.z - Math.cos(c.a) * .3, c.a, 0, 0, 1, .2); peds.update(dt, { x: cx, z: cz }, null, sim.n, city.night); air(dt, false); crowd.flush(cam, dt); city.focus(vNow.x, vNow.z, cam); city.setState(17.7, { light: 48, water: 40, work: 50, voice: 50 }, dt, T); sky.set(17.7, vNow, city, T, wx);
}
function frame(t) {
  requestAnimationFrame(frame); if (!running) return; const raw = Math.max(1, t - lastT) / 1000, dt = Math.min(.05, raw); lastT = t; if (document.hidden) return; if (title) titleTick(dt); else if (!paused) tick(dt); else if ($('fix')) { } shoot();
  if (raw < .5 && !paused) { slow += raw; if (++frames === 90) { const a = slow / 90; if (a > .034 && ratio > .7) { ratio = Math.max(.7, ratio * .75); if (ratio < 1 && sky.light.shadow.mapSize.x > 2048) { sky.light.shadow.mapSize.set(2048, 2048); if (sky.light.shadow.map) { sky.light.shadow.map.dispose(); sky.light.shadow.map = null; } } size(); } else if (a > .036 && film.on) film.off(); slow = frames = 0; } }
}

// ---------- title and loading ----------
const loading = (t, p) => { $('load').hidden = false; $('loads').textContent = t; $('loadb').style.width = p + '%'; };
const maps = {}; let goN = 0;
async function getMap(id) {
  if (maps[id]) return new CityMap(id, maps[id]); const r = await fetch(`data/${id}.json`); if (!r.ok) throw new Error('map ' + r.status); const total = { kin: 8e5, lag: 8.8e5, nai: 8.6e5, yao: 1.16e6 }[id]; let txt; if (r.body && r.body.getReader) { const rd = r.body.getReader(), dec = new TextDecoder(); let got = 0; txt = ''; for (; ;) { const { done, value } = await rd.read(); if (done) break; got += value.length; txt += dec.decode(value, { stream: true }); loading(`Loading the map of ${CITIES[id].name}`, 10 + 45 * Math.min(1, got / total)); } txt += dec.decode(); } else txt = await r.text();
  maps[id] = JSON.parse(txt); return new CityMap(id, maps[id]);
}
async function go(id, play) {
  const n = ++goN; running = false; loading(`Loading the map of ${CITIES[id].name}`, 10); let map; try { map = await getMap(id); } catch (e) { $('loads').textContent = 'The map did not load. Check your connection, then reload the page.'; throw e; } if (n !== goN) return; if (!crowd) { try { await People.load(touch, f => loading('Dressing the crowd', 55 + 9 * f)); } catch (e) { $('loads').textContent = 'The people did not load. Check your connection, then reload the page.'; throw e; } if (n !== goN) return; PEOPLE = touch ? 92 : 168; crowd = new Crowd(scene, PEOPLE + WAITING, touch); } crowd.place = id; loading(`Building ${CITIES[id].area}, ${CITIES[id].name}`, 65); await new Promise(r => setTimeout(r, 60)); if (n !== goN) return;
  try { S.city = id; buildCity(id, map); } catch (e) { $('loads').textContent = 'This city could not be built on this device. Try another browser.'; throw e; } $('load').hidden = true; running = true; lastT = performance.now(); if (play) { title = false; paused = false; $('title').hidden = true; $('hud').hidden = false; canvas.focus({ preventScroll: true }); if (doneCount() === 0) speak('You', `${city.cfg.area}, ${city.cfg.name}. ${city.cfg.tag}`); }
}
function showTitle() { $('layer').replaceChildren(); title = true; paused = false; clearItems(); dropSuvs(); mission = null; P.veh = null; if (mk.goal) mk.goal.visible = false; if (crowd) crowd.hide(0); $('hud').hidden = true; $('title').hidden = false; menuDraw(); }
function menuDraw() {
  $('cities').innerHTML = Object.entries(CITIES).map(([k, c]) => { const st = S.c[k]; return `<button data-c="${k}" aria-pressed="${k === S.city}"><b>${c.name}</b><span>${st.done.end ? `Charter signed. Wellbeing ${simulate(k).well}.` : doneCount(k) ? `${doneCount(k)} of 6 missions done` : c.tag}</span></button>`; }).join(''); $('roles').innerHTML = ROLES.map(r => `<button data-r="${r.id}" aria-pressed="${r.id === S.role}"><b>${r.name}</b><span>${r.line}</span></button>`).join(''); $('play').textContent = doneCount() || S.c[S.city].clock > 17.3 ? `Continue in ${CITIES[S.city].name}` : `Play ${CITIES[S.city].name}`;
  $('cities').querySelectorAll('button').forEach(b => b.onclick = () => { if (b.dataset.c === S.city) return; S.city = b.dataset.c; menuDraw(); go(S.city, false); }); $('roles').querySelectorAll('button').forEach(b => b.onclick = () => { S.role = b.dataset.r; dressMe(); save(); menuDraw(); });
}

// ---------- input ----------
const act = { use: () => { if (near) near.f(); }, ride, call, horn: () => Sound.sfx('horn') };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), over = $('layer').firstElementChild; if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (over) { if (k === 'escape' && over.onEsc) { e.preventDefault(); over.onEsc(); } else if ((k === 'tab' && over.id === 'stack') || (k === 'm' && over.id === 'map')) { e.preventDefault(); shut(); } else if (over.id === 'fix' && (k === ' ' || k === 'e') && !e.repeat) { e.preventDefault(); $('hit').click(); } else if (k === 'tab') { const f = [...over.querySelectorAll('button:not(:disabled),a')], i = f.indexOf(document.activeElement); e.preventDefault(); if (f.length) f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } return; }
  if (title) return; if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); keys[k] = true; if (e.repeat) return;
  if (k === 'e' || k === 'enter') act.use(); else if (k === 'f') ride(); else if (k === 'v') call(); else if (k === 'h') act.horn(); else if (k === 'tab') stackView(null); else if (k === 'm') mapView(); else if (k === 'n') { mute(); toast(S.mute ? 'Sound off' : 'Sound on'); } else if (k === 'escape' || k === 'p') pause();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (e.key === 'Shift') keys.shift = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let drag = null; canvas.addEventListener('pointerdown', e => { Sound.start(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (q) { } canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id || title) return; view.yaw -= (e.clientX - drag.x) * .0052; view.pitch = clamp(view.pitch + (e.clientY - drag.y) * .0036, -.12, 1.05); drag.x = e.clientX; drag.y = e.clientY; view.idle = 0; }); const up = e => { if (drag && e.pointerId === drag.id) drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
$('ask').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) act[b.dataset.k](); canvas.focus({ preventScroll: true }); });
{ const st = $('stick'), nub = st.firstElementChild; let id = null; const mv = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left - 66) / 52, y = (e.clientY - b.top - 66) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); Sound.start(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); const end = () => { id = null; stick.x = stick.y = 0; nub.style.transform = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); }
$('btns').querySelectorAll('button').forEach(b => { const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); if (k === 'run') { keys.run = true; keys.brake = true; } else act[k](); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { if (k === 'run') keys.run = keys.brake = false; }); });
$('bstack').onclick = $('well').onclick = () => stackView(null); $('bmap').onclick = mapView; $('bpause').onclick = () => pause(); $('how').onclick = () => { pause(true); paused = false; };
$('play').onclick = () => { Sound.start(); buildStart(); };
function buildStart() { title = false; $('title').hidden = true; $('hud').hidden = false; C = S.c[S.city]; const s = city.poi[(MISSIONS[S.city].find(m => !C.done[m.id]) || MISSIONS[S.city][0]).at]; startAt(s); dressMe(); canvas.focus({ preventScroll: true }); if (!doneCount()) { speak(`${city.cfg.area}, ${city.cfg.name}`, city.cfg.tag); toast(touch ? 'Left stick to move. Drag to look around.' : 'WASD to walk, drag to look, E to talk, F to drive'); } save(); }

const boot = d => { load(d); loading('Loading the game', 25); setTimeout(() => { try { initGL(); } catch (e) { $('loadb').parentNode.hidden = true; $('loads').textContent = 'This game needs WebGL, which this browser has turned off. Try another browser or device.'; return; } $('title').hidden = false; menuDraw(); (document.fonts ? Promise.race([document.fonts.load('800 60px "Big Shoulders Display"'), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => { }).then(() => { go(S.city, false); requestAnimationFrame(frame); }); }, 30); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => S); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.__game = { P, S, view, tick, titleTick, keys, get C() { return C; }, get city() { return city; }, get sim() { return sim; }, get mission() { return mission; }, get items() { return items; }, get traffic() { return traffic; }, get peds() { return peds; }, target, draw: shoot, get wx() { return wx; }, get mirror() { return mirror; }, get cam() { return cam; }, get film() { return film; }, get crowd() { return crowd; }, R: () => R, scene: () => scene, sky: () => sky, stop: v => { running = !v; }, near: () => { findNear(); return near; }, get suvs() { return suvs; }, parked: () => parked };
}
