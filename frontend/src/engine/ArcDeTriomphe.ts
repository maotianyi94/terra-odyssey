import * as T from 'three';
import { limestoneGLSL } from './PalaceStone';
import { stone } from './ParisGeometry';
import { paris } from '../data/paris';

// Arc de Triomphe de l'Étoile at true dimensions (Chalgrin, 1806–1836):
//   49.54 m high, 44.82 m wide, 22.21 m deep.
//   Main arch (Champs-Élysées ↔ Grande-Armée axis) 14.62 m wide, 29.19 m to the crown.
//   Transverse arches through the piers 8.44 m wide, 18.68 m to the crown.
// The four high-relief groups use CC0 photographs (Wikimedia Commons, Jebulon), see
// public/landmarks/arc/credits.txt. Everything else (courses, Greek-key band, archivolts,
// Grande Frise, cornice with modillions, attic with its 30 shields, coffered vaults) is
// modelled or shaded procedurally.
//
// Local frame: +x points along the Champs-Élysées towards Concorde, z across, y up.

export const ARC = {
  depth: 22.21,
  width: 44.82,
  height: 49.54,
  mainHalf: 7.31,
  mainSpring: 21.88,
  sideHalf: 4.22,
  sideSpring: 14.46,
};
const HX = ARC.depth / 2; // 11.105
const HZ = ARC.width / 2; // 22.41
const PIER_Z = (ARC.mainHalf + HZ) / 2; // centre of each pier across the width

// Yaw so local +x follows the Champs-Élysées from the Étoile to Concorde.
const dx = paris.concorde[0] - paris.etoile[0],
  dz = paris.concorde[1] - paris.etoile[1];
export const ARC_YAW = -Math.atan2(dz, dx);

/** Point in arch-local coordinates. */
export function arcLocal(x: number, z: number): [number, number] {
  const px = x - paris.etoile[0],
    pz = z - paris.etoile[1];
  const c = Math.cos(ARC_YAW),
    s = Math.sin(ARC_YAW);
  // inverse of R_y(yaw): local = R_y(-yaw) * world
  return [px * c - pz * s, px * s + pz * c];
}

/** Solid masonry of the arch (piers), leaving the main and transverse passages free. */
export function arcBlocked(x: number, z: number, r: number) {
  const [lx, lz] = arcLocal(x, z);
  if (Math.abs(lx) > HX + 0.3 + r || Math.abs(lz) > HZ + 0.3 + r) return false;
  if (Math.abs(lz) < ARC.mainHalf - r) return false; // main passage
  if (Math.abs(lx) < ARC.sideHalf - r) return false; // transverse passage
  return true;
}

// ---------------------------------------------------------------- materials
// All arch materials pattern the stone in arch-local metres, so courses line up across meshes.
const arcInv = { value: new T.Matrix4() };
function archStone(mineral: T.Texture, tint = 1) {
  const m = new T.MeshStandardMaterial({ color: new T.Color(0.86 * tint, 0.83 * tint, 0.77 * tint), roughness: 0.88 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uArcInv = arcInv;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uArcInv; varying vec3 vArcW; varying vec3 vArcN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        mat4 arcM = modelMatrix;
        #ifdef USE_INSTANCING
          arcM = modelMatrix * instanceMatrix;
        #endif
        vArcW = (uArcInv * arcM * vec4(transformed, 1.)).xyz;
        vArcN = normalize(mat3(uArcInv * arcM) * objectNormal);`
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vArcW; varying vec3 vArcN;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 an = abs(vArcN);
        vec2 ap = an.x > .5 ? vArcW.zy : an.z > .5 ? vArcW.xy : vArcW.xz;
        float y = vArcW.y;
        vec3 st = limestone(ap * vec2(.82, 1.), y, .55);
        // Soot and rain streaks below every projecting band, cleaner high up.
        float under = 0.;
        under += smoothstep(1.4, 0., 21.3 - y) * step(y, 21.3);
        under += smoothstep(1.8, 0., 34.2 - y) * step(y, 34.2);
        under += smoothstep(1.2, 0., 46.7 - y) * step(y, 46.7);
        float streak = max(0., mineral(vec2(ap.x * 6., y * .25)) + .1);
        diffuseColor.rgb *= st * (1. - .16 * under - .1 * streak * smoothstep(3., 30., y) - .12 * (1. - smoothstep(0., 2.5, y)));`
      );
  };
  m.customProgramCacheKey = () => 'arc-stone-' + tint;
  return m;
}

