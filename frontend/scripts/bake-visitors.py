"""Build the Louvre visitor LODs from our player assets. Run from frontend
with gltfpack 0.23 on PATH. Does not modify the player or multiplayer models."""
import json
from pathlib import Path
import struct
import subprocess
import tempfile

models = Path('public/models')
for sex in ('male', 'female'):
    raw = (models / f'human_{sex}.glb').read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + size])
    binary = raw[20 + size:]
    # The crowd never runs or speaks. Keep eyes, hair, skin and clothing.
    doc['animations'] = [a for a in doc['animations'] if a['name'] in ('walk','agree','idle')]
    for node in doc['nodes']:
        if 'mesh' in node and any(part in node['name'].lower() for part in ('eyelash','eyeao','teeth','tongue','hair_1')):
            node.pop('mesh')
            node.pop('skin', None)
    for mat in doc['materials']:
        for field in ('normalTexture','occlusionTexture','emissiveTexture'):
            mat.pop(field, None)
        pbr = mat.setdefault('pbrMetallicRoughness', {})
        pbr.pop('metallicRoughnessTexture', None)
        pbr.update(metallicFactor=0, roughnessFactor=.8)
    # Remove the embedded maps no longer sampled by the crowd materials.
    def compact(refs, field, table):
        mapping = {}
        for ref in refs:
            old = ref[field]
            ref[field] = mapping.setdefault(old, len(mapping))
        doc[table] = [doc[table][i] for i in mapping]

    compact([n for n in doc['nodes'] if 'mesh' in n], 'mesh', 'meshes')
    compact([p for m in doc['meshes'] for p in m['primitives']], 'material', 'materials')
    maps = [m['pbrMetallicRoughness'].get('baseColorTexture') for m in doc['materials']]
    compact([m for m in maps if m], 'index', 'textures')
    compact(doc['textures'], 'source', 'images')
    encoded = json.dumps(doc, separators=(',',':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / 'visitor.glb'
        src.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 20+len(encoded)+len(binary), len(encoded), b'JSON') + encoded + binary)
        subprocess.run(['gltfpack','-i', str(src), '-o', str(models / f'visitor_{sex}.mo.glb'),
                        '-cc','-kn','-si','0.22','-sa','-at','12','-ar','12','-af','20'], check=True)
