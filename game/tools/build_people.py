#!/usr/bin/env python3
"""Bakes the game's people from the CC0 MakeHuman character data.

    python3 tools/build_people.py <assets folder> <work folder>
    node tools/simplify_people.mjs <work folder> data

<assets folder> is `assets/` of the npm package ara3d-data 1.4.0, which carries the MakeHuman
base mesh, body targets, skins, clothes and shoes (CC0 1.0). The script shapes a man and a woman,
dresses them in 13 outfits, builds the garments MakeHuman does not have (wax-print dress, wrap
skirt, robe, hijab), the hair and the hats, reduces the skeleton to 23 bones and writes one block
of vertices for each outfit, with the cloth cage that the game simulates.
"""
import gzip, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
T = dict(Uint32Array='<u4', Float32Array='<f4', Uint8Array='u1', Uint16Array='<u2', Int16Array='<i2', Int8Array='i1', Int32Array='<i4')

def pack(f):
    b = gzip.decompress(open(os.path.join(SRC, f), 'rb').read()); assert b[:4] == b'MHP1'; n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n])
    return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], 8 + n + a['offset']) for a in h['arrays']}
def polys(sizes, verts):
    o, r = 0, []
    for s in sizes.tolist(): r.append(verts[o:o + s].tolist()); o += s
    return r

BM, BR = pack('base.pack'); BASE = BR['positions'].reshape(-1, 3).astype(np.float64); BFACE = BR['faceVerts'].reshape(-1, 4); BFUV = BR['faceUVs'].reshape(-1, 4); BUV = BR['uvs'].reshape(-1, 2)
TM, TR = pack('targets.pack'); TG = TM['targets']
def target(name):
    o, n, s = TG[name]; q = slice(o, o + n); g = lambda a: np.cumsum((TR[a + 'lo'][q].astype(np.int32) | TR[a + 'hi'][q].astype(np.int32) << 8).astype(np.uint16).astype(np.int16).astype(np.int64))
    return np.cumsum(TR['idx'][q].astype(np.int64)), np.stack([g('x'), g('y'), g('z')], 1) * s
def shape(ws):
    v = BASE.copy()
    for k, w in ws.items():
        i, d = target(k); np.add.at(v, i, d * w)
    return v

