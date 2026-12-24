import * as THREE from 'three';
import type { AvatarConfig, FaceShape, HairCut, TopStyle, TrouserFit, BottomStyle } from '../types';

export interface FacialLandmarks {
  midX: number;
  eyeSpan: number;
  eyeY: number;
  eyeCenterZ: number;
  eyeFrontZ: number;
  mouthY: number;
  mouthFrontZ: number;
  noseTipZ: number;
  headMaxY: number;
  chinMinY: number;
  headBackZ: number;
}

export interface FaceSculptTarget {
  mesh: THREE.Mesh;
  origPos: Float32Array;
  isSkinHead: boolean;
  isEyeball: boolean;
  isTeeth: boolean;
  isEyelidDetail: boolean;
}

const FACE_SHAPE_PRESETS: Record<FaceShape, [number, number, number]> = {
  // [cheekDelta, jawDelta, chinLengthDelta] in normalized slider units (-1..1)
  natural: [0, 0, 0],
  round: [0.42, 0.48, -0.32],
  angular: [0.22, 0.62, 0.12],
  heart: [0.36, -0.52, 0.16],
  long: [-0.28, -0.32, 0.56],
};

function smooth01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function bandWindow(v: number, loOut: number, loIn: number, hiIn: number, hiOut: number): number {
  return smooth01(loOut, loIn, v) * (1 - smooth01(hiIn, hiOut, v));
}

function radialFalloff(r: number, inner: number, outer: number): number {
  return 1 - smooth01(inner, outer, r);
}

export function hasNonDefaultFaceSculpt(config: AvatarConfig): boolean {
  if (config.faceShape && config.faceShape !== 'natural') return true;
  const keys: (keyof AvatarConfig)[] = [
    'browHeight',
    'browTilt',
    'browSpacing',
    'eyeSize',
    'eyeOpen',
    'eyeSpacing',
    'eyeTilt',
    'noseBridge',
    'noseWidth',
    'noseTip',
    'cheekWidth',
    'jawWidth',
    'chinLength',
    'mouthWidth',
    'lipFullness',
    'mouthCorner',
  ];
  return keys.some((k) => Math.abs(Number(config[k] || 0)) > 0.005);
}

