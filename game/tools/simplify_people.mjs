// Makes the lower-detail versions of the people and packs everything into data/people/mesh.json (base64) and data/people/people.json.
//   node tools/simplify_people.mjs <work folder> <game data folder> <folder of the meshoptimizer package>
import fs from 'fs'; import path from 'path';
const [,, SRC, OUT, MO] = process.argv, { MeshoptSimplifier: S } = await import(path.resolve(MO, 'meshopt_simplifier.module.js')), { MeshoptEncoder: E } = await import(path.resolve(MO, 'meshopt_encoder.module.js')); await S.ready; S.useExperimentalFeatures = true; await E.ready;
const meta = JSON.parse(fs.readFileSync(path.join(SRC, 'people.json'))), LAY = [['p', Int16Array, 4], ['n', Int8Array, 4], ['uv', Uint16Array, 2], ['cl', Int16Array, 2], ['bi', Uint8Array, 4], ['bw', Uint8Array, 4], ['mh', Int16Array, 4], ['mf', Int16Array, 4]], chunks = []; let off = 0;
const push = a => { const o = off; const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); chunks.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return o; };
for (const m of meta) {
  const raw = fs.readFileSync(path.join(SRC, m.id + '.bin')); let o = 0; const A = {}; for (const [k, T, c] of LAY) { if (m.bit && k[0] === 'm') continue; const n = m.n * c * T.BYTES_PER_ELEMENT; A[k] = new T(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + n)); o += n; } let I = new Uint32Array(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + m.t * 12));
  const P = new Float32Array(m.n * 3), N = new Float32Array(m.n * 3 + 0), W = [], at = new Float32Array(m.n * 4); for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = A.p[i * 4 + k] / 32767 * 2.2; at[i * 4 + k] = A.n[i * 4 + k] / 127; } at[i * 4 + 3] = A.mh && A.n[i * 4 + 3] === 0 ? A.mh[i * 4 + 3] / 32767 : 0; }
  // the face is kept finer than the rest: stretch it for the error measure
  const top = m.J ? m.J.head[1] : -1, Q = P.slice(); if (m.J) for (let i = 0; i < m.n; i++) { const y = P[i * 3 + 1]; if (y > top - .08) for (let k = 0; k < 3; k++) Q[i * 3 + k] = k === 1 ? top + (y - top) * 1.7 : P[i * 3 + k] * 1.7; }
  const lods = (m.lods || [11000, 4200, 1300, 420]).map((t, l) => { if (I.length / 3 <= t) return l ? null : I; const lim = [.004, .02, .06, .2][l]; let r; if (l < 3) r = S.simplifyWithAttributes(I, Q, 3, at, 4, [.25, .25, .25, .2], null, t * 3, lim, l > 1 ? ['Prune'] : [])[0]; else { r = S.simplify(I, Q, 3, t * 3, .5)[0]; if (r.length > t * 3 * 1.5) r = S.simplifySloppy(I, Q, 3, t * 3, 1)[0]; } return r; }).filter(Boolean);
  const all = m.hero ? [I, ...lods] : lods; // reorder the vertices for the first level, drop the ones that no level uses
  const cat = new Uint32Array(all.reduce((a, l) => a + l.length, 0)); let c = 0; for (const l of all) { cat.set(l, c); c += l.length; }
  const map = new Int32Array(m.n).fill(-1); let nv = 0; for (const i of cat) if (map[i] < 0) map[i] = nv++;
  m.a = {}; for (const [k, T, w] of LAY) { if (!A[k]) continue; const b = new T(nv * w); for (let i = 0; i < m.n; i++) if (map[i] >= 0) for (let q = 0; q < w; q++) b[map[i] * w + q] = A[k][i * w + q]; m.a[k] = push(b); }
  m.l = all.map(l => { const q = new (nv > 65535 ? Uint32Array : Uint16Array)(l.length); for (let i = 0; i < l.length; i++) q[i] = map[l[i]]; return [push(q), q.length]; }); m.n = nv; delete m.t; delete m.lods; console.log(m.id, nv, m.l.map(l => l[1] / 3).join(' '));
}
fs.writeFileSync(path.join(OUT, 'mesh.json'), JSON.stringify(Buffer.concat(chunks).toString('base64'))); fs.writeFileSync(path.join(OUT, 'people.json'), JSON.stringify(meta)); console.log((off / 1e6).toFixed(2) + ' MB');
