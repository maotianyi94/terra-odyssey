import * as T from 'three';
import { metres } from '../data/paris';
import { limestoneGLSL } from './PalaceStone';
import { Batch, stone } from './ParisGeometry';

// Iconic Seine & Historical Axis Parisian Landmarks (exact real-world projected coordinates):
//   1. Grand Palais (48.8661°N, 2.3125°E): monumental verdigris iron-and-glass barrel-vaulted nave,
//      transept, stepped central glass dome (45 m), east Ionic colonnade & 4 gilded-bronze Quadrigas.
//   2. Petit Palais (48.8660°N, 2.3145°E): Beaux-Arts arched portal, Ionic colonnade wings & copper dome.
//   3. Hôtel des Invalides (48.8551°N, 2.3126°E): 107 m Baroque Dôme des Invalides with colonnaded
//      drum, 24k gilded ribbed dome, trophy medallions, lantern cupola & spire.
//   4. Musée d'Orsay (48.8600°N, 2.3266°E): 145 m Beaux-Arts riverfront railway station with arched
//      limestone facade, barrel glass train-shed roof & twin monumental Roman-numeral station clocks.
//   5. Palais Bourbon (48.8619°N, 2.3186°E): 12-column Corinthian temple portico facing Place de la
//      Concorde, sculpted pediment, grand entrance stairs & courtyard wings.

export const GRAND_PALAIS_POS = metres(48.8661, 2.3125); // [-1803, 70]
export const PETIT_PALAIS_POS = metres(48.866, 2.31455); // [-1658, 28]
export const INVALIDES_POS = metres(48.8551, 2.31256); // [-1371, 1214]
export const ORSAY_POS = metres(48.86, 2.32656); // [-599, 344]
export const BOURBON_POS = metres(48.86186, 2.31863); // [-1217, 354]

// Oriented bounding boxes [cx, cz, yaw, halfX, halfZ] for standalone Left Bank landmarks
// (Grand Palais & Petit Palais already sit over OSM blocks with collision in city-v2.bin).
const SOLID_BOXES: [number, number, number, number, number][] = [
  [INVALIDES_POS[0], INVALIDES_POS[1], 0.0, 34, 34],
  [ORSAY_POS[0], ORSAY_POS[1], -0.06, 73, 27],
  [BOURBON_POS[0], BOURBON_POS[1], 0.04, 46, 36],
];

export function parisLandmarksBlocked(x: number, z: number, r = 0.46): boolean {
  for (const [cx, cz, yaw, hx, hz] of SOLID_BOXES) {
    const dx = x - cx;
    const dz = z - cz;
    if (Math.abs(dx) > hx + hz + r || Math.abs(dz) > hx + hz + r) continue;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) < hx + r && Math.abs(lz) < hz + r) return true;
  }
  return false;
}

export interface BuiltParisLandmarks {
  group: T.Group;
  setNight(night: number): void;
}