/** Procedural carved band: Greek key (kind 0), figure frieze (1), framed relief panel (2). */
function carved(mineral: T.Texture, kind: 0 | 1 | 2) {
  const m = new T.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCUv;').replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\nvCUv = uv;'
    );
    s.uniforms.uKind = { value: kind };
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vCUv; uniform int uKind;\n${limestoneGLSL}
        float meander(vec2 p){ // unit cell 1x1, classic Greek key
          vec2 c = fract(p); vec2 i = floor(p);
          float w = .18;
          float l = 0.;
          l = max(l, step(c.y, w));                       // bottom bar
          l = max(l, step(1.-w, c.y) * step(c.x, .82));   // top bar
          l = max(l, step(c.x, w) * step(c.y, .82));      // left post
          l = max(l, step(.82-w, c.x) * step(.36, c.y) * step(c.y, .82)); // inner right post
          l = max(l, step(.36, c.y) * step(c.y, .36+w) * step(.36, c.x) * step(c.x, .82)); // inner bar
          return l;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 uv = vCUv;
        float shade = 1.;
        if (uKind == 0) {
          // band uv.x spans the band length in metres / 1, uv.y 0..1
          float k = meander(vec2(uv.x / .9, uv.y * 1.05 - .02));
          shade = mix(.72, 1.05, k);
        } else if (uKind == 1) {
          // continuous procession of figures: vertical blobs with rhythm ~0.9 m
          float x = uv.x, yy = uv.y;
          float fig = smoothstep(.25, .0, abs(fract(x / .9 + .15 * mineral(vec2(floor(x / .9), 2.))) - .5) - .18 + .2 * (1. - yy));
          float head = smoothstep(.08, .0, length(vec2((fract(x / .9 + .15 * mineral(vec2(floor(x / .9), 2.))) - .5) * .9, (yy - .82) * 2.1)) - .09);
          float folds = mineral(vec2(x * 5., yy * 9.)) * .35;
          shade = .78 + .32 * max(fig * (.8 + folds), head);
          if (yy < .08 || yy > .94) shade = 1.05;
        } else {
          // framed relief panel: moulded frame + crowded composition
          vec2 q = uv;
          float frame = step(min(min(q.x, 1.-q.x), min(q.y, 1.-q.y)), .06);
          float comp = mineral(q * vec2(7., 4.)) * .6 + mineral(q * vec2(19., 11.)) * .35;
          float bodies = smoothstep(.1, .5, comp + .25 * sin(q.x * 31.) * (1. - q.y));
          shade = frame > .5 ? 1.08 : .74 + .32 * bodies;
        }
        diffuseColor.rgb *= shade * (1. + .25 * mineral(uv * 37.));`
      );
  };
  m.customProgramCacheKey = () => 'arc-carved-' + kind;
  return m;
}

function cofferMaterial(mineral: T.Texture, lengthM: number, arcM: number) {
  const m = new T.MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.9, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uSize = { value: new T.Vector2(arcM, lengthM) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCUv;').replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\nvCUv = uv;'
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vCUv; uniform vec2 uSize;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p = vCUv * uSize / 1.7;
        vec2 c = abs(fract(p) - .5);
        float rib = step(.38, max(c.x, c.y));
        float step1 = step(.3, max(c.x, c.y));
        float rose = smoothstep(.13, .05, length(fract(p) - .5));
        float petals = rose * (.6 + .4 * sin(atan(fract(p).y - .5, fract(p).x - .5) * 8.));
        float shade = rib > .5 ? 1.0 : step1 > .5 ? .8 : .62 + .5 * petals;
        diffuseColor.rgb *= shade * (1. + .2 * mineral(vCUv * uSize * 3.));`
      );
  };
  m.customProgramCacheKey = () => 'arc-coffer-' + lengthM;
  return m;
}