# ---- the skeleton: MakeHuman's 163 bones folded into 23 ----
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'clavL', 'armL', 'foreL', 'handL', 'fingL', 'clavR', 'armR', 'foreR', 'handR', 'fingR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'prop']
BI = {b: i for i, b in enumerate(BONES)}
HEADS = {'hips': 'spine05____head', 'spine': 'spine04____head', 'chest': 'spine02____head', 'neck': 'neck01____head', 'head': 'head____head', 'jaw': 'jaw____head'}
for s in 'LR': HEADS.update({'clav' + s: f'clavicle.{s}____head', 'arm' + s: f'upperarm01.{s}____head', 'fore' + s: f'lowerarm01.{s}____head', 'hand' + s: f'wrist.{s}____head', 'fing' + s: f'finger3-1.{s}____head', 'thigh' + s: f'upperleg01.{s}____head', 'shin' + s: f'lowerleg01.{s}____head', 'foot' + s: f'foot.{s}____head'})
def fold(n):
    s = n[-1] if n[-2:-1] == '.' else ''
    if n.startswith('finger'): return ('fing' if not n.startswith('finger1') else 'hand') + s
    if n.startswith(('metacarpal', 'wrist')): return 'hand' + s
    if n.startswith('lowerarm'): return 'fore' + s
    if n.startswith('upperarm'): return 'arm' + s
    if n.startswith('shoulder'): return 'clav' + s
    if n.startswith('clavicle'): return 'clav' + s
    if n.startswith('upperleg'): return 'thigh' + s
    if n.startswith('lowerleg'): return 'shin' + s
    if n.startswith(('toe', 'foot')): return 'foot' + s
    if n.startswith('pelvis') or n in ('root', 'spine05'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01') or n.startswith('breast'): return 'chest'
    if n.startswith('neck'): return 'neck'
    if n in ('jaw', 'special04') or n.startswith(('tongue', 'oris04', 'oris03', 'oris06', 'oris07')): return 'jaw' if n in ('jaw',) else 'head'
    return 'head'
FOLD = [BI[fold(b['name'])] for b in BM['bones']]
JAWISH = {i for i, b in enumerate(BM['bones']) if b['name'] == 'jaw'}
def children_of(name):
    out = {name}; ch = True
    while ch:
        ch = False
        for b in BM['bones']:
            if b['parent'] in out and b['name'] not in out: out.add(b['name']); ch = True
    return out
for i, b in enumerate(BM['bones']):
    if b['name'] in children_of('jaw'): FOLD[i] = BI['jaw']
NB = len(BM['positions']) if 'positions' in BM else len(BASE); BW = np.zeros((NB, len(BONES))); off = BR['wOff']
for v in range(NB):
    for k in range(off[v], off[v + 1]): BW[v, FOLD[BR['wBone'][k]]] += BR['wVal'][k]
s = BW.sum(1, keepdims=True); BW = np.where(s > 0, BW / np.maximum(s, 1e-9), 0)

# ---- two bodies, each with a heavier morph and a second face ----
def mac(g, age, w): return {f'macrodetails/african-{g}-{age}': 1, f'macrodetails/universal-{g}-{age}-averagemuscle-{w}weight': 1, f'macrodetails/proportions/{g}-{age}-averagemuscle-{w}weight-idealproportions': .6}
FACE = {'male': {'head/head-square': .35, 'chin/chin-width-incr': .4, 'chin/chin-prominent-incr': .3, 'nose/nose-width1-incr': .3, 'nose/nose-scale-horiz-incr': .25, 'mouth/mouth-scale-horiz-incr': .3, 'cheek/l-cheek-bones-incr': .4, 'cheek/r-cheek-bones-incr': .4, 'head/head-scale-horiz-incr': .3},
        'female': {'head/head-round': .5, 'cheek/l-cheek-volume-incr': .5, 'cheek/r-cheek-volume-incr': .5, 'mouth/mouth-scale-horiz-incr': .3, 'nose/nose-scale-horiz-incr': .3, 'eyes/l-eye-scale-incr': .35, 'eyes/r-eye-scale-incr': .35, 'chin/chin-width-incr': .3}}
BODY = {}
for g in ('male', 'female'):
    a = shape(mac(g, 'young', 'average'))
    base = mac(g, 'young', 'average'); big = {k: v * .3 for k, v in base.items()}
    for k, v in mac(g, 'young', 'max').items(): big[k] = big.get(k, 0) + v * .7
    h = shape(big); f = shape({**base, **{k: v for k, v in FACE[g].items() if k in TG}})
    for k in FACE[g]:
        if k not in TG: print('no target', k)
    BODY[g] = (a, h, f)
M = .1  # decimetres to metres

def fit(m, r, V):
    R = r['refs'].reshape(-1, 3); W = r['weights'].reshape(-1, 3); O = r['offsets'].reshape(-1, 3); sc = np.array([abs(V[a, k] - V[b, k]) / d for k, (a, b, d) in enumerate(m['scale'])])
    return (V[R] * W[..., None]).sum(1) + O * sc
def proxw(r):
    R = r['refs'].reshape(-1, 3); W = np.clip(r['weights'].reshape(-1, 3), 0, None); q = (BW[R] * W[..., None]).sum(1); return q / np.maximum(q.sum(1, keepdims=True), 1e-9)

# parts: 0 skin, 1 top, 2 trousers or skirt, 3 shoe, 4 hair, 5 eye, 6 loose garment, 7 second cloth, 8 shirt under a suit, 9 hat
class Mesh:
    def __init__(s): s.P = [[], [], []]; s.W = []; s.F = []; s.n = 0
    def add(s, P3, W, faces, uv, part, cloth=None):
        """faces: list of (vertex ids, uv ids or None, part)"""
        o = s.n
        for k in range(3): s.P[k].append(P3[k])
        s.W.append(W); s.n += len(W)
        for q, u in faces: s.F.append(([i + o for i in q], [tuple(uv[j]) for j in u] if u is not None else [(0, 0)] * len(q), part if not callable(part) else part(q, u)))
        return o

def comps(n, fs):
    p = list(range(n))
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in fs:
        for b in q[1:]: p[f(q[0])] = f(b)
    return [f(i) for i in range(n)]

def ang(x, z): return np.arctan2(x, z)
def radial(P, faces, cy, ys, seg, cx=0, cz=0):
    """Outer radius of a surface about a vertical axis, for each height and angle."""
    Q = np.array([q[:3] for q in faces] + [[q[0], q[2], q[3]] for q in faces if len(q) > 3]); A, B, C = P[Q[:, 0]], P[Q[:, 1]], P[Q[:, 2]]; R = np.zeros((len(ys), seg))
    for i, y in enumerate(ys):
        m = (np.minimum(np.minimum(A[:, 1], B[:, 1]), C[:, 1]) <= y) & (np.maximum(np.maximum(A[:, 1], B[:, 1]), C[:, 1]) >= y); a, b, c = A[m], B[m], C[m]; pts = []
        for u, v in ((a, b), (b, c), (c, a)):
            d = v[:, 1] - u[:, 1]; k = np.abs(d) > 1e-9; t = np.full(len(d), -1.); t[k] = (y - u[k, 1]) / d[k]; k = (t >= 0) & (t <= 1); pts.append(u[k] + (v[k] - u[k]) * t[k, None])
        pts = np.concatenate(pts) if pts else np.zeros((0, 3)); th = ang(pts[:, 0] - cx, pts[:, 2] - cz); rr = np.hypot(pts[:, 0] - cx, pts[:, 2] - cz)
        for j in range(seg):
            t = j / seg * 2 * math.pi - math.pi; d = np.abs((th - t + math.pi) % (2 * math.pi) - math.pi); k = d < math.pi / seg * 1.3; R[i, j] = rr[k].max() if k.any() else 0
        z = R[i] == 0
        if z.any() and not z.all(): xs = np.arange(seg); R[i, z] = np.interp(xs[z], xs[~z], R[i, ~z], period=seg)
    return R
def smooth(R, n=1, ax=1):
    for _ in range(n): R = (np.roll(R, 1, ax) + np.roll(R, -1, ax) + 2 * R) / 4 if ax == 1 else np.concatenate([R[:1], (R[:-2] + R[2:] + 2 * R[1:-1]) / 4, R[-1:]])
    return R
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def legw(y, x, yhip, yknee, loose=.62):
    """Weights of a skirt or robe below the hips: the hips, with the nearer thigh taking over."""
    w = np.zeros(len(BONES)); t = float(sst(yhip + .02, yhip - .28, y)) * loose; k = float(sst(-.10, .10, x)); low = float(sst(yknee, yknee - .4, y)) * .35
    w[BI['hips']] = 1 - t; w[BI['thighL']] += t * k * (1 - low); w[BI['thighR']] += t * (1 - k) * (1 - low); w[BI['shinL']] += t * k * low; w[BI['shinR']] += t * (1 - k) * low; return w

def tube(R3, ys, cx, cz, seg, wf, fold=None):
    """Grid of rings; returns positions for the three shapes, weights and quads, with the seam column doubled."""
    P3 = []
    for R in R3:
        P = []
        for i, y in enumerate(ys):
            for j in range(seg + 1): t = j / seg * 2 * math.pi - math.pi; r = R[i, j % seg]; P.append((cx + math.sin(t) * r, y, cz + math.cos(t) * r))
        P3.append(np.array(P))
    W = np.array([wf(p[1], p[0]) for p in P3[0]]); F = [((i * (seg + 1) + j, (i + 1) * (seg + 1) + j, (i + 1) * (seg + 1) + j + 1, i * (seg + 1) + j + 1), None) for i in range(len(ys) - 1) for j in range(seg)]
    return P3, W, F

EYE = pack('proxies/eyes_low-poly.pack')
def person(g, outfit, shoes, cut=None, inflate=None, drop=None, bare=None, garment=None, split=None):
    A3 = [b * M for b in BODY[g]]; hide = np.zeros(NB, bool); me = Mesh(); J = {b: A3[0][BM['joints'][HEADS[b]]].mean(0) if b in HEADS else np.zeros(3) for b in BONES}; info = {}
    om, r = pack(f'proxies/outfit_{outfit}.pack'); P3 = [fit(om, r, b) * M for b in BODY[g]]; W = proxw(r); F = polys(r['faceSizes'], r['faceVerts']); U = polys(r['faceSizes'], r['faceUVs']); uv = r['uvs'].reshape(-1, 2); c = comps(om['vertexCount'], F)
    lo, hi, cnt = {}, {}, {}
    for i, k in enumerate(c): y = P3[0][i, 1]; lo[k] = min(lo.get(k, 9), y); hi[k] = max(hi.get(k, -9), y)
    hip = J['hips'][1]; bottom = {k for k in lo if lo[k] < hip - .2}; deleted = np.zeros(NB, bool); deleted[r['deleteVerts'][r['deleteVerts'] < NB]] = True
    part = lambda q, u: 2 if c[q[0]] in bottom else 1
    if split: part = split(P3, c, bottom, uv, F)
    keep = [i for i, q in enumerate(F) if not (cut and cut(P3[0][q].mean(0), W[q].mean(0), part(q, U[i]))) and not (drop and part(q, U[i]) in drop)]
    if cut or drop:  # the skin that the removed cloth covered has to come back
        K = P3[0][np.unique(np.concatenate([F[i] for i in keep]))]; idx = np.where(deleted)[0]; idx = idx[idx < 13380]
        for s in range(0, len(idx), 400):
            q = idx[s:s + 400]; d = np.sqrt(((A3[0][q][:, None] - K[None]) ** 2).sum(-1)).min(1); deleted[q[d > .035]] = False
    hide |= deleted
    if inflate:
        N = normals(P3[0], [F[i] for i in keep]); P3 = [p + N * inflate(P3[0], W)[:, None] for p in P3]
    me.add(P3, W, [(F[i], U[i]) for i in keep], uv, part); info['full'] = (P3[0], [q for q, u in zip(F, U) if part(q, u) != 2 and W[q][:, armb].sum(1).max() < .5], P3); info['top'] = (P3[0], [F[i] for i in keep if part(F[i], U[i]) != 2], P3)
    if shoes:
        sm, r2 = pack(f'proxies/shoes_{shoes}.pack'); S3 = [fit(sm, r2, b) * M for b in BODY[g]]; SF = polys(r2['faceSizes'], r2['faceVerts']); SU = polys(r2['faceSizes'], r2['faceUVs']); sc = comps(sm['vertexCount'], SF); sh = {}
        for i, k in enumerate(sc): sh[k] = max(sh.get(k, -9), S3[0][i, 1])
        ank = J['footL'][1]; quad = {'shoes01': (0, 0), 'shoes05': (.5, 0), 'shoes06': (0, .5), 'shoes03': (.5, .5)}[shoes]; suv = r2['uvs'].reshape(-1, 2) * .5 + np.array(quad)
        me.add(S3, proxw(r2), [(q, u) for q, u in zip(SF, SU) if sh[sc[q[0]]] < ank + .06], suv, 3); d = r2['deleteVerts']; d = d[d < NB]; topy = max(S3[0][i, 1] for i, k in enumerate(sc) if sh[k] < ank + .06); hide[d[A3[0][d, 1] < topy - .012]] = True; info['sole'] = min(p[:, 1].min() for p in S3[:1])
    if bare: bare(me, A3, J, hide)
    if garment: garment(me, A3, J, hide, info)
    vis = [i for i in range(len(BFACE)) if not hide[BFACE[i]].all()]; inner = (A3[0][BFACE].mean(1)); hd = J['head']
    used = np.unique(BFACE[vis]); mp = -np.ones(NB, int); mp[used] = np.arange(len(used)); hw = BW[:, [BI['head'], BI['neck'], BI['jaw']]].sum(1)
    def suvmap(i, k):  # the head takes the left half of the skin picture, the rest is squeezed into the right half
        u, v = BUV[BFUV[i, k]]; return u, v
    HF = {i: hw[BFACE[i]].mean() > .5 for i in vis}; uvl, uvi = [], {}; faces = []
    for i in vis:
        qs = []
        for k in range(4):
            key = (int(BFUV[i, k]), bool(HF[i]))
            if key not in uvi: u, v = BUV[key[0]]; uvi[key] = len(uvl); uvl.append((min(max((u - .63) / .37, 0), 1) * .53, min(max(((1 - v) - .17) / .69, 0), 1)) if key[1] else (.535 + u / .78 * .465, 1 - v))
            qs.append(uvi[key])
        faces.append(([int(mp[x]) for x in BFACE[i]], qs))
    me.add([a[used] for a in A3], BW[used], faces, uvl, 0); info['skinv'] = me.n
    em, er = EYE; E3 = [fit(em, er, b) * M for b in BODY[g]]; EF = polys(er['faceSizes'], er['faceVerts']); eu = np.zeros((len(E3[0]), 2))
    for s in (0, 1):
        k = (E3[0][:, 0] > 0) == bool(s); cc = (E3[0][k].min(0) + E3[0][k].max(0)) / 2; rr = (E3[0][k, 0].max() - E3[0][k, 0].min()) / 2; d = (E3[0][k] - cc) / rr; eu[k] = np.where(d[:, 2:3] > -.2, d[:, :2] * .5 + .5, 0)
    ew = np.zeros((len(eu), len(BONES))); ew[:, BI['head']] = 1; me.add(E3, ew, [(q, q) for q in EF], eu, 5); info['J'] = J; info['A'] = A3
    return me, info

def normals(P, F):
    N = np.zeros_like(P)
    for q in F:
        a = np.cross(P[q[2]] - P[q[0]], P[q[-1]] - P[q[1]]) if len(q) > 3 else np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]])
        for i in q: N[i] += a
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

