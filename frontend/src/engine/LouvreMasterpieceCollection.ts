import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { sculptureUrl } from '../data/sculptures';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ArtworkDetail } from '../types';

const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const sculptureCache = new Map<string, Promise<THREE.Group>>();

function loadCachedSculptureGroup(glbUrl: string): Promise<THREE.Group> {
  let cached = sculptureCache.get(glbUrl);
  if (!cached) {
    cached = gltfLoader.loadAsync(glbUrl).then((gltf) => gltf.scene);
    sculptureCache.set(glbUrl, cached);
    cached.catch(() => sculptureCache.delete(glbUrl));
  }
  return cached;
}

// Granite speckles in object space, with the high frequencies attenuated
// at a distance. No extra texture requests or material passes.
const granite: THREE.MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader =
    'varying vec3 vStone;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vStone = position * length(modelMatrix[0].xyz) * 128.0;'
    );
  shader.fragmentShader =
    'varying vec3 vStone;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
    vec3 cell = fract(floor(vStone) * vec3(.1031,.11369,.13787));
    cell += dot(cell,cell.yzx+19.19);
    float grain = fract((cell.x+cell.y)*cell.z);
    float weight = 1.0-smoothstep(0.65, 2.7, length(fwidth(vStone)));
    diffuseColor.rgb *= 1.0 + weight * (grain-0.5)*0.74;`
    );
};

const marble: THREE.MeshStandardMaterial['onBeforeCompile'] = (s) => {
  s.vertexShader='varying vec3 vMarble;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vMarble=position*length(modelMatrix[0].xyz);');
  s.fragmentShader='varying vec3 vMarble;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Model-space grain stays fixed when the inspection turntable rotates.
    #ifdef PARIAN_MARBLE
      const float grainScale=893., grainPower=.085, mottling=.027;
      const vec2 grainRange=vec2(.0007,.003);
    #else
      const float grainScale=197., grainPower=.154, mottling=.052;
      const vec2 grainRange=vec2(.002,.012);
    #endif
    vec3 cell=fract(floor(vMarble*grainScale)*vec3(.1031,.11369,.13787));
    cell+=dot(cell,cell.yzx+19.19);
    float grain=fract((cell.x+cell.y)*cell.z)-.5;
    float fade=1.-smoothstep(grainRange.x,grainRange.y,length(fwidth(vMarble)));
    float stain=sin(dot(vMarble,vec3(14.,21.,-31.))+sin(vMarble.z*63.+vMarble.y*27.)*1.7);
    diffuseColor.rgb*=vec3(1.,.963,.91)*(1.+grainPower*grain*fade-mottling*stain);
    // Warm stone in the recesses, cool daylight over the shoulder facing
    // the windows. Baked scan occlusion keeps the drapery legible.
    float cavity=1.-smoothstep(.05,.81,diffuseColor.g);
    diffuseColor.rgb*=mix(vec3(1.075),vec3(.62,.57,.51),cavity);
    vec3 sideNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
    diffuseColor.rgb*=mix(vec3(.88,.82,.77),vec3(1.12,1.17,1.21),smoothstep(-.7,.96,sideNormal.x));
  `);
};

// Broad left-hand window and warm stone fill for the Parian marble.
// Reuse the scan's baked crevice shading in both LODs, no extra light pass.
const parian: THREE.MeshStandardMaterial['onBeforeCompile'] = (s, renderer) => {
  marble(s, renderer);
  // Small polished facets catch cooler window light, while recessed stone
  // keeps its warmer tint. Model-space grain stays fixed on the turntable.
  s.fragmentShader = '#define PARIAN_MARBLE\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `
    #include <roughnessmap_fragment>
    float crystal = fract(dot(cell,vec3(.7,.13,.793))*13.)-.5;
    float polish = smoothstep(.12,.85,diffuseColor.g);
    roughnessFactor = clamp(.56-.16*polish+.055*stain+.18*crystal*fade,.32,.73);
    diffuseColor.rgb *= 1.+.075*crystal*fade;
  `);
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float wrap = smoothstep(-.57,.83,sideNormal.x-.35*sideNormal.z);
    float grazing = pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),3.);
    float scatter = smoothstep(-.95,.12,sideNormal.x)*grazing*polish;
    outgoingLight *= vec3(.96,.954,.95);
    outgoingLight += diffuseColor.rgb*(vec3(.097,.075,.057)+vec3(.115,.192,.29)*wrap);
    outgoingLight += vec3(.15,.108,.072)*scatter;
    #include <opaque_fragment>
  `);
};

