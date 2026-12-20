"""Bake the Seine: sunken river with quay walls, bridge specs, boat route and landings.

Reads public/paris/banks.json (river + bridge decks, local metres, see SOURCES.txt) and
writes src/data/parisSeine.json for src/engine/ParisSeine.ts.
Run from frontend/:  python scripts/paris_seine.py
Requires shapely 2.
"""
import json, math
from pathlib import Path
from shapely import geometry as geom, ops, make_valid
from shapely.geometry import LineString, Point, Polygon

src = json.loads(Path('public/paris/banks.json').read_text())
BOUNDARY = geom.box(-3650, -555, 445, 1580)
QUAY = 5.0       # width of the lower quay (bas-port) along both banks


def poly(p):
    ring = lambda r: [(r[i], r[i + 1]) for i in range(0, len(r), 2)]
    return Polygon(ring(p[0]), [ring(h) for h in p[1:]])


def flat(coords):
    return [round(t, 1) for pt in coords for t in pt]


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [x for part in getattr(g, 'geoms', []) for x in polys(part)]


def encode(p):
    p = geom.polygon.orient(p, 1.0)
    return [flat(list(p.exterior.coords)[:-1])] + [flat(list(h.coords)[:-1]) for h in p.interiors]


waters = [poly(p) for p in src['water']]
river = max(waters, key=lambda g: g.area).buffer(0)
bridges = [poly(p).buffer(0) for p in src['bridge']]
print('river area', int(river.area), 'bridges', len(bridges))

# Walls follow the river outline except where it was clipped by the data boundary.
edge = BOUNDARY.exterior.buffer(0.6)


def wall_lines(g):
    out = []
    for p in polys(g):
        for ring in [p.exterior, *p.interiors]:
            line = LineString(ring.coords).difference(edge)
            for part in getattr(line, 'geoms', [line]):
                if part.length > 2:
                    out.append(flat(part.simplify(0.4).coords))
    return out


inner = make_valid(river.buffer(-QUAY, join_style=2))
quay = make_valid(river.difference(inner))
outer_walls = wall_lines(river)
inner_walls = wall_lines(inner)
# Parapets on the street edge, interrupted where a bridge meets the bank.
bridge_u = ops.unary_union([b.buffer(1.5) for b in bridges])
parapets = []
for line in outer_walls:
    ls = LineString([(line[i], line[i + 1]) for i in range(0, len(line), 2)]).difference(bridge_u)
    for part in getattr(ls, 'geoms', [ls]):
        if part.length > 3:
            parapets.append(flat(part.coords))

# Bridge specs: principal axis from the minimum rotated rectangle, crossing over open water.
STYLE = {  # nearest known bridge centre -> (style, arches)
    (219, 223): ('iron', 7),        # Pont des Arts
    (-137, 249): ('stone', 3),      # Pont du Carrousel
    (-372, 243): ('stone', 5),      # Pont Royal
    (-797, 205): ('steel', 1),      # Passerelle L\u00e9opold-S\u00e9dar-Senghor
    (-1210, 171): ('stone', 5),     # Pont de la Concorde
    (-1637, 298): ('alexandre', 1), # Pont Alexandre III
    (-1849, 386): ('stone', 3),     # Pont des Invalides
    (-2438, 620): ('steel', 1),     # Pont de l'Alma
    (-2735, 838): ('stone', 5),     # Pont d'I\u00e9na
}
specs, landings, centres = [], [], []
for b in bridges:
    rect = b.minimum_rotated_rectangle
    pts = list(rect.exterior.coords)[:4]
    e1 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
    e2 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
    l1, l2 = math.hypot(*e1), math.hypot(*e2)
    ax = e1 if l1 >= l2 else e2
    L, W = max(l1, l2), min(l1, l2)
    ux, uz = ax[0] / L, ax[1] / L
    c = rect.centroid
    # Interval of the axis over open water (relative to the centre).
    probe = LineString([(c.x - ux * L, c.y - uz * L), (c.x + ux * L, c.y + uz * L)])
    cross = probe.intersection(river)
    if cross.is_empty:
        continue
    ts = []
    for part in getattr(cross, 'geoms', [cross]):
        for x, z in part.coords:
            ts.append((x - c.x) * ux + (z - c.y) * uz)
    t0, t1 = max(min(ts), -L / 2), min(max(ts), L / 2)
    key = min(STYLE, key=lambda k: math.hypot(k[0] - c.x, k[1] - c.y))
    style, arches = STYLE[key] if math.hypot(key[0] - c.x, key[1] - c.y) < 60 else ('stone', 3)
    # OSM deck outlines include ramps; clamp the masonry width to the real deck width.
    deck = {'iron': 11, 'steel': 16, 'alexandre': 40, 'stone': 34}[style]
    specs.append({'c': [round(c.x, 1), round(c.y, 1)], 'yaw': round(-math.atan2(uz, ux), 4),
                  'L': round(L, 1), 'W': round(min(W, deck), 1), 't0': round(t0, 1), 't1': round(t1, 1),
                  'style': style, 'n': arches})
    mid = (t0 + t1) / 2  # the boat threads the middle arch, centred on the open water
    centres.append((c.x + ux * mid, c.y + uz * mid))
    for t in (t0 - 6, t1 + 6):
        landings.append([round(c.x + ux * t, 1), round(c.y + uz * t, 1)])

# Boat route: through bridge centres between Pont des Arts and I\u00e9na, re-centred on the river.
route = sorted([p for p in centres if -2800 < p[0] < 260], key=lambda p: -p[0])
dense = []
for a, b in zip(route, route[1:]):
    for k in range(4):
        t = k / 4
        dense.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
dense.append(route[-1])
path = []
for i, (x, z) in enumerate(dense):
    j0, j1 = max(0, i - 1), min(len(dense) - 1, i + 1)
    dx, dz = dense[j1][0] - dense[j0][0], dense[j1][1] - dense[j0][1]
    l = math.hypot(dx, dz) or 1
    nx, nz = -dz / l, dx / l
    cut = LineString([(x - nx * 400, z - nz * 400), (x + nx * 400, z + nz * 400)]).intersection(river)
    parts = [g for g in getattr(cut, 'geoms', [cut]) if not g.is_empty]
    if parts and i % 4 != 0:  # keep exact bridge centres so the boat threads the middle arch
        best = min(parts, key=lambda g: g.distance(Point(x, z)))
        m = best.interpolate(0.5, normalized=True)
        x, z = m.x, m.y
    path += [round(x, 1), round(z, 1)]

out = {
    'waterY': -6.2, 'quayY': -4.4,
    'water': [encode(p) for p in polys(inner)],
    'quay': [encode(p) for p in polys(quay)],
    'outerWalls': outer_walls, 'innerWalls': inner_walls, 'parapets': parapets,
    'bridges': specs, 'landings': landings, 'path': path,
}
Path('src/data/parisSeine.json').write_text(json.dumps(out, separators=(',', ':')))
print('bridges', len(specs), 'path pts', len(path) // 2, 'parapets', len(parapets),
      'size', Path('src/data/parisSeine.json').stat().st_size)
for s in specs:
    print(s['style'], s['n'], s['c'], 'L', s['L'], 'W', s['W'], 'cross', s['t0'], s['t1'])
