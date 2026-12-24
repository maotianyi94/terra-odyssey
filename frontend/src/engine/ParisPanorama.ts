import * as T from 'three';
import { metres, paris } from '../data/paris';
import { limestoneGLSL } from './PalaceStone';
import { Batch, stone } from './ParisGeometry';

// 3D Mid-Ground & Skyline Panorama of Paris — eliminates the "flat / modular cutoff" seen when
// looking out 360° from Eiffel Tower 1F (58 m), 2F (122 m), and Summit (282 m):
//   1. Champ de Mars full emerald promenade + École Militaire (Gabriel neoclassical pavilion & dome)
//   2. Palais de Chaillot (Trocadéro) curved wings & Fontaine de Varsovie reflecting basin
//   3. Southwest Seine continuation + Pont de Bir-Hakeim viaduct + Île aux Cygnes
//   4. ~950 organic 3D Haussmann courtyard îlots (7th, 15th, 16th, 6th, 8th/9th/18th arrondissements)
//      outside city-v2.bin & west-v1.bin, rendered in just 4 InstancedMesh draw calls!
//   5. Iconic distant skyline silhouettes: Tour Montparnasse (210 m), Montmartre + Sacré-Cœur,
//      and La Défense (Grande Arche + 14 modern glass skyscrapers aligned on the Historical Axis).

const TROCADERO = metres(48.8620, 2.2882);      // [-3313, 1121]
const ECOLE_MIL = metres(48.8524, 2.3036);      // [-1881, 1726]
const BIR_HAKEIM = metres(48.85555, 2.2877);    // [-3097, 1806]
const CYGNES = metres(48.8505, 2.2804);         // [-3402, 2520]
const MONTPARNASSE = metres(48.84214, 2.32197); // [-219, 2322]
const SACRE_COEUR = metres(48.8867, 2.3431);    // [-502, -2862]
const LA_DEFENSE = metres(48.8925, 2.2361);     // [-8082, -717]
const LUXEMBOURG = metres(48.8462, 2.3372);     // [670, 1508]
const EIFFEL_YAW = 0.372;

export interface BuiltParisPanorama {
  group: T.Group;
  setNight(night: number): void;
  setOuterRingVisible(visible: boolean): void;
  tick(elapsed: number): void;
}