// The museum assets carry baked vertex colours and occlusion. A clone
// shares immutable geometry and materials across the gallery and close-up.
export async function exhibitModel(asset: string, far = false) {
  const source = await loadCachedSculptureGroup(sculptureUrl(asset, far));
  source.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
      if (asset === 'milo') node.material.onBeforeCompile = parian;
      else if (asset === 'tanis') node.material.onBeforeCompile = granite;
      else if (asset !== 'stele' && asset !== 'scribe') node.material.onBeforeCompile = marble;
      node.material.metalness = 0;
      node.material.roughness =
        asset === 'stele' ? 0.45 : asset === 'tanis' ? 0.72 : asset === 'scribe' ? 0.65 : 0.49;
    }
  });
  return source.clone(true);
}

export interface Mount3DSculptureOptions {
  parent: THREE.Object3D;
  glbUrl: string;
  x: number;
  pedestalTopY: number;
  z: number;
  rotY?: number;
  targetHeight: number;
  overrideMaterial?: THREE.Material | null;
  delayMs?: number;
  artwork?: ArtworkDetail;
}

/**
 * 挂载真实博物馆激光/摄影测量 3D 扫描雕塑 (.glb)：
 * 自动按包围盒归一化为真实米制高度 (targetHeight) 并严丝合缝落座在基座顶面 (pedestalTopY, minY = 0)
 */
export function mountReal3DSculpture(opts: Mount3DSculptureOptions): THREE.Group {
  const {
    parent,
    glbUrl,
    x,
    pedestalTopY,
    z,
    rotY = 0,
    targetHeight,
    overrideMaterial,
    delayMs = 80,
  } = opts;

  const anchor = new THREE.Group();
  anchor.position.set(x, pedestalTopY, z);
  anchor.rotation.y = rotY;
  if (opts.artwork) {
    anchor.userData.inspectArtwork = opts.artwork;
  }
  parent.add(anchor);

  const runLoad = () => {
    loadCachedSculptureGroup(glbUrl)
      .then((srcScene) => {
        const clone = srcScene.clone(true);

        clone.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh;
            if (!mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }
            if (overrideMaterial) {
              mesh.material = overrideMaterial;
            } else if (mesh.material) {
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std.map) {
                  std.map.colorSpace = THREE.SRGBColorSpace;
                }
                if (typeof std.roughness === 'number') {
                  std.roughness = Math.max(0.38, std.roughness);
                }
                if (typeof std.metalness === 'number') {
                  std.metalness = Math.min(0.08, std.metalness);
                }
              }
            }
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Compute un-parented local bounding box so anchor world transform never skews dimensions
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(clone);
        const rawH = Math.max(0.001, box.max.y - box.min.y);
        const scaleFactor = targetHeight / rawH;
        clone.scale.multiplyScalar(scaleFactor);

        clone.updateMatrixWorld(true);
        box.setFromObject(clone);
        clone.position.set(-(box.min.x + box.max.x) * 0.5, -box.min.y, -(box.min.z + box.max.z) * 0.5);

        anchor.add(clone);
      })
      .catch((err) => {
        console.warn('[LouvreMasterpieceCollection] Failed to load 3D sculpture:', glbUrl, err);
      });
  };

  if (delayMs > 0 && typeof window !== 'undefined') {
    window.setTimeout(runLoad, delayMs);
  } else {
    runLoad();
  }

  return anchor;
}

/**
 * 创建卢浮宫黑金铜质馆藏铭牌 (中法双语标题 + 作者与年代)
 */
export function createMuseumPlaqueMesh(
  titleCn: string,
  subtitle: string,
  width = 0.78,
  height = 0.22
): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151a24';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.strokeRect(7, 7, 498, 130);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "PingFang SC", "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleCn.slice(0, 22), 256, 60);

  ctx.fillStyle = '#e5c16c';
  ctx.font = '500 17px "PingFang SC", "Helvetica Neue", sans-serif';
  ctx.fillText(subtitle.slice(0, 34), 256, 102);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.026),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.34,
      metalness: 0.25,
    })
  );
  return plaque;
}

export interface FramedMasterpieceOptions {
  parent: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
  photoUrl: string;
  titleCn: string;
  subtitle: string;
  gildedMat: THREE.Material;
  armoredGlass?: boolean;
  obscured?: { value: number };
  floorY?: number;
  artwork?: ArtworkDetail;
}

/**
 * 挂载带多层巴洛克鎏金画框、防眩玻璃罩与黑金双语铭牌的馆藏名画/浮雕真迹
 */
