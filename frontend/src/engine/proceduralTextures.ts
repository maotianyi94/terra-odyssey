import * as THREE from 'three';
import { ArtworkDetail } from '../types';

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

export interface EarthTextureBundle {
  dayMap: THREE.Texture;
  nightMap: THREE.Texture;
  normalMap: THREE.Texture;
  specMap: THREE.Texture;
  cloudMap: THREE.Texture;
}

let cachedEarthBundle: EarthTextureBundle | null = null;

export function createEarthTextures(): EarthTextureBundle {
  if (cachedEarthBundle) return cachedEarthBundle;

  const loader = new THREE.TextureLoader();
  const dayMap = loader.load('./textures/earth_atmos_2048.jpg');
  dayMap.colorSpace = THREE.SRGBColorSpace;

  const nightMap = loader.load('./textures/earth_lights_2048.png');
  nightMap.colorSpace = THREE.SRGBColorSpace;

  const normalMap = loader.load('./textures/earth_normal_2048.jpg');
  const specMap = loader.load('./textures/earth_specular_2048.jpg');
  const cloudMap = loader.load('./textures/earth_clouds_1024.png');

  [dayMap, nightMap, normalMap, specMap, cloudMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 8;
  });

  cachedEarthBundle = { dayMap, nightMap, normalMap, specMap, cloudMap };
  return cachedEarthBundle;
}

