#!/usr/bin/env python3
"""Pictures for the people: skins, shoes and the fold maps of the clothes.

    python3 tools/build_people_tex.py <assets folder of ara3d-data> <game data folder>

Skins: the head goes to the left half and the arms, hands and feet to the right half; the rest of
the body is painted over with plain skin. Colours are stored relative to the mean skin tone, so
the game can give each person their own tone. Clothes: red and green hold the normal, blue the
light and dark of the folds and seams, relative to the mean of that garment (128 = the mean).
"""
import gzip, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; T = dict(Uint32Array='<u4', Float32Array='<f4', Uint8Array='u1', Uint16Array='<u2', Int16Array='<i2'); TX = os.path.join(SRC, 'textures')
def pack(f):
    b = gzip.decompress(open(os.path.join(SRC, f), 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], 8 + n + a['offset']) for a in h['arrays']}
def polys(sizes, v):
    o, r = 0, []
    for s in sizes.tolist(): r.append(v[o:o + s].tolist()); o += s
    return r
BM, BR = pack('base.pack'); BF = BR['faceVerts'].reshape(-1, 4); BU = BR['faceUVs'].reshape(-1, 4); UV = BR['uvs'].reshape(-1, 2); lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
first = {}
for q, u in zip(BF.tolist(), BU.tolist()):
    for a, b in zip(q, u): first.setdefault(a, b)
def brows(im, name, col):
    """Paints an eyebrow mesh of MakeHuman into the skin picture."""
    m, r = pack(f'proxies/eyebrows_{name}.pack'); tex = np.asarray(Image.open(os.path.join(TX, m['material']['diffuse'])).convert('RGBA')).astype(float) / 255; R = r['refs'].reshape(-1, 3); W = r['weights'].reshape(-1, 3); S = im.shape[0]; P = np.array([sum(UV[first[int(a)]] * w for a, w in zip(q, k)) for q, k in zip(R, W)]) * [S, -S] + [0, S]; t = r['uvs'].reshape(-1, 2)
    for q, u in zip(polys(r['faceSizes'], r['faceVerts']), polys(r['faceSizes'], r['faceUVs'])):
        for a, b, c in ((0, 1, 2), (0, 2, 3)):
            if max(a, b, c) >= len(q): continue
            p = P[[q[a], q[b], q[c]]]; w = t[[u[a], u[b], u[c]]]; x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int)
            if x1 - x0 > 200 or y1 - y0 > 200: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); d = (p[1, 0] - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (p[1, 1] - p[0, 1])
            if abs(d) < 1e-6: continue
            l1 = ((X - p[0, 0]) * (p[2, 1] - p[0, 1]) - (p[2, 0] - p[0, 0]) * (Y - p[0, 1])) / d; l2 = ((p[1, 0] - p[0, 0]) * (Y - p[0, 1]) - (X - p[0, 0]) * (p[1, 1] - p[0, 1])) / d; k = (l1 >= -.01) & (l2 >= -.01) & (l1 + l2 <= 1.01); q2 = w[0] * (1 - l1 - l2)[..., None] + w[1] * l1[..., None] + w[2] * l2[..., None]; H, Wd = tex.shape[:2]; al = tex[np.clip(((1 - q2[..., 1]) * H).astype(int), 0, H - 1), np.clip((q2[..., 0] * Wd).astype(int), 0, Wd - 1), 3] * .85 * k; im[Y, X] = im[Y, X] * (1 - al[..., None]) + np.array(col) * al[..., None]
N = 1536
def skin(src, out, brow):
    im = np.asarray(Image.open(os.path.join(TX, src)).convert('RGB')).astype(float) / 255; im = im.copy(); brows(im, brow, (.035, .027, .023)); L = lin(im); S = im.shape[0]; box = lambda a, x0, y0, x1, y1: a[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)]; mean = np.median(box(L, .84, .40, .93, .62).reshape(-1, 3), 0); L = L / mean * .30
    plain = np.median(box(L, .15, .12, .60, .30).reshape(-1, 3), 0)
    for x0, y0, x1, y1 in ((.17, .10, .59, .84), (.0, .32, .18, .50), (.28, .60, .46, .84)): L[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)] = plain
    k = np.asarray(Image.fromarray(np.uint8(np.zeros((S, S)))).convert('L'))
    big = Image.fromarray(np.uint8(np.clip(srgb(np.clip(L, 0, 1)), 0, 1) * 255)); hd = big.crop((int(.63 * S), int(.17 * S), S, int(.86 * S))).resize((int(N * .53), N), Image.LANCZOS); bd = big.crop((0, 0, int(.78 * S), S)).resize((N - int(N * .535), N), Image.LANCZOS); o = Image.new('RGB', (N, N)); o.paste(hd, (0, 0)); o.paste(bd, (int(N * .535), 0)); o.save(os.path.join(OUT, out), quality=86, subsampling=0); print(out, os.path.getsize(os.path.join(OUT, out)), mean)
