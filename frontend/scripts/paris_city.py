"""Bake the Paris city district (v2): street blocks with real heights, sidewalks,
roads, grass, paths, lamp and bench positions, split into square chunks.

Run from frontend/ with the directory holding the six z14 tiles (x-y.pbf):
    python scripts/paris_city.py <tiles-dir>
Then: node scripts/bake-city.mjs

Source and terms: public/paris/SOURCES.txt (OSM ODbL via OpenFreeMap/OpenMapTiles).
Requires Python 3, shapely 2, mapbox-vector-tile 2.
"""
from pathlib import Path
import gzip, json, math, statistics, sys
import mapbox_vector_tile
from shapely import affinity, geometry as geom, ops, make_valid
from shapely.strtree import STRtree

OUT = Path('public/paris')
OUT.mkdir(exist_ok=True)
CACHE = Path('.paris-cache')  # bake intermediate, not shipped with the app
CACHE.mkdir(exist_ok=True)
# Optional independent west tile. The central district stays byte-for-byte untouched.
# python scripts/paris_city.py <tiles-dir> --west && node scripts/bake-city.mjs --west
WEST = '--west' in sys.argv
TARGET = CACHE / ('west-v1.json' if WEST else 'city-v2.json')
CELL = 320.0
BOUNDARY = geom.box(-3650, -555, 445, 1580)
if WEST:
    BOUNDARY = geom.box(-4740, -555, -3650, 805)
PALACE = geom.box(-380, -177, 297, 153)
CORRIDOR = geom.LineString([(0, 0), (-230, 1), (-1186, -87), (-3302, -281)]).buffer(320)
if WEST:
    CORRIDOR = BOUNDARY
ETOILE = geom.Point(-3302, -281)
ETOILE_ISLAND = ETOILE.buffer(39.0, quad_segs=36)
ETOILE_RING = ETOILE.buffer(105.0, quad_segs=48).difference(ETOILE_ISLAND)
ETOILE_OUTER = ETOILE.buffer(128.0, quad_segs=48).difference(ETOILE.buffer(105.0, quad_segs=48))
CHAMPS_AXIS = geom.LineString([(-1260, -94), (-3200, -271)])
CHAMPS_WALK = CHAMPS_AXIS.buffer(35.0, cap_style=2)
EIFFEL = geom.Point(-2735, 1349)
# Courtyard and pyramid: handled by the hand-built palace, keep the city out.
PALACE_CUT = geom.box(-90, -140, 295, 145)
PATH_CUT = geom.box(-90, -61, 126, 60)

ROAD_WIDTH = {'motorway': 7, 'trunk': 7, 'primary': 6, 'secondary': 5, 'tertiary': 4, 'minor': 3, 'service': 2.4}
SIDEWALK = 5.5          # paved band around every block (metres)
LAMP_STEP = 26.0        # spacing of lamps along major roads
BENCH_STEP = 72.0

buildings = []          # (polygon, render_height)
roads, road_lines, paths, grass, water, bridges = [], [], [], [], [], []
raw_metros = []

