import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  MToonMaterial,
  VRM,
  VRMHumanBoneName,
  VRMLoaderPlugin,
  VRMSpringBoneJoint,
  VRMUtils,
} from '@pixiv/three-vrm';
import { AvatarConfig, TravelerPose } from '../types';
import type { TravelerRig } from './AvatarBuilder';

export type VrmProtoMode = 'off' | '2.5d' | 'toon';
export type VrmPresetId = 'female_a' | 'female_b' | 'male_a' | 'male_b';

export interface VrmPresetMeta {
  id: VrmPresetId;
  label: string;
  shortLabel: string;
  subtitle: string;
  bodyModel: 'female' | 'male';
  url: string;
  targetHeight: number;
  defaultHair: string;
  defaultTop: string;
  defaultAccent: string;
  defaultBottom: string;
}

export const VRM_PRESETS: Record<VrmPresetId, VrmPresetMeta> = {
  female_a: {
    id: 'female_a',
    label: '女旅人 A · 翩然长发',
    shortLabel: '女旅人·长发',
    subtitle: '17 链物理长发 · 法式针织叠穿',
    bodyModel: 'female',
    url: './models/vrm/vrm_female_a.vrm',
    targetHeight: 1.66,
    defaultHair: '#3a2a23',
    defaultTop: '#2c435f',
    defaultAccent: '#cbb089',
    defaultBottom: '#2d333f',
  },
  female_b: {
    id: 'female_b',
    label: '女旅人 B · 法式短波波',
    shortLabel: '女旅人·短发',
    subtitle: '16 链灵动短发 · 卢浮酒红针织',
    bodyModel: 'female',
    url: './models/vrm/vrm_female_b.vrm',
    targetHeight: 1.64,
    defaultHair: '#5e3d2b',
    defaultTop: '#8e3846',
    defaultAccent: '#e6ddd0',
    defaultBottom: '#282e38',
  },
  male_a: {
    id: 'male_a',
    label: '男旅人 A · 都市休闲',
    shortLabel: '男旅人·休闲',
    subtitle: '10 链碎发物理 · 现代连帽旅装',
    bodyModel: 'male',
    url: './models/vrm/vrm_male_a.vrm',
    targetHeight: 1.77,
    defaultHair: '#262428',
    defaultTop: '#3b4f66',
    defaultAccent: '#d6c7b2',
    defaultBottom: '#222832',
  },
  male_b: {
    id: 'male_b',
    label: '男旅人 B · 雅致学院',
    shortLabel: '男旅人·雅致',
    subtitle: '13 链栗色层次发 · 驼色绅士针织',
    bodyModel: 'male',
    url: './models/vrm/vrm_male_b.vrm',
    targetHeight: 1.76,
    defaultHair: '#6c4932',
    defaultTop: '#8f6f52',
    defaultAccent: '#e5ded2',
    defaultBottom: '#242a34',
  },
};

function detectInitialVrmMode(): VrmProtoMode {
  if (typeof window === 'undefined') return 'off';
  try {
    const proto = new URLSearchParams(window.location.search).get('proto');
    if (proto === 'vrm' || proto === '2.5d') return '2.5d';
    if (proto === 'toon') return 'toon';
  } catch {
    // ignore URL parse error
  }
  return 'off';
}

let activeVrmMode: VrmProtoMode = detectInitialVrmMode();
let playerPresetOverride: VrmPresetId | null = null;

export function getVrmProtoMode(): VrmProtoMode {
  return activeVrmMode;
}

export function setVrmProtoModeState(mode: VrmProtoMode): void {
  activeVrmMode = mode;
}

export function getPlayerVrmPresetOverride(): VrmPresetId | null {
  return playerPresetOverride;
}

export function setPlayerVrmPresetOverride(preset: VrmPresetId | null): void {
  playerPresetOverride = preset;
}

export interface VrmRuntimeState {
  vrm: VRM;
  presetId: VrmPresetId;
  isVrm0: boolean;
  hipsRestY: number;
  gaitPhase: number;
  moveBlend: number;
  runBlend: number;
  waveBlend: number;
  photoBlend: number;
  sitBlend: number;
  bikeBlend: number;
  airBlend: number;
  pedalPhase: number;
  turnVel: number;
  prevYaw: number;
  prevWorldPos: THREE.Vector3;
  posInitialized: boolean;
  isVisitor: boolean;
  baseGravityPowers: Map<VRMSpringBoneJoint, number>;
  windVec: THREE.Vector3;
  nightUrbanMix: number;
  palette: {
    hair: string;
    top: string;
    accent: string;
    bottom: string;
  };
}

const vrmBufferCache = new Map<string, Promise<ArrayBuffer>>();

function fetchVrmBuffer(url: string): Promise<ArrayBuffer> {
  let cached = vrmBufferCache.get(url);
  if (!cached) {
    cached = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
        return res.arrayBuffer();
      })
      .catch((err) => {
        vrmBufferCache.delete(url);
        throw err;
      });
    vrmBufferCache.set(url, cached);
  }
  return cached;
}

function createVrmGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  return loader;
}

// Curated worldly traveler palettes for NPCs so plaza & gallery crowds look vibrant and natural
const NPC_VRM_PALETTES: Array<{
  preset: VrmPresetId;
  hair: string;
  top: string;
  accent: string;
  bottom: string;
}> = [
  { preset: 'female_a', hair: '#3b2b24', top: '#a88462', accent: '#efe7dc', bottom: '#2b313c' },
  { preset: 'male_a', hair: '#252429', top: '#2f4562', accent: '#d8cfc2', bottom: '#1f252f' },
  { preset: 'female_b', hair: '#5f3d2a', top: '#863744', accent: '#eae0d3', bottom: '#272d37' },
  { preset: 'male_b', hair: '#583c2b', top: '#4a5c4e', accent: '#e2dcd0', bottom: '#232932' },
  { preset: 'female_a', hair: '#6e4c33', top: '#3c536e', accent: '#e6c88e', bottom: '#313744' },
  { preset: 'male_a', hair: '#3b2e28', top: '#8b6e53', accent: '#e8e1d5', bottom: '#252b34' },
  { preset: 'female_b', hair: '#29252a', top: '#6d5c74', accent: '#eee6dc', bottom: '#262b34' },
  { preset: 'male_b', hair: '#2c2726', top: '#314054', accent: '#cbb28a', bottom: '#1e242d' },
];