# ---- garments built here ----
CLO = .008
def lower_body(info, A3, me): return None
def skirt(y0f, y1f, flare, folds, rings, seg, ease=.012, part=6, loose=.62, tight=0, top=False, chest=False):
    """A skirt or robe hung on the dressed body. y0f and y1f take the joints and give the top and the hem."""
    def build(me, A3, J, hide, info):
        y0, y1 = y0f(J), y1f(J); ys = y0 + (y1 - y0) * np.linspace(0, 1, rings + 1); hip = J['hips'][1]; cz = float(J['hips'][2]) + .0; R3 = []
        for k in range(3):
            fb = [q.tolist() for q in BFACE if A3[k][q, 1].min() < y0 + .05 and A3[k][q, 1].max() > y1 - .05 and BW[q][:, [BI[b] for b in BONES if b[:3] in ('arm', 'for', 'han', 'fin', 'cla')]].sum(1).max() < .25]; R = radial(A3[k], fb, 0, ys, seg, 0, cz)
            if chest: T3 = info['full'][2][k]; ft = [q for q in info['full'][1] if W_ok(info, q)]; Rt = radial(T3, ft, 0, ys, seg, 0, cz); R = np.maximum(R, Rt); T0 = Rt.copy()
            R = smooth(R, 2); keep = R.copy(); m = R[0].copy()
            for i in range(1, len(ys)):  # cloth falls straight from the widest point above it
                m = np.maximum(m * (1 - tight / rings), R[i]); R[i] = m
            R = smooth(smooth(R, 1), 2, 0); t = np.linspace(0, 1, rings + 1)[:, None]; th = np.arange(seg) / seg * 2 * math.pi - math.pi; hipT = (y0 - hip) / (y0 - y1); tt = np.clip((t - hipT * .55) / (1 - hipT * .55), 0, 1)
            el = np.linspace(0, 1, rings + 1)[:, None]; mean = R.mean(1, keepdims=True); R = R * (1 - .45 * tt) + mean * .45 * tt; R = np.where(t < .12, R * (t / .12) + T0 * (1 - t / .12), R) if chest else R; R = R + (ease * (.4 + .6 * np.clip(t * 6, 0, 1)) if not chest else .001 + ease * np.clip(t * 4, 0, 1)) + flare * tt ** 1.15
            if folds: a, n = folds; R = R + a * tt ** 1.3 * (np.sin(th * n + 1.1 * np.sin(th * 2 + 1)) + .45 * np.sin(th * (n + 4) + 2)) * .5
            R3.append(R)
        wf0 = lambda y, x: legw(y, x, hip - .02, J['shinL'][1], loose)
        def wf(y, x):
            w = wf0(y, x); up = float(sst(hip + .02, hip + .16, y)); up2 = float(sst(J['chest'][1] - .06, J['chest'][1] + .1, y)); q = np.zeros(len(BONES)); q[BI['spine']] = up * (1 - up2); q[BI['chest']] = up2; return w * (1 - max(up, up2)) + q
        leg = BW[:, [BI[b] for b in ('hips', 'thighL', 'thighR', 'shinL', 'shinR', 'spine')]].sum(1) > .6; hide[leg & (A3[0][:, 1] < y0 - .03) & (A3[0][:, 1] > y1 + .13)] = True
        P3, W, F = tube(R3, ys, 0, cz, seg, wf); me.add(P3, W, F, [], part); info['cage'] = dict(P=P3, ys=ys, seg=seg, cz=cz, W=W, part=part)
    return build
def W_ok(info, q): P = info['top'][0][q]; return abs(P[:, 0]).max() < .24
def sandals(me, A3, J, hide):
    for s in (1, -1):
        idx = [i for i in range(13380) if BW[i, BI['footL' if s > 0 else 'footR']] > .5 and A3[0][i, 1] < J['footL'][1] - .035]; P = A3[0][idx]; y = P[:, 1].min(); low = P[P[:, 1] < y + .02]; pts = low[:, [0, 2]]; c = pts.mean(0); n = 22; rim = []
        for j in range(n): t = j / n * 2 * math.pi; d = np.array([math.sin(t), math.cos(t)]); rim.append((pts @ d).max())
        rim = np.array(rim); out = []
        for j in range(n):  # outline from the support function of the foot
            t = j / n * 2 * math.pi; d = np.array([math.sin(t), math.cos(t)]); e = np.array([math.cos(t), -math.sin(t)]); dh = (rim[(j + 1) % n] - rim[j - 1]) / (4 * math.pi / n); out.append(d * (rim[j] + .004) + e * dh)
        out = np.array(out); V = [(p[0], y + .001, p[1]) for p in out] + [(p[0], y - .016, p[1]) for p in out] + [(out[:, 0].mean(), y + .001, out[:, 1].mean()), (out[:, 0].mean(), y - .016, out[:, 1].mean())]; V = np.array(V)
        F = [((j, n + j, n + (j + 1) % n, (j + 1) % n), None) for j in range(n)] + [((2 * n, j, (j + 1) % n), None) for j in range(n)] + [((2 * n + 1, n + (j + 1) % n, n + j), None) for j in range(n)]
        w = np.zeros((len(V), len(BONES))); w[:, BI['footL' if s > 0 else 'footR']] = 1; me.add([V, V, V], w, F, [], 9)
        z0, z1 = P[:, 2].min(), P[:, 2].max(); band = lambda z: abs((z - z0) / (z1 - z0) - .62) < .085; fs = [q.tolist() for q in BFACE if (BW[q][:, BI['footL' if s > 0 else 'footR']] > .5).all() and band(A3[0][q, 2].mean()) and A3[0][q, 1].min() > y + .004]; u = sorted({i for q in fs for i in q}); mp = {v: i for i, v in enumerate(u)}; N = normals(A3[0], fs)
        if u: me.add([a[u] + N[u] * .004 for a in A3], BW[u], [([mp[i] for i in q], None) for q in fs], [], 9)