tracks, stations = [], {}
for a in (range(8295, 8297) if WEST else range(8296, 8299)):
    for b in range(5635, 5637):
        def project(x, y, a=a, b=b):
            lon = (a + x / 4096) / 16384 * 360 - 180
            lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (b + y / 4096) / 16384))))
            return ((lon - 2.33585) * 73375, (48.86101 - lat) * 111207)
        raw = (Path(sys.argv[1]) / f'{a}-{b}.pbf').read_bytes()
        layers = mapbox_vector_tile.decode(gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw,
                                           default_options={'y_coord_down': True, 'transformer': project})
        for layer in ['building', 'landcover', 'transportation', 'water', 'poi']:
            if layer not in layers:
                continue
            for row in layers[layer]['features']:
                p = row['properties']
                kind = p.get('class')
                if p.get('brunnel') == 'tunnel' or int(p.get('layer', 0)) < 0:
                    continue
                obj = geom.shape(row['geometry'])
                for g in getattr(obj, 'geoms', [obj]):
                    if g.is_empty:
                        continue
                    g = affinity.rotate(g, -20.5, (0, 0))
                    # Preserve the two OSM running tracks separately, including the
                    # northern approach outside the playable boundary. Ignore sidings.
                    if WEST and a == 8295 and b == 5635:
                        if p.get('subclass') == 'tram' and g.length > 1000:
                            tracks.append(g)
                        if p.get('subclass') == 'tram_stop' and BOUNDARY.contains(g):
                            stations.setdefault(p['name'], []).append(g)
                    if not g.intersects(BOUNDARY):
                        continue
                    if layer == 'poi':
                        if p.get('subclass') == 'subway_entrance' and g.geom_type == 'Point':
                            raw_metros.append(g)
                        continue
                    if layer == 'building':
                        if g.area < 100 or g.area > 30000 or p.get('hide_3d'):
                            continue
                        if PALACE.contains(g.centroid) and g.centroid.y > -150:
                            continue
                        if g.distance(ETOILE) < 26 or g.distance(EIFFEL) < 75:
                            continue
                        if (not g.intersects(CORRIDOR) and g.distance(geom.Point(0, 0)) > 480
                                and g.distance(EIFFEL) > 400):
                            continue
                        buildings.append((g.buffer(0), float(p.get('render_height') or 20)))
                    elif layer == 'water':
                        if g.area >= 60 and g.distance(geom.Point(0, 0)) >= 48:
                            water.append(g.buffer(0))
                    elif layer == 'landcover':
                        if g.area > 120:
                            grass.append(g.buffer(0))
                    elif layer == 'transportation':
                        if kind == 'bridge' and g.area > 30:
                            bridges.append(g.buffer(0))
                        if g.geom_type != 'LineString' or p.get('indoor') or p.get('access') == 'no':
                            continue
                        if kind == 'path' and g.intersects(CORRIDOR) and g.length > 12:
                            paths.append(g.buffer(1.65, quad_segs=1))
                        if kind in ROAD_WIDTH:
                            if kind == 'service' and not g.intersects(CORRIDOR):
                                continue
                            w = ROAD_WIDTH[kind]
                            # Champs-Élysées carriageway is a grand 23 m Parisian boulevard (half-width 11.5 m).
                            if kind in ('primary', 'trunk') and g.intersects(CHAMPS_AXIS.buffer(16)):
                                w = 11.5
                            roads.append(g.buffer(w, quad_segs=1))
                            if kind in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'):
                                # Étoile roundabout ring carries 5-6 parallel lanes across r=42..102 m.
                                rw = 24.0 if (g.centroid.distance(ETOILE) < 92 and g.centroid.distance(ETOILE) > 45) else w
                                road_lines.append((g, rw, kind, int(p.get('oneway', 0) or 0)))

# --- Street blocks: dissolve parcels, keep courtyards, give each block one cornice height.
mass = ops.unary_union([g for g, _ in buildings]).buffer(1.2, quad_segs=1).buffer(-1.2, quad_segs=1)
mass = make_valid(mass.intersection(BOUNDARY).difference(PALACE_CUT).simplify(3))
tree = STRtree([g for g, _ in buildings])
heights = [h for _, h in buildings]


def polygons(g):
    if g.geom_type == 'Polygon':
        yield g
    else:
        for part in getattr(g, 'geoms', []):
            yield from polygons(part)


def ring(r):
    pts = list(r.coords)[:-1]
    return [round(t, 1) for pt in pts for t in pt]


def oriented(poly):
    # Exterior counter-clockwise, holes clockwise (in x/z with z down = shapely y).
    return geom.polygon.orient(poly, sign=1.0)