export function resolveVrmPresetForConfig(
  config: AvatarConfig,
  isPlayer: boolean,
  npcSeed = 0
): {
  preset: VrmPresetMeta;
  palette: { hair: string; top: string; accent: string; bottom: string };
} {
  if (isPlayer && playerPresetOverride) {
    const preset = VRM_PRESETS[playerPresetOverride];
    return {
      preset,
      palette: {
        hair: preset.defaultHair,
        top: preset.defaultTop,
        accent: preset.defaultAccent,
        bottom: preset.defaultBottom,
      },
    };
  }

  if (!isPlayer) {
    const pick = NPC_VRM_PALETTES[Math.abs(npcSeed) % NPC_VRM_PALETTES.length];
    const wantMale = config.bodyModel === 'male';
    let presetId = pick.preset;
    if (wantMale && presetId.startsWith('female')) {
      presetId = npcSeed % 2 === 0 ? 'male_a' : 'male_b';
    } else if (!wantMale && presetId.startsWith('male')) {
      presetId = npcSeed % 2 === 0 ? 'female_a' : 'female_b';
    }
    return {
      preset: VRM_PRESETS[presetId],
      palette: {
        hair: config.hairColor || pick.hair,
        top: config.primaryColor || pick.top,
        accent: config.accentColor || pick.accent,
        bottom: pick.bottom,
      },
    };
  }

  const isMale = config.bodyModel === 'male';
  let presetId: VrmPresetId;
  if (isMale) {
    presetId =
      config.topStyle === 'turtleneck' || config.outfitStyle === 'academy' ? 'male_b' : 'male_a';
  } else {
    presetId = config.hairCut === 'lob' || config.hairCut === 'bun' ? 'female_b' : 'female_a';
  }
  const preset = VRM_PRESETS[presetId];
  return {
    preset,
    palette: {
      hair: config.hairColor || preset.defaultHair,
      top: config.primaryColor || preset.defaultTop,
      accent: config.accentColor || preset.defaultAccent,
      bottom: preset.defaultBottom,
    },
  };
}

function clampReadableColor(hex: string, minLuma = 0.16, maxLuma = 0.92): THREE.Color {
  const c = new THREE.Color(hex || '#3b4f66');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  hsl.l = THREE.MathUtils.clamp(hsl.l, minLuma, maxLuma);
  hsl.s = Math.min(0.68, hsl.s);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return c;
}

/**
 * Applies either:
 * - `'2.5d'`: Scene-Integrated Hybrid Cel-PBR (NO cartoon black outlines, soft translucent skin gradient,
 *             continuous 3D shaded fabric folds, natural environment light response & warm subsurface tones).
 * - `'toon'`: Classic Anime Cel-Shading (delicate tinted world-space contour outlines + crisp 2-tone cel bands).
 */