def suit_split(img):
    im = np.asarray(Image.open(os.path.join(SRC, 'textures', img)).convert('RGB')).astype(float).mean(2)
    def mk(P3, c, bottom, uv, F):
        def part(q, u):
            if c[q[0]] in bottom: return 2
            x, y = np.mean([uv[j] for j in u], 0); v = im[min(int((1 - y) * im.shape[0]), im.shape[0] - 1), min(int(x * im.shape[1]), im.shape[1] - 1)]; return 8 if v > 120 else (7 if .36 < x < .5 and 1 - y < .13 else 1)
        return part
    return mk
armb = [BI[b] for b in ('armL', 'armR', 'foreL', 'foreR', 'handL', 'handR')]
def short_sleeve(k):
    def cut(p, w, part): return part == 1 and w[[BI['foreL'], BI['foreR'], BI['handL'], BI['handR']]].sum() > k
    return cut
def robe_inflate(P, W): a = W[:, armb].sum(1); f = W[:, [BI['foreL'], BI['foreR'], BI['handL'], BI['handR']]].sum(1); y = P[:, 1]; return .012 + .005 * a + .016 * f
def cut_below(yf):
    def c(p, w, part): return part == 1 and w[armb].sum() < .3 and p[1] < yf
    return c

hipj = lambda J: J['hips'][1]
MODELS = [
    dict(id='m_tee', g='male', outfit='male_casualsuit06', shoes='shoes05', tex='m06', hem=.0),
    dict(id='m_shirt', g='male', outfit='male_casualsuit03', shoes='shoes01', tex='m03', hem=.0),
    dict(id='m_print', g='male', outfit='male_casualsuit03', shoes='shoes01', tex='m03', cut=short_sleeve(.55), hem=.0),
    dict(id='m_uniform', g='male', outfit='male_casualsuit01', shoes='shoes03', tex='m01'),
    dict(id='m_suit', g='male', outfit='male_elegantsuit01', shoes='shoes03', tex='msuit', split=suit_split('outfit_male_elegantsuit01.jpg'), hem=.0),
    dict(id='m_work', g='male', outfit='male_worksuit01', shoes='shoes01', tex='mwork'),
    dict(id='m_robe', g='male', outfit='male_casualsuit02', shoes='shoes03', tex='m02', inflate=robe_inflate, robe=1),
    dict(id='f_tee', g='female', outfit='female_casualsuit01', shoes='shoes06', tex='f01', hem=.0),
    dict(id='f_office', g='female', outfit='female_elegantsuit01', shoes='shoes03', tex='fel', hem=.0, skirtcage=1),
    dict(id='f_dress', g='female', outfit='female_casualsuit01', shoes=None, tex='f01', drop=(2,), bare=sandals, garment=skirt(lambda J: hipj(J) + .085, lambda J: J['shinL'][1] - .17, .13, (.05, 9), 22, 54), tuck=1),
    dict(id='f_wrap', g='female', outfit='female_casualsuit01', shoes=None, tex='f01', drop=(2,), bare=sandals, garment=skirt(lambda J: hipj(J) + .085, lambda J: J['footL'][1] + .06, .055, (.022, 5), 24, 48, tight=.2), tuck=1),
    dict(id='f_long', g='female', outfit='male_casualsuit02', shoes=None, tex='m02', drop=(2,), bare=sandals, inflate=robe_inflate, robe=2),
    dict(id='f_trouser', g='female', outfit='male_casualsuit03', shoes='shoes03', tex='m03', hem=.0),
]