// ---------------------------------------------------------------- geometry helpers
function boxUV(w: number, h: number, d: number) {
  // Box whose UV.x runs along the longest horizontal side in metres (for carved bands).
  const g = new T.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as T.BufferAttribute;
  const pos = g.attributes.position as T.BufferAttribute;
  const nor = g.attributes.normal as T.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nor.getX(i)), nz = Math.abs(nor.getZ(i));
    const along = nx > 0.5 ? pos.getZ(i) + d / 2 : nz > 0.5 ? pos.getX(i) + w / 2 : pos.getX(i);
    uv.setXY(i, along, (pos.getY(i) + h / 2) / h);
  }
  return g;
}

export interface BuiltArc {
  group: T.Group;
  update(x: number, z: number): void;
  setNight?(night: number): void;
  tick(elapsed: number): void;
}

export function buildArcDeTriomphe(parent: T.Group, mineral: T.Texture): BuiltArc {
  const group = new T.Group();
  group.name = 'arc-de-triomphe';
  group.position.set(paris.etoile[0], 0, paris.etoile[1]);
  group.rotation.y = ARC_YAW;
  parent.add(group);

  const stoneM = archStone(mineral);
  const paleM = archStone(mineral, 1.06);
  const keyM = carved(mineral, 0);
  const friezeM = carved(mineral, 1);
  const panelM = carved(mineral, 2);
  const add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, shadow = true) => {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (m: T.Material, x: number, y0: number, y1: number, z: number, w: number, d: number, uv = false) =>
    add(uv ? boxUV(w, y1 - y0, d) : new T.BoxGeometry(w, y1 - y0, d), m, x, (y0 + y1) / 2, z);

  // --- Piers with the transverse arch (profile in x/y, extruded across z)
  const pier = new T.Shape();
  pier.moveTo(-HX, 0);
  pier.lineTo(-ARC.sideHalf, 0);
  pier.lineTo(-ARC.sideHalf, ARC.sideSpring);
  pier.absarc(0, ARC.sideSpring, ARC.sideHalf, Math.PI, 0, true);
  pier.lineTo(ARC.sideHalf, 0);
  pier.lineTo(HX, 0);
  pier.lineTo(HX, ARC.mainSpring);
  pier.lineTo(-HX, ARC.mainSpring);
  pier.closePath();
  const pierGeo = new T.ExtrudeGeometry(pier, { depth: HZ - ARC.mainHalf, bevelEnabled: false, curveSegments: 20 });
  add(pierGeo, stoneM, 0, 0, ARC.mainHalf);
  add(pierGeo, stoneM, 0, 0, -HZ);

  // --- Upper mass with the main arch (profile across z/y, extruded along x)
  const TOP = 31.0;
  const upper = new T.Shape();
  upper.moveTo(-HZ, ARC.mainSpring);
  upper.lineTo(-ARC.mainHalf, ARC.mainSpring);
  upper.absarc(0, ARC.mainSpring, ARC.mainHalf, Math.PI, 0, true);
  upper.lineTo(HZ, ARC.mainSpring);
  upper.lineTo(HZ, TOP);
  upper.lineTo(-HZ, TOP);
  upper.closePath();
  const upperGeo = new T.ExtrudeGeometry(upper, { depth: ARC.depth, bevelEnabled: false, curveSegments: 28 });
  const upperMesh = add(upperGeo, stoneM, -HX, 0, 0);
  upperMesh.rotation.y = Math.PI / 2; // shape x → world -z, extrusion → world +x
  upperMesh.position.set(-HX, 0, 0);

  // --- Coffered vaults (half cylinders seen from inside). CylinderGeometry: axis y,
  // theta in [-pi/2, pi/2] keeps the +z half; remap axes so that half opens downwards.
  const vault = (r: number, len: number, along: 'x' | 'z', cx: number, cz: number, spring: number) => {
    const g = new T.CylinderGeometry(r - 0.03, r - 0.03, len, 36, 1, true, -Math.PI / 2, Math.PI);
    const m4 = new T.Matrix4();
    if (along === 'x') m4.set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1); // (x,y,z) -> (y,z,x)
    else m4.set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1); // (x,y,z) -> (x,z,y)
    g.applyMatrix4(m4);
    const mesh = new T.Mesh(g, cofferMaterial(mineral, len, Math.PI * r));
    mesh.position.set(cx, spring, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  vault(ARC.mainHalf, ARC.depth, 'x', 0, 0, ARC.mainSpring);
  for (const sign of [-1, 1]) vault(ARC.sideHalf, HZ - ARC.mainHalf, 'z', 0, sign * PIER_Z, ARC.sideSpring);

  // --- Base plinth, impost and Greek-key band round each pier
  for (const sign of [-1, 1]) {
    const zc = sign * PIER_Z,
      dzp = HZ - ARC.mainHalf;
    box(paleM, 0, 0, 1.55, zc, ARC.depth + 0.5, dzp + 0.5);
    box(paleM, 0, 1.55, 1.9, zc, ARC.depth + 0.3, dzp + 0.3);
    box(keyM, 0, 20.25, 21.25, zc, ARC.depth + 0.16, dzp + 0.16, true);
    box(paleM, 0, 21.25, 21.6, zc, ARC.depth + 0.5, dzp + 0.5);
    box(paleM, 0, 21.6, 22.15, zc, ARC.depth + 0.8, dzp + 0.8);
    // Transverse-arch impost on the short faces
    for (const sx of [-1, 1]) box(paleM, sx * (ARC.sideHalf + 3.44), 14.05, 14.6, sign * (HZ + 0.15), 6.9, 0.32);
  }

  // --- Archivolts and keystones
  const archivolt = (r: number, spring: number, plane: 'zy' | 'xy', offset: number) => {
    const g = new T.TorusGeometry(r, 0.34, 8, 40, Math.PI);
    const mesh = new T.Mesh(g, paleM);
    if (plane === 'zy') {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(offset, spring, 0);
    } else {
      mesh.position.set(0, spring, offset);
    }
    mesh.castShadow = true;
    group.add(mesh);
  };
  for (const sx of [-1, 1]) {
    archivolt(ARC.mainHalf + 0.4, ARC.mainSpring, 'zy', sx * (HX + 0.12));
    box(paleM, sx * (HX + 0.3), ARC.mainSpring + ARC.mainHalf - 0.2, ARC.mainSpring + ARC.mainHalf + 1.5, 0, 0.7, 1.4);
  }
  for (const sz of [-1, 1]) {
    archivolt(ARC.sideHalf + 0.34, ARC.sideSpring, 'xy', sz * (HZ + 0.12));
  }

  // --- Upper relief panels on every face (between impost and architrave)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const pg = new T.PlaneGeometry(6.6, 4.4);
      const m = new T.Mesh(pg, panelM);
      m.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      m.position.set(sx * (HX + 0.06), 25.6, sz * PIER_Z);
      group.add(m);
    }
  for (const sz of [-1, 1]) {
    const m = new T.Mesh(new T.PlaneGeometry(9.6, 4.4), panelM);
    m.rotation.y = sz > 0 ? 0 : Math.PI;
    m.position.set(0, 25.6, sz * (HZ + 0.06));
    group.add(m);
  }

  // --- Entablature: architrave, Grande Frise, cornice with modillions
  box(paleM, 0, TOP, 32.1, 0, ARC.depth + 0.3, ARC.width + 0.3);
  box(friezeM, 0, 32.1, 34.3, 0, ARC.depth + 0.2, ARC.width + 0.2, true);
  box(paleM, 0, 34.3, 34.85, 0, ARC.depth + 0.9, ARC.width + 0.9);
  box(paleM, 0, 34.85, 35.85, 0, ARC.depth + 2.5, ARC.width + 2.5);
  box(paleM, 0, 35.85, 36.3, 0, ARC.depth + 2.0, ARC.width + 2.0);
  {
    const mod = new T.BoxGeometry(0.42, 0.42, 1.0);
    const list: T.Matrix4[] = [];
    const o = new T.Object3D();
    const ring = (half: number, otherHalf: number, alongX: boolean) => {
      for (let s = -half + 0.5; s <= half - 0.5; s += 0.95)
        for (const side of [-1, 1]) {
          if (alongX) o.position.set(s, 34.62, side * (otherHalf + 0.75));
          else o.position.set(side * (otherHalf + 0.75), 34.62, s);
          o.rotation.set(0, alongX ? 0 : Math.PI / 2, 0);
          o.updateMatrix();
          list.push(o.matrix.clone());
        }
    };
    ring(HX + 1.1, HZ, true);
    ring(HZ + 1.1, HX, false);
    const inst = new T.InstancedMesh(mod, paleM, list.length);
    list.forEach((mm, i) => inst.setMatrixAt(i, mm));
    inst.castShadow = true;
    group.add(inst);
  }

  // --- Attic with 30 shields (10 on each long face, 5 on each short face)
  box(stoneM, 0, 36.3, 46.75, 0, ARC.depth + 0.4, ARC.width + 0.4);
  box(paleM, 0, 36.3, 37.0, 0, ARC.depth + 0.7, ARC.width + 0.7);
  {
    const shield = new T.CylinderGeometry(0.78, 0.78, 0.22, 24);
    shield.rotateX(Math.PI / 2);
    const boss = new T.SphereGeometry(0.3, 12, 8);
    const plate = new T.BoxGeometry(0.5, 4.6, 0.12);
    const o = new T.Object3D();
    const S: T.Matrix4[] = [], B: T.Matrix4[] = [], P: T.Matrix4[] = [];
    const face = (n: number, half: number, out: number, yaw: number, alongZ: boolean) => {
      const step = (half * 2) / n;
      for (let i = 0; i < n; i++) {
        const s = -half + step * (i + 0.5);
        const set = (y: number, push: T.Matrix4[], depth: number) => {
          if (alongZ) o.position.set(out + Math.sign(out) * depth, y, s);
          else o.position.set(s, y, out + Math.sign(out) * depth);
          o.rotation.set(0, yaw, 0);
          o.updateMatrix();
          push.push(o.matrix.clone());
        };
        set(41.6, S, 0.1);
        set(41.6, B, 0.2);
        if (i > 0) {
          const s2 = -half + step * i;
          if (alongZ) o.position.set(out + Math.sign(out) * 0.06, 41.6, s2);
          else o.position.set(s2, 41.6, out + Math.sign(out) * 0.06);
          o.rotation.set(0, yaw, 0);
          o.updateMatrix();
          P.push(o.matrix.clone());
        }
      }
    };
    face(10, HZ - 1.2, HX + 0.2, Math.PI / 2, true);
    face(10, HZ - 1.2, -(HX + 0.2), -Math.PI / 2, true);
    face(5, HX - 1.2, HZ + 0.2, 0, false);
    face(5, HX - 1.2, -(HZ + 0.2), Math.PI, false);
    for (const [g, list] of [[shield, S], [boss, B], [plate, P]] as const) {
      const inst = new T.InstancedMesh(g, paleM, list.length);
      list.forEach((mm, i) => inst.setMatrixAt(i, mm));
      inst.castShadow = true;
      group.add(inst);
    }
  }
  box(paleM, 0, 46.75, 47.35, 0, ARC.depth + 1.3, ARC.width + 1.3);
  box(paleM, 0, 47.35, 48.0, 0, ARC.depth + 0.9, ARC.width + 0.9);
  box(stoneM, 0, 48.0, 48.95, 0, ARC.depth + 0.5, ARC.width + 0.5);
  {
    // Palmette crest along the top edge (the serrated silhouette seen in photographs)
    const crest = new T.ConeGeometry(0.32, 0.75, 5);
    const o = new T.Object3D();
    const list: T.Matrix4[] = [];
    for (let s = -HZ; s <= HZ; s += 0.9)
      for (const side of [-1, 1]) {
        o.position.set(side * (HX + 0.15), 49.2, s);
        o.updateMatrix();
        list.push(o.matrix.clone());
      }
    for (let s = -HX + 0.9; s <= HX - 0.9; s += 0.9)
      for (const side of [-1, 1]) {
        o.position.set(s, 49.2, side * (HZ + 0.15));
        o.updateMatrix();
        list.push(o.matrix.clone());
      }
    const inst = new T.InstancedMesh(crest, paleM, list.length);
    list.forEach((mm, i) => inst.setMatrixAt(i, mm));
    group.add(inst);
  }

  // --- The four high-relief groups (photo textures, loaded when close)
  const groups: { name: string; x: number; z: number; yaw: number }[] = [
    // Champs-Élysées face (+x): Départ on the north pier (−z), Triomphe on the south pier (+z)
    { name: 'depart', x: HX + 0.07, z: -PIER_Z, yaw: Math.PI / 2 },
    { name: 'triomphe', x: HX + 0.07, z: PIER_Z, yaw: Math.PI / 2 },
    // Grande-Armée face (−x)
    { name: 'resistance', x: -HX - 0.07, z: PIER_Z, yaw: -Math.PI / 2 },
    { name: 'paix', x: -HX - 0.07, z: -PIER_Z, yaw: -Math.PI / 2 },
  ];
  const reliefMats = groups.map(() => new T.MeshStandardMaterial({ color: '#d4cdbf', roughness: 0.9 }));
  const reliefGeo = new T.PlaneGeometry(9.8, 14.7);
  groups.forEach((g, i) => {
    const mesh = new T.Mesh(reliefGeo, reliefMats[i]);
    mesh.position.set(g.x, 4.2 + 14.7 / 2, g.z);
    mesh.rotation.y = g.yaw;
    mesh.receiveShadow = true;
    group.add(mesh);
    // Projecting pedestal under each group
    box(paleM, g.x > 0 ? HX + 0.35 : -HX - 0.35, 3.0, 4.3, g.z, 0.7, 8.2);
  });
  let texturesRequested = false;
  const loader = new T.TextureLoader();
  const loadReliefs = () => {
    texturesRequested = true;
    groups.forEach((g, i) => {
      const m = reliefMats[i];
      loader.load(`./landmarks/arc/${g.name}.webp`, (tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 4;
        m.map = tex;
        m.color.set('#ffffff');
        m.needsUpdate = true;
      });
      loader.load(`./landmarks/arc/${g.name}_nor.webp`, (tex) => {
        m.normalMap = tex;
        m.normalScale.set(0.9, 0.9);
        m.needsUpdate = true;
      });
    });
  };

  // --- Tomb of the Unknown Soldier with its eternal flame (under the main vault, flush on the 15 cm raised island)
  const ISLAND_Y = 0.15;
  const slab = new T.Mesh(new T.BoxGeometry(2.2, 0.12, 1.2), stone('#6d6860', 0.6));
  slab.position.set(0, ISLAND_Y + 0.07, 0);
  group.add(slab);
  const flameMat = new T.MeshBasicMaterial({
    color: '#ff9d2e',
    transparent: true,
    opacity: 0.88,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new T.Mesh(new T.ConeGeometry(0.16, 0.62, 10, 1, true), flameMat);
  flame.position.set(0, ISLAND_Y + 0.44, 0);
  group.add(flame);
  const flameCore = new T.Mesh(
    new T.ConeGeometry(0.08, 0.38, 8, 1, true),
    new T.MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false })
  );
  flameCore.position.set(0, ISLAND_Y + 0.34, 0);
  group.add(flameCore);
  // Warm architectural golden vault uplight cones at night (zero dynamic PointLights!)
  const vaultGlowMat = new T.MeshBasicMaterial({
    color: '#ffcf7d',
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const vaultGlow = new T.Mesh(new T.CylinderGeometry(5.6, 8.8, 22, 16, 1, true), vaultGlowMat);
  vaultGlow.position.set(0, ISLAND_Y + 11, 0);
  vaultGlow.visible = false;
  group.add(vaultGlow);

  // --- Bollards and chains round the monument:
  // Outer ring of 100 iconic white stone bollards right along the 38 m circular island curb (matching Place de l'Étoile);
  // inner oval of black chain posts closely framing the monument piers.
  {
    const post = new T.CylinderGeometry(0.28, 0.32, 0.92, 12);
    const cap = new T.SphereGeometry(0.28, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const iron = stone('#1d1d1d', 0.5, 0.6);
    const white = stone('#e4ddd0', 0.75);
    const o = new T.Object3D();
    const posts: T.Matrix4[] = [], caps: T.Matrix4[] = [], chainPosts: T.Matrix4[] = [], links: T.Matrix4[] = [];
    const bollardCount = 96;
    const bollardR = 37.8;
    for (let i = 0; i < bollardCount; i++) {
      const a = (i / bollardCount) * Math.PI * 2;
      const x = Math.cos(a) * bollardR, z = Math.sin(a) * bollardR;
      o.position.set(x, ISLAND_Y + 0.46, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      posts.push(o.matrix.clone());
      o.position.set(x, ISLAND_Y + 0.92, z); o.updateMatrix();
      caps.push(o.matrix.clone());
    }
    const rounded = (ox: number, oz: number, rad: number, step: number, cb: (x: number, z: number, a: number) => void) => {
      // Rounded rectangle path around the footprint
      const per = 4 * (ox + oz) + 2 * Math.PI * rad;
      for (let s = 0; s < per; s += step) {
        let t = s, x = 0, z = 0, a = 0;
        const seg = [2 * ox, (Math.PI * rad) / 2, 2 * oz, (Math.PI * rad) / 2, 2 * ox, (Math.PI * rad) / 2, 2 * oz, (Math.PI * rad) / 2];
        let k = 0;
        while (k < seg.length && t > seg[k]) t -= seg[k++];
        const corner = (cx: number, cz: number, a0: number) => {
          a = a0 + t / rad;
          x = cx + Math.cos(a) * rad;
          z = cz + Math.sin(a) * rad;
        };
        switch (k) {
          case 0: x = -ox + t; z = -oz - rad; a = -Math.PI / 2; break;
          case 1: corner(ox, -oz, -Math.PI / 2); break;
          case 2: x = ox + rad; z = -oz + t; a = 0; break;
          case 3: corner(ox, oz, 0); break;
          case 4: x = ox - t; z = oz + rad; a = Math.PI / 2; break;
          case 5: corner(-ox, oz, Math.PI / 2); break;
          case 6: x = -ox - rad; z = oz - t; a = Math.PI; break;
          default: corner(-ox, -oz, Math.PI); break;
        }
        cb(x, z, a);
      }
    };
    let prev: [number, number] | null = null;
    rounded(HX, HZ, 3.6, 2.6, (x, z) => {
      o.position.set(x, ISLAND_Y + 0.45, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); chainPosts.push(o.matrix.clone());
      if (prev) {
        const [px, pz] = prev, len = Math.hypot(x - px, z - pz);
        for (const half of [0, 1]) {
          const t0 = half * 0.5, x0 = px + (x - px) * t0, z0 = pz + (z - pz) * t0;
          const x1 = px + (x - px) * (t0 + 0.5), z1 = pz + (z - pz) * (t0 + 0.5);
          const y0 = ISLAND_Y + (half ? 0.58 : 0.82), y1 = ISLAND_Y + (half ? 0.82 : 0.58);
          o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          o.lookAt(x1, y1, z1);
          o.scale.set(0.035, 0.035, Math.hypot(len / 2, y1 - y0));
          o.updateMatrix();
          links.push(o.matrix.clone());
        }
      }
      prev = [x, z];
    });
    const unit = new T.BoxGeometry(1, 1, 1);
    const chainPost = new T.CylinderGeometry(0.05, 0.07, 0.9, 6);
    for (const [g, m, list] of [[post, white, posts], [cap, white, caps], [chainPost, iron, chainPosts], [unit, iron, links]] as const) {
      const inst = new T.InstancedMesh(g, m, list.length);
      list.forEach((mm, i) => inst.setMatrixAt(i, mm));
      inst.castShadow = g !== unit;
      group.add(inst);
    }
  }

  group.updateMatrixWorld(true);
  arcInv.value.copy(group.matrixWorld).invert();

  let nightLevel = 0;

  return {
    group,
    update(x: number, z: number) {
      if (!texturesRequested && Math.hypot(x - paris.etoile[0], z - paris.etoile[1]) < 1100) loadReliefs();
    },
    setNight(night: number) {
      nightLevel = Math.max(0, Math.min(1, night));
      vaultGlowMat.opacity = nightLevel * 0.11;
      vaultGlow.visible = nightLevel > 0.04;
    },
    tick(elapsed: number) {
      const f = 0.85 + 0.18 * Math.sin(elapsed * 13) * Math.sin(elapsed * 7.3);
      flame.scale.set(1 + (f - 0.85) * 0.4, f, 1 + (f - 0.85) * 0.4);
      flameCore.scale.set(1, 0.85 + 0.25 * Math.cos(elapsed * 17), 1);
      flameMat.opacity = 0.78 + 0.2 * f + nightLevel * 0.12;
    },
  };
}