export function measureFacialLandmarks(root: THREE.Object3D, female: boolean): FacialLandmarks {
  const headBox = new THREE.Box3();
  const eyeLBox = new THREE.Box3();
  const eyeRBox = new THREE.Box3();
  const teethBox = new THREE.Box3();
  const tmp = new THREE.Vector3();

  root.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    const mesh = n as THREE.Mesh;
    const pos = mesh.geometry?.attributes?.position;
    if (!pos) return;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
      (m?.name || '').toLowerCase()
    );
    const mn = mats.join(' ');
    const isHead = mn.includes('skin_head');
    const isEyeL = mn.includes('std_eye_l') || mesh.name === 'EyeLeft';
    const isEyeR = mn.includes('std_eye_r') || mesh.name === 'EyeRight';
    const isTeeth = mn.includes('teeth');
    if (!isHead && !isEyeL && !isEyeR && !isTeeth) return;

    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i);
      if (isHead) headBox.expandByPoint(tmp);
      if (isEyeL) eyeLBox.expandByPoint(tmp);
      if (isEyeR) eyeRBox.expandByPoint(tmp);
      if (isTeeth) teethBox.expandByPoint(tmp);
    }
  });

  if (headBox.isEmpty() || eyeLBox.isEmpty() || eyeRBox.isEmpty()) {
    return female
      ? {
          midX: 0.001,
          eyeSpan: 0.0297,
          eyeY: 1.5952,
          eyeCenterZ: 0.082,
          eyeFrontZ: 0.0936,
          mouthY: 1.5165,
          mouthFrontZ: 0.0921,
          noseTipZ: 0.1202,
          headMaxY: 1.695,
          chinMinY: 1.4639,
          headBackZ: -0.0892,
        }
      : {
          midX: 0,
          eyeSpan: 0.0322,
          eyeY: 1.6972,
          eyeCenterZ: 0.0506,
          eyeFrontZ: 0.0688,
          mouthY: 1.6325,
          mouthFrontZ: 0.082,
          noseTipZ: 0.1001,
          headMaxY: 1.8251,
          chinMinY: 1.578,
          headBackZ: -0.1229,
        };
  }

  const eyeLC = new THREE.Vector3();
  const eyeRC = new THREE.Vector3();
  eyeLBox.getCenter(eyeLC);
  eyeRBox.getCenter(eyeRC);

  const midX = (eyeLC.x + eyeRC.x) * 0.5;
  const eyeSpan = Math.abs(eyeLC.x - eyeRC.x) * 0.5;
  const eyeY = (eyeLC.y + eyeRC.y) * 0.5;
  const eyeCenterZ = (eyeLC.z + eyeRC.z) * 0.5;
  const eyeFrontZ = Math.max(eyeLBox.max.z, eyeRBox.max.z);
  const mouthY = teethBox.isEmpty() ? eyeY - 0.061 : (teethBox.min.y + teethBox.max.y) * 0.5;
  const mouthFrontZ = teethBox.isEmpty() ? eyeFrontZ + 0.01 : teethBox.max.z + 0.008;

  // Measure actual chin minimum Y on the front face (z > eyeCenterZ - 0.025) so neck vertices behind chin aren't confused with chin tip
  let chinMinY = mouthY - 0.046;
  let noseTipZ = headBox.max.z;
  root.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    const mesh = n as THREE.Mesh;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
      (m?.name || '').toLowerCase()
    );
    if (!mats.some((m) => m.includes('skin_head'))) return;
    const pos = mesh.geometry.attributes.position;
    let minFrontY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (Math.abs(x - midX) < 0.024 && z > eyeCenterZ - 0.01 && y > mouthY - 0.065 && y < mouthY - 0.015) {
        if (y < minFrontY) minFrontY = y;
      }
    }
    if (Number.isFinite(minFrontY)) chinMinY = minFrontY;
  });

  return {
    midX,
    eyeSpan,
    eyeY,
    eyeCenterZ,
    eyeFrontZ,
    mouthY,
    mouthFrontZ,
    noseTipZ,
    headMaxY: headBox.max.y,
    chinMinY,
    headBackZ: headBox.min.z,
  };
}

export function collectFaceSculptTargets(root: THREE.Object3D): FaceSculptTarget[] {
  const targets: FaceSculptTarget[] = [];
  root.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    const mesh = n as THREE.Mesh;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
      (m?.name || '').toLowerCase()
    );
    const mn = mats.join(' ');
    const isSkinHead =
      mn.includes('skin_head') ||
      mn.includes('protagonist') ||
      mesh.name === 'Wolf3D_Head' ||
      mesh.name.toLowerCase().includes('protagonist');
    const isEyeball =
      mn.includes('std_eye_l') ||
      mn.includes('std_eye_r') ||
      mn.includes('cornea') ||
      mesh.name === 'EyeLeft' ||
      mesh.name === 'EyeRight';
    const isEyelidDetail = mn.includes('eyelash') || mn.includes('tearline') || mn.includes('eye_occlusion');
    const isTeeth = mn.includes('teeth') || mn.includes('tongue');

    if (!isSkinHead && !isEyeball && !isEyelidDetail && !isTeeth) return;

    // Clone BufferGeometry once per rig instance so sculpting never mutates cached template assets!
    mesh.geometry = mesh.geometry.clone();
    mesh.userData.__clonedGeo = true;
    const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
    if (!posAttr) return;
    targets.push({
      mesh,
      origPos: Float32Array.from(posAttr.array as ArrayLike<number>),
      isSkinHead,
      isEyeball,
      isTeeth,
      isEyelidDetail,
    });
  });
  return targets;
}

const clampSlider = (v: number | undefined): number =>
  v === undefined || !Number.isFinite(v) ? 0 : Math.max(-1, Math.min(1, v));