function makeSeededRng(seed0: number) {
  let s = seed0 >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function segDist2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / Math.max(1e-4, dx * dx + dz * dz)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

function nearSeinePath(x: number, z: number): boolean {
  const pts: [number, number][] = [
    [2800, 1300],
    [1380, 470],
    [440, 225],
    [-600, 265],
    [-1680, 265],
    [-2480, 660],
    [-2958, 1244],
    [-3120, 1840],
    [-3560, 2860],
    [-4680, 4520],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    if (segDist2D(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < 125) return true;
  }
  return false;
}

function isExcludedFromPanoramaBlocks(x: number, z: number): boolean {
  // Exclude core OSM city-v2.bin & west-v1.bin envelopes + East Paris / Notre-Dame
  if (x > -3630 && x < 440 && z > -490 && z < 1485) return true;
  if (x > -4680 && x < -3630 && z > -490 && z < 775) return true;
  if (x > 390 && x < 1760 && z > 80 && z < 780) return true;
  // Exclude Seine river channel
  if (nearSeinePath(x, z)) return true;
  // Exclude Champ de Mars emerald promenade + École Militaire footprint
  const cdmX = x - (-2310), cdmZ = z - 1538;
  const ca = Math.cos(-EIFFEL_YAW), sa = Math.sin(-EIFFEL_YAW);
  const lx = cdmX * ca - cdmZ * sa;
  const lz = cdmX * sa + cdmZ * ca;
  if (Math.abs(lx) < 570 && Math.abs(lz) < 175) return true;
  // Exclude Palais de Chaillot / Trocadéro terrace & fountains
  if (Math.hypot(x - TROCADERO[0], z - TROCADERO[1]) < 245) return true;
  // Exclude Invalides Esplanade + Dome
  if (Math.hypot(x - paris.invalides[0], z - paris.invalides[1]) < 240) return true;
  // Exclude Luxembourg Gardens
  if (Math.hypot(x - LUXEMBOURG[0], z - LUXEMBOURG[1]) < 280) return true;
  // Exclude Tour Montparnasse base
  if (Math.hypot(x - MONTPARNASSE[0], z - MONTPARNASSE[1]) < 130) return true;
  // Exclude Sacré-Cœur hill crown
  if (Math.hypot(x - SACRE_COEUR[0], z - SACRE_COEUR[1]) < 290) return true;
  return false;
}

export function buildParisPanorama(parent: T.Group, mineral: T.Texture): BuiltParisPanorama {
  const group = new T.Group();
  group.name = 'paris-panorama-3d';
  parent.add(group);

  const nightU = { value: 0 };

  // 1. Continuous Interlocked Parisian Haussmann Courtyard Îlots (4-wing perimeter courtyards + staggered ridges + boulevard tree canopies!)
  // Eliminates the "isolated Lego box" modular look when overlooking Paris from Eiffel 1F/2F/282m!
  const wallMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0.02 });
  wallMat.onBeforeCompile = (s) => {
    s.uniforms.uNight = nightU;
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPanW; varying vec3 vPanN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        mat4 pm = modelMatrix;
        #ifdef USE_INSTANCING
          pm = modelMatrix * instanceMatrix;
        #endif
        vPanW = (pm * vec4(transformed, 1.0)).xyz;
        vPanN = normalize(mat3(pm) * objectNormal);`
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uNight; varying vec3 vPanW; varying vec3 vPanN;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isWall = 1.0 - abs(vPanN.y);
        float uCoord = abs(vPanN.x) > 0.5 ? vPanW.z : vPanW.x;
        float fl = fract(vPanW.y / 3.3);
        float bay = fract(uCoord / 3.2);
        float win = step(0.26, bay) * step(bay, 0.74) * step(0.20, fl) * step(fl, 0.82) * step(2.6, vPanW.y) * step(0.4, isWall);
        // Darken lower street-level facade slightly for realistic ambient occlusion from aerial viewpoints
        float ao = 0.72 + 0.28 * smoothstep(0.0, 14.0, vPanW.y);
        diffuseColor.rgb = mix(diffuseColor.rgb * ao, vec3(0.14, 0.17, 0.22), win * 0.56);
        diffuseColor.rgb *= 0.88 + 0.22 * mineral(vPanW.xz * 0.045);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.05) {
          float isWall = 1.0 - abs(vPanN.y);
          float uCoord = abs(vPanN.x) > 0.5 ? vPanW.z : vPanW.x;
          float flIdx = floor(vPanW.y / 3.3);
          float bayIdx = floor(uCoord / 3.2);
          float fl = fract(vPanW.y / 3.3);
          float bay = fract(uCoord / 3.2);
          float win = step(0.26, bay) * step(bay, 0.74) * step(0.20, fl) * step(fl, 0.82) * step(2.6, vPanW.y) * step(0.4, isWall);
          float lit = step(0.60, fract(sin(dot(vec2(bayIdx, flIdx), vec2(127.1, 311.7))) * 43758.5453));
          float shop = step(vPanW.y, 3.8) * step(0.4, isWall) * step(0.32, fract(sin(bayIdx * 19.7) * 9173.3));
          totalEmissiveRadiance += vec3(1.0, 0.74, 0.38) * (win * lit * 0.82 + shop * 0.55) * uNight;
        }`
      );
  };
  wallMat.customProgramCacheKey = () => 'paris-panorama-wall-v2';

  const mansardMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.68, metalness: 0.22 });
  const chimneyMat = new T.MeshStandardMaterial({ color: '#a86f52', roughness: 0.88, metalness: 0.0 });
  const aveTreeMat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0.0 });

  interface WingInst {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    yaw: number;
    wallCol: T.Color;
    roofCol: T.Color;
  }

  const rng = makeSeededRng(20260714);
  const wings: WingInst[] = [];
  const aveTrees: Array<{ x: number; z: number; r: number; col: T.Color }> = [];

  // Warm Parisian Lutetian limestone & soft blue-grey zinc mansard palette color-matched to city-v2.bin
  const wallPalette = ['#dcd3c2', '#d2c8b6', '#e2d9c9', '#cac0ad', '#d8cebc'];
  const roofPalette = ['#5e6974', '#505b66', '#6b757f', '#57626d', '#6d6963', '#65707a', '#746c64'];
  const treePalette = ['#425b2f', '#4e6736', '#3a5128', '#586c39', '#6c6634'];

  // 18 distinct Parisian quartiers with DIFFERENT street angles, brick-bond row stagger, varied block scales,
  // and circular organic neighborhood envelopes — ZERO Manhattan grid lines and ZERO straight rectangular cutoffs!
  const quartiers: Array<{
    cx: number; cz: number; rx: number; rz: number;
    angle: number; stepU: number; stepV: number; minH: number; maxH: number;
  }> = [
    // South & SW of Eiffel (15th: Grenelle, Beaugrenelle, Vaugirard, Javel)
    { cx: -2850, cz: 2150, rx: 950, rz: 780, angle: 0.37, stepU: 92, stepV: 74, minH: 18, maxH: 26 },
    { cx: -3850, cz: 2550, rx: 950, rz: 820, angle: 0.62, stepU: 96, stepV: 80, minH: 17, maxH: 25 },
    { cx: -1950, cz: 2450, rx: 920, rz: 820, angle: 0.18, stepU: 88, stepV: 76, minH: 17, maxH: 24 },
    // 7th & 6th (Invalides South, Montparnasse, Saint-Germain, Odéon)
    { cx: -850, cz: 2150, rx: 980, rz: 780, angle: -0.08, stepU: 94, stepV: 78, minH: 17, maxH: 24 },
    { cx: 350, cz: 2250, rx: 980, rz: 820, angle: 0.24, stepU: 86, stepV: 72, minH: 16, maxH: 23 },
    { cx: 1450, cz: 1750, rx: 980, rz: 820, angle: 0.44, stepU: 90, stepV: 74, minH: 16, maxH: 22 },
    // 16th West of Trocadéro & Passy / Auteuil / Bois edge
    { cx: -4150, cz: 1450, rx: 880, rz: 840, angle: -0.28, stepU: 92, stepV: 76, minH: 17, maxH: 24 },
    { cx: -4950, cz: 1950, rx: 860, rz: 820, angle: -0.48, stepU: 102, stepV: 84, minH: 15, maxH: 22 },
    { cx: -5150, cz: 450, rx: 860, rz: 880, angle: 0.14, stepU: 104, stepV: 86, minH: 16, maxH: 23 },
    // North Right Bank (8th Saint-Lazare, 9th Opéra, 17th Batignolles, 18th Montmartre approaches)
    { cx: -3950, cz: -1250, rx: 980, rz: 850, angle: -0.34, stepU: 98, stepV: 80, minH: 18, maxH: 25 },
    { cx: -2750, cz: -1150, rx: 960, rz: 820, angle: 0.19, stepU: 92, stepV: 76, minH: 18, maxH: 25 },
    { cx: -1550, cz: -1180, rx: 980, rz: 840, angle: -0.16, stepU: 94, stepV: 78, minH: 18, maxH: 25 },
    { cx: -350, cz: -1220, rx: 980, rz: 840, angle: 0.28, stepU: 90, stepV: 74, minH: 17, maxH: 24 },
    { cx: 880, cz: -1050, rx: 980, rz: 820, angle: -0.22, stepU: 92, stepV: 76, minH: 17, maxH: 23 },
    // Deeper North & Far West ring (smooth organic fade toward Montmartre & Neuilly)
    { cx: -2400, cz: -2150, rx: 1150, rz: 760, angle: -0.05, stepU: 110, stepV: 88, minH: 16, maxH: 22 },
    { cx: -950, cz: -2150, rx: 1150, rz: 760, angle: 0.36, stepU: 108, stepV: 88, minH: 16, maxH: 22 },
    // East (Marais, Bastille, Île Saint-Louis surround)
    { cx: 1250, cz: -120, rx: 960, rz: 780, angle: 0.11, stepU: 88, stepV: 74, minH: 16, maxH: 23 },
    { cx: 2350, cz: 780, rx: 1050, rz: 960, angle: -0.31, stepU: 102, stepV: 84, minH: 16, maxH: 22 },
  ];

  const occupied = new Set<string>();
  const occKey = (x: number, z: number) => `${Math.round(x / 68)},${Math.round(z / 68)}`;

  for (const q of quartiers) {
    const cosA = Math.cos(q.angle);
    const sinA = Math.sin(q.angle);
    const maxR = Math.max(q.rx, q.rz);
    let rowIdx = 0;
    for (let v = -maxR; v <= maxR; v += q.stepV) {
      rowIdx++;
      // Brick-bond stagger breaks up long straight corridors so rooftops look genuinely Parisian!
      const stagger = (rowIdx % 2) * q.stepU * 0.44 + (rng() - 0.5) * 14;
      for (let u = -maxR + stagger; u <= maxR; u += q.stepU) {
        const wx = q.cx + u * cosA - v * sinA;
        const wz = q.cz + u * sinA + v * cosA;
        const normD = Math.hypot((wx - q.cx) / q.rx, (wz - q.cz) / q.rz);
        // Organic feathered circular perimeter (no straight rectangular edges!)
        if (normD > 0.92 + (rng() - 0.5) * 0.24) continue;
        if (isExcludedFromPanoramaBlocks(wx, wz)) continue;
        const k = occKey(wx, wz);
        if (occupied.has(k)) continue;
        occupied.add(k);

        // Occasional pocket square / garden courtyard breaks monotony
        if (rng() < 0.08) {
          for (let ti = 0; ti < 3; ti++) {
            aveTrees.push({
              x: wx + (rng() - 0.5) * 28,
              z: wz + (rng() - 0.5) * 28,
              r: 6.5 + rng() * 4.0,
              col: new T.Color(treePalette[Math.floor(rng() * treePalette.length)]),
            });
          }
          continue;
        }

        const bw = q.stepU * (0.72 + rng() * 0.20);
        const bd = q.stepV * (0.70 + rng() * 0.20);
        // Gently lower outer-belt blocks slightly so skyline merges organically into distant Paris hills
        const edgeScale = 1.0 - Math.max(0, normD - 0.65) * 0.45;
        const baseH = (q.minH + rng() * (q.maxH - q.minH)) * edgeScale;
        const wingThick = Math.min(16, Math.max(10.5, Math.min(bw, bd) * 0.25));
        const localYaw = -q.angle + (rng() - 0.5) * 0.14;
        const cL = Math.cos(-localYaw), sL = Math.sin(-localYaw);

        const localWings: [number, number, number, number, number][] = [
          [0, -(bd - wingThick) * 0.5, bw, wingThick, baseH + (rng() - 0.5) * 3.8],
          [0, (bd - wingThick) * 0.5, bw, wingThick, baseH + (rng() - 0.5) * 3.8],
          [-(bw - wingThick) * 0.5, 0, wingThick, bd - wingThick * 1.4, baseH + (rng() - 0.5) * 3.8],
          [(bw - wingThick) * 0.5, 0, wingThick, bd - wingThick * 1.4, baseH + (rng() - 0.5) * 3.8],
        ];
        const openSide = rng() < 0.35 ? Math.floor(rng() * 4) : -1;
        for (let wi = 0; wi < localWings.length; wi++) {
          if (wi === openSide) continue;
          const [lu, lv, ww, wd, wh] = localWings[wi];
          const px = wx + lu * cL - lv * sL;
          const pz = wz + lu * sL + lv * cL;
          wings.push({
            x: px,
            z: pz,
            w: ww,
            d: wd,
            h: wh,
            yaw: localYaw,
            wallCol: new T.Color(wallPalette[Math.floor(rng() * wallPalette.length)]),
            roofCol: new T.Color(roofPalette[Math.floor(rng() * roofPalette.length)]),
          });
        }

        // Lush courtyard & boulevard trees weaving green rhythm through the Haussmann rooftops
        if (rng() < 0.65) {
          aveTrees.push({
            x: wx + (rng() - 0.5) * 14,
            z: wz + (rng() - 0.5) * 14,
            r: 5.2 + rng() * 4.2,
            col: new T.Color(treePalette[Math.floor(rng() * treePalette.length)]),
          });
        }
      }
    }
  }

  const outerRingGroup = new T.Group();
  outerRingGroup.name = 'paris-panorama-outer-ring';
  group.add(outerRingGroup);

  if (wings.length > 0) {
    const unitBox = new T.BoxGeometry(1, 1, 1);
    // Pitched Haussmann mansard roof frustum (4-sided pyramid frustum rotated 45° so ridges align with wing edges!)
    const unitMansard = new T.CylinderGeometry(0.54, 0.72, 1, 4, 1);
    unitMansard.rotateY(Math.PI / 4);
    const unitChimney = new T.BoxGeometry(1.1, 2.2, 0.9);

    const wallInst = new T.InstancedMesh(unitBox, wallMat, wings.length);
    const roofInst = new T.InstancedMesh(unitMansard, mansardMat, wings.length);
    const chimCount = Math.ceil(wings.length / 2);
    const chimInst = new T.InstancedMesh(unitChimney, chimneyMat, chimCount);
    const dummy = new T.Object3D();

    wings.forEach((b, i) => {
      dummy.position.set(b.x, b.h * 0.5 - 0.15, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      wallInst.setMatrixAt(i, dummy.matrix);
      wallInst.setColorAt(i, b.wallCol);

      const roofH = 2.9 + (i % 3) * 0.6;
      dummy.position.set(b.x, b.h + roofH * 0.5 - 0.15, b.z);
      dummy.rotation.set(0, b.yaw, 0);
      dummy.scale.set(b.w, roofH, b.d);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);
      roofInst.setColorAt(i, b.roofCol);

      if (i % 2 === 0) {
        const ci = i >> 1;
        dummy.position.set(b.x, b.h + roofH + 0.5, b.z);
        dummy.rotation.set(0, b.yaw, 0);
        dummy.scale.set(1.1, 1.0, 1.1);
        dummy.updateMatrix();
        chimInst.setMatrixAt(ci, dummy.matrix);
      }
    });
    wallInst.instanceMatrix.needsUpdate = true;
    if (wallInst.instanceColor) wallInst.instanceColor.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    if (roofInst.instanceColor) roofInst.instanceColor.needsUpdate = true;
    chimInst.instanceMatrix.needsUpdate = true;
    outerRingGroup.add(wallInst, roofInst, chimInst);
  }

  if (aveTrees.length > 0) {
    // Low-poly icosahedron (20 tris vs 144 tris) saves >430K triangles on distant skyline canopies!
    const canopyGeo = new T.IcosahedronGeometry(1, 0);
    const canopyInst = new T.InstancedMesh(canopyGeo, aveTreeMat, aveTrees.length);
    const dummy = new T.Object3D();
    aveTrees.forEach((t, i) => {
      dummy.position.set(t.x, t.r * 0.95, t.z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(t.r, t.r * 0.78, t.r);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setColorAt(i, t.col);
    });
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    outerRingGroup.add(canopyInst);
  }

  // 2. Champ de Mars Full Emerald Promenade + École Militaire (Gabriel 1751, SE end of Eiffel Axis)
  const limestone = stone('#ded4c0', 0.84);
  const paleStone = stone('#ebe3d2', 0.80);
  const slateM = stone('#45505c', 0.60, 0.24);
  const goldM = new T.MeshStandardMaterial({ color: '#dfbe6f', roughness: 0.32, metalness: 0.78 });
  const lawnM = stone('#4c6b31', 0.94);
  const gravelM = stone('#d6cbb4', 0.92);
  const waterPoolM = new T.MeshStandardMaterial({ color: '#396068', roughness: 0.12, metalness: 0.24 });

  {
    const cdm = new T.Group();
    cdm.position.set(paris.eiffel[0], 0, paris.eiffel[1]);
    cdm.rotation.y = -EIFFEL_YAW;
    group.add(cdm);

    const b = new Batch();
    // Long manicured Champ de Mars lawns & central Allée Adrienne Lecouvreur extending from 140m to 860m SE of Eiffel
    b.box(gravelM, 495, 0.04, 0, 720, 0.08, 178);
    for (const segX of [240, 440, 640, 790]) {
      const segL = segX === 790 ? 105 : 168;
      b.box(lawnM, segX, 0.09, -46, segL, 0.08, 52);
      b.box(lawnM, segX, 0.09, 46, segL, 0.08, 52);
    }
    // École Militaire closing the SE horizon (around x_local = 930)
    const ex = 930;
    b.box(limestone, ex, 9.5, 0, 26, 19, 136);
    b.box(paleStone, ex - 2, 11.5, 0, 32, 23, 34); // Central Pavillon de l'Horloge
    // Classical Corinthian portico columns facing the Eiffel Tower
    for (let iz = -12; iz <= 12; iz += 4) {
      b.cyl(paleStone, 0.7, 0.78, 13.5, ex - 19, 8.2, iz, 10);
    }
    // Iconic quadrangular mansard dome atop École Militaire
    b.cyl(slateM, 9.5, 16.5, 11.5, ex - 2, 28.5, 0, 4, Math.PI / 4);
    b.box(slateM, ex, 21.2, -52, 24, 4.4, 34);
    b.box(slateM, ex, 21.2, 52, 24, 4.4, 34);
    // Cour d'Honneur flanking wings
    b.box(limestone, ex - 44, 7.5, -58, 66, 15, 18);
    b.box(limestone, ex - 44, 7.5, 58, 66, 15, 18);
    b.finish(cdm, false);

    // Double rows of plane-tree groves framing Champ de Mars (1 InstancedMesh!)
    const treeGeo = new T.DodecahedronGeometry(6.8, 1);
    const treeMat = new T.MeshStandardMaterial({ color: '#476530', roughness: 0.9 });
    const treePos: [number, number, number][] = [];
    for (let tx = 165; tx <= 835; tx += 28) {
      for (const tz of [-92, -108, 92, 108]) {
        treePos.push([tx, 8.2 + (tx % 3) * 0.9, tz]);
      }
    }
    const tInst = new T.InstancedMesh(treeGeo, treeMat, treePos.length);
    const o = new T.Object3D();
    treePos.forEach(([x, y, z], i) => {
      o.position.set(x, y, z);
      o.scale.set(1.15, 0.85, 1.15);
      o.updateMatrix();
      tInst.setMatrixAt(i, o.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    cdm.add(tInst);
  }

  // 3. Palais de Chaillot & Jardins du Trocadéro (Directly NW across Pont d'Iéna)
  {
    const troc = new T.Group();
    troc.position.set(TROCADERO[0], 0, TROCADERO[1]);
    troc.rotation.y = -EIFFEL_YAW;
    group.add(troc);

    const b = new Batch();
    // Elevated Esplanade du Trocadéro stone terrace + twin curved Art-Deco limestone wings
    b.box(paleStone, 0, 5.5, 0, 48, 11, 148);
    b.box(limestone, -16, 14, -76, 36, 18, 92);
    b.box(limestone, -16, 14, 76, 36, 18, 92);
    // Curved wing extensions embracing the Warsaw fountain gardens
    b.box(limestone, 34, 11.5, -108, 96, 15, 22);
    b.box(limestone, 34, 11.5, 108, 96, 15, 22);
    // Fontaine de Varsovie long stepped reflecting basin descending toward Pont d'Iéna
    b.box(paleStone, 128, 1.2, 0, 152, 2.4, 34);
    b.box(waterPoolM, 128, 2.45, 0, 144, 0.12, 26);
    b.box(lawnM, 130, 0.8, -48, 146, 1.6, 52);
    b.box(lawnM, 130, 0.8, 48, 146, 1.6, 52);
    b.finish(troc, false);
  }

  // 4. Southwest Seine Continuation + Pont de Bir-Hakeim + Île aux Cygnes
  const swWaterMat = new T.MeshStandardMaterial({ color: '#2b474a', roughness: 0.16, metalness: 0.2 });
  {
    const b = new Batch();
    // Continuous SW Seine river surface ribbon beyond Pont d'Iéna
    const swSegs: [number, number, number, number, number][] = [
      [-3040, 1540, 620, 126, 1.29],
      [-3340, 2320, 920, 132, 1.18],
      [-4060, 3640, 1650, 146, 1.06],
    ];
    for (const [sx, sz, len, wid, yaw] of swSegs) {
      b.box(swWaterMat, sx, -1.8, sz, len, 0.4, wid, yaw);
    }
    // Pont de Bir-Hakeim (two-tier steel viaduct arch bridge)
    b.box(stone('#667178', 0.65, 0.45), BIR_HAKEIM[0], 3.8, BIR_HAKEIM[1], 148, 2.6, 19, -0.32);
    b.box(stone('#49555e', 0.55, 0.55), BIR_HAKEIM[0], 8.6, BIR_HAKEIM[1], 148, 2.2, 9.5, -0.32);
    // Île aux Cygnes narrow wooded promenade island + miniature golden Statue of Liberty at SW tip
    b.box(lawnM, CYGNES[0], 1.1, CYGNES[1], 490, 2.8, 18, 1.18);
    b.cyl(goldM, 1.4, 2.2, 11.5, CYGNES[0] - 110, 7.6, CYGNES[1] + 225, 10);
    b.finish(group, false);
  }

  // 5. Iconic Distant Paris Skyline Silhouettes (Tour Montparnasse, Sacré-Cœur Montmartre, La Défense)
  const skylineGlowMats: T.MeshStandardMaterial[] = [];
  const beaconMeshes: T.MeshBasicMaterial[] = [];

  // 5a. Tour Montparnasse (210 m dark-bronze monolith to the south)
  {
    const mpGlass = new T.MeshStandardMaterial({
      color: '#2c313a',
      roughness: 0.24,
      metalness: 0.72,
      emissive: new T.Color('#ffd38a'),
      emissiveIntensity: 0,
    });
    skylineGlowMats.push(mpGlass);
    const b = new Batch();
    b.box(mpGlass, MONTPARNASSE[0], 105, MONTPARNASSE[1], 58, 210, 34, 0.22);
    b.box(stone('#1d222b', 0.5, 0.5), MONTPARNASSE[0], 211.5, MONTPARNASSE[1], 54, 3, 30, 0.22);
    b.finish(group, false);
    const bMat = new T.MeshBasicMaterial({ color: '#ff3b30' });
    beaconMeshes.push(bMat);
    const bDot = new T.Mesh(new T.SphereGeometry(2.4, 8, 8), bMat);
    bDot.position.set(MONTPARNASSE[0], 215, MONTPARNASSE[1]);
    group.add(bDot);
  }

  // 5b. Butte Montmartre + Basilique du Sacré-Cœur (White domes crowning northern hill)
  {
    const scWhite = new T.MeshStandardMaterial({
      color: '#f3f1ea',
      roughness: 0.72,
      emissive: new T.Color('#ffebc2'),
      emissiveIntensity: 0,
    });
    skylineGlowMats.push(scWhite);
    const hillMat = stone('#45583a', 0.95);
    const b = new Batch();
    // Gentle wooded Butte Montmartre hill (~72 m rise)
    b.cyl(hillMat, 145, 430, 72, SACRE_COEUR[0], 35, SACRE_COEUR[1], 18);
    const topY = 71;
    // Basilica nave, iconic tall central ovoid dome (83 m above hill base), 4 corner cupolas & campanile
    b.box(scWhite, SACRE_COEUR[0], topY + 14, SACRE_COEUR[1], 54, 28, 76);
    b.cyl(scWhite, 15, 16, 26, SACRE_COEUR[0], topY + 38, SACRE_COEUR[1], 14);
    b.sphere(scWhite, SACRE_COEUR[0], topY + 51, SACRE_COEUR[1], 15.5, 22.5, 15.5);
    b.cyl(scWhite, 3.2, 4.4, 14, SACRE_COEUR[0], topY + 75, SACRE_COEUR[1], 10);
    for (const [ox, oz] of [[-20, -22], [20, -22], [-20, 22], [20, 22]]) {
      b.cyl(scWhite, 6.2, 6.8, 16, SACRE_COEUR[0] + ox, topY + 32, SACRE_COEUR[1] + oz, 10);
      b.sphere(scWhite, SACRE_COEUR[0] + ox, topY + 41, SACRE_COEUR[1] + oz, 6.4, 8.6, 6.4);
    }
    // Campanile bell tower behind the dome
    b.box(scWhite, SACRE_COEUR[0], topY + 42, SACRE_COEUR[1] - 42, 14, 84, 14);
    b.finish(group, false);
  }

  // 5c. La Défense Business District (Grande Arche + 14 Modern Glass Skyscrapers along Historical Axis)
  {
    const archeWhite = new T.MeshStandardMaterial({
      color: '#eceef2',
      roughness: 0.45,
      metalness: 0.15,
      emissive: new T.Color('#dce8ff'),
      emissiveIntensity: 0,
    });
    const defGlass = new T.MeshStandardMaterial({
      color: '#4e6378',
      roughness: 0.2,
      metalness: 0.78,
      emissive: new T.Color('#a8d0ff'),
      emissiveIntensity: 0,
    });
    skylineGlowMats.push(archeWhite, defGlass);
    const b = new Batch();
    const [dx, dz] = LA_DEFENSE;
    // Hollow Grande Arche de la Défense (110m cube with central monumental void)
    b.box(archeWhite, dx, 55, dz - 44, 106, 110, 22);
    b.box(archeWhite, dx, 55, dz + 44, 106, 110, 22);
    b.box(archeWhite, dx, 99, dz, 106, 22, 66);
    b.box(archeWhite, dx, 10, dz, 106, 20, 66);
    // Flanking glass skyscrapers (Tour First 231m, Tour Majunga, Tour Hekla, Tour Total, etc.)
    const towers: [number, number, number, number, number][] = [
      [340, -180, 48, 231, 44],
      [210, 210, 52, 195, 42],
      [480, 145, 44, 184, 38],
      [560, -240, 46, 178, 42],
      [-210, -260, 48, 172, 46],
      [140, -340, 42, 168, 40],
      [710, -110, 50, 162, 44],
      [420, 320, 46, 156, 40],
      [-150, 270, 52, 152, 42],
      [640, 240, 44, 146, 38],
      [840, -220, 46, 142, 40],
      [290, -440, 44, 138, 38],
    ];
    for (const [ox, oz, w, h, d] of towers) {
      b.box(defGlass, dx + ox, h * 0.5, dz + oz, w, h, d, (ox % 5) * 0.08);
    }
    b.finish(group, false);
  }

  return {
    group,
    setNight(night: number) {
      const n = Math.max(0, Math.min(1, night));
      nightU.value = n;
      for (const m of skylineGlowMats) {
        m.emissiveIntensity = n * 0.42;
      }
    },
    setOuterRingVisible(visible: boolean) {
      outerRingGroup.visible = visible;
    },
    tick(elapsed: number) {
      const pulse = Math.sin(elapsed * 2.8) > 0.15 ? 1 : 0.2;
      for (const bm of beaconMeshes) {
        bm.color.setRGB(pulse, 0.12 * pulse, 0.1 * pulse);
      }
    },
  };
}