def finish(me, info, spec):
    """Splits corners by uv, works out normals, cloth coordinates and cage weights, and packs the vertices."""
    P3 = [np.concatenate(p) for p in me.P]; W = np.concatenate(me.W); J = info['J']; y0 = info.get('sole', P3[0][:, 1].min())
    if spec['shoes'] is None: y0 = P3[0][:, 1].min()
    F = me.F; Ns = {}
    parts = np.array([f[2] for f in F]); N = np.zeros_like(P3[0])
    for grp in (0, 1): N += 0
    N = normals(P3[0], [f[0] for f in F])
    if 'cage' in info:  # the doubled seam column shares its normals
        P = np.round(P3[0], 5); d = {}
        for f in F:
            if f[2] == 6:
                for i in f[0]: d.setdefault(tuple(P[i]), set()).add(i)
        for s in d.values():
            if len(s) > 1: s = list(s); n = N[s].sum(0); N[s] = n / np.linalg.norm(n)
    if spec.get('robe'):
        k6 = sorted({i for f in F if f[2] == 6 for i in f[0]}); k1 = np.array(sorted({i for f in F if f[2] == 1 for i in f[0]})); ytop = P3[0][k6, 1].max()
        for i in k6:
            h = float(sst(ytop - .12, ytop - .02, P3[0][i, 1]))
            if h > 0: d = ((P3[0][k1] - P3[0][i]) ** 2).sum(1); q = k1[np.argsort(d)[:3]]; n = N[i] * (1 - h) + N[q].mean(0) * h; N[i] = n / np.linalg.norm(n)
    arm = {}
    for s in 'LR':
        a, b, c = J['arm' + s], J['fore' + s], J['hand' + s]; arm[s] = (a, (c - a) / np.linalg.norm(c - a))
    aw = W[:, armb].sum(1); cz = J['hips'][2]; R0 = .19; per = 2 * math.pi * R0; ct = np.zeros((len(W), 2)); th = ang(P3[0][:, 0], P3[0][:, 2] - cz); ct[:, 0] = th * R0; ct[:, 1] = P3[0][:, 1]; ca = np.zeros((len(W), 2))
    for i in np.where(aw > .02)[0]:
        s = 'L' if P3[0][i, 0] > 0 else 'R'; o, d = arm[s]; q = P3[0][i] - o; t = q @ d; e = q - d * t; up = np.array([0, 1, 0]) - d * d[1]; up /= np.linalg.norm(up); si = np.cross(d, up); ca[i] = (math.atan2(e @ si, e @ up) * .06, 1.3 - t)
    # corners: a vertex is doubled where the picture, the garment or the direction of the weave changes
    key, V, tri, C = {}, [], [], []; perA = 2 * math.pi * .06
    for q, u, p in F:
        sleeve = p in (1, 6, 7, 8) and aw[q].mean() > .5; cl = ca if sleeve else ct; us = [cl[i, 0] for i in q]; pe = perA if sleeve else per; wrap = p in (1, 2, 7, 8) and max(us) - min(us) > pe * .5; ids = []
        for i, t, c in zip(q, u, us):
            w = bool(wrap and c < 0); k = (i, round(t[0], 5), round(t[1], 5), p, w, bool(sleeve))
            if k not in key: key[k] = len(V); V.append(k); C.append((cl[i, 0] + (pe if w else 0), cl[i, 1]))
            ids.append(key[k])
        tri += [(ids[0], ids[1], ids[2])] + ([(ids[0], ids[2], ids[3])] if len(ids) > 3 else [])
    I = np.array([v[0] for v in V]); part = np.array([v[3] for v in V]); uv = np.array([(v[1], v[2]) for v in V]); C = np.array(C)
    if 'cage' in info:  # the seam column of a loose garment closes the turn
        g = info['cage']; o = None; seg = g['seg']; base = [i for i in range(len(P3[0]))]
        cnt = 0; off = 0
        for blk in me.W:
            if blk is g['W']: break
            off += len(blk)
        j = (I - off) % (seg + 1); k = part == 6; k &= (I >= off) & (I < off + len(g['W'])); C[k, 0] = (j[k] / seg * 2 * math.pi - math.pi) * (.25 if spec['id'] in ('f_dress', 'f_wrap') else R0)
    P = [p[I] for p in P3]; Nn = N[I]; W = W[I]; o4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o4, 1); w4 = w4 / w4.sum(1, keepdims=True); q = np.round(w4 * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    # beard: chin, jaw and upper lip
    hd, jw = J['head'], J['jaw']; E = info['A'][0]; face = P[0]; chin = E[:13380][BW[:13380, BI['jaw']] > .5]; cy, fz = chin[:, 1].min(), chin[:, 2].max(); eyey = P[0][part == 5][:, 1].mean(); mouth = cy + (eyey - cy) * .36; ear = (P[0][part == 5][:, 2].mean() - .062)
    be = sst(mouth + .036, mouth + .006, face[:, 1]) * sst(ear - .012, ear + .012, face[:, 2]) * sst(cy - .035, cy - .008, face[:, 1]) * (part == 0) * (W[:, [BI['head'], BI['jaw'], BI['neck']]].sum(1) > .5); lip = np.exp(-(((face[:, 1] - mouth) / .0125) ** 2) - (face[:, 0] / .026) ** 2) * (face[:, 2] > fz - .045); be = be * (1 - np.clip(lip * 1.6, 0, 1))
    cw = np.zeros(len(I)); cage = None
    if 'cage' in info:
        g = info['cage']; cage = dict(y0=float(g['ys'][0]), y1=float(g['ys'][-1]), cz=float(g['cz'])); cw[part == 6] = 1; src = (P3[0], [f[0] for f in F if f[2] == 6]); cp = 6
    elif spec.get('skirtcage'):
        k = part == 2; cage = dict(y0=float(P[0][k, 1].max() - .02), y1=float(P[0][k, 1].min()), cz=float(cz)); cw[k] = 1; cp = 2
    elif 'hem' in spec:
        k = (part == 1) | (part == 7) | (part == 8); k &= aw[I] < .3; y1 = np.percentile(P[0][k, 1], .5); cage = dict(y0=float(J['spine'][1] + .11), y1=float(y1), cz=float(cz)); cw[k] = 1; cp = 1
    if cage:
        cage['part'] = cp; seg, rings = (24, 14) if cp in (2, 6) and cage['y0'] - cage['y1'] > .3 else (20, 7); ys = np.linspace(cage['y0'], cage['y1'] + (.002 if cp != 6 else 0), rings + 1); ff = [f[0] for f in F if f[2] == cp and aw[f[0]].max() < .4]; Rr = smooth(radial(P3[0], ff, 0, ys, seg, 0, cage['cz']), 0); Wn = []
        used = np.unique(np.concatenate(ff)); UP, UW = P3[0][used], np.concatenate(me.W)[used]; nodes = []
        for i, y in enumerate(ys):
            for j in range(seg): t = j / seg * 2 * math.pi - math.pi; p = np.array([math.sin(t) * Rr[i, j], y, cage['cz'] + math.cos(t) * Rr[i, j]]); d = ((UP - p) ** 2).sum(1); k = np.argsort(d)[:4]; w = 1 / (d[k] + 1e-6); w = (UW[k] * w[:, None]).sum(0) / w.sum(); nodes.append(p); Wn.append(w)
        Wn = np.array(Wn); o = np.argsort(-Wn, 1)[:, :4]; wq = np.take_along_axis(Wn, o, 1); wq /= wq.sum(1, keepdims=True); cage.update(seg=seg, rings=rings, P=[round(float(x), 4) for p in nodes for x in (p - np.array([0, y0, 0]))], B=o.flatten().tolist(), W=[round(float(x), 3) for x in wq.flatten()])
        cage['y0'] -= y0; cage['y1'] -= y0
    G = lambda a, s: np.clip(np.round(a / s * 32767), -32767, 32767).astype('<i2'); sh = np.array([0, y0, 0]); n = len(I)
    hv = (P[1] - P[0]) * 2.3; hv[:, 1] = np.where(P[0][:, 1] < J['footL'][1] + .02, 0, hv[:, 1]); fv = P[2] - P[0]
    if spec['id'] == 'm_tee' or spec['id'] == 'f_tee': print(spec['id'], 'heavy max', abs(hv).max(0), 'face max', abs(fv).max(0), 'height', P[0][:, 1].max() - y0)
    buf = dict(p=np.concatenate([G(P[0] - sh, 2.2), G(cw, 1)[:, None]], 1), n=np.concatenate([np.round(Nn * 127), part[:, None]], 1).astype('i1'), uv=np.round(np.clip(uv, 0, 1) * 65535).astype('<u2'), cl=G(C, 4), bi=o4.astype('u1'), bw=q.astype('u1'), mh=np.concatenate([G(hv, .3), G(be, 1)[:, None]], 1), mf=np.concatenate([G(fv, .3), G(np.zeros(n), 1)[:, None]], 1))
    JJ = {b: [round(float(x), 4) for x in J[b] - sh] for b in BONES if b != 'prop'}
    return dict(buf=buf, y0=y0, tri=np.array(tri, '<u4'), n=n, cage=cage, J=JJ, top=float(P[0][:, 1].max() - y0))

def write(name, d, meta):
    with open(os.path.join(OUT, name + '.bin'), 'wb') as f:
        for k in ('p', 'n', 'uv', 'cl', 'bi', 'bw', 'mh', 'mf'): f.write(d['buf'][k].tobytes() if k in d['buf'] else b'')
        f.write(d['tri'].tobytes())
    meta.append(dict(id=name, n=d['n'], t=len(d['tri']), **{k: d[k] for k in ('cage', 'J') if d.get(k)}, **d.get('x', {})))

# ---- hair, headwear and things people carry: small meshes that follow the head or the hand ----
def headmap(info, na=72, ne=48):
    """Radius of the bare head for each direction around a point between the ears."""
    A = info['A'][0]; J = info['J']; eye = fit(EYE[0], EYE[1], BODY[info['g']][0]) * M; C = np.array([0, eye[:, 1].mean() + .028, eye[:, 2].mean() - .078]); fs = [q for q in BFACE if BW[q][:, [BI['head'], BI['neck'], BI['jaw']]].sum(1).min() > .5]
    Q = np.array([q[:3] for q in fs] + [[q[0], q[2], q[3]] for q in fs]); a, b, c = A[Q[:, 0]] - C, A[Q[:, 1]] - C, A[Q[:, 2]] - C; n = np.cross(b - a, c - a); nn = (n * n).sum(1); R = np.zeros((ne + 1, na)); az = np.arange(na) / na * 2 * math.pi - math.pi; el = math.pi / 2 - np.arange(ne + 1) / ne * math.pi * .93
    for i, e in enumerate(el):
        d = np.stack([np.sin(az) * math.cos(e), np.full(na, math.sin(e)), np.cos(az) * math.cos(e)], 1); dn = d @ n.T; t = (a * n).sum(1) / np.where(np.abs(dn) < 1e-12, 1e-12, dn)
        for j in range(na):
            p = d[j] * t[j][:, None]; s1 = (np.cross(b - a, p - a) * n).sum(1); s2 = (np.cross(c - b, p - b) * n).sum(1); s3 = (np.cross(a - c, p - c) * n).sum(1); tol = -1e-4 * nn; k = (s1 >= tol) & (s2 >= tol) & (s3 >= tol) & (t[j] > .02) & (t[j] < .3) & (nn > 1e-14); R[i, j] = t[j][k].max() if k.any() else .1
    return dict(C=C, R=R, az=az, el=el, na=na, ne=ne)
def rad(H, az, el):
    x = (az + math.pi) / (2 * math.pi) * H['na']; y = (math.pi / 2 - el) / (math.pi * .93) * H['ne']; y = min(max(y, 0), H['ne'] - 1e-6); i, j = int(y), int(math.floor(x)); fy, fx = y - i, x - j; g = lambda a, b: H['R'][a, b % H['na']]
    return (g(i, j) * (1 - fx) + g(i, j + 1) * fx) * (1 - fy) + (g(i + 1, j) * (1 - fx) + g(i + 1, j + 1) * fx) * fy
class Bits:
    def __init__(s): s.P, s.F, s.W, s.U = [], [], [], []
    def v(s, p, w='head', u=(0, 0)): s.P.append(p); s.W.append(w); s.U.append(u); return len(s.P) - 1
    def grid(s, f, n, m, part, close=True, w='head', wf=None):
        """f(i, j) gives the point of row i (0..n) and column j (0..m)"""
        ids = [[s.v(p, wf(p) if wf else w, u) for p, u in (f(i, j) for j in range(m + 1))] for i in range(n + 1)]
        for i in range(n):
            for j in range(m): s.F.append(((ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]), part))
        return ids
    def tube(s, pts, r, part, sides=6, w='head', wf=None):
        pts = [np.array(p, float) for p in pts]; n = len(pts) - 1; rr = r if callable(r) else (lambda t: r); fr = []
        for i, p in enumerate(pts): d = pts[min(i + 1, n)] - pts[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9; a = np.cross(d, [0, 0, 1] if abs(d[2]) < .8 else [1, 0, 0]); a /= np.linalg.norm(a); fr.append((p, a, np.cross(d, a)))
        s.grid(lambda i, j: ((lambda q, t: (q[0] + (q[1] * math.cos(t) + q[2] * math.sin(t)) * rr(i / n), (j / sides * .06, i / n)))(fr[i], j / sides * 2 * math.pi)), n, sides, part, w=w, wf=wf)
def shell(H, B, rim, off, part, rows=14, cols=48, wf=None):
    """A cap of hair or cloth: rows run from the crown to the rim, whose height is given for each direction."""
    def f(i, j):
        az = j / cols * 2 * math.pi - math.pi; t = i / rows; e = math.pi / 2 + (rim(az) - math.pi / 2) * t; r = rad(H, az, e) + off(az, e, t); return H['C'] + np.array([math.sin(az) * math.cos(e), math.sin(e), math.cos(az) * math.cos(e)]) * r, (az * .1, t * .22)
    B.grid(f, rows, cols, part, wf=wf)
def sph(H, B, c, r, part, sx=1, sy=1, sz=1, rg=None, n=10, m=18, w='head'):
    c = np.array(c); B.grid(lambda i, j: ((lambda e, a: (c + np.array([math.sin(a) * math.cos(e) * sx, math.sin(e) * sy, math.cos(a) * math.cos(e) * sz]) * (r + (rg(a, e) if rg else 0)), (a * r, e * r)))(math.pi / 2 - i / n * math.pi, j / m * 2 * math.pi)), n, m, part, w=w)
def hairline(front=.62, side=.12, back=-.62):
    def rim(az):
        a = abs(az); return front + (side - front) * float(sst(.55, 1.15, a)) if a < 1.5 else side + (back - side) * float(sst(1.55, 2.3, a))
    return rim
def hashf(*a): x = math.sin(sum(v * k for v, k in zip(a, (127.1, 311.7, 74.7)))) * 43758.5453; return x - math.floor(x)
def nz(x, y, z):  # smooth noise
    i, j, k = math.floor(x), math.floor(y), math.floor(z); f = [t * t * (3 - 2 * t) for t in (x - i, y - j, z - k)]; g = lambda a, b, c: hashf(i + a, j + b, k + c); l = lambda a, b, t: a + (b - a) * t
    return l(l(l(g(0, 0, 0), g(1, 0, 0), f[0]), l(g(0, 1, 0), g(1, 1, 0), f[0]), f[1]), l(l(g(0, 0, 1), g(1, 0, 1), f[0]), l(g(0, 1, 1), g(1, 1, 1), f[0]), f[1]), f[2])
def dirv(az, e): return np.array([math.sin(az) * math.cos(e), math.sin(e), math.cos(az) * math.cos(e)])

def styles(H, info):
    C = H['C']; J = info['J']; S = {}; rnd = np.random.RandomState(7)
    def new(k): S[k] = Bits(); return S[k]
    edge = lambda t: 1 - float(sst(.72, 1, t))
    b = new('fade'); shell(H, b, hairline(.66, .2, -.42), lambda a, e, t: -.002 + (.011 + .002 * nz(a * 9, e * 9, 1)) * edge(t) * float(sst(-.5, .5, e)), 4, 12, 44)
    b = new('short'); shell(H, b, hairline(.62, .1, -.6), lambda a, e, t: -.002 + (.022 + .006 * nz(a * 6, e * 8, 3)) * (1 - float(sst(.8, 1, t))), 4, 14, 48)
    def afro(a, e, t): r = rad(H, a, e); big = .148 - .016 * math.cos(a) * math.cos(e) + .010 * nz(a * 4, e * 5, 5) + .006 * nz(a * 11, e * 12, 8); return max(.010, big - r) * (1 - .92 * float(sst(.55, 1, t)) ** 1.6)
    b = new('afro'); shell(H, b, hairline(.60, -.05, -.72), afro, 4, 20, 56)
    ridge = lambda a, e, k: abs(math.sin(math.atan2(math.sin(a) * math.cos(e), math.sin(e) + .25) * k))
    b = new('bun'); shell(H, b, hairline(.64, .1, -.6), lambda a, e, t: -.002 + (.004 + .007 * ridge(a, e, 9)) * edge(t), 4, 18, 96); c = C + dirv(math.pi, .72) * (rad(H, math.pi, .72) + .03); sph(H, b, c, .045, 4, 1.05, .9, 1, lambda a, e: .006 * abs(math.sin(a * 5 + e * 7)), 12, 40)
    b = new('puff'); shell(H, b, hairline(.64, .1, -.6), lambda a, e, t: -.002 + .009 * edge(t), 4, 14, 44); c = C + dirv(math.pi, 1.0) * (rad(H, math.pi, 1.0) + .05); sph(H, b, c, .074, 4, 1.05, .95, 1, lambda a, e: .010 * nz(a * 5, e * 6, 2), 12, 28); b.tube([c + np.array([math.cos(t) * .034, -.052, math.sin(t) * .034 + .012]) for t in np.linspace(0, 2 * math.pi, 15)], .008, 7, 6)
    # box braids: a parted scalp and strands that fall over the shoulders
    b = new('braids'); shell(H, b, hairline(.64, .1, -.6), lambda a, e, t: -.002 + (.005 + .006 * ridge(a, e, 8) * abs(math.sin(e * 16))) * edge(t), 4, 18, 72); neck = J['neck']; ch = J['chest']
    hangw = lambda p: (lambda k, m: {'head': 1 - k, 'neck': k * (1 - m), 'chest': k * m})(float(sst(neck[1] + .09, neck[1] - .02, p[1])) * .9, float(sst(neck[1] + .02, neck[1] - .10, p[1])))
    for i in range(74):
        u = (i + .5) / 74; a = (i * 2.399963) % (2 * math.pi) - math.pi; e = .95 - 1.25 * u ** 1.2
        if abs(a) < 1.0: a = math.copysign(1.0 + .5 * abs(a), a if a else 1); e = max(e, .3)
        d0 = dirv(a, e); p = C + d0 * (rad(H, a, e) + .004); out = np.array([math.sin(a), 0, math.cos(a)]); L = .30 + .09 * hashf(i, 3); pts = [p, p + d0 * .012 + out * .004]; q = pts[-1].copy(); side = 1 if q[0] > 0 else -1
        for k in range(8):
            y = q[1] - L / 8; hh = math.hypot(q[0], (q[2] - C[2])); want = .098 + .012 * hashf(i, 5) if y > neck[1] + .03 else .098 + .05 * float(sst(neck[1] + .03, neck[1] - .1, y)); az2 = math.atan2(q[0], q[2] - C[2]); az2 = math.copysign(max(abs(az2), 1.25), az2); rr = hh + (max(want, hh * .97 if hh > want else want) - hh) * .5; q = np.array([math.sin(az2) * rr, y, C[2] + math.cos(az2) * rr * .95]); pts.append(q.copy())
        b.tube(pts, lambda t: .0052 * (1 - .35 * t), 4, 5, wf=hangw)
    b = new('locks'); shell(H, b, hairline(.66, .16, -.5), lambda a, e, t: -.002 + .010 * edge(t), 4, 12, 40)
    for i in range(64):
        u = (i + .5) / 64; a = (i * 2.399963) % (2 * math.pi) - math.pi; e = 1.45 - 1.55 * u ** .8; e = max(e, hairline(.66, .16, -.5)(a) + .08); d0 = dirv(a, e); p = C + d0 * rad(H, a, e); h = np.array([math.sin(a), 0, math.cos(a)]); L = .07 + .035 * hashf(i, 9); b.tube([p, p + d0 * .022, p + d0 * .03 + h * .018 - np.array([0, .012, 0]), p + d0 * .028 + h * .026 - np.array([0, L * .6, 0]), p + d0 * .02 + h * .026 - np.array([0, L, 0])], lambda t: .0082 * (1 - .4 * t), 4, 5)
    # headwrap: turns of cloth with folds, gathered to a knot at the front
    def wrapoff(a, e, t): f = (e * 9 + a * 1.3 + .5 * math.sin(a * 2)); return .013 + .055 * float(sst(.1, 1.2, e)) * (.75 + .25 * math.cos(a)) + .0075 * (1 - abs(math.sin(f))) ** 1.0 - .008 * float(sst(.9, 1, t))
    b = new('wrap'); shell(H, b, hairline(.50, .06, -.48), wrapoff, 7, 26, 56)
    c = C + dirv(0, .80) * (rad(H, 0, .80) + .030); up = dirv(0, .80 + math.pi / 2); fw = dirv(0, .80); sph(H, b, c, .030, 7, 1.15, .85, .8, lambda a, e: .004 * math.sin(a * 4 + e * 5), 9, 20)
    for g in (-1, 1):
        pts = [c + np.array([g * x, 0, 0]) + up * y + fw * z for x, y, z in ((.012, .004, .002), (.040, .016, .010), (.066, .022, .004), (.086, .016, -.014), (.098, .004, -.036))]
        b.grid(lambda i, j: ((lambda p, q, t, w: (p + up * math.cos(t) * w * (1 + .16 * math.sin(3 * t + i)) + fw * math.sin(t) * w * .42 * (1 + .25 * math.cos(5 * t)), (t * .03, i * .02)))(pts[i], None, j / 16 * 2 * math.pi, [.012, .026, .030, .022, .004][i])), 4, 16, 7)
    b = new('cap'); shell(H, b, hairline(.55, .28, -.12), lambda a, e, t: .010 + .012 * math.sin(max(0, e)) ** 2, 9, 12, 40); y0, r0 = math.sin(.5), 0
    b.grid(lambda i, j: ((lambda a, k: (C + np.array([math.sin(a) * (rad(H, a, .52) + .010 + k * .086 * max(0, math.cos(a * 1.35)) ** .7) * math.cos(.52), math.sin(.52) * (rad(H, a, .52) + .01) - k * .016 - .010 * (a ** 2) * k, math.cos(a) * (rad(H, a, .52) + .010 + k * .086 * max(0, math.cos(a * 1.35)) ** .7) * math.cos(.52)]), (a * .1, k * .06)))((j / 16 - .5) * 2.1, i / 3 if i < 3 else 1)), 3, 16, 9); sph(H, b, C + np.array([0, rad(H, 0, 1.57) + .022, 0]), .006, 9, 1, .7, 1, None, 4, 8)
    b = new('beret'); tilt = np.array([.03, 0, -.005])
    def ber(i, j):
        a = j / 40 * 2 * math.pi; t = i / 12; e = .60; r = rad(H, a if a < math.pi else a - 2 * math.pi, e) * math.cos(e) + .009; y = math.sin(e) * rad(H, 0, .7) + .004; R0 = r + .034 * math.sin(min(1, t * 1.6) * math.pi / 2); prof = [(r - .001, y - .016), (r + .001, y + .006), (r + .012, y + .010), (r + .030, y + .018), (r + .038, y + .028), (r + .034, y + .037), (r + .020, y + .044), (r * .86, y + .050), (r * .7, y + .053), (r * .5, y + .055), (r * .3, y + .056), (r * .12, y + .056), (0, y + .056)][i]; k = float(sst(1, 5, i)); return C + np.array([math.sin(a) * prof[0], prof[1], math.cos(a) * prof[0]]) + tilt * k + np.array([0, -.22 * math.sin(a) * prof[0] * k * .8, 0]), (a * .1, t * .1)
    b.grid(ber, 12, 40, 9)
    b = new('kufi')
    def kuf(i, j): a = j / 40 * 2 * math.pi - math.pi; r = rad(H, a, .5) * math.cos(.5) + .007; y = math.sin(.5) * rad(H, 0, .7); prof = [(r, y - .018), (r + .002, y), (r - .001, y + .03), (r - .006, y + .055), (r - .012, y + .066), (r * .7, y + .073), (r * .4, y + .075), (0, y + .076)][i]; return C + np.array([math.sin(a) * prof[0], prof[1] - .012 * math.cos(a + math.pi), math.cos(a) * prof[0]]), (a * .1, prof[1])
    b.grid(kuf, 7, 40, 9)
    b = new('helmet'); shell(H, b, lambda a: (.42 + (-.36 - .42) * float(sst(.75, 1.05, abs(a)))) if abs(a) < 1.6 else -.36 - .12 * float(sst(1.6, 2.4, abs(a))), lambda a, e, t: .030 - .006 * float(sst(.92, 1, t)), 10, 16, 56)
    b.grid(lambda i, j: ((lambda a, e: (C + dirv(a, e) * (rad(H, a * .5, .2) + .042), (a * .1, e * .1)))((j / 16 - .5) * 2.1, .5 - i / 4 * .46)), 4, 16, 11)
    b = new('sunhat'); y = math.sin(.5) * rad(H, 0, .7)
    def sun(i, j): a = j / 44 * 2 * math.pi - math.pi; r = rad(H, a, .5) * math.cos(.5) + .008; prof = [(r + .125, y - .040), (r + .09, y - .022), (r + .045, y - .008), (r + .004, y - .002), (r, y + .03), (r - .004, y + .062), (r - .016, y + .078), (r * .5, y + .084), (0, y + .082)][i]; return C + np.array([math.sin(a) * prof[0], prof[1] + (.010 * math.sin(a * 2 + 1) if i < 3 else 0), math.cos(a) * prof[0]]), (a * .12, i * .03)
    b.grid(sun, 8, 44, 9)
    # hijab: close round the face, then over the shoulders to the chest
    b = new('hijab'); A = info['A'][0]; bf = [q.tolist() for q in BFACE if BW[q][:, [BI[k] for k in BONES if k[:3] in ('for', 'han', 'fin')]].sum(1).max() < .2 and A[q, 1].min() > ch[1] - .25]; m = 60; yl = np.linspace(C[1] - .150, ch[1] + .02, 9); RB = smooth(radial(A, bf, 0, yl, m, 0, C[2] - .01), 3)
    for i in range(1, 9): RB[i] = np.maximum(RB[i], RB[i - 1] * .92)
    def hij(i, j):  # columns run from one edge of the face opening round the back to the other
        u = j / m; side = (u - .5) * 2; k = max(0, i - 15); t = min(i / 15, 1)
        if i <= 15:
            e = math.pi / 2 + (-1.0 - math.pi / 2) * t; ov = max(0., 1 - ((e + .20) / .66) ** 2); half = .82 * math.sqrt(ov); a = side * (math.pi - half) + math.pi; a = a - 2 * math.pi if a > math.pi else a
            r = rad(H, a, max(e, -.80)) + .011 + .006 * abs(math.sin(e * 6 + abs(side) * 5)) * (1 - ov) + .004 * float(sst(.9, 1, abs(side))) * ov; p = C + dirv(a, e) * r; return p, (a * .1, t * .25)
        f = k / 9; a = side * math.pi + math.pi; a = a - 2 * math.pi if a > math.pi else a; rr = RB[min(k - 1, 8), int(round((a + math.pi) / (2 * math.pi) * m)) % m] + .014 + .012 * abs(math.sin(a * 5 + k * .6)) * f; return np.array([math.sin(a) * rr, yl[min(k - 1, 8)], C[2] - .01 + math.cos(a) * rr]), (a * .15, .25 + f * .3)
    b.grid(hij, 24, m, 7, wf=lambda p: (lambda k, m: {'head': 1 - k, 'neck': k * (1 - m), 'chest': k * m})(float(sst(neck[1] + .10, neck[1] + .02, p[1])), float(sst(neck[1] + .05, neck[1] - .04, p[1]))))
    # carried on the head (bone "prop", whose origin is the top of the head) or in the hand
    prop = lambda b, prof, part, m=32, c=(0, 0, 0): b.grid(lambda i, j: ((lambda a: (np.array([math.sin(a) * prof[i][0] + c[0], prof[i][1] + c[1], math.cos(a) * prof[i][0] + c[2]]), (a * .1, i * .03)))(j / m * 2 * math.pi)), len(prof) - 1, m, part, w='prop')
    b = new('basin'); prop(b, [(0, .03), (.15, .032), (.20, .06), (.245, .15), (.262, .165), (.262, .172), (.24, .158), (.19, .07), (.14, .045), (0, .043)], 9); prop(b, [(.06, .0), (.085, .012), (.07, .03), (.03, .03)], 7, 18)
    for i in range(26): a = i * 2.4; r = .19 * math.sqrt((i % 19 + .5) / 19); sph(H, b, (math.sin(a) * r, .12 + .055 * (1 - r / .2) + (.05 if i > 18 else 0), math.cos(a) * r), .042, 12, 1, .9, 1, None, 5, 9, w='prop')
    b = new('bundle'); sph(H, b, (0, .15, 0), .19, 7, 1.15, .75, 1.05, lambda a, e: .016 * math.sin(a * 5 + e * 3) + .01 * math.sin(a * 9), 12, 30, w='prop'); sph(H, b, (0, .30, 0), .045, 7, 1, .8, 1, lambda a, e: .012 * math.sin(a * 5), 7, 18, w='prop'); prop(b, [(.06, .0), (.085, .012), (.07, .03), (.03, .03)], 7, 18)
    b = new('umbrella'); n = 8
    def umb(i, j): a = j / 32 * 2 * math.pi; t = i / 6; g = abs((j / 4) % 1 - .5) * 2; r = .56 * math.sin(t * 1.25) / math.sin(1.25) * (1 - .055 * (1 - g ** 2) * t); return np.array([math.sin(a) * r, .86 - .27 * t ** 2 + .02 * (1 - g ** 2) * t * .6, math.cos(a) * r]), (a * .2, t * .5)
    b.grid(umb, 6, 32, 10, w='prop'); b.tube([(0, -.10, 0), (0, .3, 0), (0, .92, 0)], .006, 13, 6, w='prop'); b.tube([(0, -.10, 0), (0, -.14, 0), (.02, -.165, 0), (.045, -.15, 0)], .011, 13, 6, w='prop')
    b = new('phone'); P = [(x * .036, y * .076, z * .0045) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    for q, pt in (((0, 2, 3, 1), 13), ((4, 5, 7, 6), 14), ((0, 1, 5, 4), 13), ((2, 6, 7, 3), 13), ((0, 4, 6, 2), 13), ((1, 3, 7, 5), 13)): b.F.append((tuple(b.v(np.array(P[i]), 'prop', (0, 0)) for i in q), pt))
    b = new('bag'); b.grid(lambda i, j: ((lambda a, t: (np.array([math.cos(a) * .05 * (1 - .25 * t) , -.13 - .24 * (1 - t), math.sin(a) * .15 * (1 - .12 * t)]), (a * .1, t * .2)))(j / 20 * 2 * math.pi, i / 5)), 5, 20, 9, w='prop'); b.grid(lambda i, j: (np.array([math.cos(j / 20 * 2 * math.pi) * .05 * i, -.37, math.sin(j / 20 * 2 * math.pi) * .15 * i]), (0, 0)), 1, 20, 9, w='prop')
    for x in (-.022, .022): b.tube([(x, -.14, -.07), (x * .6, -.05, -.045), (0, .0, 0), (x * .6, -.05, .045), (x, -.14, .07)], .0045, 9, 5, w='prop')
    return S

def finish_bits(B, info, y0):
    P = np.array(B.P); W = np.zeros((len(P), len(BONES)))
    for i, w in enumerate(B.W):
        if isinstance(w, str): W[i, BI[w]] = 1
        else:
            for k, v in w.items(): W[i, BI[k]] = v
    F = [f for f, _ in B.F]; N = np.zeros_like(P); Pt = np.round(P, 4); loc = {}
    for p in sorted({q for _, q in B.F}):
        n = normals(P, [f for f, q in B.F if q == p]); d = {}
        for i in {i for f, q in B.F if q == p for i in f}: d.setdefault(tuple(Pt[i]), []).append(i)
        if p in (13, 14): N += n; continue
        for s in d.values(): m = n[s].sum(0); m /= np.linalg.norm(m) + 1e-9; N[s] = m
    part = np.zeros(len(P), int); prop = np.zeros(len(P), bool)
    for f, q in B.F: part[list(f)] = q
    prop = W[:, BI['prop']] > .5; Q = P.copy(); Q[~prop, 1] -= y0; tri = []
    for f in F: tri += [(f[0], f[1], f[2])] + ([(f[0], f[2], f[3])] if len(f) > 3 else [])
    tri = [t for t in tri if np.linalg.norm(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]])) > 1e-10]; c = info['A'][0][:13380]
    o4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o4, 1); w4 /= w4.sum(1, keepdims=True); q = np.round(w4 * 255).astype(int); q[:, 0] += 255 - q.sum(1); n = len(P); G = lambda a, s: np.clip(np.round(a / s * 32767), -32767, 32767).astype('<i2'); z = np.zeros((n, 1), '<i2'); U = np.array(B.U, float)
    return dict(buf=dict(p=np.concatenate([G(Q, 2.2), z], 1), n=np.concatenate([np.round(N * 127), part[:, None]], 1).astype('i1'), uv=np.zeros((n, 2), '<u2'), cl=G(U, 4), bi=o4.astype('u1'), bw=q.astype('u1')), tri=np.array(tri, '<u4'), n=n)