def hash01(*vals):
    h = 2166136261
    for v in vals:
        h = ((h ^ (int(v * 10) & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    return (h % 10007) / 10007.0


def cell_of(x, z):
    return (math.floor(x / CELL), math.floor(z / CELL))


blocks = []
for poly in polygons(mass):
    if poly.area < 210:
        continue
    poly = oriented(poly)
    idx = tree.query(poly, predicate='intersects')
    member = sorted(heights[i] for i in idx) or [20.0]
    # Courtyard annexes drag a plain median down; the street front is the taller part.
    rh = member[min(len(member) - 1, int(len(member) * 0.7))]
    # render_height is the roof ridge; the mansard (3.4 m) sits on top of the cornice.
    # Clamp to the Paris skyline rules so monuments and towers do not dominate.
    cornice = max(13.0, min(26.0, rh - 3.4))
    c = poly.centroid
    seed = hash01(c.x, c.y)
    blocks.append({
        'r': [ring(poly.exterior)] + [ring(h) for h in poly.interiors if geom.Polygon(h).area > 60],
        'h': round(cornice, 1),
        'bay': round(3.0 + 0.6 * seed, 2),
        'seed': round(seed, 3),
        'c': cell_of(c.x, c.y),
    })
print('blocks', len(blocks), 'cornice median', statistics.median(b['h'] for b in blocks))

# --- Ground layers.
# Merge the true 66 m-wide Place Charles de Gaulle cobblestone roundabout into road_u
# and carve out the raised 39 m circular granite island beneath the Arc de Triomphe.
road_u = make_valid(ops.unary_union(roads).union(ETOILE_RING).difference(ETOILE_ISLAND).intersection(BOUNDARY))
water_u = make_valid(ops.unary_union(water)) if water else geom.Polygon()
bridge_u = make_valid(ops.unary_union(bridges)) if bridges else geom.Polygon()
grass_u = make_valid(ops.unary_union(grass).difference(ETOILE.buffer(106.0)).intersection(BOUNDARY))
path_u = make_valid(ops.unary_union(paths).difference(ETOILE.buffer(106.0)).intersection(BOUNDARY)).difference(PATH_CUT)
blocks_u = make_valid(mass)
# Paved band around every block + Arc de Triomphe central granite island + Étoile outer promenade
# + wide Champs-Élysées granite sidewalks (stopping at carriageways, water and lawns).
sidewalk_u = make_valid(
    blocks_u.buffer(SIDEWALK, quad_segs=2).union(ETOILE_ISLAND).union(ETOILE_OUTER).union(CHAMPS_WALK)
    .difference(blocks_u).difference(road_u.buffer(0.15))
    .difference(water_u).difference(grass_u).difference(PALACE_CUT).intersection(BOUNDARY)
)


def clip_cells(area, simplify, min_area):
    """Clip flat polygons into chunk cells (cut edges are flush and invisible)."""
    out = {}
    if area.is_empty:
        return out
    x0, z0, x1, z1 = area.bounds
    for i in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1):
        for j in range(math.floor(z0 / CELL), math.floor(z1 / CELL) + 1):
            box = geom.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
            part = make_valid(area.intersection(box).simplify(simplify))
            polys = []
            for g in polygons(part):
                if g.area < min_area:
                    continue
                g = oriented(g)
                polys.append([ring(g.exterior)] + [ring(h) for h in g.interiors if geom.Polygon(h).area > 4])
            if polys:
                out[f'{i},{j}'] = polys
    return out


ground = {
    'road': clip_cells(road_u, 0.8, 6),
    'sidewalk': clip_cells(sidewalk_u, 0.6, 4),
    'grass': clip_cells(grass_u, 1.6, 10),
    'path': clip_cells(path_u, 1.0, 6),
}
for k, v in ground.items():
    print(k, 'cells', len(v), 'polys', sum(len(p) for p in v.values()))

# --- Street furniture along the major carriageways.
block_tree = STRtree(list(polygons(blocks_u)))
lamps, benches = [], []
blocked_area = road_u.union(water_u).union(blocks_u).union(PALACE_CUT)


def free(pt):
    return BOUNDARY.contains(pt) and not blocked_area.contains(pt) and pt.distance(ETOILE) > 106.0


seen = STRtree([])
placed = []
for line, w, kind, _ow in road_lines:
    if line.length < 20:
        continue
    for side in (-1, 1):
        try:
            off = line.offset_curve(side * (w + 1.1), quad_segs=2, join_style=2)
        except Exception:
            continue
        for g in getattr(off, 'geoms', [off]):
            if g.is_empty or g.length < 10:
                continue
            d = LAMP_STEP / 2
            while d < g.length:
                p = g.interpolate(d)
                q = g.interpolate(min(g.length, d + 1.0))
                yaw = math.atan2(q.x - p.x, q.y - p.y)
                if free(p) and all(math.hypot(p.x - a, p.y - b) > 12 for a, b in placed[-40:]):
                    lamps.append([round(p.x, 1), round(p.y, 1), round(yaw, 2)])
                    placed.append((p.x, p.y))
                d += LAMP_STEP
    if kind in ('primary', 'secondary'):
        for side in (-1, 1):
            try:
                off = line.offset_curve(side * (w + 3.2), quad_segs=2, join_style=2)
            except Exception:
                continue
            for g in getattr(off, 'geoms', [off]):
                d = BENCH_STEP / 2
                while d < g.length:
                    p = g.interpolate(d)
                    q = g.interpolate(min(g.length, d + 1.0))
                    if free(p):
                        benches.append([round(p.x, 1), round(p.y, 1), round(math.atan2(q.x - p.x, q.y - p.y), 2)])
                    d += BENCH_STEP
print('lamps', len(lamps), 'benches', len(benches))

# Orderly Parisian lamps around the Étoile outer promenade (r=107.2 m), never in the roundabout lanes.
for k in range(24):
    ang = (k + 0.5) * (2 * math.pi / 24)
    lx, lz = ETOILE.x + math.cos(ang) * 107.5, ETOILE.y + math.sin(ang) * 107.5
    p = geom.Point(lx, lz)
    if BOUNDARY.contains(p) and not blocked_area.contains(p):
        lamps.append([round(lx, 1), round(lz, 1), round(ang + math.pi / 2, 2)])

# --- Parisian street icons: real OSM Guimard Métro entrances & boulevard Morris columns.
metros, morris = [], []
road_line_tree = STRtree([r[0] for r in road_lines]) if road_lines else None
for pt in raw_metros:
    if not BOUNDARY.contains(pt) or PALACE_CUT.contains(pt) or water_u.contains(pt) or blocks_u.contains(pt):
        continue
    # If buffered carriageway slightly overlaps the entrance point, nudge onto nearest sidewalk.
    cand = pt
    if road_u.contains(cand):
        _, nearest_sw = ops.nearest_points(cand, sidewalk_u)
        if cand.distance(nearest_sw) <= 6.5 and free(nearest_sw):
            cand = nearest_sw
        else:
            continue
    if not free(cand):
        continue
    if any(math.hypot(cand.x - m[0], cand.y - m[1]) < 24 for m in metros):
        continue
    yaw = 0.0
    if road_line_tree is not None:
        near_idx = road_line_tree.nearest(cand)
        rl = road_lines[near_idx][0]
        proj = rl.project(cand)
        p0 = rl.interpolate(max(0.0, proj - 1.0))
        p1 = rl.interpolate(min(rl.length, proj + 1.0))
        yaw = math.atan2(p1.x - p0.x, p1.y - p0.y)
    metros.append([round(cand.x, 1), round(cand.y, 1), round(yaw, 2)])

MORRIS_STEP = 140.0
for line, w, kind, _ow in road_lines:
    if kind not in ('primary', 'secondary') or line.length < 40:
        continue
    for side in (-1, 1):
        try:
            off = line.offset_curve(side * (w + 2.4), quad_segs=2, join_style=2)
        except Exception:
            continue
        for g in getattr(off, 'geoms', [off]):
            d = MORRIS_STEP * 0.45
            while d < g.length:
                p = g.interpolate(d)
                q = g.interpolate(min(g.length, d + 1.0))
                if (free(p)
                        and all(math.hypot(p.x - m[0], p.y - m[1]) > 75 for m in morris)
                        and all(math.hypot(p.x - m[0], p.y - m[1]) > 14 for m in metros)
                        and all(math.hypot(p.x - a[0], p.y - a[1]) > 6 for a in lamps)):
                    morris.append([round(p.x, 1), round(p.y, 1), round(math.atan2(q.x - p.x, q.y - p.y), 2)])
                d += MORRIS_STEP
print('metros', len(metros), 'morris', len(morris))

# --- Road graph: traffic lanes, signalised junctions, crosswalks.
ETOILE_R = 140.0
segs = []
for line, w, kind, ow in road_lines:
    g = line.intersection(BOUNDARY)
    for part in getattr(g, 'geoms', [g]):
        if part.geom_type == 'LineString' and part.length > 1:
            segs.append((part, w, kind, ow))
# Node every line against all others so junctions become shared vertices.
noded = ops.unary_union([s[0] for s in segs])
seg_tree = STRtree([s[0] for s in segs])
node_ids, nodes = {}, []


def node_of(pt):
    key = (round(pt[0] / 1.5), round(pt[1] / 1.5))
    if key not in node_ids:
        node_ids[key] = len(nodes)
        nodes.append({'x': round(pt[0], 1), 'z': round(pt[1], 1), 'e': []})
    return node_ids[key]


edges = []
for piece in getattr(noded, 'geoms', [noded]):
    if piece.length < 2:
        continue
    mid = piece.interpolate(0.5, normalized=True)
    best, bd = None, 1e9
    for i in seg_tree.query(mid.buffer(1.0)):
        d = segs[i][0].distance(mid)
        if d < bd:
            best, bd = i, d
    if best is None or bd > 1.0:
        continue
    _, w, kind, ow = segs[best]
    # Keep the original digitising direction for one-way streets.
    src = segs[best][0]
    if ow and src.project(geom.Point(piece.coords[0])) > src.project(geom.Point(piece.coords[-1])):
        piece = geom.LineString(list(piece.coords)[::-1])
    pts = list(piece.simplify(0.6).coords)
    if ow == -1:  # one-way against the digitising direction
        pts = pts[::-1]
    a, b = node_of(pts[0]), node_of(pts[-1])
    if a == b:
        continue
    ei = len(edges)
    edges.append({'a': a, 'b': b, 'w': w, 'ow': 1 if ow else 0,
                  'p': [round(t, 1) for pt in pts for t in pt]})
    nodes[a]['e'].append(ei)
    nodes[b]['e'].append(ei)


def arm_dir(ei, ni):
    e = edges[ei]
    p = e['p']
    if e['a'] == ni:
        x0, z0, x1, z1 = p[0], p[1], p[2], p[3]
    else:
        x0, z0, x1, z1 = p[-2], p[-1], p[-4], p[-3]
    l = math.hypot(x1 - x0, z1 - z0) or 1
    return (x1 - x0) / l, (z1 - z0) / l


crosswalks, signals = [], []


def near(lst, x, z, d):
    return any(math.hypot(x - a[0], z - a[1]) < d for a in lst[-60:])


# Junctions of a dual carriageway sit a few metres apart: share one signal clock per cluster.
sig_groups = []
for ni, n in enumerate(nodes):
    n['sig'] = 0
    if len(n['e']) < 3:
        continue
    if math.hypot(n['x'] - ETOILE.x, n['z'] - ETOILE.y) < ETOILE_R:
        continue  # the Étoile ring runs without lights
    arms = [(ei, arm_dir(ei, ni)) for ei in n['e']]
    # Two signal phases: split arm bearings (mod 180°) at the two widest gaps.
    angs = sorted(((math.atan2(d[1], d[0]) % math.pi, ei) for ei, d in arms))
    gaps = sorted((((angs[(i + 1) % len(angs)][0] - angs[i][0]) % math.pi, i) for i in range(len(angs))), reverse=True)
    cut1 = gaps[0][1]
    cut2 = gaps[1][1] if len(gaps) > 1 else (cut1 + len(angs) // 2) % len(angs)
    order = [angs[(cut1 + 1 + k) % len(angs)][1] for k in range(len(angs))]
    span = (cut2 - cut1) % len(angs)
    phase = {ei: (0 if k < max(1, span) else 1) for k, ei in enumerate(order)}
    n['sig'] = 1
    grp = next((g for g in sig_groups if math.hypot(nodes[g]['x'] - n['x'], nodes[g]['z'] - n['z']) < 40), None)
    if grp is None:
        sig_groups.append(ni)
        grp = ni
    n['grp'] = grp
    widest = max(edges[ei]['w'] for ei in n['e'])
    n['arm'] = []
    for ei, (ux, uz) in arms:
        w = edges[ei]['w']
        d = widest + 2.8
        cx, cz = n['x'] + ux * d, n['z'] + uz * d
        stop = d + 2.6
        n['arm'].append([ei, phase[ei], round(stop, 1)])
        if blocks_u.contains(geom.Point(cx, cz)) or water_u.contains(geom.Point(cx, cz)) or near(crosswalks, cx, cz, 7):
            continue
        crosswalks.append([round(cx, 1), round(cz, 1), round(math.atan2(ux, uz), 3), w])
        # Pole on the right of traffic approaching the junction (right-hand traffic).
        rx, rz = uz, -ux
        sx, sz = n['x'] + ux * stop + rx * (w + 0.9), n['z'] + uz * stop + rz * (w + 0.9)
        if not blocks_u.contains(geom.Point(sx, sz)) and not near(signals, sx, sz, 6):
            signals.append([round(sx, 1), round(sz, 1), round(math.atan2(ux, uz), 3), grp, phase[ei]])
for n in nodes:
    n.setdefault('arm', [])
    n.setdefault('grp', -1)
print('road edges', len(edges), 'nodes', len(nodes), 'signal nodes', sum(n['sig'] for n in nodes),
      'crosswalks', len(crosswalks), 'signal heads', len(signals))

extra = {}
if WEST:
    assert len(tracks) == 2 and len(stations) == 3
    routes = []
    for track in sorted(tracks, key=lambda line: line.centroid.x):
        if track.coords[0][1] > track.coords[-1][1]:
            track = geom.LineString(list(track.coords)[::-1])
        stops = []
        for name, points in stations.items():
            pt = min(points, key=track.distance)
            assert track.distance(pt) < 2
            stops.append([round(track.project(pt), 2), name])
        routes.append(dict(path=[[round(x, 2), round(z, 2)] for x, z in track.coords], stops=sorted(stops)))
    extra['tram'] = routes
    # Keep street furniture out of the rolling envelope.
    clear = ops.unary_union(tracks).buffer(3.4)
    for furniture in (lamps, benches, metros, morris, signals):
        furniture[:] = [f for f in furniture if not clear.contains(geom.Point(*f[:2]))]
    sidewalk_u = sidewalk_u.difference(clear)
    ground['sidewalk'] = clip_cells(sidewalk_u, 0.6, 4)
TARGET.write_text(json.dumps({
    **extra, 'cell': CELL, 'blocks': blocks, 'ground': ground, 'lamps': lamps, 'benches': benches,
    'metros': metros, 'morris': morris,
    'road': {'nodes': nodes, 'edges': edges}, 'crosswalks': crosswalks, 'signals': signals,
}, separators=(',', ':')))
print('wrote', TARGET, TARGET.stat().st_size, 'bytes')