export function applyFaceSculptTargets(
  targets: FaceSculptTarget[],
  lm: FacialLandmarks,
  config: AvatarConfig,
  preserveNormals = false
): void {
  if (!targets.length) return;

  const preset = FACE_SHAPE_PRESETS[config.faceShape ?? 'natural'] ?? FACE_SHAPE_PRESETS.natural;

  const browHeight = clampSlider(config.browHeight);
  const browTilt = clampSlider(config.browTilt);
  const browSpacing = clampSlider(config.browSpacing);

  const eyeSize = clampSlider(config.eyeSize);
  const eyeOpen = clampSlider(config.eyeOpen);
  const eyeSpacing = clampSlider(config.eyeSpacing);
  const eyeTilt = clampSlider(config.eyeTilt);

  const noseBridge = clampSlider(config.noseBridge);
  const noseWidth = clampSlider(config.noseWidth);
  const noseTip = clampSlider(config.noseTip);

  const cheekWidth = Math.max(-1.25, Math.min(1.25, clampSlider(config.cheekWidth) + preset[0]));
  const jawWidth = Math.max(-1.25, Math.min(1.25, clampSlider(config.jawWidth) + preset[1]));
  const chinLength = Math.max(-1.25, Math.min(1.25, clampSlider(config.chinLength) + preset[2]));

  const mouthWidth = clampSlider(config.mouthWidth);
  const lipFullness = clampSlider(config.lipFullness);
  const mouthCorner = clampSlider(config.mouthCorner);

  const isIdentity =
    Math.abs(browHeight) < 1e-3 &&
    Math.abs(browTilt) < 1e-3 &&
    Math.abs(browSpacing) < 1e-3 &&
    Math.abs(eyeSize) < 1e-3 &&
    Math.abs(eyeOpen) < 1e-3 &&
    Math.abs(eyeSpacing) < 1e-3 &&
    Math.abs(eyeTilt) < 1e-3 &&
    Math.abs(noseBridge) < 1e-3 &&
    Math.abs(noseWidth) < 1e-3 &&
    Math.abs(noseTip) < 1e-3 &&
    Math.abs(cheekWidth) < 1e-3 &&
    Math.abs(jawWidth) < 1e-3 &&
    Math.abs(chinLength) < 1e-3 &&
    Math.abs(mouthWidth) < 1e-3 &&
    Math.abs(lipFullness) < 1e-3 &&
    Math.abs(mouthCorner) < 1e-3;

  const noseMidY = (lm.eyeY + lm.mouthY) * 0.5 + 0.004;

  for (const t of targets) {
    const posAttr = t.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const orig = t.origPos;

    if (isIdentity) {
      arr.set(orig);
      posAttr.needsUpdate = true;
      if (!preserveNormals && t.isSkinHead) t.mesh.geometry.computeVertexNormals();
      continue;
    }

    const vCount = posAttr.count;
    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const x0 = orig[i3];
      const y0 = orig[i3 + 1];
      const z0 = orig[i3 + 2];

      const dx = x0 - lm.midX;
      const absDx = Math.abs(dx);
      const signX = dx >= 0 ? 1 : -1;

      let ox = 0;
      let oy = 0;
      let oz = 0;

      // 1. EYES (water-tight lockstep across Skin Eyelids + 3D Eyelashes + Tearline + Cornea + Iris!)
      if (!t.isTeeth && (eyeSize !== 0 || eyeOpen !== 0 || eyeSpacing !== 0 || eyeTilt !== 0)) {
        const eyeCx = lm.midX + signX * lm.eyeSpan;
        const ex = (x0 - eyeCx) / 0.022;
        const ey = (y0 - lm.eyeY) / 0.017;
        const ez = (z0 - lm.eyeCenterZ) / 0.025;
        const er = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (er < 1.5) {
          const wEye = radialFalloff(er, 0.72, 1.48);
          ox += signX * eyeSpacing * 0.0038 * wEye;
          if (eyeSize !== 0) {
            ox += (x0 - eyeCx) * (eyeSize * 0.155) * wEye;
            oy += (y0 - lm.eyeY) * (eyeSize * 0.155) * wEye;
            oz += (z0 - lm.eyeCenterZ) * (eyeSize * 0.11) * wEye;
          }
          // Palpebral aperture opening moves eyelids & eyelashes while keeping eyeball iris circular!
          if (!t.isEyeball && eyeOpen !== 0) {
            const wAperture = radialFalloff(Math.sqrt(ex * ex + ey * ey), 0.55, 1.32) * smooth01(lm.eyeCenterZ - 0.002, lm.eyeFrontZ - 0.004, z0);
            oy += (y0 - lm.eyeY) * (eyeOpen * 0.30) * wAperture;
          }
          if (eyeTilt !== 0) {
            // Canthal tilt: outer corner (+absDx) lifts up, inner corner (-absDx) dips slightly
            const outerCoord = (absDx - lm.eyeSpan) / 0.016;
            oy += eyeTilt * 0.0035 * Math.max(-1.1, Math.min(1.2, outerCoord)) * wEye;
          }
        }
      }

      if (t.isSkinHead) {
        // 2. EYEBROWS (supraorbital ridge strictly above eyelids)
        if (browHeight !== 0 || browTilt !== 0 || browSpacing !== 0) {
          const wBrowY = bandWindow(y0, lm.eyeY + 0.0105, lm.eyeY + 0.017, lm.eyeY + 0.032, lm.eyeY + 0.046);
          if (wBrowY > 0) {
            const wBrowX = bandWindow(absDx, 0.005, 0.012, 0.048, 0.062);
            const wBrowZ = smooth01(lm.eyeCenterZ - 0.005, lm.eyeFrontZ - 0.002, z0);
            const wBrow = wBrowY * wBrowX * wBrowZ;
            if (wBrow > 0) {
              oy += browHeight * 0.005 * wBrow;
              // Arch tilt: outer brow peak vs inner brow head
              const archCoord = (absDx - lm.eyeSpan) / 0.018;
              oy += browTilt * 0.0044 * Math.max(-1.1, Math.min(1.25, archCoord)) * wBrow;
              // Inner brow spacing
              const wInner = (1 - smooth01(0.018, 0.038, absDx)) * wBrowY * wBrowZ * smooth01(0.003, 0.010, absDx);
              ox += signX * browSpacing * 0.0046 * wInner;
            }
          }
        }

        // 3. NOSE (dorsal bridge, alar wings, and nasal tip)
        if (noseBridge !== 0 || noseWidth !== 0 || noseTip !== 0) {
          const wFrontNose = smooth01(lm.eyeFrontZ - 0.006, lm.eyeFrontZ + 0.006, z0);
          if (wFrontNose > 0) {
            if (noseBridge !== 0) {
              const wBrY = bandWindow(y0, noseMidY - 0.008, noseMidY + 0.004, lm.eyeY + 0.004, lm.eyeY + 0.018);
              const wBrX = 1 - smooth01(0.008, 0.021, absDx);
              const wBr = wBrY * wBrX * wFrontNose;
              oz += noseBridge * 0.0056 * wBr;
              ox -= dx * (noseBridge * 0.17) * wBr;
            }
            if (noseWidth !== 0) {
              const wAlY = bandWindow(y0, lm.mouthY + 0.009, lm.mouthY + 0.016, noseMidY + 0.004, noseMidY + 0.016);
              const wAlX = 1 - smooth01(0.013, 0.028, absDx);
              ox += dx * (noseWidth * 0.30) * wAlY * wAlX * wFrontNose;
            }
            if (noseTip !== 0) {
              const tr = Math.sqrt(
                (dx / 0.016) ** 2 +
                  ((y0 - (lm.mouthY + 0.024)) / 0.014) ** 2 +
                  ((z0 - lm.noseTipZ) / 0.022) ** 2
              );
              const wTip = radialFalloff(tr, 0.55, 1.35);
              oy += noseTip * 0.0045 * wTip;
              oz += noseTip * 0.0026 * wTip;
            }
          }
        }

        // 4. FACIAL CONTOUR (zygomatic cheekbones, mandible jawline, and chin — neck & ears anchored!)
        if (cheekWidth !== 0 || jawWidth !== 0 || chinLength !== 0) {
          const wFrontFace = smooth01(lm.eyeCenterZ - 0.055, lm.eyeCenterZ - 0.012, z0);
          if (wFrontFace > 0) {
            if (cheekWidth !== 0) {
              const wCkY = bandWindow(y0, lm.mouthY + 0.002, lm.mouthY + 0.018, lm.eyeY - 0.008, lm.eyeY + 0.008);
              const wCkX = smooth01(0.022, 0.044, absDx);
              const wCk = wCkY * wCkX * wFrontFace;
              ox += signX * cheekWidth * 0.0058 * wCk;
              oz += cheekWidth * 0.0022 * wCk * (1 - smooth01(0.045, 0.072, absDx));
            }
            if (jawWidth !== 0) {
              const wJwY = bandWindow(y0, lm.chinMinY + 0.002, lm.chinMinY + 0.016, lm.mouthY + 0.006, lm.mouthY + 0.026);
              const wJwX = smooth01(0.018, 0.038, absDx);
              ox += signX * jawWidth * 0.0076 * wJwY * wJwX * wFrontFace;
            }
            if (chinLength !== 0) {
              const wChY = bandWindow(y0, lm.chinMinY - 0.014, lm.chinMinY - 0.002, lm.mouthY - 0.018, lm.mouthY - 0.007);
              const wChX = 1 - smooth01(0.020, 0.045, absDx);
              const wChZ = smooth01(lm.eyeCenterZ - 0.022, lm.eyeCenterZ + 0.008, z0);
              const wCh = wChY * wChX * wChZ;
              oy -= chinLength * 0.0058 * wCh;
              oz += chinLength * 0.0018 * wCh;
            }
          }
        }
      }

      // 5. MOUTH & LIPS
      if ((t.isSkinHead || t.isTeeth) && (mouthWidth !== 0 || lipFullness !== 0 || mouthCorner !== 0)) {
        const mx = dx / 0.031;
        const my = (y0 - lm.mouthY) / 0.018;
        const mz = (z0 - lm.mouthFrontZ) / 0.024;
        const mr = Math.sqrt(mx * mx + my * my + mz * mz);
        if (mr < 1.5) {
          const wMouth = radialFalloff(mr, 0.65, 1.45);
          if (mouthWidth !== 0) {
            // If narrowing mouth, compress teeth slightly too so teeth never peek out of narrower oral corners!
            const tScale = t.isTeeth ? Math.min(0, mouthWidth) * 0.16 : mouthWidth * 0.23;
            ox += dx * tScale * wMouth;
          }
          if (t.isSkinHead && lipFullness !== 0) {
            const wLip = radialFalloff(Math.sqrt((dx / 0.025) ** 2 + ((y0 - lm.mouthY) / 0.014) ** 2), 0.55, 1.28) *
              smooth01(lm.mouthFrontZ - 0.016, lm.mouthFrontZ - 0.004, z0);
            oy += (y0 - lm.mouthY) * (lipFullness * 0.36) * wLip;
            oz += lipFullness * 0.0032 * wLip;
          }
          if (t.isSkinHead && mouthCorner !== 0) {
            const wCorner = bandWindow(absDx, 0.011, 0.018, 0.029, 0.038) *
              (1 - smooth01(0.006, 0.016, Math.abs(y0 - lm.mouthY))) *
              smooth01(lm.mouthFrontZ - 0.02, lm.mouthFrontZ - 0.006, z0);
            oy += mouthCorner * 0.0038 * wCorner;
          }
        }
      }

      arr[i3] = x0 + ox;
      arr[i3 + 1] = y0 + oy;
      arr[i3 + 2] = z0 + oz;
    }

    posAttr.needsUpdate = true;
    if (!preserveNormals && t.isSkinHead) {
      t.mesh.geometry.computeVertexNormals();
    }
  }
}