export function createLouvreGlassTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(186, 224, 245, 0.22)';
  ctx.fillRect(0, 0, 512, 512);

  // 673-pane style stainless-steel diamond space-frame lattice
  ctx.strokeStyle = 'rgba(226, 236, 245, 0.92)';
  ctx.lineWidth = 2.8;
  const step = 32;
  for (let i = -512; i < 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 512);
    ctx.lineTo(i + 512, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createClassicalFacadeTexture(gilded = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Authentic Lutetian Parisian Cream-Ochre Ashlar Limestone Base (modeled on real Cour Napoléon photo)
  ctx.fillStyle = gilded ? '#ebe0c8' : '#dfd4be';
  ctx.fillRect(0, 0, 1024, 512);

  // Fine horizontal & staggered vertical ashlar masonry stone joints
  ctx.strokeStyle = 'rgba(105, 92, 74, 0.24)';
  ctx.lineWidth = 1.2;
  for (let y = 0; y < 512; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
    const offset = (y / 16) % 2 === 0 ? 0 : 24;
    for (let x = offset; x < 1024; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }

  // Horizontal Classical Entablature Cornices dividing 3 Louvre Stories (Attic / 1F Piano Nobile / 0F Arcade)
  const drawCornice = (y: number, h: number) => {
    ctx.fillStyle = gilded ? '#d9b153' : '#cbbda4';
    ctx.fillRect(0, y, 1024, h);
    ctx.fillStyle = 'rgba(58, 49, 38, 0.35)';
    ctx.fillRect(0, y + h, 1024, 4);
    // Dentil blocks
    ctx.fillStyle = '#efe6d5';
    for (let dx = 4; dx < 1024; dx += 12) {
      ctx.fillRect(dx, y + 2, 6, Math.max(3, h - 4));
    }
  };
  drawCornice(0, 16);
  drawCornice(150, 14);
  drawCornice(330, 14);

  const bays = 8;
  const bw = 1024 / bays;

  for (let i = 0; i < bays; i++) {
    const x = i * bw;
    const cx = x + bw * 0.54;

    // Paired Corinthian Pilasters between bays + Classical Niche Statue silhouette on 1F!
    ctx.fillStyle = '#ede3cf';
    ctx.fillRect(x + 3, 18, 12, 488);
    ctx.fillRect(x + 18, 166, 10, 162);
    ctx.strokeStyle = 'rgba(92, 80, 63, 0.35)';
    ctx.strokeRect(x + 3, 18, 12, 488);

    if (gilded) {
      ctx.fillStyle = '#dab04e';
      ctx.fillRect(x + 2, 18, 14, 9);
      ctx.fillRect(x + 2, 166, 27, 8);
      ctx.fillRect(x + 2, 346, 14, 8);
    }

    // Sculpted white-stone classical statue in niche between 1F pilasters
    ctx.fillStyle = '#cabba1';
    ctx.beginPath();
    ctx.arc(x + 11, 215, 6, Math.PI, 0);
    ctx.fillRect(x + 5, 215, 12, 52);
    ctx.fill();
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.arc(x + 11, 220, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 7.5, 224, 7, 36);

    // 1. UPPER ATTIC STORY WINDOW (y: 42..136)
    ctx.fillStyle = '#cfc2ab';
    ctx.fillRect(cx - 22, 40, 44, 98);
    ctx.fillStyle = '#1e2733';
    ctx.fillRect(cx - 17, 46, 34, 88);
    // Window muntins
    ctx.strokeStyle = '#cbbda6';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 17, 46, 34, 88);
    ctx.beginPath();
    ctx.moveTo(cx, 46);
    ctx.lineTo(cx, 134);
    ctx.moveTo(cx - 17, 88);
    ctx.lineTo(cx + 17, 88);
    ctx.stroke();

    // 2. MIDDLE PIANO NOBILE (1F) TALL PEDIMENTED PALACE WINDOW (y: 186..318)
    ctx.fillStyle = '#d3c6ae';
    // Alternating triangular & curved segmental pediments just like Cour Napoléon!
    ctx.beginPath();
    if (i % 2 === 0) {
      ctx.moveTo(cx - 28, 192);
      ctx.lineTo(cx, 174);
      ctx.lineTo(cx + 28, 192);
    } else {
      ctx.arc(cx, 194, 26, Math.PI, 0);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(85, 72, 56, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#d5c8b0';
    ctx.fillRect(cx - 24, 192, 48, 128);
    const wgrad = ctx.createLinearGradient(0, 198, 0, 314);
    wgrad.addColorStop(0, '#232f3e');
    wgrad.addColorStop(0.55, '#334457');
    wgrad.addColorStop(1, '#5c4b37');
    ctx.fillStyle = wgrad;
    ctx.fillRect(cx - 19, 198, 38, 118);

    ctx.strokeStyle = gilded ? '#e2b95b' : '#d2c5ad';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, 198);
    ctx.lineTo(cx, 316);
    ctx.moveTo(cx - 19, 242);
    ctx.lineTo(cx + 19, 242);
    ctx.moveTo(cx - 19, 280);
    ctx.lineTo(cx + 19, 280);
    ctx.stroke();

    // 3. GROUND FLOOR (0F) DEEP RECESSED SEMICIRCULAR STONE ARCADE (y: 356..506)
    // Outer stone archivolt + keystone
    ctx.fillStyle = '#c8baa0';
    ctx.beginPath();
    ctx.arc(cx, 394, 31, Math.PI, 0);
    ctx.lineTo(cx + 31, 508);
    ctx.lineTo(cx - 31, 508);
    ctx.closePath();
    ctx.fill();

    // Deep shadowed arch recess
    ctx.fillStyle = '#18202a';
    ctx.beginPath();
    ctx.arc(cx, 396, 25, Math.PI, 0);
    ctx.lineTo(cx + 25, 508);
    ctx.lineTo(cx - 25, 508);
    ctx.closePath();
    ctx.fill();

    // Keystone & iron fanlight bars inside 0F arch
    ctx.fillStyle = '#efe6d4';
    ctx.fillRect(cx - 5, 360, 10, 13);
    ctx.strokeStyle = 'rgba(185, 174, 154, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, 396, 17, Math.PI, 0);
    ctx.moveTo(cx - 25, 396);
    ctx.lineTo(cx + 25, 396);
    ctx.moveTo(cx, 371);
    ctx.lineTo(cx, 508);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  // 1.35 repeats across palace wing = authentic wide French classical arcade & window proportions (zero vertical slit squashing!)
  tex.repeat.set(1.35, 1);
  return tex;
}

export function renderMasterpieceToCanvas(
  canvas: HTMLCanvasElement,
  style: ArtworkDetail['canvasStyle']
): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (style === 'aurora_physics') {
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, 0, W, H);
    const bands: Array<[number, number, string, string]> = [
      [0.14, 0.34, 'rgba(235, 58, 92, 0.78)', '250 km · 630.0nm 氧原子绯红顶冠'],
      [0.34, 0.64, 'rgba(42, 245, 152, 0.9)', '110 km · 557.7nm 氧原子翠绿主幕'],
      [0.64, 0.78, 'rgba(168, 85, 247, 0.82)', '90 km · 427.8nm 氮分子紫罗兰底边'],
    ];
    for (const [y0, y1, col, label] of bands) {
      const gr = ctx.createLinearGradient(0, H * y0, 0, H * y1);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(W * 0.06, H * y0, W * 0.88, H * (y1 - y0));

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 15px "PingFang SC", sans-serif';
      ctx.fillText(label, W * 0.1, H * ((y0 + y1) * 0.5));
    }
  } else if (style === 'shanghai_skyline') {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#09142b');
    sky.addColorStop(0.62, '#1e293b');
    sky.addColorStop(0.75, '#7c2d12');
    sky.addColorStop(1, '#082f49');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // West Bank: Bund Customs House & Peace Hotel (left)
    ctx.fillStyle = '#e6c280';
    ctx.fillRect(W * 0.08, H * 0.54, W * 0.1, H * 0.22);
    ctx.fillRect(W * 0.11, H * 0.4, W * 0.04, H * 0.14);
    ctx.fillStyle = '#0d9488';
    ctx.beginPath();
    ctx.moveTo(W * 0.24, H * 0.45);
    ctx.lineTo(W * 0.2, H * 0.54);
    ctx.lineTo(W * 0.28, H * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(W * 0.2, H * 0.54, W * 0.08, H * 0.22);
    // East Bank: Oriental Pearl & Lujiazui Trio (right)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.62, H * 0.76);
    ctx.lineTo(W * 0.62, H * 0.14);
    ctx.stroke();
    for (const [ry, rad] of [
      [0.58, 16],
      [0.34, 13],
      [0.23, 6],
    ] as const) {
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(W * 0.62, H * ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(W * 0.73, H * 0.28, W * 0.06, H * 0.48);
    ctx.fillRect(W * 0.82, H * 0.18, W * 0.07, H * 0.58);
    // Huangpu River reflection
    ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
    ctx.fillRect(0, H * 0.76, W, H * 0.24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 14px "PingFang SC", sans-serif';
    ctx.fillText('浦西外滩百年柱廊  ←  黄浦江170m黄金视距  →  东方明珠468m & 陆家嘴群峰', W * 0.07, H * 0.9);
  } else if (style === 'shikumen_heritage') {
    ctx.fillStyle = '#1e2430';
    ctx.fillRect(0, 0, W, H);
    // Blue & red brick bond backdrop
    for (let r = 0; r < 10; r++) {
      ctx.fillStyle = r === 2 || r === 7 ? '#9a3412' : '#475569';
      ctx.fillRect(W * 0.14, H * (0.14 + r * 0.072), W * 0.72, H * 0.062);
    }
    // Stone Shikumen frame + Baroque semicircular floral pediment
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.36, W * 0.17, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(W * 0.33, H * 0.36, W * 0.34, H * 0.5);
    // Black-lacquered double timber door + brass knockers
    ctx.fillStyle = '#111827';
    ctx.fillRect(W * 0.38, H * 0.42, W * 0.24, H * 0.44);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.46, H * 0.62, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.54, H * 0.62, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 14px "PingFang SC", sans-serif';
    ctx.fillText('西洋巴洛克山花门楣 × 宁波石箍门框 × 乌漆铜环大门', W * 0.18, H * 0.93);
  } else if (style === 'disney_castle') {
    const night = ctx.createLinearGradient(0, 0, 0, H);
    night.addColorStop(0, '#0f172a');
    night.addColorStop(0.6, '#312e81');
    night.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, W, H);
    // Fireworks bursts
    for (const [fx, fy, col] of [
      [0.26, 0.24, '#fbbf24'],
      [0.74, 0.22, '#fb7185'],
      [0.5, 0.14, '#38bdf8'],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      for (let a = 0; a < 12; a++) {
        const ang = (a * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(W * fx, H * fy);
        ctx.lineTo(W * fx + Math.cos(ang) * 26, H * fy + Math.sin(ang) * 26);
        ctx.stroke();
      }
    }
    // Enchanted Storybook Castle rose-cream towers & sapphire spires
    ctx.fillStyle = '#f6e7dc';
    ctx.fillRect(W * 0.34, H * 0.52, W * 0.32, H * 0.3);
    ctx.fillRect(W * 0.44, H * 0.34, W * 0.12, H * 0.2);
    for (const [sx, sy, sw, sh] of [
      [0.5, 0.34, 0.14, 0.16],
      [0.37, 0.52, 0.1, 0.14],
      [0.63, 0.52, 0.1, 0.14],
    ] as const) {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(W * sx, H * (sy - sh));
      ctx.lineTo(W * (sx - sw * 0.5), H * sy);
      ctx.lineTo(W * (sx + sw * 0.5), H * sy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(W * sx, H * (sy - sh) - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde68a';
    ctx.font = '600 14px "PingFang SC", sans-serif';
    ctx.fillText('60m 奇幻童话城堡 · 皇家钴蓝塔尖与金色中国牡丹宝顶', W * 0.16, H * 0.92);
  } else {
    ctx.fillStyle = '#070b18';
    ctx.fillRect(0, 0, W, H);
    const belt: Array<[number, number, number, string]> = [
      [0.3, 0.36, 7, '参宿一 · 胡夫'],
      [0.5, 0.31, 7.5, '参宿二 · 哈夫拉'],
      [0.68, 0.24, 5.2, '参宿三 · 孟卡拉'],
    ];
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    belt.forEach(([bx, by], idx) => {
      if (idx === 0) ctx.moveTo(W * bx, H * by);
      else ctx.lineTo(W * bx, H * by);
    });
    ctx.stroke();

    for (const [bx, by, r, lbl] of belt) {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(W * bx, H * by, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#bae6fd';
      ctx.font = '500 13px "PingFang SC", sans-serif';
      ctx.fillText(lbl, W * bx - 36, H * by - 14);

      const pyBase = H * 0.86;
      const pw = r * 11;
      ctx.fillStyle = '#d4a359';
      ctx.beginPath();
      ctx.moveTo(W * bx, pyBase - pw * 0.72);
      ctx.lineTo(W * bx - pw * 0.6, pyBase);
      ctx.lineTo(W * bx + pw * 0.6, pyBase);
      ctx.closePath();
      ctx.fill();
    }
  }
}