if __name__ == '__main__':
    meta = []; keepi = {}
    for s in MODELS:
        kw = {k: s[k] for k in ('cut', 'inflate', 'drop', 'bare', 'garment', 'split') if k in s}
        if s.get('robe'):
            J = {b: (BODY[s['g']][0] * M)[BM['joints'][HEADS[b]]].mean(0) for b in BONES if b in HEADS}; yc = J['chest'][1] + .045; ym = J['shinL'][1] + .05; kw['cut'] = (lambda c0: lambda p, w, part: c0(p, w, part) or (part == 2 and p[1] > ym))(cut_below(yc - .03)); hemf = (lambda J: J['shinL'][1] - .04) if s['robe'] == 1 else (lambda J: J['footL'][1] + .03); kw['garment'] = skirt(lambda J, yc=yc: yc, hemf, .10 if s['robe'] == 1 else .13, (.045, 8), 30, 54, ease=.004, chest=True, loose=.5)
        me, info = person(s['g'], s['outfit'], s['shoes'], **kw); d = finish(me, info, s); d['x'] = dict(g=s['g'][0], tex=s['tex']); write(s['id'], d, meta); info['g'] = s['g']; info['y0'] = d['y0']; keepi[s['g']] = info; print(s['id'], d['n'], len(d['tri']), 'cage', d['cage'] and (d['cage']['rings'], d['cage']['seg'], round(d['cage']['y0'], 2), round(d['cage']['y1'], 2)))
    for g, info in keepi.items():  # head pieces are shaped on each head
        H = headmap(info)
        for k, b in styles(H, info).items():
            if g == 'female' and k in ('basin', 'bundle', 'umbrella', 'phone', 'bag', 'helmet', 'beret', 'cap') and k not in ('helmet', 'beret', 'cap'): continue
            d = finish_bits(b, info, info['y0']); d['x'] = dict(bit=1, lods=[4200, 1100, 260] if k in ('braids', 'locks', 'hijab', 'bun') else [2600, 700, 180]); write(('' if k in ('basin', 'bundle', 'umbrella', 'phone', 'bag') else g[0] + '_') + 'x_' + k, d, meta); print(g, k, d['n'], len(d['tri']))
    json.dump(meta, open(os.path.join(OUT, 'people.json'), 'w'))