/**
 * Analytical 360°-complete hair sculpting for base hair variants (`lob`锁骨发, `sleek`清冷直发, `crop`利落短寸, `swept`雅痞侧分).
 * Preserves 100% of crown, side, and back hair polygons (ZERO hidden meshes or bald spots!).
 */
export function applyAnalyticalHairVariant(
  mesh: THREE.Mesh,
  lm: FacialLandmarks,
  female: boolean,
  hairCut: HairCut,
  tuckUnderHat = false
): void {
  const isModularPack = Boolean(mesh.userData.__modularPack);
  const needsAnalytical =
    tuckUnderHat ||
    (!isModularPack &&
      ((female && (hairCut === 'lob' || hairCut === 'sleek')) ||
        (!female && (hairCut === 'original' || hairCut === 'crop' || hairCut === 'swept' || hairCut === 'wavy'))));
  if (!needsAnalytical) return;

  mesh.geometry = mesh.geometry.clone();
  mesh.userData.__clonedGeo = true;
  const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
  if (!posAttr) return;

  const cranCenterY = lm.eyeY + 0.045;
  const cranCenterZ = (lm.headBackZ + lm.eyeFrontZ) * 0.5 - 0.008;
  const collarY = lm.eyeY - 0.175;

  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const dx = x - lm.midX;

    if (!isModularPack) {
      if (female && hairCut === 'lob') {
        if (z > lm.eyeCenterZ - 0.01 && y > lm.mouthY - 0.035 && y < lm.eyeY + 0.018 && Math.abs(dx) > 0.038 && Math.abs(dx) < 0.078) {
          const wCheekClear = bandWindow(y, lm.mouthY - 0.035, lm.mouthY - 0.01, lm.eyeY - 0.004, lm.eyeY + 0.018);
          x += (dx >= 0 ? 1 : -1) * 0.0045 * wCheekClear;
        }
        const jawY = lm.eyeY - 0.085;
        if (y < jawY) {
          const drop = jawY - y;
          const compressed = Math.tanh(drop / 0.105) * 0.092;
          y = Math.max(collarY, jawY - compressed);
          const tipFactor = smooth01(0.03, 0.12, drop);
          x = lm.midX + dx * (1 - 0.24 * tipFactor);
          z = cranCenterZ + (z - cranCenterZ) * (1 - 0.16 * tipFactor);
        }
      } else if (female && hairCut === 'sleek') {
        const belowTemple = smooth01(lm.eyeY + 0.03, lm.eyeY - 0.12, y);
        x = lm.midX + dx * (1 - 0.19 * belowTemple);
        if (z > cranCenterZ) {
          z -= 0.011 * belowTemple * smooth01(0.045, 0.095, Math.abs(dx));
        }
      } else if (!female && hairCut === 'original') {
        // Neat East-Asian parted micro-fringe (`蓬松微分碎盖`): brow-grazing airy fringe + subtle 4:6 micro-part + neat tapered sides!
        const sideTaper = smooth01(lm.eyeY - 0.03, lm.eyeY + 0.075, y);
        x = lm.midX + dx * (1 - 0.09 * sideTaper);
        if (y > cranCenterY + 0.052) {
          y = cranCenterY + 0.052 + (y - (cranCenterY + 0.052)) * 0.72;
        }
        const frontFringe =
          smooth01(lm.eyeFrontZ - 0.025, lm.eyeFrontZ + 0.012, z) *
          smooth01(lm.eyeY + 0.018, lm.eyeY + 0.082, y) *
          (1 - smooth01(0.048, 0.072, Math.abs(dx)));
        if (frontFringe > 0.01) {
          const microPart = Math.exp(-Math.pow((dx - 0.009) / 0.011, 2));
          y -= (0.017 - 0.008 * microPart) * frontFringe;
          z += 0.011 * frontFringe;
          x += (dx >= 0.009 ? 0.004 : -0.004) * microPart * frontFringe;
        }
      } else if (!female && hairCut === 'crop') {
        const aboveTemple = smooth01(lm.eyeY + 0.015, lm.eyeY + 0.085, y);
        x = lm.midX + dx * (1 - 0.075 * aboveTemple);
        if (y > cranCenterY + 0.03) {
          y = cranCenterY + 0.03 + (y - (cranCenterY + 0.03)) * 0.62;
        }
        if (z > lm.eyeFrontZ) {
          z = lm.eyeFrontZ + (z - lm.eyeFrontZ) * 0.52;
        }
      } else if (!female && hairCut === 'swept') {
        const crownW = smooth01(lm.eyeY + 0.015, lm.eyeY + 0.11, y);
        x += 0.015 * crownW;
        y += 0.007 * crownW * smooth01(-0.04, 0.05, dx);
        x = lm.midX + (x - lm.midX) * (1 - 0.08 * (1 - crownW));
      } else if (!female && hairCut === 'wavy') {
        // Full French tousled medium curls (`法式慵懒羊毛卷`): expanded curly halo, temple ringlets & soft forehead curls!
        const crownW = smooth01(lm.eyeY - 0.025, lm.eyeY + 0.095, y);
        const wave1 = Math.sin(y * 108.0 + z * 74.0) * 0.0072;
        const wave2 = Math.cos(x * 96.0 + y * 84.0) * 0.0048;
        const frontCurl =
          smooth01(lm.eyeFrontZ - 0.02, lm.eyeFrontZ + 0.015, z) *
          smooth01(lm.eyeY + 0.025, lm.eyeY + 0.09, y);
        x = lm.midX + dx * (1 + 0.175 * crownW) + (dx >= 0 ? 1 : -1) * (wave1 + wave2) * crownW;
        y += 0.014 * crownW - 0.011 * frontCurl + wave2 * 0.7 * crownW;
        z += wave1 * 0.95 * crownW + 0.008 * frontCurl;
      }
    }

    if (tuckUnderHat) {
      // Gently compress upper crown & upper forehead hair volume beneath beret / explorerHat shell so strands never poke through hat brims
      const hatSeatY = lm.headMaxY - (female ? 0.058 : 0.056);
      if (y > hatSeatY - 0.015) {
        const wCrown = smooth01(hatSeatY - 0.015, hatSeatY + 0.035, y);
        y = y - (y - (hatSeatY - 0.006)) * 0.48 * wCrown;
        x = lm.midX + (x - lm.midX) * (1 - 0.11 * wCrown);
        z = cranCenterZ + (z - cranCenterZ) * (1 - 0.12 * wCrown);
      }
    }

    posAttr.setXYZ(i, x, y, z);
  }
  posAttr.needsUpdate = true;
}