export function applyVrmShadingMode(
  vrm: VRM,
  mode: Exclude<VrmProtoMode, 'off'>,
  palette: { hair: string; top: string; accent: string; bottom: string },
  isVisitor = false
): void {
  const is25D = mode === '2.5d';
  const hairCol = clampReadableColor(palette.hair, 0.18, 0.82);
  const topCol = clampReadableColor(palette.top, 0.22, 0.88);
  const accentCol = clampReadableColor(palette.accent, 0.35, 0.92);
  const bottomCol = clampReadableColor(palette.bottom, 0.16, 0.78);

  vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;

    const lnameMesh = (mesh.name || '').toLowerCase();
    const isFaceMesh = lnameMesh.includes('face');

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let hasOpaqueSurface = false;

    for (const rawMat of mats) {
      if (!rawMat) continue;
      const mname = (rawMat.name || '').toLowerCase();
      const mtoon = (rawMat as MToonMaterial).isMToonMaterial ? (rawMat as MToonMaterial) : null;
      if (!mtoon) continue;

      const isFaceSkin = mname.includes('face_00_skin');
      const isBodySkin = mname.includes('body_00_skin');
      const isSkin = isFaceSkin || isBodySkin;
      const isEyeHighlight = mname.includes('eyehighlight');
      const isEye = mname.includes('_eye') || mname.includes('eyeiris') || mname.includes('eyewhite');
      const isFaceOverlay =
        mname.includes('facebrow') ||
        mname.includes('faceeyelash') ||
        mname.includes('faceeyeline') ||
        mname.includes('facemouth');
      const isHairClip = mname.includes('hair_00_hair_02');
      const isHair = mname.includes('_hair') && !isHairClip;
      const isTop = mname.includes('tops_');
      const isAccent = mname.includes('accessoryneck');
      const isBottom = mname.includes('bottoms_');
      const isShoes = mname.includes('shoes_');
      const isCloth = isTop || isAccent || isBottom || isShoes;

      // 1. Outline pass control: completely suppress black cartoon outlines in 2.5D mode!
      if (mtoon.isOutline) {
        if (is25D || isEye || isFaceOverlay || isEyeHighlight) {
          mtoon.visible = false;
          mtoon.outlineWidthFactor = 0;
        } else {
          mtoon.visible = true;
          mtoon.outlineWidthMode = 'worldCoordinates';
          mtoon.outlineWidthFactor = isSkin ? 0.00085 : 0.00145;
          mtoon.outlineLightingMixFactor = 0.86;
          if (isHair) {
            mtoon.outlineColorFactor.copy(hairCol).multiplyScalar(0.32);
          } else if (isTop) {
            mtoon.outlineColorFactor.copy(topCol).multiplyScalar(0.34);
          } else if (isSkin) {
            mtoon.outlineColorFactor.setRGB(0.42, 0.25, 0.22);
          } else {
            mtoon.outlineColorFactor.setRGB(0.18, 0.18, 0.22);
          }
        }
        continue;
      }

      hasOpaqueSurface = true;
      mtoon.fog = true;

      // 2. Apply traveler palette & 2.5D vs Classic Toon lighting bridge
      if (isSkin) {
        // Slightly warm natural complexion, avoiding chalk-white overexposure under ACES midday sun
        mtoon.color.setRGB(0.95, 0.92, 0.9);
        if (is25D) {
          mtoon.shadeColorFactor.setRGB(0.81, 0.65, 0.62);
          mtoon.shadingToonyFactor = isFaceSkin ? 0.48 : 0.38;
          mtoon.shadingShiftFactor = -0.05;
          mtoon.giEqualizationFactor = 0.62;
          mtoon.matcapFactor.setRGB(0.04, 0.035, 0.035);
          mtoon.parametricRimColorFactor.setRGB(0.14, 0.11, 0.1);
          mtoon.parametricRimFresnelPowerFactor = 4.8;
          mtoon.parametricRimLiftFactor = 0.01;
          mtoon.rimLightingMixFactor = 0.92;
        } else {
          mtoon.shadeColorFactor.setRGB(0.86, 0.68, 0.66);
          mtoon.shadingToonyFactor = 0.88;
          mtoon.shadingShiftFactor = -0.01;
          mtoon.giEqualizationFactor = 0.84;
          mtoon.matcapFactor.setRGB(0.08, 0.07, 0.07);
          mtoon.parametricRimColorFactor.setRGB(0.22, 0.18, 0.16);
          mtoon.parametricRimFresnelPowerFactor = 4.2;
          mtoon.parametricRimLiftFactor = 0.03;
          mtoon.rimLightingMixFactor = 0.85;
        }
      } else if (isEyeHighlight) {
        mtoon.color.setRGB(1, 1, 1);
        // Gentle catchlight glow so eyes stay alive in Louvre galleries & Shanghai Bund night!
        mtoon.emissive.setRGB(0.32, 0.33, 0.36);
        mtoon.emissiveIntensity = 1.0;
      } else if (isEye || isFaceOverlay) {
        if (mname.includes('eyewhite')) {
          mtoon.color.setRGB(0.93, 0.92, 0.93);
          mtoon.shadeColorFactor.setRGB(0.76, 0.75, 0.8);
          mtoon.shadingToonyFactor = is25D ? 0.45 : 0.82;
        } else if (mname.includes('facebrow')) {
          mtoon.color.copy(hairCol).multiplyScalar(0.85);
        }
        mtoon.giEqualizationFactor = 0.72;
      } else if (isHair) {
        mtoon.color.copy(hairCol);
        if (is25D) {
          mtoon.shadeColorFactor
            .copy(hairCol)
            .multiply(new THREE.Color(0.62, 0.57, 0.63));
          mtoon.shadingToonyFactor = 0.46;
          mtoon.shadingShiftFactor = -0.06;
          mtoon.giEqualizationFactor = 0.55;
          mtoon.matcapFactor.setRGB(0.2, 0.18, 0.17);
          mtoon.parametricRimColorFactor.copy(hairCol).multiplyScalar(0.32);
          mtoon.parametricRimFresnelPowerFactor = 4.2;
          mtoon.parametricRimLiftFactor = 0.02;
          mtoon.rimLightingMixFactor = 0.9;
        } else {
          mtoon.shadeColorFactor
            .copy(hairCol)
            .multiply(new THREE.Color(0.68, 0.62, 0.7));
          mtoon.shadingToonyFactor = 0.86;
          mtoon.shadingShiftFactor = -0.02;
          mtoon.giEqualizationFactor = 0.8;
          mtoon.matcapFactor.setRGB(0.32, 0.3, 0.28);
          mtoon.parametricRimColorFactor.copy(hairCol).multiplyScalar(0.42);
          mtoon.parametricRimFresnelPowerFactor = 3.8;
          mtoon.parametricRimLiftFactor = 0.04;
          mtoon.rimLightingMixFactor = 0.82;
        }
      } else if (isHairClip) {
        mtoon.color.setRGB(0.88, 0.78, 0.66);
        mtoon.shadeColorFactor.setRGB(0.55, 0.46, 0.38);
        mtoon.shadingToonyFactor = is25D ? 0.35 : 0.8;
      } else if (isCloth) {
        const baseCloth = isTop
          ? topCol
          : isAccent
          ? accentCol
          : isBottom
          ? bottomCol
          : new THREE.Color('#2c2827');
        mtoon.color.copy(baseCloth);
        if (is25D) {
          // Continuous 3D PBR-like cloth falloff so garments feel tangible inside realistic stone/neon scenes
          mtoon.shadeColorFactor
            .copy(baseCloth)
            .multiply(new THREE.Color(0.58, 0.6, 0.66));
          mtoon.shadingToonyFactor = 0.25;
          mtoon.shadingShiftFactor = -0.1;
          mtoon.giEqualizationFactor = 0.44;
          mtoon.matcapFactor.setRGB(0.05, 0.05, 0.06);
          mtoon.parametricRimColorFactor.copy(baseCloth).multiplyScalar(0.15);
          mtoon.parametricRimFresnelPowerFactor = 5.2;
          mtoon.parametricRimLiftFactor = 0.0;
          mtoon.rimLightingMixFactor = 0.94;
        } else {
          mtoon.shadeColorFactor
            .copy(baseCloth)
            .multiply(new THREE.Color(0.66, 0.68, 0.75));
          mtoon.shadingToonyFactor = 0.85;
          mtoon.shadingShiftFactor = -0.02;
          mtoon.giEqualizationFactor = 0.8;
          mtoon.matcapFactor.setRGB(0.1, 0.1, 0.12);
          mtoon.parametricRimColorFactor.copy(baseCloth).multiplyScalar(0.26);
          mtoon.parametricRimFresnelPowerFactor = 4.2;
          mtoon.parametricRimLiftFactor = 0.03;
          mtoon.rimLightingMixFactor = 0.84;
        }
      }
      mtoon.needsUpdate = true;
    }

    mesh.castShadow = !isVisitor && hasOpaqueSurface;
    // Never cast shadow-map self-acne across the face mesh; body & clothes receive shadows cleanly
    mesh.receiveShadow = !isFaceMesh && hasOpaqueSurface;
  });
}

