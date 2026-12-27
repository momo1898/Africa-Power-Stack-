"""Turns Overture Maps extracts and open terrain tiles into the four city maps the game loads.

Run fetch_overture.py first, from a scratch folder that holds an empty ov/ folder, then:
    python3 build_maps.py <scratch folder> <game folder>/data [city]
Output is one JSON array per city, one record per line. Lengths are decimetres, x is east and z is south.
"""
import io, json, math, os, sys, urllib.request
from collections import defaultdict
import numpy as np, pyarrow.parquet as pq, shapely
from PIL import Image
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import substring, unary_union

SRC, OUT = sys.argv[1], sys.argv[2]
HX, HZ, FAR = 850, 780, 1500  # half size of the playable area, and how far the backdrop reaches, in metres
CENTRE = {'kin': (15.3108, -4.3040), 'lag': (3.3915, 6.4537), 'nai': (36.8222, -1.2866), 'yao': (11.5170, 3.8635)}
# code: (lon, lat, wanted building name or None for the nearest ordinary building). Real public places keep their names in data.js.
PLACES = {
    'kin': dict(C=(15.3069, -4.3078, None), S=(15.3140, -4.3024, None), K=(15.3118, -4.3098, '-'), E=(15.3040, -4.3035, None), W=(15.3085, -4.3088, None), G=(15.3086, -4.3063, 'Hôtel de ville de Kinshasa'), J=(15.3055, -4.3012, None), R=(15.3105, -4.2998, None), B=(15.3075, -4.3035, None), O=(15.3125, -4.3045, None), P=(15.3036, -4.3066, None), F=(15.3153, -4.3009, 'Sainte Anne'), U=(15.3090, -4.3022, None), L=(15.3166, -4.3018, '-')),
    'lag': dict(C=(3.3952, 6.4500, None), S=(3.3925, 6.4590, None), K=(3.3869, 6.4575, 'Oluwole Urban Mall'), E=(3.3935, 6.4532, None), W=(3.3960, 6.4560, None), G=(3.3971, 6.4507, 'Lagos City Hall'), J=(3.3968, 6.4532, None), R=(3.3912, 6.4545, None), B=(3.3888, 6.4545, None), O=(3.3915, 6.4508, None), P=(3.3935, 6.4478, None), F=(3.3881, 6.4574, 'Lagos Central Mosque'), U=(3.3905, 6.4565, None), L=(3.3894, 6.4538, '-')),
    'nai': dict(C=(36.8238, -1.2842, None), S=(36.8208, -1.2817, None), K=(36.8195, -1.2837, 'City Market'), E=(36.8262, -1.2862, None), W=(36.8270, -1.2835, None), G=(36.8217, -1.2866, 'City Hall'), J=(36.8231, -1.2873, 'Supreme Court'), R=(36.8222, -1.2843, None), B=(36.8245, -1.2862, None), O=(36.8195, -1.2850, None), P=(36.8262, -1.2885, None), F=(36.8207, -1.2872, 'Holy Family Basilica'), U=(36.8242, -1.2822, None), L=(36.8232, -1.2886, 'Kenyatta International')),
    'yao': dict(C=(11.5140, 3.8650, None), S=(11.5185, 3.8578, None), K=(11.5178, 3.8658, None), E=(11.5212, 3.8597, None), W=(11.5160, 3.8640, None), G=(11.5150, 3.8668, None), J=(11.5173, 3.8606, 'Palais de Justice'), R=(11.5205, 3.8652, None), B=(11.5190, 3.8630, None), O=(11.5165, 3.8655, None), P=(11.5135, 3.8615, None), F=(11.5210, 3.8631, 'Cathédrale Notre-Dame'), U=(11.5195, 3.8668, None), L=(11.5205, 3.8607, 'Poste Centrale')),
}
WIDTH = dict(motorway=10.5, motorway_link=6, trunk=10, trunk_link=6, primary=9, primary_link=6, secondary=8.4, secondary_link=6, tertiary=8, tertiary_link=6, residential=6.6, unclassified=6.6, living_street=5.5, service=4.6, unknown=5)
RANK = dict(motorway=0, trunk=1, primary=2, secondary=3, tertiary=4, residential=5, unclassified=5, living_street=6, service=7, unknown=6)
WALK = dict(footway=2.2, pedestrian=5, steps=2, path=1.8, cycleway=2, track=3)
ROOF_FLOOR = 3.2


