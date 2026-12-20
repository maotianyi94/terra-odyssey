// node scripts/export-vehicles.mjs <output directory>
// Offline catalogue and interchange meshes; none of these files go in public/.
import { buildSync } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import * as T from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
const out = resolve(process.argv[2] || '.paris-cache/fleet');
mkdirSync(out, { recursive: true });
const src = "export * from './src/engine/VehicleAssets'; export {trainParts} from './src/engine/ParisTram';";
const bundle = (contents, platform) =>
  buildSync({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    platform,
    format: platform === 'node' ? 'esm' : 'iife',
    minify: true,
    write: false,
  }).outputFiles[0].text;
const { fleet, vehicle, trainParts } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle(src, 'node')).toString('base64')
);
globalThis.FileReader = class {
  readAsArrayBuffer(b) {
    b.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend();
    });
  }
};
const catalog = {
  bus: ['城市公交', 0x14958d],
  tram: ['T3b 有轨电车', 0x159b93],
  compact: ['两厢小车', 0xd1b78f],
  sedan: ['三厢轿车', 0x3a5875],
  estate: ['旅行车', 0x638281],
  suv: ['SUV', 0x929da7],
  coupe: ['双门跑车', 0xb62d2d],
  taxi: ['出租车', 0x30353e],
  van: ['厢式货车', 0xe0e5e9],
  bicycle: ['城市单车', 0xe89a28],
  motorcycle: ['摩托车', 0xe7553b],
};
const manifest = [];
for (const [id, [name, paint]] of Object.entries(catalog)) {
  const group = new T.Group(),
    tint = new T.Color(paint);
  function mesh(source) {
    // Use the same Three module as the exporter. Bake paint and retain roughness per finish.
    const g = new T.BufferGeometry();
    for (const key of ['position', 'normal', 'color'])
      g.setAttribute(key, new T.BufferAttribute(source.attributes[key].array, 3));
    const col = g.attributes.color,
      f = source.attributes.finish;
    for (let i = 0; i < col.count; i++) if (f.getX(i)) col.setXYZ(i, tint.r, tint.g, tint.b);
    const sets = new Map();
    const idx = source.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const j = idx[i],
        v = f.getY(j),
        e = f.getZ(j),
        k = v + '_' + e;
      if (!sets.has(k)) sets.set(k, { v, e, ids: [] });
      sets.get(k).ids.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    const materials = [],
      indices = [];
    for (const { v, e, ids } of sets.values()) {
      g.addGroup(indices.length, ids.length, materials.length);
      indices.push(...ids);
      materials.push(
        new T.MeshStandardMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          roughness: 0.89 - 0.92 * v,
          metalness: 0.52 * v,
          emissive: e === 1 ? 0x817663 : e === -1 ? 0x770606 : e === 2 ? 0xffb242 : 0,
        })
      );
    }
    g.setIndex(indices);
    return new T.Mesh(g, materials);
  }
  if (id === 'tram') {
    const parts = trainParts().map(mesh);
    for (let k = -6; k <= 6; k++) {
      const m = parts[Math.abs(k) === 6 ? 0 : k % 2 ? 3 : k === 0 ? 2 : 1].clone();
      m.name = (k % 2 ? 'joint' : 'module') + '_' + (k + 6);
      m.position.z = k * 3.19;
      if (k === -6) m.rotation.y = Math.PI;
      group.add(m);
    }
  } else group.add(mesh(vehicle(id)));
  group.name = id;
  const data = await new GLTFExporter().parseAsync(group, { binary: true });
  writeFileSync(join(out, id + '.glb'), new Uint8Array(data));
  manifest.push({
    id,
    name,
    bytes: data.byteLength,
    triangles: group.children.reduce((n, m) => n + m.geometry.index.count / 3, 0),
  });
}
writeFileSync(
  join(out, 'manifest.json'),
  JSON.stringify({ units: 'm', up: '+Y', forward: '+Z', models: manifest }, null, 2)
);
const demo = bundle(
  `
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {vehicle,fleet} from './src/engine/VehicleAssets'
import {trainParts} from './src/engine/ParisTram'
import {batch,coachMaterial,flush} from './src/engine/FleetRenderer'
const items=${JSON.stringify(catalog)}
const r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.05,180)
document.body.appendChild(r.domElement)
r.setPixelRatio(Math.min(devicePixelRatio,2))
s.background=new T.Color(0xe5e8ed)
const env=new T.PMREMGenerator(r)
s.environment=env.fromScene(new RoomEnvironment()).texture
s.environmentIntensity=.6
env.dispose()
const key=new T.DirectionalLight(0xfff7eb,2.15)
key.position.set(5,10,4)
s.add(key,new T.HemisphereLight(0xfffaff,0x7788a4,1))
const controls=new OrbitControls(cam,r.domElement)
controls.maxPolarAngle=Math.PI/2
controls.enablePan=false
const render=()=>r.render(s,cam)
controls.addEventListener('change',render)
const body=new T.Group(),mat=coachMaterial({value:0})
s.add(body)
const tex=document.createElement('canvas')
tex.width=tex.height=128
const ctx=tex.getContext('2d')
ctx.filter='blur(7px)';ctx.fillRect(15,13,98,102)
const shade=new T.Mesh(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,opacity:.51}))
s.add(shade)
function select(id){
 for(const m of body.children){m.geometry.dispose();m.dispose()}
 body.clear()
 const [name,color]=items[id]
 const train=id==='tram'
 const geos=train?trainParts():[vehicle(id)]
 const {W,H,L}=train?{W:2.62,H:4.08,L:44.36}:fleet[id]
 const parts=geos.map(g=>batch(g,mat,6))
 const o=new T.Object3D()
 for(let i=train?-6:0;i<=(train?6:0);i++){
  const m=parts[!train||Math.abs(i)===6?0:i%2?3:i===0?2:1]
  o.rotation.y=i===-6?Math.PI:0
  o.position.z=i*3.19;o.updateMatrix()
  m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,new T.Color(color))
 }
 parts.forEach(flush);body.add(...parts)
 shade.scale.set(W*1.59,1,L*1.39)
 const size=Math.max(L,H*1.76)*(train?.78:1)*Math.max(1,1.18/cam.aspect)
 controls.target.set(0,H*.49,0)
 cam.position.set((id==='bus'?-1:1)*size*1.24,H*.6+size*.34,size*.92)
 controls.minDistance=W*.68;controls.maxDistance=size*3.2
 controls.update()
 document.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.id===id))
 document.querySelector('h1').textContent=name
 document.querySelector('small').textContent='PARIS   /   '+id.toUpperCase()+'     •     '+L.toFixed(2)+' m'
 render()
}
for(const [id,[name]] of Object.entries(items)){
 const b=document.createElement('button');b.textContent=name;b.id=id;b.onclick=()=>select(id);document.querySelector('nav').append(b)
}
function resize(){r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();render()}
window.onresize=resize
resize();select('bus')
`,
  'browser'
);
writeFileSync(
  join(out, 'fleet.html'),
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Terra Odyssey · 巴黎车库</title><style>body{margin:0;color:#142b3a;font-family:system-ui,sans-serif}header,nav{position:absolute;left:4%;right:4%}header{top:5%;pointer-events:none}small{letter-spacing:2px;white-space:pre;font:12px monospace}h1{font-size:clamp(26px,4vw,50px);margin:5px 0}nav{bottom:5%;display:flex;gap:5px;justify-content:center;flex-wrap:wrap}button{border:none;background:#fff9;color:inherit;cursor:pointer;padding:9px 13px;border-radius:20px}button:hover{background:white}.active,.active:hover{background:#133848;color:white}span{float:right;font-size:12px}@media(max-width:650px){button{padding:6px 9px;font-size:12px}span{display:none}}</style><header><span>拖动旋转 · 滚轮或双指缩放</span><small></small><h1></h1></header><nav></nav><script>${demo.replaceAll('</script', '<\\/script')}</script></html>`
);
console.table(manifest);