const RELAXED_FINGERS: Array<[VRMHumanBoneName, number]> = [
  ['leftIndexProximal', 0.22],
  ['leftIndexIntermediate', 0.26],
  ['leftIndexDistal', 0.16],
  ['leftMiddleProximal', 0.28],
  ['leftMiddleIntermediate', 0.32],
  ['leftMiddleDistal', 0.2],
  ['leftRingProximal', 0.32],
  ['leftRingIntermediate', 0.36],
  ['leftRingDistal', 0.22],
  ['leftLittleProximal', 0.36],
  ['leftLittleIntermediate', 0.38],
  ['leftLittleDistal', 0.24],
  ['rightIndexProximal', -0.22],
  ['rightIndexIntermediate', -0.26],
  ['rightIndexDistal', -0.16],
  ['rightMiddleProximal', -0.28],
  ['rightMiddleIntermediate', -0.32],
  ['rightMiddleDistal', -0.2],
  ['rightRingProximal', -0.32],
  ['rightRingIntermediate', -0.36],
  ['rightRingDistal', -0.22],
  ['rightLittleProximal', -0.36],
  ['rightLittleIntermediate', -0.38],
  ['rightLittleDistal', -0.24],
];

function applyRelaxedHands(vrm: VRM, s: number): void {
  const hum = vrm.humanoid;
  if (!hum) return;
  for (const [boneName, zRot] of RELAXED_FINGERS) {
    const node = hum.getNormalizedBoneNode(boneName);
    if (node) node.rotation.set(0, 0, zRot * s);
  }
  const lThumb = hum.getNormalizedBoneNode('leftThumbProximal');
  const rThumb = hum.getNormalizedBoneNode('rightThumbProximal');
  if (lThumb) lThumb.rotation.set(0.18 * s, -0.22 * s, 0.12 * s);
  if (rThumb) rThumb.rotation.set(0.18 * s, 0.22 * s, -0.12 * s);
}

export function populateVrmIntoRig(
  rig: TravelerRig,
  config: AvatarConfig,
  isOnlineFriend: boolean,
  visitor: boolean,
  npcSeed = 0
): void {
  const mode = activeVrmMode === 'off' ? '2.5d' : activeVrmMode;
  const isPlayer = !isOnlineFriend && !visitor;
  const { preset, palette } = resolveVrmPresetForConfig(config, isPlayer, npcSeed);

  fetchVrmBuffer(preset.url)
    .then(async (buffer) => {
      if (rig.disposed) return;
      const loader = createVrmGltfLoader();
      // Slice buffer defensively in case any parser mutates views
      const gltf = await loader.parseAsync(buffer.slice(0), './models/vrm/');
      if (rig.disposed) return;

      const vrm = gltf.userData.vrm as VRM | undefined;
      if (!vrm) throw new Error(`No VRM instance parsed from ${preset.url}`);

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);

      const isVrm0 = vrm.meta?.metaVersion === '0';
      VRMUtils.rotateVRM0(vrm);

      applyVrmShadingMode(vrm, mode, palette, visitor);

      // Apply natural relaxed resting stance BEFORE measuring exact world height & sole grounding
      // Inside VRM 0.x `vrm.scene` (facing -Z): left arm extends along -X (+rotZ lowers arm to -Y), right arm along +X (-rotZ lowers arm to -Y).
      const s = isVrm0 ? 1 : -1;
      const lArm = vrm.humanoid?.getNormalizedBoneNode('leftUpperArm');
      const rArm = vrm.humanoid?.getNormalizedBoneNode('rightUpperArm');
      if (lArm) lArm.rotation.set(0, 0, 1.24 * s);
      if (rArm) rArm.rotation.set(0, 0, -1.24 * s);
      applyRelaxedHands(vrm, s);
      vrm.humanoid?.update();
      vrm.scene.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(vrm.scene);
      const rawHeight = Math.max(0.5, rawBox.max.y - rawBox.min.y);
      const uniformScale = preset.targetHeight / rawHeight;
      vrm.scene.scale.setScalar(uniformScale);
      vrm.scene.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(vrm.scene);
      const baseY = -scaledBox.min.y + 0.004;
      vrm.scene.position.y = baseY;
      rig.baseY = baseY;
      rig.currentBaseY = baseY;
      rig.clipBaseY = { idle: baseY, walk: baseY, run: baseY };
      rig.modelRoot = vrm.scene;

      // Map normalized & raw humanoid bones for compatibility
      const hum = vrm.humanoid;
      if (hum) {
        const map: Array<[string, VRMHumanBoneName]> = [
          ['Hips', 'hips'],
          ['Spine', 'spine'],
          ['Spine1', 'chest'],
          ['Spine2', 'upperChest'],
          ['Neck', 'neck'],
          ['Head', 'head'],
          ['LeftShoulder', 'leftShoulder'],
          ['LeftArm', 'leftUpperArm'],
          ['LeftForeArm', 'leftLowerArm'],
          ['LeftHand', 'leftHand'],
          ['RightShoulder', 'rightShoulder'],
          ['RightArm', 'rightUpperArm'],
          ['RightForeArm', 'rightLowerArm'],
          ['RightHand', 'rightHand'],
          ['LeftUpLeg', 'leftUpperLeg'],
          ['LeftLeg', 'leftLowerLeg'],
          ['LeftFoot', 'leftFoot'],
          ['LeftToeBase', 'leftToes'],
          ['RightUpLeg', 'rightUpperLeg'],
          ['RightLeg', 'rightLowerLeg'],
          ['RightFoot', 'rightFoot'],
          ['RightToeBase', 'rightToes'],
        ];
        for (const [alias, vrmName] of map) {
          const n = hum.getNormalizedBoneNode(vrmName);
          if (n) rig.bones[alias] = n;
        }
      }

      const hipsNode = hum?.getNormalizedBoneNode('hips');
      const hipsRestY = hipsNode ? hipsNode.position.y : 0.88;

      // Record authored VRMSpringBone gravity power so wind gusts modulate gently without stiffening
      const baseGravityPowers = new Map<VRMSpringBoneJoint, number>();
      if (vrm.springBoneManager) {
        for (const joint of vrm.springBoneManager.joints) {
          baseGravityPowers.set(joint, joint.settings.gravityPower);
          // Ensure gentle natural drag & responsiveness for silky hair motion
          joint.settings.dragForce = THREE.MathUtils.clamp(joint.settings.dragForce, 0.28, 0.52);
        }
      }

      rig.vrmState = {
        vrm,
        presetId: preset.id,
        isVrm0,
        hipsRestY,
        gaitPhase: (rig.root.id % 13) * 0.48,
        moveBlend: 0,
        runBlend: 0,
        waveBlend: 0,
        photoBlend: 0,
        sitBlend: 0,
        bikeBlend: 0,
        airBlend: 0,
        pedalPhase: 0,
        turnVel: 0,
        prevYaw: rig.root.rotation.y,
        prevWorldPos: rig.root.position.clone(),
        posInitialized: false,
        isVisitor: visitor,
        baseGravityPowers,
        windVec: new THREE.Vector3(0, -1, 0),
        nightUrbanMix: 0,
        palette,
      };

      rig.root.add(vrm.scene);
      vrm.scene.updateMatrixWorld(true);
      vrm.springBoneManager?.setInitState();
      rig.ready = true;
    })
    .catch((err) => {
      rig.failed = true;
      console.error('[VrmAvatarEngine] failed to load VRM traveler:', err);
    });
}