function landmarkLimestone(mineral: T.Texture, color = '#dfd5c0') {
  const m = new T.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLM = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLM;\n${limestoneGLSL}`)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= limestone(vec2(vLM.x + vLM.z, vLM.y) * 0.75, vLM.y, 0.72);'
      );
  };
  m.customProgramCacheKey = () => 'paris-lm-stone-' + color;
  return m;
}

function makeOrsayClockTexture(): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);

  // Outer gilded bronze bezel
  g.beginPath();
  g.arc(128, 128, 122, 0, Math.PI * 2);
  g.fillStyle = '#c89e40';
  g.fill();

  // Cream backlit translucent glass dial
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 108);
  grad.addColorStop(0, '#fffdf4');
  grad.addColorStop(0.85, '#f2e8cf');
  grad.addColorStop(1, '#d8c59e');
  g.beginPath();
  g.arc(128, 128, 106, 0, Math.PI * 2);
  g.fillStyle = grad;
  g.fill();

  // Inner gilded ring & minute ticks
  g.strokeStyle = '#9a7428';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 98, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(128, 128, 68, 0, Math.PI * 2);
  g.stroke();

  // Roman numerals I..XII
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#241e16';
  g.font = 'bold 20px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = 128 + Math.cos(a) * 82;
    const ry = 128 + Math.sin(a) * 82;
    g.save();
    g.translate(rx, ry);
    g.rotate(a + Math.PI / 2);
    g.fillText(romans[i], 0, 0);
    g.restore();
  }

  // Ornate black hands (10:10)
  g.strokeStyle = '#1d1a16';
  g.lineCap = 'round';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(128 - 44, 128 - 30);
  g.stroke();
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(128, 128);
  g.lineTo(128 + 64, 128 - 36);
  g.stroke();

  // Gilded center rosette
  g.beginPath();
  g.arc(128, 128, 10, 0, Math.PI * 2);
  g.fillStyle = '#d4aa44';
  g.fill();

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function buildParisLandmarks(parent: T.Group, mineral: T.Texture): BuiltParisLandmarks {
  const group = new T.Group();
  group.name = 'paris_iconic_landmarks';

  const cream = landmarkLimestone(mineral, '#e1d7c3');
  const warmStone = landmarkLimestone(mineral, '#d5c8b0');
  const darkSlate = stone('#45505a', 0.56, 0.25);
  const verdigris = stone('#4d7c70', 0.44, 0.48); // Grand Palais Reseda-green ironwork & aged copper
  const copperDome = stone('#527f71', 0.38, 0.52);
  const bronze = stone('#3b3a2e', 0.42, 0.68);
  const gold = new T.MeshStandardMaterial({
    color: '#efc658',
    roughness: 0.22,
    metalness: 0.9,
    emissive: '#946716',
    emissiveIntensity: 0.08,
  });
  const glassNave = new T.MeshStandardMaterial({
    color: '#a8ccd8',
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.62,
    emissive: '#ffd592',
    emissiveIntensity: 0.0,
    side: T.DoubleSide,
  });
  const warmWindow = new T.MeshStandardMaterial({
    color: '#4e6378',
    roughness: 0.18,
    metalness: 0.35,
    emissive: '#ffcf86',
    emissiveIntensity: 0.16,
  });
  const clockTex = makeOrsayClockTexture();
  const clockMat = new T.MeshStandardMaterial({
    map: clockTex,
    emissiveMap: clockTex,
    emissive: '#ffe4a8',
    emissiveIntensity: 0.14,
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
  });

  // =========================================================================
  // 1. GRAND PALAIS — Monumental Glass-and-Iron Nave + Central Dome + Quadrigas
  // =========================================================================
  {
    const gp = new T.Group();
    gp.position.set(GRAND_PALAIS_POS[0], 0, GRAND_PALAIS_POS[1]);
    gp.rotation.y = 0.29; // aligned with Avenue Winston Churchill & Champs-Élysées
    const b = new Batch();

    // Base sits cleanly around/above the OSM block (h=26) so the great nave rises to 45 m
    // Main vaulted iron-and-glass nave (164 m long along Z, 48 m wide, crowning y=24..43 m)
    const naveGeo = new T.CylinderGeometry(23.5, 23.5, 162, 20, 1, false, 0, Math.PI);
    naveGeo.rotateZ(Math.PI / 2);
    naveGeo.rotateY(Math.PI / 2);
    const naveMesh = new T.Mesh(naveGeo, glassNave);
    naveMesh.position.set(0, 26.2, 0);
    naveMesh.scale.set(1, 0.72, 1);
    gp.add(naveMesh);

    // Cross transept glass vault (116 m wide along X)
    const transGeo = new T.CylinderGeometry(21, 21, 108, 18, 1, false, 0, Math.PI);
    transGeo.rotateZ(Math.PI / 2);
    const transMesh = new T.Mesh(transGeo, glassNave);
    transMesh.position.set(0, 26.2, 0);
    transMesh.scale.set(1, 0.74, 1);
    gp.add(transMesh);

    // Verdigris iron structural ribs along the main nave & transept
    for (let z = -76; z <= 76; z += 12.6) {
      const rib = new T.TorusGeometry(23.7, 0.42, 6, 22, Math.PI);
      const rm = new T.Mesh(rib, verdigris);
      rm.position.set(0, 26.2, z);
      rm.scale.set(1, 0.73, 1);
      gp.add(rm);
    }
    for (let x = -48; x <= 48; x += 16) {
      if (Math.abs(x) < 20) continue;
      const rib = new T.TorusGeometry(21.2, 0.4, 6, 20, Math.PI);
      rib.rotateY(Math.PI / 2);
      const rm = new T.Mesh(rib, verdigris);
      rm.position.set(x, 26.2, 0);
      rm.scale.set(1, 0.75, 1);
      gp.add(rm);
    }

    // Iconic central stepped glass-and-iron crossing dome (rises to y=47.5 m)
    const domeBase = new T.Mesh(new T.CylinderGeometry(18.5, 22, 5.5, 16), verdigris);
    domeBase.position.set(0, 39.5, 0);
    gp.add(domeBase);
    const domeGlass = new T.Mesh(
      new T.SphereGeometry(18.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      glassNave
    );
    domeGlass.position.set(0, 41.2, 0);
    domeGlass.scale.set(1, 0.56, 1);
    gp.add(domeGlass);
    // Radial ribs & spire lantern on the central dome
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      const rMesh = new T.Mesh(new T.TorusGeometry(18.6, 0.34, 6, 18, Math.PI), verdigris);
      rMesh.position.set(0, 41.2, 0);
      rMesh.rotation.y = a;
      rMesh.scale.set(1, 0.57, 1);
      gp.add(rMesh);
    }
    b.column(verdigris, 0, 52.8, 0, 2.4, 3.2);
    b.column(gold, 0, 56.2, 0, 0.4, 4.2);

    // Monumental East Ionic Colonnade Facade (facing Avenue Winston Churchill & Petit Palais)
    const fx = 56;
    b.box(cream, fx, 27.6, 0, 12, 3.8, 174); // upper cornice parapet
    b.box(warmStone, fx + 4.8, 13.5, 0, 2.2, 27, 164); // colonnade back wall
    for (let z = -72; z <= 72; z += 6.0) {
      b.column(cream, fx + 8.6, 14.5, z, 1.35, 19.5);
      b.box(cream, fx + 8.6, 24.8, z, 2.2, 1.4, 2.2);
    }
    // Central triple-arch entry portico projection
    b.box(cream, fx + 8.5, 27.8, 0, 11, 6.2, 34);
    b.box(warmWindow, fx + 9.2, 12, 0, 2.5, 18, 22);

    // Four famous gilded-bronze Quadriga sculptures crowning grounded NE & SE facade corner piers!
    for (const [qx, qz] of [
      [fx + 5, -80],
      [fx + 5, 80],
      [-fx - 5, -80],
      [-fx - 5, 80],
    ]) {
      b.box(cream, qx, 15.8, qz, 11, 31.6, 11);
      // Chariot + 4 rearing bronze-gold horses silhouette
      b.box(verdigris, qx, 33.4, qz, 5.2, 3.2, 4.6);
      for (const s of [-1.8, -0.6, 0.6, 1.8]) {
        b.box(verdigris, qx + 2.8, 34.4, qz + s, 3.6, 3.8, 0.75);
      }
      b.column(gold, qx - 1.2, 36.2, qz, 0.9, 3.6);
    }

    b.finish(gp, true);
    group.add(gp);
  }

  // =========================================================================
  // 2. PETIT PALAIS — Beaux-Arts Arched Portal + Copper Central Dome
  // =========================================================================
  {
    const pp = new T.Group();
    pp.position.set(PETIT_PALAIS_POS[0], 0, PETIT_PALAIS_POS[1]);
    pp.rotation.y = 0.29;
    const b = new Batch();

    // Central grand pavilion rising above the h=13 base block
    b.box(cream, -34, 15.5, 0, 22, 12, 28);
    b.box(warmStone, -45.5, 14.5, 0, 4, 24, 26); // monumental west entrance portico
    b.box(warmWindow, -47.6, 12, 0, 1.2, 17, 13); // grand arched doorway recess
    b.box(gold, -48.0, 21.8, 0, 1.4, 1.8, 15); // gilded entrance arch crest

    // Flanking grounded Ionic colonnade wings along Avenue Winston Churchill
    for (const side of [-1, 1]) {
      b.box(warmStone, -39, 8.4, side * 38, 6.5, 16.8, 46);
      b.box(cream, -42, 14.4, side * 38, 10, 4.8, 46);
      for (let i = 0; i < 6; i++) {
        const z = side * (18 + i * 7.2);
        b.column(cream, -45.6, 6.4, z, 1.05, 12.8);
      }
      // Grounded corner pavilions with Mansard domes
      b.box(cream, -38, 9.75, side * 62, 18, 19.5, 18);
      b.box(darkSlate, -38, 21.5, side * 62, 16, 4.8, 16);
      b.column(gold, -38, 25.0, side * 62, 0.5, 2.4);
    }

    // Iconic Petit Palais central copper dome with gilded ribbing & lantern (y=21..39 m)
    b.place(new T.CylinderGeometry(10.8, 11.6, 5.5, 16), cream, -34, 23.5, 0, 1, 1, 1);
    b.place(
      new T.SphereGeometry(10.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      copperDome,
      -34,
      26.0,
      0,
      1,
      1.15,
      1
    );
    b.place(new T.CylinderGeometry(2.6, 3.0, 3.6, 12), cream, -34, 38.2, 0, 1, 1, 1);
    b.place(new T.ConeGeometry(2.4, 4.5, 12), gold, -34, 42.0, 0, 1, 1, 1);

    b.finish(pp, true);
    group.add(pp);
  }

  // =========================================================================
  // 3. HÔTEL DES INVALIDES — 107 m Golden Baroque Dôme des Invalides
  // =========================================================================
  {
    const inv = new T.Group();
    inv.position.set(INVALIDES_POS[0], 0, INVALIDES_POS[1]);
    const b = new Batch();

    // Raised stone terrace plinth
    b.box(warmStone, 0, 0.9, 0, 66, 1.8, 66);

    // Lower square Baroque church body (56 m × 56 m × 26 m)
    b.box(cream, 0, 14.5, 0, 56, 26, 56);
    // Corner projecting square pavilions
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box(cream, sx * 24, 15.5, sz * 24, 14, 28, 14);
        b.box(darkSlate, sx * 24, 31.2, sz * 24, 12.5, 3.5, 12.5);
      }
    }

    // Two-tier Classical Portico on North & South facades (Doric lower + Corinthian upper + pediment)
    for (const side of [-1, 1]) {
      const pz = side * 30.5;
      b.box(cream, 0, 14.5, side * 28.5, 24, 27, 4.5);
      for (let x = -9; x <= 9; x += 3.6) {
        b.column(cream, x, 7.8, pz, 1.05, 12);
        b.column(cream, x, 20.5, pz, 0.95, 11);
      }
      b.box(cream, 0, 14.2, pz, 23, 1.6, 3.2);
      b.box(cream, 0, 26.8, pz, 23, 1.6, 3.2);
      // Triangular pediment roof
      const ped = new T.CylinderGeometry(0, 13.5, 5.2, 4);
      ped.rotateY(Math.PI / 4);
      b.place(ped, cream, 0, 30.2, side * 29.2, 1.05, 1, 0.35);
      // Tall arched windows
      for (const wx of [-16, -6, 6, 16]) {
        b.box(warmWindow, wx, 14, side * 28.1, 2.6, 11, 0.6);
      }
    }

    // Tall Cylindrical Drum (y = 28..56 m) ringed by 20 paired Corinthian columns & arched windows
    b.place(new T.CylinderGeometry(19.5, 20.2, 6, 24), cream, 0, 30.5, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(16.8, 17.4, 22, 24), cream, 0, 44.5, 0, 1, 1, 1);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const cx = Math.cos(a) * 18.4;
      const cz = Math.sin(a) * 18.4;
      b.column(cream, cx, 44.2, cz, 1.25, 18.5);
      const wa = a + Math.PI / 16;
      b.box(warmWindow, Math.cos(wa) * 17.1, 44.5, Math.sin(wa) * 17.1, 2.2, 9.5, 0.8, -wa + Math.PI / 2);
    }
    // Attic clerestory ring (y = 55.5..63.5 m)
    b.place(new T.CylinderGeometry(15.6, 16.5, 8.2, 24), cream, 0, 59.6, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(17.0, 17.0, 1.5, 24), cream, 0, 55.4, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(16.4, 16.4, 1.5, 24), gold, 0, 63.8, 0, 1, 1, 1);

    // ICONIC 24K GILDED RIBBED DOME (y = 64..86 m)!
    b.place(
      new T.SphereGeometry(15.2, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      gold,
      0,
      64.2,
      0,
      1,
      1.38,
      1
    );
    // 12 sculpted gilded ribs & trophy medallions running up the dome
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rib = new T.TorusGeometry(15.4, 0.42, 6, 16, Math.PI * 0.48);
      const rm = new T.Mesh(rib, gold);
      rm.position.set(0, 64.2, 0);
      rm.rotation.y = a;
      rm.scale.set(1, 1.39, 1);
      inv.add(rm);
      // Trophy medallion midway up each dome panel
      const ma = a + Math.PI / 12;
      b.place(new T.SphereGeometry(1.4, 8, 6), gold, Math.cos(ma) * 13.0, 74.0, Math.sin(ma) * 13.0, 1, 1.2, 1);
    }

    // Gilded Lantern Cupola + Soaring Spire (y = 85..107 m!)
    b.place(new T.CylinderGeometry(4.4, 5.2, 2.2, 12), gold, 0, 85.4, 0, 1, 1, 1);
    b.place(new T.CylinderGeometry(3.5, 3.8, 7.5, 12), cream, 0, 90.0, 0, 1, 1, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.column(gold, Math.cos(a) * 3.9, 90.0, Math.sin(a) * 3.9, 0.42, 7.2);
    }
    b.place(new T.ConeGeometry(3.8, 6.2, 12), gold, 0, 96.8, 0, 1, 1, 1);
    b.column(gold, 0, 103.5, 0, 0.45, 7.8);
    // Cross finial at 107 m
    b.box(gold, 0, 106.4, 0, 2.2, 0.35, 0.35);

    // Formal striped French lawn Esplanade des Invalides + Allée Centrale + double linden tree avenues + flanking boulevards!
    const espMat = new T.MeshStandardMaterial({ color: '#4c6833', roughness: 0.94 });
    espMat.onBeforeCompile = (s) => {
      s.uniforms.uMineral = { value: mineral };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vEsp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEsp = position.xz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vEsp;\n${limestoneGLSL}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float stripe = smoothstep(-0.2, 0.2, sin(vEsp.x * 0.75)) * 0.08;
          float n = mineral(vEsp * 0.22) * 0.14;
          diffuseColor.rgb *= 0.92 + stripe + n;`
        );
    };
    espMat.customProgramCacheKey = () => 'invalides-esplanade-lawn-v1';
    const espGeo = new T.PlaneGeometry(142, 410);
    espGeo.rotateX(-Math.PI / 2);
    const esp = new T.Mesh(espGeo, espMat);
    esp.position.set(0, 0.025, -248);
    esp.receiveShadow = true;
    inv.add(esp);

    // Wide white crushed-limestone Allée Centrale + transverse promenades leading to the Golden Dome
    const gravelMat = stone('#dbd2bf', 0.88);
    const mainWalk = new T.Mesh(new T.PlaneGeometry(24, 410).rotateX(-Math.PI / 2), gravelMat);
    mainWalk.position.set(0, 0.055, -248);
    mainWalk.receiveShadow = true;
    inv.add(mainWalk);
    for (const tz of [-115, -245, -375]) {
      const cross = new T.Mesh(new T.PlaneGeometry(142, 11).rotateX(-Math.PI / 2), gravelMat);
      cross.position.set(0, 0.055, tz);
      cross.receiveShadow = true;
      inv.add(cross);
    }
    // Double rows of lush multi-cluster Parisian avenue trees flanking both sides of the Esplanade
    const treeTrunk = stone('#544232', 0.9);
    const treeLeaves = ['#526e2e', '#7e732b', '#a85f25', '#46642b', '#987c2e'].map((c) => stone(c, 0.88));
    const ironFence = stone('#1f2822', 0.5, 0.55);
    const lobeGeo = new T.IcosahedronGeometry(2.3, 0);
    for (const side of [-1, 1]) {
      // Open low Parisian wrought-iron rail + posts along Allée Centrale (never obscures the green lawn!)
      b.box(ironFence, side * 12.4, 0.52, -248, 0.08, 0.06, 396);
      for (let fz = -56; fz >= -440; fz -= 8) {
        b.column(ironFence, side * 12.4, 0.28, fz, 0.06, 0.56);
      }
      for (let ti = 0; ti < 14; ti++) {
        const tz = -72 - ti * 26;
        for (const ox of [52, 66]) {
          const tx = side * ox;
          b.column(treeTrunk, tx, 2.8, tz, 0.44, 5.6);
          const baseMat = treeLeaves[(ti + (ox > 60 ? 2 : 0)) % treeLeaves.length];
          const altMat = treeLeaves[(ti + 1 + (ox > 60 ? 2 : 0)) % treeLeaves.length];
          // Multi-lobe organic leafy crown (5 offset faceted clusters, zero lollipop sphere look!)
          b.place(lobeGeo, baseMat, tx, 7.8, tz, 1.35, 1.15, 1.35);
          b.place(lobeGeo, altMat, tx + 1.8, 6.7, tz + 1.1, 1.05, 0.92, 1.05);
          b.place(lobeGeo, baseMat, tx - 1.7, 6.9, tz - 1.2, 1.08, 0.95, 1.08);
          b.place(lobeGeo, altMat, tx + 0.4, 6.6, tz - 1.8, 0.98, 0.88, 0.98);
          b.place(lobeGeo, baseMat, tx - 0.5, 9.1, tz + 0.4, 0.95, 0.82, 0.95);
        }
      }
      // Flanking Parisian Haussmann boulevard walls along Rue Fabert & Rue de Constantine
      for (let bi = 0; bi < 4; bi++) {
        const bz = -105 - bi * 92;
        b.box(cream, side * 104, 10.2, bz, 26, 20.4, 78);
        b.box(darkSlate, side * 104, 22.2, bz, 24, 3.8, 76);
        for (let wi = -3; wi <= 3; wi++) {
          b.box(warmWindow, side * 90.8, 12.0, bz + wi * 10, 0.4, 12.5, 4.2);
        }
      }
    }

    b.finish(inv, true);
    group.add(inv);
  }

  // =========================================================================
  // 4. MUSÉE D'ORSAY — Beaux-Arts Riverfront Station + Twin Iconic Clocks
  // =========================================================================
  {
    const ors = new T.Group();
    ors.position.set(ORSAY_POS[0], 0, ORSAY_POS[1]);
    ors.rotation.y = -0.06; // parallel to Quai Anatole-France
    const b = new Batch();

    // Main 142 m × 50 m Beaux-Arts limestone hall (h = 21 m)
    b.box(cream, 0, 10.5, 0, 142, 21, 48);
    // Cornice & balustrade roofline
    b.box(warmStone, 0, 21.8, 0, 145, 1.8, 51);
    b.box(cream, 0, 23.6, -24.2, 144, 1.6, 1.4);

    // Grand barrel-vaulted glass-and-iron train-shed roof crowning the museum (y=21..33 m)
    const shedGeo = new T.CylinderGeometry(17.5, 17.5, 132, 18, 1, false, 0, Math.PI);
    shedGeo.rotateZ(Math.PI / 2);
    const shed = new T.Mesh(shedGeo, glassNave);
    shed.position.set(0, 21.4, 2);
    shed.scale.set(1, 0.65, 1);
    ors.add(shed);
    for (let x = -60; x <= 60; x += 12) {
      const rib = new T.TorusGeometry(17.7, 0.35, 6, 18, Math.PI);
      rib.rotateY(Math.PI / 2);
      const rm = new T.Mesh(rib, darkSlate);
      rm.position.set(x, 21.4, 2);
      rm.scale.set(1, 0.66, 1);
      ors.add(rm);
    }

    // Riverfront North Facade (facing Seine & Tuileries): 7 monumental arched glass windows with stone mullions!
    for (let i = -3; i <= 3; i++) {
      const wx = i * 16.5;
      b.box(warmStone, wx, 11.2, -24.2, 10.4, 14.8, 0.9);
      b.box(warmWindow, wx, 10.4, -24.65, 8.6, 12.2, 0.5);
      // Semicircular glass arch top + fine Beaux-Arts iron mullions
      const archGlass = new T.CylinderGeometry(4.3, 4.3, 0.55, 14, 1, false, 0, Math.PI);
      archGlass.rotateX(Math.PI / 2);
      b.place(archGlass, warmWindow, wx, 16.5, -24.65, 1, 0.85, 1);
      for (const mx of [-2.4, 0, 2.4]) b.box(cream, wx + mx, 11.6, -24.9, 0.28, 14.5, 0.3);
      for (const my of [7.5, 11.5, 15.5]) b.box(cream, wx, my, -24.9, 8.8, 0.28, 0.3);
      b.box(cream, wx + 8.2, 11.5, -24.8, 3.2, 21, 2.0);
    }
    b.box(cream, -58, 11.5, -24.8, 3.2, 21, 2.0);

    // East & West Pavilions with Mansard roofs + the TWO MONUMENTAL ORSAY CLOCKS!
    for (const side of [-1, 1]) {
      const px = side * 62;
      b.box(cream, px, 13.5, -21, 20, 27, 14);
      b.box(darkSlate, px, 29.5, -21, 18.5, 5.5, 12.5);
      // Ornate clock pediment & 5.2 m diameter illuminated Roman-numeral clock facing the Seine!
      b.box(cream, px, 27.6, -28.0, 9.2, 8.8, 2.4);
      const clockFace = new T.Mesh(new T.CircleGeometry(3.4, 24), clockMat);
      clockFace.position.set(px, 27.6, -29.3);
      clockFace.rotation.y = Math.PI; // face north (-Z) toward the Seine & Tuileries
      ors.add(clockFace);
      // Clock crown crest
      b.place(new T.ConeGeometry(3.2, 2.8, 8), gold, px, 33.4, -28.0, 1.1, 1, 0.6);
    }

    // Sculptural bronze animals/allegories along the Parvis d'Orsay terrace
    for (let i = -2; i <= 2; i++) {
      b.box(warmStone, i * 24, 1.0, -28.5, 3.4, 2.0, 2.4);
      b.box(bronze, i * 24, 2.9, -28.5, 2.4, 2.0, 1.4);
    }

    b.finish(ors, true);
    group.add(ors);
  }

  // =========================================================================
  // 5. PALAIS BOURBON (Assemblée Nationale) — 12-Column Temple Facing Concorde
  // =========================================================================
  {
    const pb = new T.Group();
    pb.position.set(BOURBON_POS[0], 0, BOURBON_POS[1]);
    pb.rotation.y = 0.04; // faces north directly down Pont de la Concorde to the Obelisk
    const b = new Batch();

    // Main neoclassical palace body
    b.box(cream, 0, 10.5, 6, 86, 21, 56);
    b.box(darkSlate, 0, 22.8, 6, 84, 3.6, 54);
    // Flanking classical wing windows facing the river
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        b.box(warmWindow, side * (24 + i * 5.2), 11, -22.2, 2.4, 7.5, 0.5);
      }
    }

    // Grand monumental entrance staircase leading up to the 12-column Corinthian portico
    for (let st = 0; st < 8; st++) {
      b.box(warmStone, 0, 0.25 + st * 0.45, -35.5 + st * 0.75, 42 - st * 0.4, 0.45, 1.4);
    }
    b.box(warmStone, 0, 1.9, -27.2, 42, 3.8, 12);

    // Iconic 12 Corinthian Columns across the North Portico
    for (let i = 0; i < 12; i++) {
      const cx = -18.7 + i * 3.4;
      b.column(cream, cx, 11.4, -31.8, 1.15, 15.2);
      b.box(cream, cx, 19.3, -31.8, 1.8, 0.9, 1.8);
    }
    // Architrave + Sculpted Triangular Pediment facing Place de la Concorde
    b.box(cream, 0, 20.6, -27.8, 43, 2.4, 10.5);
    const pedShape = new T.Shape();
    pedShape.moveTo(-21.5, 0);
    pedShape.lineTo(21.5, 0);
    pedShape.lineTo(0, 7.8);
    pedShape.closePath();
    const pedGeo = new T.ExtrudeGeometry(pedShape, { depth: 9.5, bevelEnabled: false });
    const pedMesh = new T.Mesh(pedGeo, cream);
    pedMesh.position.set(0, 21.8, -32.6);
    pedMesh.castShadow = true;
    pedMesh.receiveShadow = true;
    pb.add(pedMesh);

    // 6 seated statesmen statues flanking the staircase base (Colbert, Sully, L'Hôpital, etc.)
    for (const sx of [-19, -12.5, -6, 6, 12.5, 19]) {
      b.box(warmStone, sx, 1.5, -37.2, 2.1, 3.0, 2.1);
      b.column(cream, sx, 4.1, -37.2, 1.1, 2.2);
    }

    b.finish(pb, true);
    group.add(pb);
  }

  parent.add(group);

  return {
    group,
    setNight(night: number) {
      const n = Math.max(0, Math.min(1, night));
      glassNave.emissiveIntensity = 0.04 + n * 0.58;
      warmWindow.emissiveIntensity = 0.05 + n * 0.85;
      clockMat.emissiveIntensity = 0.14 + n * 0.95;
      gold.emissiveIntensity = 0.08 + n * 0.52;
    },
  };
}
