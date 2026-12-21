import * as T from 'three';
import { Batch, stone } from './ParisGeometry';
import type { WorldSeat } from './WorldArchitectures';

// Parisian Street Life & Vignettes ("烟火气") — built per neighborhood cluster so distance LOD
// hides clusters beyond 420 m (240 m on economy tier) with zero draw-call waste from Eiffel 282 m:
//   1. Iconic Seine Bouquinistes (dark-green riverside bookstalls with propped open lids & book spines)
//   2. Parisian Sidewalk Café Terraces (burgundy/cream awnings, marble bistro tables, espresso cups,
//      croissants & rattan chairs wired directly into interactive WorldSeat[] so players press F to sit!)
//   3. Plein-air Painters (wooden easel + oil canvas sketch) & warm Parisian corner flower/boulangerie stalls.

export interface BuiltParisStreetLife {
  group: T.Group;
  seats: WorldSeat[];
  update(x: number, z: number, economy: boolean): void;
  setNight(night: number): void;
}

interface StreetCluster {
  cx: number;
  cz: number;
  group: T.Group;
}

function makeEaselCanvasTexture(theme: 'notredame' | 'seine'): T.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 62);
  if (theme === 'notredame') {
    sky.addColorStop(0, '#5a8ec2');
    sky.addColorStop(1, '#f4d3a1');
  } else {
    sky.addColorStop(0, '#3e6a9c');
    sky.addColorStop(1, '#f5b982');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, 128, 96);
  // Impressionist river & silhouette brushstrokes
  g.fillStyle = '#385d63';
  g.fillRect(0, 62, 128, 34);
  if (theme === 'notredame') {
    g.fillStyle = '#d9ccb6';
    g.fillRect(42, 22, 14, 42);
    g.fillRect(68, 22, 14, 42);
    g.fillRect(44, 38, 36, 26);
    g.fillStyle = '#6f2232';
    g.beginPath();
    g.arc(62, 44, 6, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = '#5c4e41';
    g.beginPath();
    g.moveTo(52, 62);
    g.lineTo(64, 12);
    g.lineTo(76, 62);
    g.closePath();
    g.fill();
    g.fillStyle = '#c8a66b';
    g.fillRect(10, 56, 108, 6);
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function buildParisStreetLife(parent: T.Group): BuiltParisStreetLife {
  const root = new T.Group();
  root.name = 'paris-street-life';
  parent.add(root);

  const seats: WorldSeat[] = [];
  const clusters: StreetCluster[] = [];

  // Shared materials (reused across all clusters -> tiny shader footprint)
  const bouqGreen = stone('#1c4734', 0.56, 0.24);
  const bouqDark = stone('#133024', 0.62, 0.28);
  const iron = stone('#22262a', 0.45, 0.65);
  const wood = stone('#7b5033', 0.78);
  const rattan = stone('#c89c66', 0.82);
  const marble = stone('#f0ece3', 0.35, 0.05);
  const burgundy = stone('#7d1e2b', 0.78);
  const cream = stone('#f5ebd6', 0.84);
  const croissantGold = stone('#d98d34', 0.65);
  const cupWhite = stone('#faf8f2', 0.28);
  const bookCols = [
    stone('#9e2a2b', 0.82),
    stone('#2b4c7e', 0.82),
    stone('#c49031', 0.82),
    stone('#e3d7be', 0.86),
    stone('#3b6e52', 0.82),
  ];
  const warmLantern = new T.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: new T.Color('#ffb85c'),
    emissiveIntensity: 0.15,
    roughness: 0.28,
  });

  const makeCluster = (cx: number, cz: number, name: string) => {
    const g = new T.Group();
    g.name = name;
    root.add(g);
    clusters.push({ cx, cz, group: g });
    return g;
  };

  // Helper: place one Parisian Bouquiniste stall (2.1m wide dark-green metal box + propped lid + books)
  const addBouquiniste = (b: Batch, x: number, y: number, z: number, yaw: number, idx: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;
    // Metal green stall box resting on quay parapet
    b.box(bouqGreen, x, y + 0.96, z, 2.05, 0.56, 0.76, yaw);
    b.box(bouqDark, x, y + 0.35, z, 1.92, 0.68, 0.64, yaw);
    // Propped-open upper lid with book/print display panel
    b.box(bouqGreen, wx(0, -0.32), y + 1.56, wz(0, -0.32), 2.04, 0.72, 0.06, yaw);
    b.box(cream, wx(-0.45, -0.28), y + 1.56, wz(-0.45, -0.28), 0.42, 0.52, 0.03, yaw);
    b.box(cream, wx(0.15, -0.28), y + 1.56, wz(0.15, -0.28), 0.46, 0.52, 0.03, yaw);
    b.box(cream, wx(0.66, -0.28), y + 1.56, wz(0.66, -0.28), 0.36, 0.50, 0.03, yaw);
    // Colorful vintage book rows inside open display tray
    for (let k = -3; k <= 3; k++) {
      const mat = bookCols[(idx + k + 10) % bookCols.length];
      b.box(mat, wx(k * 0.25, 0.06), y + 1.29, wz(k * 0.25, 0.06), 0.21, 0.14, 0.32, yaw);
    }
  };

  // Helper: place a Parisian sidewalk café terrace (awning + 3 marble bistro tables + interactive seats!)
  const addCafeTerrace = (
    b: Batch,
    x: number,
    y: number,
    z: number,
    yaw: number,
    labelPrefix: string
  ) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;

    // Café awning pergola frame + striped burgundy/cream canopy + glowing bistro lanterns
    for (const lx of [-3.6, 3.6]) {
      b.cyl(iron, 0.045, 0.055, 2.85, wx(lx, -1.1), y + 1.42, wz(lx, -1.1), 8);
      b.cyl(iron, 0.045, 0.055, 2.62, wx(lx, 1.25), y + 1.31, wz(lx, 1.25), 8);
    }
    for (let si = -3; si <= 3; si++) {
      b.box(si % 2 === 0 ? burgundy : cream, wx(si * 1.04, 0.08), y + 2.78, wz(si * 1.04, 0.08), 1.02, 0.12, 2.55, yaw);
    }
    b.box(burgundy, wx(0, 1.34), y + 2.56, wz(0, 1.34), 7.3, 0.34, 0.06, yaw);
    for (const lx of [-2.2, 0, 2.2]) {
      b.sphere(warmLantern, wx(lx, 0.95), y + 2.52, wz(lx, 0.95), 0.11);
    }

    // 3 bistro marble tables + 2 rattan chairs per table (registered as real WorldSeats!)
    for (const tx of [-2.25, 0, 2.25]) {
      const tX = wx(tx, 0.25), tZ = wz(tx, 0.25);
      b.cyl(iron, 0.24, 0.28, 0.06, tX, y + 0.03, tZ, 10);
      b.cyl(iron, 0.035, 0.04, 0.71, tX, y + 0.38, tZ, 8);
      b.cyl(marble, 0.42, 0.42, 0.04, tX, y + 0.74, tZ, 14);
      // Espresso cup + saucer + croissant
      b.cyl(cupWhite, 0.055, 0.04, 0.07, wx(tx - 0.11, 0.18), y + 0.79, wz(tx - 0.11, 0.18), 8);
      b.box(croissantGold, wx(tx + 0.12, 0.32), y + 0.79, wz(tx + 0.12, 0.32), 0.14, 0.06, 0.08, yaw + 0.4);

      for (const side of [-1, 1]) {
        const cx = wx(tx + side * 0.66, 0.25);
        const cz = wz(tx + side * 0.66, 0.25);
        const seatYaw = yaw + (side < 0 ? Math.PI / 2 : -Math.PI / 2);
        // Bistro rattan chair geometry
        b.cyl(rattan, 0.22, 0.22, 0.045, cx, y + 0.45, cz, 10);
        b.box(rattan, wx(tx + side * 0.84, 0.25), y + 0.72, wz(tx + side * 0.84, 0.25), 0.05, 0.46, 0.38, yaw);
        b.cyl(iron, 0.02, 0.02, 0.45, wx(tx + side * 0.55, 0.12), y + 0.22, wz(tx + side * 0.55, 0.12), 6);
        b.cyl(iron, 0.02, 0.02, 0.45, wx(tx + side * 0.77, 0.12), y + 0.22, wz(tx + side * 0.77, 0.12), 6);
        b.cyl(iron, 0.02, 0.02, 0.45, wx(tx + side * 0.55, 0.38), y + 0.22, wz(tx + side * 0.55, 0.38), 6);
        b.cyl(iron, 0.02, 0.02, 0.45, wx(tx + side * 0.77, 0.38), y + 0.22, wz(tx + side * 0.77, 0.38), 6);

        seats.push({
          id: `cafe-${seats.length}`,
          x: cx,
          y,
          z: cz,
          seatHeight: 0.46,
          heading: seatYaw,
          standX: wx(tx + side * 0.45, 0.85),
          standZ: wz(tx + side * 0.45, 0.85),
          label: `${labelPrefix}露天咖啡座`,
        });
      }
    }
  };

  // Helper: place a Parisian plein-air painter vignette (wooden tripod easel + oil painting + stool)
  const addPainterEasel = (
    parentGroup: T.Group,
    b: Batch,
    x: number,
    y: number,
    z: number,
    yaw: number,
    theme: 'notredame' | 'seine'
  ) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const wx = (lx: number, lz: number) => x + lx * c + lz * s;
    const wz = (lx: number, lz: number) => z - lx * s + lz * c;
    // Easel wooden tripod legs & ledge
    b.box(wood, wx(-0.34, 0), y + 0.82, wz(-0.34, 0), 0.05, 1.68, 0.05, yaw);
    b.box(wood, wx(0.34, 0), y + 0.82, wz(0.34, 0), 0.05, 1.68, 0.05, yaw);
    b.box(wood, wx(0, -0.45), y + 0.78, wz(0, -0.45), 0.05, 1.58, 0.05, yaw);
    b.box(wood, x, y + 0.92, z, 0.84, 0.06, 0.08, yaw);
    // Artist wooden stool behind easel
    b.cyl(wood, 0.2, 0.2, 0.05, wx(0, 0.85), y + 0.46, wz(0, 0.85), 10);
    b.cyl(wood, 0.025, 0.025, 0.45, wx(0, 0.85), y + 0.22, wz(0, 0.85), 6);
    // Stretched oil canvas mesh
    const tex = makeEaselCanvasTexture(theme);
    const canvasMesh = new T.Mesh(
      new T.BoxGeometry(0.76, 0.56, 0.03),
      new T.MeshStandardMaterial({ map: tex, roughness: 0.72 })
    );
    canvasMesh.position.set(wx(0, 0.04), y + 1.24, wz(0, 0.04));
    canvasMesh.rotation.y = yaw;
    parentGroup.add(canvasMesh);
  };

  // --- Cluster 1: Quai du Louvre & Pont du Carrousel Bouquinistes + Painter ---
  {
    const g = makeCluster(-120, 172, 'street-quai-louvre');
    const b = new Batch();
    for (let i = 0; i < 8; i++) {
      addBouquiniste(b, -230 + i * 16.5, 0.14, 174, 0.03, i);
    }
    for (let i = 0; i < 5; i++) {
      // Follow the slanting north Seine quay parapet cleanly (x=85..155 -> z=173..162)
      addBouquiniste(b, 85 + i * 17.5, 0.14, 173 - i * 2.7, -0.15, i + 8);
    }
    addCafeTerrace(b, -210, 0.14, 148, 0.02, '卢浮宫河畔');
    addPainterEasel(g, b, -108, 0.14, 176, Math.PI, 'seine');
    b.finish(g, false);
  }

  // --- Cluster 2: Pont Neuf & Quai de l'Horloge Bouquinistes + Café ---
  {
    const g = makeCluster(540, 235, 'street-pont-neuf');
    const b = new Batch();
    for (let i = 0; i < 6; i++) {
      addBouquiniste(b, 468 + i * 18, 0.14, 148, -0.08, i + 14);
    }
    addCafeTerrace(b, 560, 0.14, 245, -0.22, '西岱岛新桥');
    b.finish(g, false);
  }

  // --- Cluster 3: Parvis Notre-Dame Café Terrace, Bouquinistes & Cathedral Painter ---
  {
    const g = makeCluster(1155, 455, 'street-notre-dame');
    const b = new Batch();
    addCafeTerrace(b, 1138, 0.14, 424, -0.28, '圣母院广场');
    addCafeTerrace(b, 1172, 0.14, 496, 2.86, '塞纳左岸');
    for (let i = 0; i < 6; i++) {
      addBouquiniste(b, 1085 + i * 19, 0.14, 514, 2.84, i + 20);
    }
    addPainterEasel(g, b, 1168, 0.14, 460, -Math.PI / 2, 'notredame');
    // Corner Parisian florist kiosk with colorful blooms
    b.box(bouqGreen, 1118, 1.35, 434, 3.6, 2.7, 2.2, -0.28);
    b.box(burgundy, 1118, 2.76, 434, 4.1, 0.25, 2.7, -0.28);
    for (let fi = -2; fi <= 2; fi++) {
      b.sphere(bookCols[(fi + 5) % bookCols.length], 1118 + fi * 0.56, 0.92, 435.3, 0.24);
    }
    b.finish(g, false);
  }

  // --- Cluster 4: Champs-Élysées Iconic Parisian Sidewalk Café Terraces ---
  {
    const g = makeCluster(-1965, -140, 'street-champs-elysees');
    const b = new Batch();
    addCafeTerrace(b, -1935, 0.15, -172, 0.09, '香榭丽舍');
    addCafeTerrace(b, -1992, 0.15, -112, Math.PI + 0.09, '香榭丽舍');
    b.finish(g, false);
  }

  // --- Cluster 5: Grand Palais / Pont Alexandre III & Orsay Riverside ---
  {
    const g = makeCluster(-1660, 175, 'street-alexandre-iii');
    const b = new Batch();
    addCafeTerrace(b, -1670, 0.14, 152, 0.08, '亚历山大三世桥');
    for (let i = 0; i < 5; i++) {
      addBouquiniste(b, -640 + i * 18, 0.14, 140, 0.0, i + 26);
    }
    addPainterEasel(g, b, -1652, 0.14, 188, -0.45, 'seine');
    b.finish(g, false);
  }

  // --- Cluster 6: Eiffel Tower / Champ de Mars Café Terrace ---
  {
    const g = makeCluster(-2585, 1345, 'street-eiffel-cafe');
    const b = new Batch();
    addCafeTerrace(b, -2582, 0.14, 1326, 0.37, '埃菲尔战神广场');
    b.finish(g, false);
  }

  let lastX = Infinity, lastZ = Infinity, lastEco: boolean | null = null;

  return {
    group: root,
    seats,
    update(x: number, z: number, economy: boolean) {
      if (Math.abs(x - lastX) + Math.abs(z - lastZ) < 12 && economy === lastEco) return;
      lastX = x; lastZ = z; lastEco = economy;
      const maxDist = economy ? 240 : 420;
      for (const cl of clusters) {
        cl.group.visible = Math.hypot(cl.cx - x, cl.cz - z) < maxDist;
      }
    },
    setNight(night: number) {
      warmLantern.emissiveIntensity = 0.12 + Math.max(0, Math.min(1, night)) * 2.1;
    },
  };
}