/**
 * Biomechanically grounded 60fps VRM humanoid locomotion, expressions, and VRMSpringBone wind/inertia physics.
 */
export function animateVrmTravelerRig(
  rig: TravelerRig,
  st: VrmRuntimeState,
  pose: TravelerPose,
  moveSpeed: number,
  dt: number,
  elapsed: number,
  heightAboveGround = 0,
  ridingBicycle = false,
  seatHeight?: number
): void {
  const { vrm, isVrm0, hipsRestY } = st;
  const hum = vrm.humanoid;
  if (!hum) return;

  const safeDt = Math.min(0.05, Math.max(0.0001, dt));
  // Sign convention: inside `vrm.scene`, VRM 0.x faces -Z (left=+X, forward-flexion=+rotX, knee-bend=-rotX);
  // VRM 1.0 faces +Z (left=-X, forward-flexion=-rotX, knee-bend=+rotX).
  const s = isVrm0 ? 1 : -1;

  // Detect teleports (>2.2m jump in 1 frame) so Verlet hair physics resets cleanly instead of snapping
  const worldPos = rig.root.position;
  if (!st.posInitialized) {
    st.prevWorldPos.copy(worldPos);
    st.prevYaw = rig.root.rotation.y;
    st.posInitialized = true;
    vrm.springBoneManager?.reset();
  } else if (worldPos.distanceToSquared(st.prevWorldPos) > 4.8) {
    st.prevWorldPos.copy(worldPos);
    st.prevYaw = rig.root.rotation.y;
    vrm.springBoneManager?.reset();
  }

  // Smooth angular turn velocity for natural torso/head banking into turns
  let yawDiff = rig.root.rotation.y - st.prevYaw;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  const rawTurnRate = THREE.MathUtils.clamp(yawDiff / safeDt, -5.0, 5.0);
  st.turnVel = THREE.MathUtils.damp(st.turnVel, rawTurnRate, 10, safeDt);
  st.prevYaw = rig.root.rotation.y;
  st.prevWorldPos.copy(worldPos);

  // Smooth state blends
  const isAirborne = !ridingBicycle && heightAboveGround > 0.03;
  const isMoving = !ridingBicycle && pose !== 'sit' && moveSpeed > 0.1;
  const wantRun = isMoving && (pose === 'run' || moveSpeed > 3.05);

  st.moveBlend = THREE.MathUtils.damp(st.moveBlend, isMoving ? 1 : 0, 12, safeDt);
  st.runBlend = THREE.MathUtils.damp(st.runBlend, wantRun ? 1 : 0, 9, safeDt);
  st.airBlend = THREE.MathUtils.damp(st.airBlend, isAirborne ? 1 : 0, 14, safeDt);
  st.sitBlend = THREE.MathUtils.damp(st.sitBlend, !ridingBicycle && pose === 'sit' ? 1 : 0, 9, safeDt);
  st.bikeBlend = THREE.MathUtils.damp(st.bikeBlend, ridingBicycle ? 1 : 0, 10, safeDt);
  st.waveBlend = THREE.MathUtils.damp(st.waveBlend, !isMoving && pose === 'wave' ? 1 : 0, 10, safeDt);
  st.photoBlend = THREE.MathUtils.damp(st.photoBlend, !isMoving && pose === 'photo' ? 1 : 0, 9, safeDt);

  // Advance gait phase proportional to actual ground travel distance -> ZERO foot sliding!
  if (st.moveBlend > 0.01) {
    const strideMeters = THREE.MathUtils.lerp(1.42, 2.38, st.runBlend); // full 2-step cycle length
    const effectiveSpeed = Math.max(0.55, moveSpeed);
    st.gaitPhase = (st.gaitPhase + (effectiveSpeed / strideMeters) * Math.PI * 2 * safeDt) % (Math.PI * 2);
  }

  const p = st.gaitPhase;
  const sinP = Math.sin(p);
  const cosP = Math.cos(p);
  const breath = Math.sin(elapsed * 1.85 + rig.blinkSeed);
  const sway = Math.sin(elapsed * 0.92 + rig.blinkSeed * 1.7);

  // Fetch normalized humanoid bones
  const hips = hum.getNormalizedBoneNode('hips');
  const spine = hum.getNormalizedBoneNode('spine');
  const chest = hum.getNormalizedBoneNode('chest');
  const upperChest = hum.getNormalizedBoneNode('upperChest');
  const neck = hum.getNormalizedBoneNode('neck');
  const head = hum.getNormalizedBoneNode('head');
  const lShoulder = hum.getNormalizedBoneNode('leftShoulder');
  const rShoulder = hum.getNormalizedBoneNode('rightShoulder');
  const lArm = hum.getNormalizedBoneNode('leftUpperArm');
  const rArm = hum.getNormalizedBoneNode('rightUpperArm');
  const lFore = hum.getNormalizedBoneNode('leftLowerArm');
  const rFore = hum.getNormalizedBoneNode('rightLowerArm');
  const lHand = hum.getNormalizedBoneNode('leftHand');
  const rHand = hum.getNormalizedBoneNode('rightHand');
  const lThigh = hum.getNormalizedBoneNode('leftUpperLeg');
  const rThigh = hum.getNormalizedBoneNode('rightUpperLeg');
  const lShin = hum.getNormalizedBoneNode('leftLowerLeg');
  const rShin = hum.getNormalizedBoneNode('rightLowerLeg');
  const lFoot = hum.getNormalizedBoneNode('leftFoot');
  const rFoot = hum.getNormalizedBoneNode('rightFoot');
  const lToes = hum.getNormalizedBoneNode('leftToes');
  const rToes = hum.getNormalizedBoneNode('rightToes');

  // --- 1. Hips, Pelvis & Torso Kinematics ---
  const mb = st.moveBlend;
  const rb = st.runBlend;
  const idleWeight = 1 - mb;

  // Double-frequency vertical gait bob calibrated so the stance sole kisses y=0 without sinking
  const walkBob = -0.014 * (1 - Math.abs(cosP)) + 0.009 * Math.sin(p * 2 - 0.35);
  const runBob = -0.024 + 0.028 * Math.abs(sinP);
  const verticalBob = THREE.MathUtils.lerp(walkBob, runBob, rb) * mb;

  if (hips) {
    hips.position.set(
      0.012 * cosP * mb * s + 0.006 * sway * idleWeight * s,
      hipsRestY + verticalBob,
      0
    );
    const hipYaw = 0.085 * sinP * mb * (1 + 0.35 * rb);
    const hipList = -0.036 * sinP * mb * s + 0.015 * sway * idleWeight * s;
    const hipLean = THREE.MathUtils.lerp(0.015, 0.08, rb) * mb;
    hips.rotation.set(hipLean * s, hipYaw * s, hipList);
  }

  const forwardLean = THREE.MathUtils.lerp(0.03, 0.16, rb) * mb;
  const turnBank = THREE.MathUtils.clamp(st.turnVel * 0.035, -0.11, 0.11);

  if (spine) {
    spine.rotation.set(
      (forwardLean * 0.55 + 0.012 * breath * idleWeight) * s,
      -0.055 * sinP * mb * s,
      -0.018 * sway * idleWeight * s - turnBank * 0.45 * s
    );
  }
  if (chest) {
    chest.rotation.set(
      (forwardLean * 0.45 + 0.018 * breath) * s,
      -0.065 * sinP * mb * (1 + 0.3 * rb) * s,
      0.022 * sinP * mb * s - turnBank * 0.55 * s
    );
  }
  if (upperChest) {
    upperChest.rotation.set(0.01 * breath * s, -0.03 * sinP * mb * s, 0);
  }

  // Head stabilized horizon gaze + subtle lead into turns
  const headTurnLead = THREE.MathUtils.clamp(st.turnVel * 0.08, -0.26, 0.26);
  if (neck) {
    neck.rotation.set(
      (-forwardLean * 0.35 + 0.01 * breath) * s,
      (0.03 * sinP * mb + headTurnLead * 0.35) * s,
      0.012 * sway * idleWeight * s
    );
  }
  if (head) {
    head.rotation.set(
      (-forwardLean * 0.42 + 0.016 * Math.sin(elapsed * 1.1 + rig.blinkSeed)) * s,
      (0.035 * sinP * mb + headTurnLead * 0.65 + 0.035 * Math.sin(elapsed * 0.62 + rig.blinkSeed)) * s,
      0.016 * Math.cos(elapsed * 0.78 + rig.blinkSeed) * idleWeight * s
    );
  }

  // --- 2. Legs, Knees, Ankles & Toes (Asymmetric Stance/Swing Gait) ---
  const computeLeg = (phaseOffset: number) => {
    const ph = p + phaseOffset;
    const sp = Math.sin(ph);
    const cp = Math.cos(ph);
    // Thigh swing amplitude: ~25 deg walk, ~44 deg run
    const thighAmp = THREE.MathUtils.lerp(0.43, 0.76, rb);
    const thighBias = THREE.MathUtils.lerp(0.03, 0.11, rb);
    const thighX = (sp * thighAmp + thighBias) * mb;

    // Knee bends cleanly during forward swing (cp > 0) and cushions slightly at heel-strike
    const swingLift = Math.max(0, Math.sin(ph - 0.55));
    const stanceCushion = Math.max(0, -Math.sin(ph + 0.35)) * 0.14;
    const kneeAmp = THREE.MathUtils.lerp(0.74, 1.38, rb);
    const kneeX = -(swingLift * swingLift * kneeAmp + stanceCushion) * mb - 0.025 * idleWeight;

    // Ankle dorsiflexion at heel-strike & plantar push-off at toe-off
    const ankleX = (-0.18 * cp + 0.14 * swingLift) * mb;
    const toeX = Math.max(0, -sp) * 0.28 * mb;
    return { thighX, kneeX, ankleX, toeX };
  };

  const leftLeg = computeLeg(0);
  const rightLeg = computeLeg(Math.PI);

  if (lThigh) lThigh.rotation.set(leftLeg.thighX * s, 0, -0.022 * idleWeight * s);
  if (rThigh) rThigh.rotation.set(rightLeg.thighX * s, 0, 0.022 * idleWeight * s);
  if (lShin) lShin.rotation.set(leftLeg.kneeX * s, 0, 0);
  if (rShin) rShin.rotation.set(rightLeg.kneeX * s, 0, 0);
  if (lFoot) lFoot.rotation.set(leftLeg.ankleX * s, 0, 0.015 * idleWeight * s);
  if (rFoot) rFoot.rotation.set(rightLeg.ankleX * s, 0, -0.015 * idleWeight * s);
  if (lToes) lToes.rotation.set(leftLeg.toeX * s, 0, 0);
  if (rToes) rToes.rotation.set(rightLeg.toeX * s, 0, 0);

  // --- 3. Shoulders, Arms, Forearms & Relaxed Hands ---
  // In VRM 0.x (-Z forward): left shoulder/arm extends -X (+rotZ lowers arm), right shoulder/arm extends +X (-rotZ lowers arm).
  if (lShoulder) lShoulder.rotation.set(0, 0, (0.04 + 0.014 * breath) * s);
  if (rShoulder) rShoulder.rotation.set(0, 0, (-0.04 - 0.014 * breath) * s);

  // Opposite-phase arm swing (left arm swings forward when right leg steps forward: -sinP)
  const armSwingAmp = THREE.MathUtils.lerp(0.32, 0.72, rb);
  const lArmSwing = -sinP * armSwingAmp * mb;
  const rArmSwing = sinP * armSwingAmp * mb;
  const armDownZ = THREE.MathUtils.lerp(1.25, 1.14, rb * mb);

  const baseElbow = THREE.MathUtils.lerp(0.16, 0.96, rb * mb);
  const lElbow = baseElbow + Math.max(0, -sinP) * THREE.MathUtils.lerp(0.22, 0.42, rb) * mb;
  const rElbow = baseElbow + Math.max(0, sinP) * THREE.MathUtils.lerp(0.22, 0.42, rb) * mb;

  if (lArm) {
    lArm.rotation.set(
      lArmSwing * s,
      -0.05 * mb,
      (armDownZ + 0.018 * breath * idleWeight) * s
    );
  }
  if (rArm) {
    rArm.rotation.set(
      rArmSwing * s,
      0.05 * mb,
      (-armDownZ - 0.018 * breath * idleWeight) * s
    );
  }
  // Bending elbow forward (-Z in VRM0, +Z in VRM1): around +Y, -lElbow bends left forearm forward, +rElbow bends right forearm forward
  if (lFore) lFore.rotation.set(0.06 * s, -lElbow, 0);
  if (rFore) rFore.rotation.set(0.06 * s, rElbow, 0);
  if (lHand) lHand.rotation.set(0, 0, 0.08 * s);
  if (rHand) rHand.rotation.set(0, 0, -0.08 * s);
  applyRelaxedHands(vrm, s);

  // --- 4. Special Interactive Poses: Jump, Wave, Photo, Sit, Bicycle ---
  if (st.airBlend > 0.01) {
    const ab = st.airBlend;
    if (lThigh) lThigh.rotation.x = THREE.MathUtils.lerp(lThigh.rotation.x, 0.46 * s, ab);
    if (rThigh) rThigh.rotation.x = THREE.MathUtils.lerp(rThigh.rotation.x, 0.22 * s, ab);
    if (lShin) lShin.rotation.x = THREE.MathUtils.lerp(lShin.rotation.x, -0.78 * s, ab);
    if (rShin) rShin.rotation.x = THREE.MathUtils.lerp(rShin.rotation.x, -0.52 * s, ab);
    if (lFoot) lFoot.rotation.x = THREE.MathUtils.lerp(lFoot.rotation.x, 0.22 * s, ab);
    if (rFoot) rFoot.rotation.x = THREE.MathUtils.lerp(rFoot.rotation.x, 0.18 * s, ab);
    if (lArm) lArm.rotation.z = THREE.MathUtils.lerp(lArm.rotation.z, 0.86 * s, ab);
    if (rArm) rArm.rotation.z = THREE.MathUtils.lerp(rArm.rotation.z, -0.86 * s, ab);
  }

  if (st.waveBlend > 0.01 && rArm && rFore && head) {
    const wb = st.waveBlend;
    const waveOsc = Math.sin(elapsed * 7.2) * 0.32;
    rArm.rotation.x = THREE.MathUtils.lerp(rArm.rotation.x, 0.28 * s, wb);
    rArm.rotation.z = THREE.MathUtils.lerp(rArm.rotation.z, 0.36 * s, wb);
    rFore.rotation.y = THREE.MathUtils.lerp(rFore.rotation.y, 0.42, wb);
    rFore.rotation.z = THREE.MathUtils.lerp(rFore.rotation.z, (1.05 + waveOsc) * s, wb);
    head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, -0.09 * s, wb);
  }

  if (st.photoBlend > 0.01 && lArm && rArm && lFore && rFore) {
    const pb = st.photoBlend;
    lArm.rotation.set(0.72 * pb * s, -0.22 * pb, THREE.MathUtils.lerp(armDownZ, 0.82, pb) * s);
    rArm.rotation.set(0.72 * pb * s, 0.22 * pb, THREE.MathUtils.lerp(-armDownZ, -0.82, pb) * s);
    lFore.rotation.set(0.18 * pb * s, -1.12 * pb, 0);
    rFore.rotation.set(0.18 * pb * s, 1.12 * pb, 0);
  }

  if (st.bikeBlend > 0.005) {
    const bb = st.bikeBlend;
    st.pedalPhase += safeDt * Math.max(0, moveSpeed) * 0.74;
    const lSin = Math.sin(st.pedalPhase);
    const rSin = Math.sin(st.pedalPhase + Math.PI);
    if (spine) spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, 0.26 * s, bb);
    if (chest) chest.rotation.x = THREE.MathUtils.lerp(chest.rotation.x, 0.14 * s, bb);
    if (lArm) lArm.rotation.set(0.74 * bb * s, 0, THREE.MathUtils.lerp(armDownZ, 0.96, bb) * s);
    if (rArm) rArm.rotation.set(0.74 * bb * s, 0, THREE.MathUtils.lerp(-armDownZ, -0.96, bb) * s);
    if (lFore) lFore.rotation.set(0, -0.34 * bb, 0);
    if (rFore) rFore.rotation.set(0, 0.34 * bb, 0);
    if (lThigh) lThigh.rotation.x = THREE.MathUtils.lerp(lThigh.rotation.x, (0.9 + 0.35 * lSin) * s, bb);
    if (rThigh) rThigh.rotation.x = THREE.MathUtils.lerp(rThigh.rotation.x, (0.9 + 0.35 * rSin) * s, bb);
    if (lShin) lShin.rotation.x = THREE.MathUtils.lerp(lShin.rotation.x, (-0.95 - 0.34 * lSin) * s, bb);
    if (rShin) rShin.rotation.x = THREE.MathUtils.lerp(rShin.rotation.x, (-0.95 - 0.34 * rSin) * s, bb);
    vrm.scene.position.y = rig.baseY - 0.08 * bb;
    vrm.scene.position.z = -0.16 * bb;
  } else if (st.sitBlend > 0.01) {
    const sb = st.sitBlend;
    if (lThigh) lThigh.rotation.x = THREE.MathUtils.lerp(lThigh.rotation.x, 1.48 * s, sb);
    if (rThigh) rThigh.rotation.x = THREE.MathUtils.lerp(rThigh.rotation.x, 1.48 * s, sb);
    if (lShin) lShin.rotation.x = THREE.MathUtils.lerp(lShin.rotation.x, -1.46 * s, sb);
    if (rShin) rShin.rotation.x = THREE.MathUtils.lerp(rShin.rotation.x, -1.46 * s, sb);
    if (lArm) lArm.rotation.set(0.32 * sb * s, 0, THREE.MathUtils.lerp(armDownZ, 1.12, sb) * s);
    if (rArm) rArm.rotation.set(0.32 * sb * s, 0, THREE.MathUtils.lerp(-armDownZ, -1.12, sb) * s);
    if (lFore) lFore.rotation.set(0, -0.52 * sb, 0);
    if (rFore) rFore.rotation.set(0, 0.52 * sb, 0);
    const sitDrop = seatHeight !== undefined ? Math.max(0.2, 0.84 - seatHeight) : 0.42;
    vrm.scene.position.y = rig.baseY - sitDrop * sb;
    vrm.scene.position.z = seatHeight !== undefined ? 0.08 * sb : 0;
    rig.contactShadow.position.z = 0.38 * sb;
  } else {
    vrm.scene.position.y = rig.baseY;
    vrm.scene.position.z = 0;
    rig.contactShadow.position.z = 0;
  }

  // --- 5. Natural Facial Micro-Expressions (Periodic Blink + Gentle Smile) ---
  const expr = vrm.expressionManager;
  if (expr) {
    const blinkCycle = (elapsed + rig.blinkSeed * 1.37) % 4.2;
    const blinkWeight = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
    expr.setValue('blink', blinkWeight);

    const happyTarget =
      pose === 'wave'
        ? 0.62
        : pose === 'photo'
        ? 0.38
        : 0.14 + 0.05 * Math.sin(elapsed * 0.55 + rig.blinkSeed);
    expr.setValue('happy', happyTarget);
    if (expr.getExpression('relaxed')) {
      expr.setValue('relaxed', 0.18);
    }
  }

  // --- 6. Ambient Breeze + Motion Inertia on VRMSpringBone Hair & Ribbons ---
  if (vrm.springBoneManager) {
    const gust =
      0.5 +
      0.5 * Math.sin(elapsed * 1.35 + worldPos.x * 0.08) * Math.cos(elapsed * 0.88 + worldPos.z * 0.08);
    const windStrength = (st.isVisitor ? 0.06 : 0.11) + gust * 0.09 + Math.min(0.16, moveSpeed * 0.025);
    st.windVec
      .set(
        Math.sin(elapsed * 1.15 + 0.7) * 0.72 + Math.cos(elapsed * 2.3) * 0.28,
        -1.0,
        Math.cos(elapsed * 0.95 + 0.3) * 0.72
      )
      .normalize();

    for (const [joint, baseGrav] of st.baseGravityPowers) {
      joint.settings.gravityDir.copy(st.windVec);
      joint.settings.gravityPower = Math.max(baseGrav, windStrength);
    }
  }

  // Commit humanoid normalized->raw bone pose, blendShapes, and Verlet hair/skirt spring physics!
  rig.root.updateMatrixWorld(true);
  vrm.update(safeDt);
}

