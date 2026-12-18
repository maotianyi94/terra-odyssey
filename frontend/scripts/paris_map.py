"""Bake Paris vector polygons. Python 3, shapely 2, mapbox-vector-tile 2.
Run from frontend with a directory containing the six 14/x/y.pbf tiles
named x-y.pbf. Source and terms are recorded in public/paris/SOURCES.txt.
"""
from pathlib import Path
import gzip, json, math, sys
import mapbox_vector_tile
from shapely import affinity, geometry as geom, ops, make_valid

out = Path('public/paris')
out.mkdir(exist_ok=True)
boundary = geom.box(-3650, -555, 445, 1580)
palace = geom.box(-380,-177,297,153)
corridor = geom.LineString([(0,0),(-230,1),(-1186,-87),(-3302,-281)]).buffer(320)
river = []
features = dict(water=[], bridge=[], grass=[], path=[], road=[], block=[])
blocks = []
for a in range(8296,8299):
    for b in range(5635,5637):
        def project(x,y):
            lon=(a+x/4096)/16384*360-180
            lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(b+y/4096)/16384))))
            return ((lon-2.33585)*73375,(48.86101-lat)*111207)
        raw = (Path(sys.argv[1])/f'{a}-{b}.pbf').read_bytes()
        layers = mapbox_vector_tile.decode(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw,
            default_options={'y_coord_down':True,'transformer':project})
        for layer in ['building','landcover','transportation','water']:
            for row in layers[layer]['features']:
                p=row['properties']
                kind=p.get('class')
                if p.get('brunnel')=='tunnel' or int(p.get('layer',0))<0: continue
                obj=geom.shape(row['geometry'])
                for g in getattr(obj,'geoms',[obj]):
                    if g.is_empty: continue
                    g=affinity.rotate(g,-20.5,(0,0))
                    if not g.intersects(boundary): continue
                    if layer=='building':
                        if g.area<100 or g.area>30000 or p.get('hide_3d'):continue
                        if palace.contains(g.centroid) and g.centroid.y>-150:continue
                        if g.distance(geom.Point(-3302,-281))<26 or g.distance(geom.Point(-2735,1349))<75: continue
                        if not g.intersects(corridor) and g.distance(geom.Point(0,0))>480 and g.distance(geom.Point(-2735,1349))>400:continue
                        blocks.append(g.buffer(0))
                    elif layer=='water':
                        if g.area<60: continue
                        if g.distance(geom.Point(0,0))<48: continue
                        river.append(g.buffer(0))
                    elif layer=='landcover':
                        if g.area>120: features['grass'].append(g.buffer(0))
                    elif layer=='transportation':
                        if kind=='bridge' and g.area>30: features['bridge'].append(g.buffer(0))
                        if g.geom_type!='LineString' or p.get('indoor') or p.get('access')=='no': continue
                        if kind=='path' and g.intersects(corridor) and g.length>12:
                            features['path'].append(g.buffer(1.65,quad_segs=1))
                        if kind in ['primary','secondary','tertiary','minor','trunk','motorway']:
                            features['road'].append(g.buffer({'primary':6,'secondary':5,'tertiary':4}.get(kind,3),quad_segs=1))
features['water']=river
# Merge detached parcels into street blocks but retain courtyards and carriageways.
features['block']=[ops.unary_union(blocks).buffer(1.2,quad_segs=1).buffer(-1.2,quad_segs=1)]
def polygons(g):
    if g.geom_type=='Polygon': yield g
    else:
        for part in getattr(g,'geoms',[]): yield from polygons(part)
def ring(r):
    return [round(t,1) for pt in list(r.coords)[:-1] for t in pt]
for k,items in features.items():
    area=ops.unary_union(items).intersection(boundary)
    if k=='path': area=area.difference(geom.box(-90,-61,126,60))
    if k=='block': area=area.difference(geom.box(-90,-140,295,145))
    result=[]
    for g in polygons(make_valid(area.simplify({'block':3,'water':1,'bridge':0.5}.get(k,1.6)))):
        if g.area < (210 if k=='block' else 10):continue
        result.append([ring(g.exterior)]+[ring(h) for h in g.interiors if geom.Polygon(h).area>60])
    features[k]=result
    print(k,len(result))
for name,keys in [('banks',['water','bridge']),('streets',['road','path','grass','block'])]:
    (out/(name+'.json')).write_text(json.dumps({k:features[k] for k in keys},separators=(',',':')))