def dm(v): return int(round(v * 10))
def flat(coords): return [dm(v) for p in coords for v in p[:2]]
def polys(g):
    if g.is_empty: return []
    return [g] if g.geom_type == 'Polygon' else [q for p in getattr(g, 'geoms', []) for q in polys(p)]


def terrain(lon0, lat0, half, step):
    """Bare-earth height grid in metres. The satellite model includes rooftops, so take local lows and then smooth."""
    z, n = 14, 2 ** 14
    tiles = {}
    def tile(tx, ty):
        if (tx, ty) not in tiles:
            path = f'{SRC}/ov/t_{z}_{tx}_{ty}.png'
            if not os.path.exists(path): open(path, 'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png').read())
            a = np.asarray(Image.open(path).convert('RGB')).astype(float); tiles[tx, ty] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        return tiles[tx, ty]
    fine, pad = 20, 200
    m = int((half + pad) * 2 / fine) + 1; g = np.zeros((m, m))
    for j in range(m):
        for i in range(m):
            x, zz = -half - pad + i * fine, -half - pad + j * fine
            lon, lat = lon0 + x / (111320 * math.cos(math.radians(lat0))), lat0 - zz / 110574
            px = (lon + 180) / 360 * n * 256; py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n * 256
            fx, fy = int(px), int(py); g[j, i] = tile(fx // 256, fy // 256)[fy % 256, fx % 256]
    def blur(a, s):
        r = int(s * 3); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
        for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
        return a
    low = blur(g, 1); s = 3; q = np.pad(low, s, 'edge'); mn = np.min([q[a:a + m, b:b + m] for a in range(2 * s + 1) for b in range(2 * s + 1)], 0)
    q = np.pad(mn, s, 'edge'); op = np.max([q[a:a + m, b:b + m] for a in range(2 * s + 1) for b in range(2 * s + 1)], 0)
    g = blur(op, 3); p = int(pad / fine); g = g[p:-p, p:-p]; k = int(step / fine); return g[::k, ::k]


def build(city):
    lon0, lat0 = CENTRE[city]; kx = 111320 * math.cos(math.radians(lat0))
    def local(g): return shapely.transform(g, lambda c: np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * 110574]))
    def table(name):
        path = f'{SRC}/ov/{city}_{name}.parquet'; far = box(-FAR, -FAR, FAR, FAR); out = []
        if not os.path.exists(path): return out
        for r in pq.read_table(path).to_pylist():
            g = local(shapely.from_wkb(r['geometry']))
            if g.intersects(far): r['g'] = g if g.is_valid else shapely.make_valid(g); out.append(r)
        return out
    name = lambda r: (r.get('names') or {}).get('primary') or ''
    play, far, rec = box(-HX, -HZ, HX, HZ), box(-FAR, -FAR, FAR, FAR), []

    # ---- water ----
    water, streams = [], []
    for r in table('water'):
        g = r['g']
        if 'stade' in name(r).lower() or r['subtype'] in ('human_made',) or r['class'] in ('swimming_pool',): continue
        if 'Poly' in g.geom_type or g.geom_type == 'GeometryCollection':
            (water if g.area > 4000 else streams).extend(polys(g))
        elif r['class'] in ('river', 'stream', 'canal') and 'Line' in g.geom_type and city != 'lag': streams.append(g.buffer(2.6 if r['class'] == 'river' else 1.4))
    water = [p for p in polys(unary_union(water).simplify(.6)) if p.area > 4000] if water else []
    wet = unary_union(water) if water else Polygon()
    STEP = 20; H = terrain(lon0, lat0, FAR, STEP); N = H.shape[0]; axis = np.arange(N) * STEP - FAR
    X, Z = np.meshgrid(axis, axis); pts = shapely.points(X.ravel(), Z.ravel()); levels = []
    if city == 'lag': H = np.clip(H, 1.2, 3.2) * .5 + .8
    for p in water:
        inside = shapely.contains(p, pts).reshape(N, N); near = shapely.distance(p, pts).reshape(N, N)
        lv = 0. if city == 'lag' else float(np.percentile(H[inside], 20)) if inside.sum() > 3 else float(H[near < 45].min()) - .8
        levels.append(lv); bank = lv + (1.6 if city != 'kin' else 3.2) if p.area > 60000 else lv + .9
        soft = np.clip(near / 140, 0, 1) if p.area > 60000 else np.clip(near / 50, 0, 1)
        H = np.maximum(H, bank * (1 - soft) + np.minimum(H, bank) * soft) if p.area > 60000 else np.where(near < 50, bank * (1 - soft) + H * soft, H)
        H = np.where(near < 25, bank, H)
    base = float(np.median(H[np.abs(axis) < 700][:, np.abs(axis) < 700])) if city != 'lag' else 0.
    H -= base; levels = [v - base for v in levels]
    def h(x, z):
        u, v = np.clip((np.asarray(x) + FAR) / STEP, 0, N - 1.001), np.clip((np.asarray(z) + FAR) / STEP, 0, N - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
        return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
    rec.append(['dem', N, STEP, -FAR] + [dm(v) for v in H.ravel()])
    # the real horizon, out to six kilometres
    W = terrain(lon0, lat0, 6000, 120) - (base if city != 'lag' else 0); low = (levels[0] + 2.5 if city == 'kin' else 1.5) if levels and water[0].area > 60000 and city in ('kin', 'lag') else -1e9
    if city == 'lag': W = np.clip(W, 0, 12) * .4
    W = np.where(W < low, (levels or [0])[0] - 5, W); rec.append(['horizon', W.shape[0], 120, -6000] + [dm(v) for v in W.ravel()])

    # ---- buildings, before roads are cut out of them ----
    raw = [r for r in table('building') if 'Poly' in r['g'].geom_type and r['g'].area > 14]
    B, btree = [r['g'] for r in raw], None; btree = STRtree(B)
    solid = [i for i, r in enumerate(raw) if r['class'] not in ('roof', 'carport') and r['g'].area > 25]; stree = STRtree([B[i] for i in solid])

    # ---- streets: split at the shared junctions, so the game can drive them as a graph ----
    nodes, nid, edges, walks = [], {}, [], []
    def node(cid, p):
        if cid not in nid: nid[cid] = len(nodes); nodes.append(p)
        return nid[cid]
    window = box(-HX - 160, -HZ - 160, HX + 160, HZ + 160)
    for r in table('segment'):
        g = r['g']; c = r['class'] or 'unknown'
        if g.geom_type != 'LineString' or r['subtype'] not in ('road', 'rail'): continue
        if r['subtype'] == 'rail': walks.append(('rail', g, 0)); continue
        if c in WALK: walks.append((c, g, WALK[c])); continue
        if c not in WIDTH and c not in RANK: c = 'unknown'
        link = 'link' in str(r.get('subclass') or ''); w = 6 if link else WIDTH.get(c, 5)
        if str(r.get('subclass')) in ('parking_aisle', 'driveway'): w = 4.2
        ar = r.get('access_restrictions') or []; one = any(a['access_type'] == 'denied' and (a.get('when') or {}).get('heading') == 'backward' for a in ar)
        rev = any(a['access_type'] == 'denied' and (a.get('when') or {}).get('heading') == 'forward' for a in ar) and not one
        if not one and not rev and c in ('primary', 'trunk', 'secondary', 'motorway'): w += 2.6
        L = g.length; cuts = {round(k['at'], 9): k['connector_id'] for k in r['connectors']}; cuts.setdefault(0., r['id'] + 'a'); cuts.setdefault(1., r['id'] + 'z'); br = []
        for f in r.get('road_flags') or []:
            if 'is_bridge' in f['values']:
                a, b = f['between'] or (0, 1); br.append((a, b))
                for q in (a, b):
                    if not any(abs(q - k) * L < 3 for k in cuts): cuts[round(q, 9)] = f"{r['id']}@{q:.6f}"
        surf = [s['value'] for s in r.get('road_surface') or []]; dirt = bool(surf) and surf[0] in ('unpaved', 'dirt', 'gravel')
        ks = sorted(cuts)
        for a, b in zip(ks, ks[1:]):
            if (b - a) * L < .3: nid.setdefault(cuts[b], node(cuts[a], g.interpolate(a, True).coords[0])); continue
            s = substring(g, a, b, normalized=True); s = s.simplify(.25)
            if not s.intersects(window) or s.length < .3: continue
            ca, cb = cuts[a], cuts[b]
            if not window.contains(s):  # cut long roads where they leave the map
                t = s.intersection(window); t = max(getattr(t, 'geoms', [t]), key=lambda k: k.length)
                if t.geom_type != 'LineString' or t.length < 1: continue
                if t.coords[0] != s.coords[0]: ca += '<'
                if t.coords[-1] != s.coords[-1]: cb += '>'
                s = t
            q = list(s.coords); u, v = node(ca, q[0]), node(cb, q[-1]); q[0], q[-1] = nodes[u], nodes[v]
            if u == v and s.length < 12: continue
            if rev: q.reverse(); u, v = v, u
            edges.append(dict(a=u, b=v, g=LineString(q), c=RANK.get(c, 5), w=w, n=name(r), o=one or rev, br=any(x <= (a + b) / 2 <= y for x, y in br), d=dirt, link=link))
    # keep everything that can be reached from the biggest connected piece
    par = list(range(len(nodes)))
    def root(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    for e in edges: par[root(e['a'])] = root(e['b'])
    size = defaultdict(float)
    for e in edges: size[root(e['a'])] += e['g'].length
    main = max(size, key=size.get)
    for e in edges: e['main'] = root(e['a']) == main
    edges = [e for e in edges if e['main'] or e['br'] or size[root(e['a'])] > 250]
    # give way to real walls: a street is never wider than the gap between the buildings along it
    for e in edges:
        if e['br'] and e['g'].length > 60: continue
        L = e['g'].length; gap = []
        for t in np.arange(2, max(2.1, L - 1), 5):
            p = e['g'].interpolate(t); d = [B[solid[i]].distance(p) for i in stree.query(p.buffer(9))]; gap.append(min(d) if d else 9)
        if gap: q = float(np.percentile(gap, 20)); e['w'] = max(min(e['w'], 2 * q - 1.6), 3.4 if e['c'] > 5 else 5)
    # lifts: long bridges climb to six metres, short ones stay level with the bank
    adj = defaultdict(list)
    for e in edges: adj[e['a']].append(e); adj[e['b']].append(e)
    lift = [0.] * len(nodes); inf = 1e9; dist = {}
    edge_out = lambda p: abs(p[0]) > HX + 120 or abs(p[1]) > HZ + 120
    for i, p in enumerate(nodes):
        es = adj[i]
        if es and all(e['br'] for e in es): dist[i] = inf
        else: dist[i] = 0
    for _ in range(80):
        ch = False
        for e in edges:
            if not e['br']: continue
            for u, v in ((e['a'], e['b']), (e['b'], e['a'])):
                if dist[u] > dist[v] + e['g'].length + 1e-6: dist[u] = dist[v] + e['g'].length; ch = True
        if not ch: break
    comp = defaultdict(float); bp = list(range(len(nodes)))
    def broot(i):
        while bp[i] != i: bp[i] = bp[bp[i]]; i = bp[i]
        return i
    for e in edges:
        if e['br']: bp[broot(e['a'])] = broot(e['b'])
    for e in edges:
        if e['br']: comp[broot(e['a'])] += e['g'].length
    for i in range(len(nodes)):
        if comp.get(broot(i), 0) > 90 and dist[i] > 0: lift[i] = min(6.2, dist[i] * .075)
    for e in edges: e['hi'] = e['br'] and comp[broot(e['a'])] > 90

    corridor = unary_union([e['g'].buffer(e['w'] / 2 + (1.5 if e['c'] < 7 else .5), cap_style='flat', quad_segs=2) for e in edges if not (e['hi'] and max(lift[e['a']], lift[e['b']]) > 3)] + [Point(nodes[i]).buffer(min(max(e['w'] for e in adj[i]) / 2 + .8, 5), quad_segs=2) for i in adj if adj[i]])
    # ---- buildings ----
    known = []
    for r in raw:
        f = r.get('num_floors'); v = r.get('height') or 0; v = max(v, f * ROOF_FLOOR + (1 if f > 2 else 0)) if f else v; r['kh'] = v if v > 2 else 0
    # tall blocks are often mapped as separate parts standing on a low base
    parts = defaultdict(list)
    for r in table('building_part'):
        f, v = r.get('num_floors'), r.get('height') or 0; v = max(v, f * ROOF_FLOOR + 1 if f else 0)
        if v > 2 and 'Poly' in r['g'].geom_type and play.contains(r['g'].centroid): parts[r['building_id']].append((v, r.get('min_height') or 0, r['g'], r.get('roof_shape') or ''))
    for r in raw:
        if not r['kh'] and parts.get(r['id']): r['kh'] = max(4.5, min(q[0] for q in parts[r['id']]) if sum(q[2].area for q in parts[r['id']]) > .6 * r['g'].area else 7.4)
    kn = [r for r in raw if r['kh']]; ktree = STRtree([r['g'].centroid for r in kn]) if kn else None
    rng = np.random.default_rng(7); stats = [0, 0]; out = []
    for i, r in enumerate(raw):
        g = r['g']; c = g.centroid; inplay = play.buffer(60).contains(c)
        if not far.contains(c) or c.distance(Point(0, 0)) > FAR or (not inplay and g.area < 60): continue
        if inplay: g = g.difference(corridor)
        if not wet.is_empty and g.intersects(wet): g = g.difference(wet)
        area0 = r['g'].area
        for k, p in enumerate(sorted(polys(g), key=lambda p: -p.area)):
            if p.area < 14 or (k and p.area < 40) or p.buffer(-.9).is_empty: continue
            p = Polygon(p.exterior.simplify(.35 if inplay else 1.2), [q.simplify(.5) for q in p.interiors if Polygon(q).area > 25] if inplay else [])
            if not p.is_valid or p.area < 14: continue
            hgt, est = r['kh'], 0
            if not hgt:
                est = 1; near = [kn[j]['kh'] for j in ktree.query(c.buffer(70), predicate='intersects')] if ktree is not None else []
                floors = 1 if area0 < 55 else 1 + min(3, area0 / 190)
                if near and area0 > 90: floors = max(floors, .55 * float(np.median(near)) / ROOF_FLOOR)
                core = max(0, 1 - math.hypot(c.x, c.y) / 1100); floors *= .75 + .55 * core + rng.random() * .75
                if area0 > 2200: floors = min(floors, 3.4)
                hgt = max(1, round(min(floors, 11))) * ROOF_FLOOR + .3
            if inplay: stats[0] += 1; stats[1] += not est
            cl, st = r['class'] or '', r['subtype'] or ''; nm = name(r)
            kind = 'roof' if cl in ('roof', 'carport', 'shelter') else 'church' if cl in ('church', 'cathedral', 'chapel') else 'mosque' if cl == 'mosque' or 'Mosque' in nm else 'civic' if st in ('civic', 'government') or cl in ('public', 'government') else 'shed' if cl in ('industrial', 'warehouse', 'hangar') or (area0 > 900 and est and hgt < 8) else 'office' if cl in ('office', 'commercial') or hgt > 27 else 'school' if st == 'education' else 'hospital' if st == 'medical' else 'hut' if area0 < 60 and hgt < 5 else 'plain'
            rect = p.minimum_rotated_rectangle; box4 = 0
            if len(p.interiors) == 0 and rect.area and p.area / rect.area > .86: q = list(rect.exterior.coords); a, b = math.dist(q[0], q[1]), math.dist(q[1], q[2]); t = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]); box4 = [dm(rect.centroid.x), dm(rect.centroid.y), dm(a), dm(b), round(t, 3)]
            ring = list(shapely.geometry.polygon.orient(p, 1).exterior.coords)[:-1]
            out.append(dict(g=p, rec=[ 'b' if inplay else 'f', kind, dm(hgt), est, nm if inplay and k == 0 else '', flat(ring), box4] + ([[flat(list(q.coords)[:-1]) for q in p.interiors]] if p.interiors else []), nm=nm, kind=kind, inplay=inplay, area=p.area, h=hgt))
        for v, lo, g, shape in parts.get(r['id'], []) if inplay else []:
            for p in polys(g):
                if v > r['kh'] + 1 and p.area > 8: out.append(dict(g=p, rec=['b', 'part', dm(v), 0, '', flat(list(shapely.geometry.polygon.orient(p.simplify(.2), 1).exterior.coords)[:-1]), 0, [], dm(max(lo, 0)), shape if shape in ('onion', 'dome', 'cone', 'pyramidal') else ''], nm='', kind='roof', inplay=inplay, area=p.area, h=v))
    # ---- mission places ----
    tree = STRtree([o['g'] for o in out]); road = [e for e in edges if e['main'] and not e['hi'] and e['c'] < 7]; rtree = STRtree([e['g'] for e in road]); used, placerec = set(), []
    for code, (lon, lat, want) in PLACES[city].items():
        q = local(Point(lon, lat)); best = None
        for i in ([] if want == '-' else tree.query(q.buffer(170 if want else 110))):
            o = out[i]
            if not o['inplay'] or i in used: continue
            if want:
                if want.lower() in o['nm'].lower(): d = o['g'].distance(q) - o['area'] * .002
                else: continue
            else:
                if o['nm'] or not 180 < o['area'] < 1500 or o['kind'] in ('roof', 'church', 'mosque', 'school', 'hospital') or o['h'] > 40: continue
                e = road[rtree.nearest(o['g'])]; gap = e['g'].distance(o['g'])
                if gap > e['w'] / 2 + 14: continue
                d = o['g'].distance(q) + abs(o['area'] - 420) * .03 + gap
            if best is None or d < best[0]: best = (d, i)
        bi = best[1] if best else -1; cen = out[bi]['g'].representative_point() if bi >= 0 else q
        if bi >= 0: used.add(bi)
        elif want and want != '-': print('  not found by name:', code, want)
        cand = []
        for e in road:
            if e['g'].distance(cen) > 130: continue
            g = e['g']; t0 = g.project(cen)
            for t in {t0, *np.arange(2, g.length, 6)}:
                t = min(max(t, .5), g.length - .5); p, p2 = g.interpolate(t), g.interpolate(min(t + .4, g.length)); p1 = g.interpolate(max(t - .4, 0)); dx, dy = p2.x - p1.x, p2.y - p1.y; l = math.hypot(dx, dy) or 1
                for s in (1, -1):
                    m = Point(p.x - dy / l * s * (e['w'] / 2 + 1.3), p.y + dx / l * s * (e['w'] / 2 + 1.3))
                    if out and any(out[i]['g'].distance(m) < .8 for i in tree.query(m.buffer(1))) or (not wet.is_empty and wet.distance(m) < 3): continue
                    if any(x['g'].distance(m) < x['w'] / 2 + .3 for x in (road[i] for i in rtree.query(m.buffer(8)))): continue
                    cand.append(((out[bi]['g'].distance(m) if bi >= 0 else q.distance(m)) + e['c'] * .8, m.x, m.y, math.atan2(p.x - m.x, p.y - m.y)))
        d, x, y, a = min(cand); placerec.append(['poi', code, dm(x), dm(y), round(a, 3), int(bi), dm(cen.x), dm(cen.y)]); print(f"  {code} {out[bi]['nm'] if bi >= 0 else '(open place)'!r} {out[bi]['kind'] if bi >= 0 else ''} area {out[bi]['area'] if bi >= 0 else 0:.0f} at {x:.0f},{y:.0f} gap {d:.0f}")

    for p, lv in zip(water, levels):
        for q in polys(p.intersection(box(-FAR, -FAR, FAR, FAR))): rec.append(['water', dm(lv), flat(q.exterior.coords[:-1]), [flat(r.coords[:-1]) for r in q.interiors if Polygon(r).area > 200]])
    for g in streams:
        for q in polys(g.intersection(window)): rec.append(['stream', flat(q.simplify(.4).exterior.coords[:-1])])
    keep = {}
    def nn(i):
        if i not in keep: keep[i] = len(keep); rec.append(['n', dm(nodes[i][0]), dm(nodes[i][1]), dm(lift[i])])
        return keep[i]
    names = {}
    for e in edges: a, b = nn(e['a']), nn(e['b']); rec.append(['e', a, b, e['c'], dm(e['w']), int(e['o']), int(e['hi']), int(e['d']), int(e['main']), e['n'], flat(e['g'].coords)])
    for c, g, w in walks:
        for l in ([g.intersection(window)] if g.intersects(window) else []):
            for q in (l.geoms if hasattr(l, 'geoms') else [l]):
                if q.geom_type == 'LineString' and q.length > 2: rec.append(['rail' if c == 'rail' else 'path', dm(w), flat(q.simplify(.3).coords)])
    bs = [o['rec'] for o in out]; rec += bs + placerec
    # ---- ground cover, trees and street furniture ----
    GREEN = {'park', 'garden', 'grass', 'village_green', 'golf_course', 'golf', 'green', 'fairway', 'tee', 'rough', 'cemetery', 'recreation_ground', 'meadow', 'forest', 'flowerbed', 'zoo', 'greenfield', 'grassland', 'wood', 'scrub', 'farmland', 'orchard'}
    for t in ('land_use', 'land'):
        for r in table(t):
            c = r['class']; k = 'green' if c in GREEN else 'wood' if c in ('forest', 'wood', 'zoo') else 'pitch' if c in ('pitch', 'stadium') else 'paved' if c in ('pedestrian', 'plaza', 'retail', 'commercial') and r['subtype'] in ('pedestrian',) else None
            if r['g'].geom_type == 'Point' and c == 'tree': p = r['g']; rec.append(['tree', dm(p.x), dm(p.y)]) if play.buffer(30).contains(p) else 0; continue
            if c == 'tree_row' and 'Line' in r['g'].geom_type:
                for d in np.arange(0, r['g'].length, 8): p = r['g'].interpolate(d); rec.append(['tree', dm(p.x), dm(p.y)]) if play.contains(p) else 0
                continue
            if k:
                for q in polys(r['g'].intersection(window)):
                    if q.area > 12: rec.append([k, flat(q.simplify(.5).exterior.coords[:-1])])
                    if c in ('forest', 'wood', 'zoo') : rec.append(['wood', flat(q.simplify(2).exterior.coords[:-1])])
    for r in table('infrastructure'):
        c, g = r['class'], r['g']
        if not g.intersects(play): continue
        if c == 'parking' and 'Poly' in g.geom_type:
            for q in polys(g): rec.append(['paved', flat(q.simplify(.5).exterior.coords[:-1])])
        elif c in ('street_lamp', 'power_pole', 'fountain', 'artwork', 'bench', 'traffic_signals', 'bus_stop', 'communication_tower', 'mobile_phone_tower') and g.geom_type == 'Point': rec.append(['pt', c, dm(g.x), dm(g.y), name(r)])
        elif c in ('wall', 'fence', 'retaining_wall', 'hedge') and 'Line' in g.geom_type:
            for l in polys_lines(g.intersection(play).difference(corridor)): rec.append(['wall', c, flat(l.simplify(.3).coords)])
        elif c == 'viaduct' and 'Line' in g.geom_type and city == 'lag': rec.append(['railbridge', flat(g.coords)])
    rec.insert(0, ['city', city, lon0, lat0, HX, HZ, FAR, stats[0], stats[1]])
    with open(f'{OUT}/{city}.json', 'w') as f: f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rec) + '\n]\n')
    cnt = defaultdict(int)
    for r in rec: cnt[r[0]] += 1
    print(city, dict(cnt), 'mapped heights', stats, 'KB', os.path.getsize(f'{OUT}/{city}.json') // 1024, 'relief', round(float(H.min()), 1), round(float(H.max()), 1), 'water', [round(v, 1) for v in levels])


def polys_lines(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString': return [g] if g.length > 1.5 else []
    return [l for q in getattr(g, 'geoms', []) for l in polys_lines(q)]


for c in sys.argv[3:] or CENTRE: build(c)