/**
 * Applies pixel-sharp 3D bind-space fragment-shader garment styling (`stripe`, `varsity`, `vest`)
 * plus subtle physical 3D down-vest puff on `vest` — 100% razor-clean seams with ZERO triangle jaggies or UV blotches!
 */
export function apply3DGarmentStyling(
  mesh: THREE.Mesh,
  mat: THREE.MeshStandardMaterial,
  lm: FacialLandmarks,
  female: boolean,
  topStyle: TopStyle | undefined,
  primaryHex: string,
  accentHex: string,
  isInnerLayer: boolean
): void {
  if (isInnerLayer) {
    mat.color.set(topStyle === 'plain' ? '#f8fafc' : accentHex);
    return;
  }

  const style = topStyle ?? 'plain';
  if (style !== 'stripe' && style !== 'varsity' && style !== 'vest') {
    mat.color.set(primaryHex);
    return;
  }

  const shoulderX = female ? 0.158 : 0.186;
  const wristX = female ? 0.555 : 0.605;
  const collarSeamY = lm.eyeY - (female ? 0.175 : 0.19);

  // Subtle physical +4mm down-vest silhouette step on torso for `vest`
  if (style === 'vest') {
    mesh.geometry = mesh.geometry.clone();
    mesh.userData.__clonedGeo = true;
    const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const nrmAttr = mesh.geometry.attributes.normal as THREE.BufferAttribute;
    if (posAttr && nrmAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        const absX = Math.abs(x - lm.midX);
        const vestBody = (1 - smooth01(shoulderX - 0.015, shoulderX + 0.015, absX)) *
          (1 - smooth01(collarSeamY - 0.012, collarSeamY + 0.012, y));
        if (vestBody > 0.02) {
          posAttr.setXYZ(
            i,
            x + nrmAttr.getX(i) * 0.0042 * vestBody,
            y + nrmAttr.getY(i) * 0.0018 * vestBody,
            posAttr.getZ(i) + nrmAttr.getZ(i) * 0.0048 * vestBody
          );
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  const primary = new THREE.Color(primaryHex);
  const accent = new THREE.Color(style === 'stripe' ? '#f4efe6' : accentHex);
  mat.color.set('#ffffff');
  mat.customProgramCacheKey = () => `cc4-pixel-garment-${style}-${female ? 'f' : 'm'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGarmentPrimary = { value: primary };
    shader.uniforms.uGarmentAccent = { value: accent };
    shader.uniforms.uMidX = { value: lm.midX };
    shader.uniforms.uShoulderX = { value: shoulderX };
    shader.uniforms.uWristX = { value: wristX };
    shader.uniforms.uCollarY = { value: collarSeamY };

    shader.vertexShader =
      'varying vec3 vBindGarmentPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvBindGarmentPos = position;'
      );

    let mixGlsl = '0.0';
    if (style === 'stripe') {
      // Crisp anti-aliased horizontal torso Breton stripes + sleeve-perpendicular rings!
      mixGlsl = `
        float gAbsX = abs(vBindGarmentPos.x - uMidX);
        float gBelowCollar = 1.0 - smoothstep(uCollarY - 0.024, uCollarY + 0.006, vBindGarmentPos.y);
        float gCoord = gAbsX <= uShoulderX ? vBindGarmentPos.y : (uCollarY - 0.055 - (gAbsX - uShoulderX) * 0.96);
        float gWave = sin(gCoord * 172.0);
        float gFw = max(0.06, fwidth(gWave) * 0.85);
        float patMix = smoothstep(-gFw, gFw, gWave) * 0.88 * gBelowCollar;
      `;
    } else if (style === 'varsity') {
      mixGlsl = `
        float gAbsX = abs(vBindGarmentPos.x - uMidX);
        float gSleeve = smoothstep(uShoulderX - 0.004, uShoulderX + 0.004, gAbsX);
        float gCuff = smoothstep(uWristX - 0.024, uWristX - 0.014, gAbsX);
        float patMix = gSleeve * (1.0 - gCuff);
      `;
    } else if (style === 'vest') {
      mixGlsl = `
        float gAbsX = abs(vBindGarmentPos.x - uMidX);
        float gSleeve = smoothstep(uShoulderX - 0.004, uShoulderX + 0.004, gAbsX);
        float gHighNeck = smoothstep(uCollarY - 0.004, uCollarY + 0.005, vBindGarmentPos.y) * (1.0 - gSleeve);
        float patMix = max(gSleeve, gHighNeck);
      `;
    }

    shader.fragmentShader =
      'uniform vec3 uGarmentPrimary;\nuniform vec3 uGarmentAccent;\nuniform float uMidX;\nuniform float uShoulderX;\nuniform float uWristX;\nuniform float uCollarY;\nvarying vec3 vBindGarmentPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${mixGlsl}
        diffuseColor.rgb *= mix(uGarmentPrimary, uGarmentAccent, clamp(patMix, 0.0, 1.0));`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Tailors 3D trouser silhouette (`bottomStyle === 'palazzo'` wide-leg drape + `trouserFit` straight / taper / wide).
 */
export function apply3DTrouserSilhouette(
  mesh: THREE.Mesh,
  lm: FacialLandmarks,
  bottomStyle: BottomStyle | undefined,
  trouserFit: TrouserFit | undefined
): void {
  const isPalazzo = bottomStyle === 'palazzo';
  const fit = trouserFit ?? 'straight';
  if (!isPalazzo && fit === 'straight') return;

  mesh.geometry = mesh.geometry.clone();
  mesh.userData.__clonedGeo = true;
  const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
  if (!posAttr) return;

  // Compute left vs right leg centers below crotch (`y < 0.75m`) so flare/taper radiates around each leg's own axis!
  let leftSumX = 0, leftSumZ = 0, leftN = 0;
  let rightSumX = 0, rightSumZ = 0, rightN = 0;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y > 0.2 && y < 0.65) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      if (x >= lm.midX) {
        leftSumX += x; leftSumZ += z; leftN++;
      } else {
        rightSumX += x; rightSumZ += z; rightN++;
      }
    }
  }
  const lx = leftN ? leftSumX / leftN : lm.midX + 0.095;
  const lz = leftN ? leftSumZ / leftN : -0.02;
  const rx = rightN ? rightSumX / rightN : lm.midX - 0.095;
  const rz = rightN ? rightSumZ / rightN : -0.02;

  const scaleDelta = (isPalazzo ? 0.34 : 0) + (fit === 'wide' ? 0.18 : fit === 'taper' ? -0.15 : 0);
  if (Math.abs(scaleDelta) < 0.01) return;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (y > 0.92) continue;
    const legWeight = smooth01(0.92, 0.32, y);
    const cx = x >= lm.midX ? lx : rx;
    const cz = x >= lm.midX ? lz : rz;
    const factor = 1 + scaleDelta * legWeight;
    posAttr.setXYZ(i, cx + (x - cx) * factor, y, cz + (z - cz) * factor);
  }
  posAttr.needsUpdate = true;
}