/**
 * Gently bridges urban night streetlamp bounce & waterfront neon rim onto VRM MToon materials
 * (so Bund/Paris night travelers stay clear and dimensional without projecting artificial lights onto world ground).
 */
export function syncVrmUrbanNightLight(st: VrmRuntimeState, targetNightUrban: number): void {
  const clamped = THREE.MathUtils.clamp(targetNightUrban, 0, 1);
  if (Math.abs(clamped - st.nightUrbanMix) < 0.015) return;
  st.nightUrbanMix = clamped;

  st.vrm.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const rawMat of mats) {
      if (!rawMat) continue;
      const mtoon = (rawMat as MToonMaterial).isMToonMaterial ? (rawMat as MToonMaterial) : null;
      if (!mtoon || mtoon.isOutline) continue;
      const mname = (mtoon.name || '').toLowerCase();
      if (mname.includes('eyehighlight')) continue;

      if (mtoon.map && mtoon.emissiveMap !== mtoon.map) {
        mtoon.emissiveMap = mtoon.map;
        mtoon.needsUpdate = true;
      }

      if (mname.includes('skin')) {
        // Soft warm golden Bund/Paris streetlamp fill preserving full facial blush & detail via emissiveMap = map
        mtoon.emissive.setRGB(0.26 * clamped, 0.22 * clamped, 0.19 * clamped);
        mtoon.parametricRimColorFactor.setRGB(
          0.14 + 0.16 * clamped,
          0.11 + 0.24 * clamped,
          0.1 + 0.38 * clamped
        );
      } else if (mname.includes('_hair') && !mname.includes('hair_00_hair_02')) {
        mtoon.emissive.copy(mtoon.color).multiplyScalar(0.28 * clamped);
        mtoon.parametricRimColorFactor
          .copy(mtoon.color)
          .multiplyScalar(0.32)
          .add(new THREE.Color(0.14 * clamped, 0.24 * clamped, 0.38 * clamped));
      } else if (
        mname.includes('tops_') ||
        mname.includes('bottoms_') ||
        mname.includes('accessoryneck') ||
        mname.includes('shoes_')
      ) {
        mtoon.emissive.copy(mtoon.color).multiplyScalar(0.3 * clamped);
      } else if (mname.includes('eyewhite') || mname.includes('eyeiris')) {
        mtoon.emissive.setRGB(0.24 * clamped, 0.24 * clamped, 0.26 * clamped);
      }
    }
  });
}

export function disposeVrmRig(st: VrmRuntimeState): void {
  VRMUtils.deepDispose(st.vrm.scene);
}