skin('skin_young_african_male.jpg', 'skin_m0.jpg', 'eyebrow001'); skin('skin_old_african_male.jpg', 'skin_m1.jpg', 'eyebrow006'); skin('skin_young_african_female.jpg', 'skin_f0.jpg', 'eyebrow002'); skin('skin_middleage_african_female.jpg', 'skin_f1.jpg', 'eyebrow007')
o = Image.new('RGB', (1024, 1024))
for f, x, y in (('shoes01', 0, 1), ('shoes05', 1, 1), ('shoes06', 0, 0), ('shoes03', 1, 0)): o.paste(Image.open(os.path.join(TX, f'outfit_{f}.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS), (x * 512, y * 512))
mk = Image.new('L', (1024, 1024)); d = ImageDraw.Draw(mk)
for q in ((60, 395, 200, 500), (300, 300, 460, 400), (560, 690, 1000, 940)): d.rectangle(q, fill=255)
o = Image.composite(o.filter(ImageFilter.GaussianBlur(14)), o, mk.filter(ImageFilter.GaussianBlur(8)))
o.save(os.path.join(OUT, 'shoes.jpg'), quality=84)
SZ = 1024
def grow(a, m):
    """Carries the values at the edge of each piece outward, so the seams do not pick up the background."""
    a = a.copy(); m = m.copy()
    for _ in range(14):
        s = np.zeros_like(a); c = np.zeros(m.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): q = np.roll(m, (dy, dx), (0, 1)); s += np.roll(a, (dy, dx), (0, 1)) * q[..., None]; c += q
        k = ~m & (c > 0); a[k] = s[k] / c[k][:, None]; m |= k
    a[~m] = (128, 128, 128); return a
def folds(o, out, flat_top=False, strength=1):
    m, r = pack(f'proxies/outfit_{o}.pack'); nm = os.path.join(TX, f'outfit_{o}_normal.jpg'); n = np.asarray(Image.open(nm).convert('RGB').resize((SZ, SZ), Image.LANCZOS)).astype(float) if os.path.exists(nm) else np.full((SZ, SZ, 3), 128.); d = np.asarray(Image.open(os.path.join(TX, f'outfit_{o}_dye.jpg')).convert('L').resize((SZ, SZ), Image.LANCZOS)).astype(float) / 255
    F = polys(r['faceSizes'], r['faceVerts']); U = polys(r['faceSizes'], r['faceUVs']); uv = r['uvs'].reshape(-1, 2) * [SZ, -SZ] + [0, SZ]; p = list(range(m['vertexCount']))
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for q in F:
        for b in q[1:]: p[f(q[0])] = f(b)
    g = {}
    for q, u in zip(F, U): g.setdefault(f(q[0]), []).append(u)
    base = BR['positions'].reshape(-1, 3); y = (base[r['refs'].reshape(-1, 3)] * r['weights'].reshape(-1, 3)[..., None]).sum(1)[:, 1]; out3 = np.full((SZ, SZ), .5); inside = np.zeros((SZ, SZ), bool)
    for k, us in g.items():
        im = Image.new('L', (SZ, SZ)); dr = ImageDraw.Draw(im)
        for u in us: dr.polygon([tuple(uv[i]) for i in u], fill=255)
        core = (np.asarray(im.filter(ImageFilter.MinFilter(3))) > 0) & (d > .11); inside |= core; wide = np.asarray(im.filter(ImageFilter.MaxFilter(9))) > 0; low = y[[i for i in range(len(p)) if f(i) == k]].min() < -2; mean = np.median(d[core]) if core.any() else 1; v = d / max(mean, .02) * .5
        if flat_top and not low: v = np.full_like(v, .5)
        out3[core] = np.clip(v, 0, 1)[core]
    nn = n[..., :2]; a = np.stack([nn[..., 0], nn[..., 1], out3 * 255], -1); a = grow(a, inside); Image.fromarray(np.uint8(np.clip(a, 0, 255))).save(os.path.join(OUT, out), quality=82, subsampling=0); print(out, os.path.getsize(os.path.join(OUT, out)))
folds('male_casualsuit06', 'cloth_m06.jpg', True); folds('male_casualsuit03', 'cloth_m03.jpg', True); folds('male_casualsuit01', 'cloth_m01.jpg'); folds('male_casualsuit02', 'cloth_m02.jpg', True); folds('male_elegantsuit01', 'cloth_msuit.jpg'); folds('male_worksuit01', 'cloth_mwork.jpg'); folds('female_casualsuit01', 'cloth_f01.jpg', True); folds('female_elegantsuit01', 'cloth_fel.jpg', True)