export function mountFramedLouvreMasterpiece(opts: FramedMasterpieceOptions): THREE.Group {
  const {
    parent,
    x,
    y,
    z,
    rotY,
    width,
    height,
    photoUrl,
    titleCn,
    subtitle,
    gildedMat,
    armoredGlass = false,
    floorY,
  } = opts;

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.userData.inspectArtwork = opts.artwork ?? {
    id: 'art-' + titleCn,
    title: titleCn,
    subtitle,
    artist: subtitle.includes('·') ? subtitle.split('·').pop()!.trim() : subtitle,
    year: '卢浮宫馆藏真迹',
    medium: `馆藏油画 · ${(height * 100).toFixed(0)} × ${(width * 100).toFixed(0)} cm`,
    photoUrl,
    canvasStyle: 'mona_lisa',
    description: `《${titleCn}》（${subtitle}），按卢浮宫真实展厅比例（高 ${(height * 100).toFixed(0)} cm × 宽 ${(width * 100).toFixed(0)} cm）装裱复原。可使用上方 1×–4× 按钮放大并拖动检视笔触与构图细节。`,
    highlights: [
      '点击上方 1× / 2× / 3× / 4× 倍率按钮并拖动画面，可近距离审视原作局部笔触',
      `画幅尺寸按真实馆藏记录（${(height * 100).toFixed(0)} × ${(width * 100).toFixed(0)} cm）等比还原`,
    ],
  };

  // Outer sculpted Baroque gilded frame
  const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.11), gildedMat);
  outerFrame.castShadow = true;
  g.add(outerFrame);

  // Inner dark-bronze rabbet molding
  const innerRabbet = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.135),
    new THREE.MeshStandardMaterial({ color: '#4d3917', roughness: 0.38, metalness: 0.62 })
  );
  g.add(innerRabbet);

  if (armoredGlass) {
    // Continuous mitred mouldings, with a real opening over the painted surface.
    const section = [
      [0.003, 0.075],
      [0.012, 0.09],
      [0.022, 0.08],
      [0.035, 0.083],
      [0.044, 0.059],
      [0.067, 0.076],
      [0.078, 0.09],
      [0.094, 0.093],
      [0.105, 0.073],
      [0.126, 0.073],
      [0.138, 0.088],
      [0.15, 0.055],
    ];
    const verts: number[] = [];
    for (let i = 1; i < section.length; i++) {
      const corner = (j: number, k: number) => {
        const [r, depth] = section[j];
        return [
          (k === 0 || k === 3 ? -1 : 1) * (width / 2 + r),
          (k < 2 ? -1 : 1) * (height / 2 + r),
          depth,
        ];
      };
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4;
        verts.push(
          ...corner(i, k),
          ...corner(i, l),
          ...corner(i - 1, k),
          ...corner(i - 1, k),
          ...corner(i, l),
          ...corner(i - 1, l)
        );
      }
    }
    const moulding = new THREE.BufferGeometry();
    moulding.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    moulding.computeVertexNormals();
    g.add(new THREE.Mesh(moulding, gildedMat));
  }
  const tex = texLoader.load(photoUrl);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.02,
    })
  );
  canvasMesh.position.z = 0.078;
  g.add(canvasMesh);

  if (opts.obscured) {
    // There can be small gaps between heads, particularly from the sides.
    // Only reveal the original detail of the painting at the rail.
    const obscured = opts.obscured;
    canvasMesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.uObscured = obscured;
      shader.fragmentShader =
        'uniform float uObscured;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
        if (uObscured > 0.5) diffuseColor.rgb = textureLod(map, vMapUv, 8.0).rgb;`
        );
    };
  }

  if (armoredGlass) {
    const vitrine = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.46, height + 0.46, 0.21),
      new THREE.MeshStandardMaterial({
        color: '#e6f4ff',
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
        roughness: 0.04,
      })
    );
    vitrine.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye=normalize(vViewPosition);
        float edge=1.-abs(dot(eye,normal));
        float skylight=smoothstep(.01,.19,-eye.y+eye.x*.33)*(.5+.5*cos(eye.x*90.));
        diffuseColor.a+=edge*edge*.46+skylight*.095;
        #include <opaque_fragment>`
      );
    };
    vitrine.renderOrder = 3;
    vitrine.position.z = 0.105;
    g.add(vitrine);
  }

  // Engraved museum nameplate beneath the frame (clamped cleanly above floor for colossal paintings)
  const plaqueW = Math.min(1.05, Math.max(0.66, width * 0.42));
  const plaqueH = plaqueW * 0.28;
  const plaque = createMuseumPlaqueMesh(titleCn, subtitle, plaqueW, plaqueH);
  let localPlaqueY = -height * 0.5 - (armoredGlass ? 0.47 : 0.31);
  if (typeof floorY === 'number') {
    const minWorldY = floorY + 0.58;
    if (y + localPlaqueY < minWorldY) {
      localPlaqueY = minWorldY - y;
    }
  }
  plaque.position.set(0, localPlaqueY, 0.075);
  g.add(plaque);

  parent.add(g);
  return g;
}
