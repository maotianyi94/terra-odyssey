import { disposeObjectTree } from './disposeUtils';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AvatarConfig, HumanBodyModel, TopStyle, TravelerPose } from '../types';
import {
  FacialLandmarks,
  FaceSculptTarget,
  measureFacialLandmarks,
  collectFaceSculptTargets,
  applyFaceSculptTargets,
  applyAnalyticalHairVariant,
  apply3DGarmentStyling,
  apply3DTrouserSilhouette,
} from './FaceSculptor';
import {
  createHumanSkinSSSMaterial,
  createTactileGarmentMaterial,
  createUnifiedProtagonistMaterial,
  createWetLivingEyeMaterial,
  enhanceHairMaterialWithAnisotropy,
} from './HumanRealismShader';

export interface MorphMeshEntry {
  mesh: THREE.Mesh;
  blinkL?: number;
  blinkR?: number;
  smileL?: number;
  smileR?: number;
}

export interface TravelerRig {
  root: THREE.Group;
  modelRoot: THREE.Group | null;
  contactShadow: THREE.Mesh;
  bodyModel: HumanBodyModel;
  isCC4: boolean;
  naturalWalkSpeed: number;
  naturalRunSpeed: number;
  mixer: THREE.AnimationMixer | null;
  actions: Record<string, THREE.AnimationAction>;
  activeActionName: string;
  bones: Record<string, THREE.Object3D>;
  accessoryGroup: THREE.Group;
  headAccessoryGroup: THREE.Group;
  morphMeshes: MorphMeshEntry[];
  facialLandmarks?: FacialLandmarks;
  faceSculptTargets?: FaceSculptTarget[];
  baseSmile: number;
  blinkSeed: number;
  wasAirborne: boolean;
  baseY: number;
  currentBaseY: number;
  clipBaseY: Record<string, number>;
  sitBlend: number;
  seatedHead?: number;
  photoBlend?: number;
  bikeBlend?: number;
  driveBlend?: number;
  coffeeBlend?: number;
  coffeeApplied?: number;
  coffeeCup?: THREE.Group;
  pedalPhase?: number;
  appliedPose?: 'none' | 'bike' | 'sit' | 'photo' | 'drive';
  appliedBlend?: number;
  appliedExtra?: number;
  jumpBlend: number;
  ready: boolean;
  releaseGallery?: () => void;
  disposed?: boolean;
  failed?: boolean;
  labelSprite?: THREE.Sprite;
  chatSprite?: THREE.Sprite;
  chatText?: string;
}

export type GalleryTier = 'base' | 'near';
const galleryCache = new Map<string, Promise<LoadedHumanAsset>>();
let galleryUsers = 0;
function releaseGallery() {
  if (--galleryUsers !== 0) return;
  for (const pending of galleryCache.values()) {
    void pending.then(asset => {
      // The emergency player fallback belongs to the player's shared cache.
      if (asset.galleryOwned) disposeObjectTree(asset.scene);
    }, () => {});
  }
  galleryCache.clear();
}

interface LoadedHumanAsset {
  galleryOwned?: boolean;
  scene: THREE.Group;
  clips: Record<string, THREE.AnimationClip>;
  naturalWalkSpeed: number;
  naturalRunSpeed: number;
}

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

type HumanAssetKey = 'female' | 'female_base' | 'male';
const visitorCache: Partial<Record<HumanBodyModel, Promise<LoadedHumanAsset>>> = {};
const assetCache: Partial<Record<HumanAssetKey, Promise<LoadedHumanAsset>>> = {};
const wardrobePackCache: Record<string, Promise<THREE.Group>> = {};

function loadWardrobePack(packId: string): Promise<THREE.Group> {
  if (!wardrobePackCache[packId]) {
    wardrobePackCache[packId] = gltfLoader
      .loadAsync(`./models/wardrobe/${packId}.glb`)
      .then((g) => g.scene)
      .catch((err) => {
        delete wardrobePackCache[packId];
        throw err;
      });
  }
  return wardrobePackCache[packId];
}

// Maps Character Creator 4 (`CC_Base_*`) bone names to our unified humanoid bone keys
const CC4_BONE_ALIASES: Record<string, string> = {
  cc_base_hip: 'Hips',
  cc_base_waist: 'Spine',
  cc_base_spine01: 'Spine1',
  cc_base_spine02: 'Spine2',
  cc_base_necktwist01: 'Neck',
  cc_base_head: 'Head',
  cc_base_l_clavicle: 'LeftShoulder',
  cc_base_l_upperarm: 'LeftArm',
  cc_base_l_forearm: 'LeftForeArm',
  cc_base_l_hand: 'LeftHand',
  cc_base_r_clavicle: 'RightShoulder',
  cc_base_r_upperarm: 'RightArm',
  cc_base_r_forearm: 'RightForeArm',
  cc_base_r_hand: 'RightHand',
  cc_base_l_thigh: 'LeftUpLeg',
  cc_base_l_calf: 'LeftLeg',
  cc_base_l_foot: 'LeftFoot',
  cc_base_l_toebase: 'LeftToeBase',
  cc_base_r_thigh: 'RightUpLeg',
  cc_base_r_calf: 'RightLeg',
  cc_base_r_foot: 'RightFoot',
  cc_base_r_toebase: 'RightToeBase',
};

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(5, 10, 20, 0.56)');
  g.addColorStop(0.45, 'rgba(5, 10, 20, 0.26)');
  g.addColorStop(1, 'rgba(5, 10, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedContactShadowTex = new THREE.CanvasTexture(c);
  return cachedContactShadowTex;
}

/**
 * Loads human assets:
 * - `visitor === true` is reserved for `MonaCrowd.ts`'s instanced gallery audience UV atlases (`visitor_*.mo.glb`).
 * - Gallery tiers share skeletons and clips with the full wardrobe assets but load independently.
 */
export function loadHumanAsset(
  modelType: HumanBodyModel,
  visitor = false,
  useCleanFemaleCranium = false,
  gallery?: GalleryTier,
  bun = false
): Promise<LoadedHumanAsset> {
  const id = 'gallery-' + (bun ? 'bun' : modelType) + '-' + gallery;
  if (gallery) {
    const loading = galleryCache.get(id);
    if (loading) return loading;
  } else if (visitor) {
    if (visitorCache[modelType]) return visitorCache[modelType]!;
  } else {
    const key: HumanAssetKey =
      modelType === 'male' ? 'male' : useCleanFemaleCranium ? 'female_base' : 'female';
    if (assetCache[key]) return assetCache[key]!;
  }

  const assetKey: HumanAssetKey =
    modelType === 'male' ? 'male' : useCleanFemaleCranium ? 'female_base' : 'female';

  const promise = (async (): Promise<LoadedHumanAsset> => {
    const gltf = gallery
      ? await gltfLoader.loadAsync('./models/' + id + '.glb')
      : visitor
      ? await gltfLoader.loadAsync('./models/visitor_' + modelType + '.mo.glb')
      : await gltfLoader.loadAsync(
          modelType === 'male'
            ? './models/traveler_male.glb'
            : useCleanFemaleCranium
              ? './models/protagonist_female_v5_base.glb'
              : './models/protagonist_female_v5.glb'
        );
    const clips: Record<string, THREE.AnimationClip> = {};
    for (const clip of gltf.animations) {
      if (clip.name === 'walk' && clip.duration > 3.5) {
        // CC4 traveler GLB `walk` clip is a 13.9 s sequence starting with ~5.5 s of standing still
        // (causing sliding/gliding at 1x walk speed). Slice out its clean continuous 1.17 s 2-step
        // gait cycle (frames 310..345 @ 29.96 fps) and blend the final 3 frames to frame 0 for a seamless loop.
        const loop = THREE.AnimationUtils.subclip(clip, 'walk', 310, 345, 29.96);
        for (const tr of loop.tracks) {
          const sz = tr.getValueSize();
          const n = tr.times.length;
          if (n < 6) continue;
          const v = tr.values;
          const isQuat = tr instanceof THREE.QuaternionKeyframeTrack;
          for (let k = 1; k <= 3; k++) {
            const idx = n - k;
            const alpha = (4 - k) / 3; // k=3->0.33, k=2->0.67, k=1(last)->1.00 exact match to frame 0
            if (isQuat) {
              const qA = new THREE.Quaternion(v[idx * 4], v[idx * 4 + 1], v[idx * 4 + 2], v[idx * 4 + 3]);
              const qB = new THREE.Quaternion(v[0], v[1], v[2], v[3]);
              qA.slerp(qB, alpha);
              v[idx * 4] = qA.x; v[idx * 4 + 1] = qA.y; v[idx * 4 + 2] = qA.z; v[idx * 4 + 3] = qA.w;
            } else {
              for (let j = 0; j < sz; j++) {
                v[idx * sz + j] = v[idx * sz + j] * (1 - alpha) + v[j] * alpha;
              }
            }
          }
        }
        clips[clip.name] = loop;
      } else {
        clips[clip.name] = clip;
      }
    }

    return {
      galleryOwned: !!gallery,
      scene: gltf.scene,
      clips,
      naturalWalkSpeed: 1.38,
      naturalRunSpeed: 3.58,
    };
  })();

  if (gallery) {
    // Stay on the base rig if the optional close view is unavailable.
    const request = promise.catch((error) => {
      if (galleryCache.get(id) === request) galleryCache.delete(id);
      if (gallery === 'near') throw error;
      return loadHumanAsset(modelType, false);
    });
    galleryCache.set(id, request);
    return request;
  }
  if (visitor) return (visitorCache[modelType] = promise.catch(() => loadHumanAsset(modelType, false)));
  assetCache[assetKey] = promise;
  promise.catch(() => {
    delete assetCache[assetKey];
  });
  return promise;
}

function createNameSprite(text: string, isOnlineFriend = true): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 72);

  ctx.fillStyle = isOnlineFriend ? 'rgba(8, 20, 38, 0.84)' : 'rgba(15, 23, 42, 0.68)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 284, 46, 23);
  ctx.fill();
  ctx.strokeStyle = isOnlineFriend ? 'rgba(56, 189, 248, 0.65)' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  if (isOnlineFriend) {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(44, 35, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px "PingFang SC", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 12), isOnlineFriend ? 170 : 160, 35);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 10;
  sprite.scale.set(0.94, 0.21, 1);
  sprite.position.set(0, 1.94, 0);
  return sprite;
}

export function setRigChatBubble(rig: TravelerRig, message: string | null): void {
  const clean = message ? message.trim().slice(0, 36) : '';
  if (!clean) {
    if (rig.chatSprite) {
      rig.root.remove(rig.chatSprite);
      (rig.chatSprite.material as THREE.SpriteMaterial).map?.dispose();
      rig.chatSprite.material.dispose();
      rig.chatSprite = undefined;
      rig.chatText = undefined;
    }
    return;
  }
  if (rig.chatText === clean && rig.chatSprite) return;
  if (rig.chatSprite) {
    rig.root.remove(rig.chatSprite);
    (rig.chatSprite.material as THREE.SpriteMaterial).map?.dispose();
    rig.chatSprite.material.dispose();
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 112);

  ctx.font = '600 24px "PingFang SC", "Plus Jakarta Sans", sans-serif';
  const textW = Math.min(456, Math.max(120, ctx.measureText(clean).width + 48));
  const boxX = (512 - textW) * 0.5;

  ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
  ctx.beginPath();
  ctx.roundRect(boxX, 12, textW, 64, 20);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(244, 76);
  ctx.lineTo(256, 94);
  ctx.lineTo(268, 76);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(boxX, 12, textW, 64, 20);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, 256, 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 12;
  sprite.scale.set(1.52, 0.33, 1);
  sprite.position.set(0, rig.labelSprite ? 2.2 : 2.06, 0);
  rig.root.add(sprite);
  rig.chatSprite = sprite;
  rig.chatText = clean;
}

function resolveOutfitColors(config: AvatarConfig) {
  const styleDefaults: Record<
    string,
    { top: string; accent: string; trouser: string; shoe: string }
  > = {
    parisian: { top: '#b89066', accent: '#efe8dc', trouser: '#232a36', shoe: '#2b211c' },
    louvre: { top: '#7f2937', accent: '#f3eee6', trouser: '#1d2430', shoe: '#26201d' },
    arctic: { top: '#bc6c25', accent: '#e2e8f0', trouser: '#1e293b', shoe: '#3b2f26' },
    resort: { top: '#3877ac', accent: '#f4efe6', trouser: '#dcd4c4', shoe: '#fafaf9' },
    royal: { top: '#7f1d32', accent: '#eab308', trouser: '#1e2430', shoe: '#27272a' },
    nordic: { top: '#d8cfc2', accent: '#6b7280', trouser: '#2d3440', shoe: '#f8fafc' },
    academy: { top: '#243b58', accent: '#ebe4d6', trouser: '#223044', shoe: '#292524' },
    midnight: { top: '#252a33', accent: '#8b2635', trouser: '#181c24', shoe: '#1c1917' },
  };
  const preset = styleDefaults[config.outfitStyle] || styleDefaults.parisian;
  return {
    topColor: config.primaryColor || preset.top,
    accentColor: config.accentColor || preset.accent,
    trouserColor: config.trouserColor || preset.trouser,
    shoeColor: config.shoeColor || preset.shoe,
  };
}

/**
 * Aligns an accessory group attached to `bone` so that inside `group`,
 * `(0, 0, 0)` equals `anchorWorldPos` (in meters) and local `+X, +Y, +Z` match
 * world Right, Up, Forward (1 meter scale) — invariant to CC4's `0.01` Armature scale or bone twist!
 */
function alignGroupToWorldAnchor(
  bone: THREE.Object3D,
  group: THREE.Group,
  anchorWorldPos: THREE.Vector3
): void {
  bone.updateMatrixWorld(true);
  const invBone = bone.matrixWorld.clone().invert();
  const targetWorld = new THREE.Matrix4().makeTranslation(
    anchorWorldPos.x,
    anchorWorldPos.y,
    anchorWorldPos.z
  );
  const localMat = invBone.multiply(targetWorld);
  localMat.decompose(group.position, group.quaternion, group.scale);
}

/**
 * Builds sculpted 3D headwear and travel gear calibrated in 1:1 world-meter space
 * directly from the measured head & torso bounding boxes of the neutral upright pose.
 */
function attachBoneAccessories(
  rig: TravelerRig,
  config: AvatarConfig,
  headBox: THREE.Box3,
  torsoBox: THREE.Box3,
  gallery = false
): void {
  rig.headAccessoryGroup.clear();
  rig.accessoryGroup.clear();

  const female = rig.bodyModel === 'female';
  const hatMat = new THREE.MeshStandardMaterial({
    color: config.hatColor || '#9e2a2b',
    roughness: 0.8,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor || '#e9c46a',
    roughness: 0.48,
    metalness: 0.14,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#4a2e1b',
    roughness: 0.56,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.28,
    metalness: 0.82,
  });

  // 1. Headwear seated snugly onto the skull crown (`Head` / `CC_Base_Head`)
  const headBone = rig.bones['Head'];
  if (headBone && !headBox.isEmpty()) {
    const headCenter = new THREE.Vector3();
    headBox.getCenter(headCenter);
    // Crown seat ~5.5cm below skull apex so beret/hat hugs the forehead & hair naturally with zero floating gap
    const crownAnchor = new THREE.Vector3(
      headCenter.x,
      headBox.max.y - (female ? 0.056 : 0.053),
      headCenter.z + 0.008
    );
    alignGroupToWorldAnchor(headBone, rig.headAccessoryGroup, crownAnchor);

    if (config.hairStyle === 'beret') {
      const beretWrap = new THREE.Group();
      beretWrap.rotation.set(-0.04, 0.04, -0.13);
      beretWrap.position.set(0.008, 0, 0);

      // Tucked inner wool rim hidden inside the beret fold (no protruding black cylinder pedestal)
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(
          female ? 0.088 : 0.092,
          female ? 0.086 : 0.09,
          0.005,
          32
        ),
        new THREE.MeshStandardMaterial({ color: '#1f232b', roughness: 0.85 })
      );
      band.position.y = 0.004;
      beretWrap.add(band);

      const rScale = female ? 0.91 : 0.95;
      const profile = [
        new THREE.Vector2(0.094 * rScale, 0.001),
        new THREE.Vector2(0.128 * rScale, 0.013),
        new THREE.Vector2(0.134 * rScale, 0.026),
        new THREE.Vector2(0.114 * rScale, 0.041),
        new THREE.Vector2(0.068 * rScale, 0.05),
        new THREE.Vector2(0.0, 0.053),
      ];
      const crown = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), hatMat);
      crown.position.set(0.008, 0, 0.003);
      crown.scale.set(1.02, 1.0, 1.06);
      crown.castShadow = true;
      beretWrap.add(crown);

      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0042, 0.012, 10), hatMat);
      pip.position.set(0.008, 0.054, 0.003);
      pip.rotation.z = -0.14;
      beretWrap.add(pip);

      rig.headAccessoryGroup.add(beretWrap);
    } else if (config.hairStyle === 'explorerHat') {
      const hatWrap = new THREE.Group();
      hatWrap.rotation.x = -0.04;
      hatWrap.position.y = -0.005;

      const brimProfile = [
        new THREE.Vector2(0.096, 0.006),
        new THREE.Vector2(0.145, 0.002),
        new THREE.Vector2(0.186, 0.008),
        new THREE.Vector2(0.194, 0.014),
      ];
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimProfile, 36), hatMat);
      brim.scale.set(1.0, 1.0, 1.1);
      brim.castShadow = true;
      hatWrap.add(brim);

      const crownProfile = [
        new THREE.Vector2(0.104, 0.004),
        new THREE.Vector2(0.099, 0.045),
        new THREE.Vector2(0.089, 0.078),
        new THREE.Vector2(0.055, 0.084),
        new THREE.Vector2(0.0, 0.081),
      ];
      const crown = new THREE.Mesh(new THREE.LatheGeometry(crownProfile, 32), hatMat);
      crown.scale.set(0.98, 1.0, 1.09);
      crown.castShadow = true;
      hatWrap.add(crown);

      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.105, 0.019, 32), accentMat);
      ribbon.scale.set(0.99, 1.0, 1.095);
      ribbon.position.y = 0.015;
      hatWrap.add(ribbon);

      rig.headAccessoryGroup.add(hatWrap);
    }

    // 1b. Sculpted 3D Eyewear (`eyewear`: `sunglasses` | `roundGlasses`) aligned to exact eye bridge
    if (config.eyewear && config.eyewear !== 'none') {
      const isSun = config.eyewear === 'sunglasses';
      const eyeYWorld = headBox.max.y - (female ? 0.111 : 0.132);
      const bridgeZRel = (headBox.max.z - headCenter.z) - 0.005;
      const glassYRel = eyeYWorld - crownAnchor.y;

      const frameMat = new THREE.MeshStandardMaterial({
        color: isSun ? '#2a2623' : '#d4af37',
        roughness: 0.24,
        metalness: 0.86,
      });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: isSun ? '#121822' : '#e6f4ff',
        transparent: true,
        opacity: isSun ? 0.86 : 0.24,
        roughness: 0.06,
        metalness: 0.12,
        clearcoat: 1.0,
      });

      const gw = new THREE.Group();
      gw.position.set(0, glassYRel, bridgeZRel);
      const eyeHalfSpan = female ? 0.0305 : 0.034;
      const lensR = isSun ? 0.0235 : 0.0205;

      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(lensR, 0.0022, 10, 28), frameMat);
        rim.scale.set(isSun ? 1.14 : 1.04, isSun ? 0.92 : 1.0, 1);
        rim.position.set(s * eyeHalfSpan, 0, 0);
        gw.add(rim);

        const lens = new THREE.Mesh(new THREE.CylinderGeometry(lensR - 0.001, lensR - 0.001, 0.0018, 24), lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.scale.set(isSun ? 1.14 : 1.04, 1, isSun ? 0.92 : 1.0);
        lens.position.set(s * eyeHalfSpan, 0, 0);
        gw.add(lens);

        // Temple arms back toward ears
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0028, 0.095), frameMat);
        arm.position.set(s * (eyeHalfSpan + lensR * (isSun ? 1.12 : 1.02)), 0.003, -0.047);
        gw.add(arm);
      }
      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.016, 8), frameMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.004, 0.001);
      gw.add(bridge);

      rig.headAccessoryGroup.add(gw);
    }
  }

  // 2. Torso Travel Gear (`Spine2` / `CC_Base_Spine02`) anchored to exact anatomical `Neck` & `Spine2` bones
  const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
  const neckBone = rig.bones['Neck'] || headBone;
  if (spineBone && !torsoBox.isEmpty()) {
    const spinePos = new THREE.Vector3();
    spineBone.getWorldPosition(spinePos);
    const neckPos = new THREE.Vector3();
    if (neckBone) neckBone.getWorldPosition(neckPos);
    else neckPos.set(spinePos.x, torsoBox.max.y - 0.02, spinePos.z);

    // Anchor at mid-sternum (~14cm below anatomical neck base)
    const chestAnchor = new THREE.Vector3(spinePos.x, neckPos.y - 0.14, spinePos.z);
    alignGroupToWorldAnchor(spineBone, rig.accessoryGroup, chestAnchor);

    // Anatomical chest & back thickness relative to spine centerline (unaffected by swinging arms!)
    const hasThickCoat = config.topStyle === 'trench' || config.topStyle === 'turtleneck';
    const frontZ = (female ? 0.128 : 0.132) + (hasThickCoat ? 0.017 : 0);
    const backZ = (female ? -0.105 : -0.118) - (hasThickCoat ? 0.01 : 0);
    const neckRelY = neckPos.y - chestAnchor.y;
    const neckRelZ = neckPos.z - chestAnchor.z;

    if (config.accessory === 'camera') {
      const camZ = frontZ + 0.022;
      const camY = -0.078;
      const camGroup = new THREE.Group();
      camGroup.position.set(0, camY, camZ);
      camGroup.rotation.x = 0.05;

      const silverAlloy = new THREE.MeshStandardMaterial({
        color: '#dce2ec',
        roughness: 0.25,
        metalness: 0.84,
      });
      const blackVulcanite = new THREE.MeshStandardMaterial({
        color: '#1b1f26',
        roughness: 0.6,
        metalness: 0.18,
      });
      const lensGlass = new THREE.MeshStandardMaterial({
        color: '#0b1324',
        roughness: 0.06,
        metalness: 0.92,
      });

      const bodyMid = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.052, 0.034), blackVulcanite);
      bodyMid.castShadow = true;
      camGroup.add(bodyMid);

      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.017, 0.035), silverAlloy);
      topPlate.position.y = 0.033;
      camGroup.add(topPlate);

      const botPlate = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.008, 0.035), silverAlloy);
      botPlate.position.y = -0.029;
      camGroup.add(botPlate);

      const shutterDial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 16), silverAlloy);
      shutterDial.position.set(-0.034, 0.044, 0.002);
      camGroup.add(shutterDial);

      const vfWin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.003), lensGlass);
      vfWin.position.set(0.036, 0.033, 0.0175);
      camGroup.add(vfWin);

      const redDot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 12),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
      );
      redDot.rotation.x = Math.PI / 2;
      redDot.position.set(-0.018, 0.033, 0.018);
      camGroup.add(redDot);

      const mountRing = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.012, 24), silverAlloy);
      mountRing.rotation.x = Math.PI / 2;
      mountRing.position.set(0.004, -0.002, 0.022);
      camGroup.add(mountRing);

      const focusBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.024, 0.022, 24),
        blackVulcanite
      );
      focusBarrel.rotation.x = Math.PI / 2;
      focusBarrel.position.set(0.004, -0.002, 0.035);
      camGroup.add(focusBarrel);

      const hoodRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.022, 0.006, 24), silverAlloy);
      hoodRing.rotation.x = Math.PI / 2;
      hoodRing.position.set(0.004, -0.002, 0.047);
      camGroup.add(hoodRing);

      const frontOptic = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.003, 24), lensGlass);
      frontOptic.rotation.x = Math.PI / 2;
      frontOptic.position.set(0.004, -0.002, 0.049);
      camGroup.add(frontOptic);

      for (const s of [-1, 1]) {
        const lug = new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0016, 8, 14), brassMat);
        lug.position.set(s * 0.059, 0.022, 0);
        camGroup.add(lug);
      }
      rig.accessoryGroup.add(camGroup);

      // Continuous saddle-leather neck strap hugging the lapels & anatomical neck base cleanly
      const strapPts = [
        new THREE.Vector3(-0.059, camY + 0.022, camZ + 0.001),
        new THREE.Vector3(-0.06, camY + 0.09, frontZ + 0.008),
        new THREE.Vector3(-0.056, neckRelY - 0.018, neckRelZ + 0.042),
        new THREE.Vector3(-0.052, neckRelY + 0.008, neckRelZ - 0.008),
        new THREE.Vector3(0, neckRelY + 0.014, neckRelZ - 0.056),
        new THREE.Vector3(0.052, neckRelY + 0.008, neckRelZ - 0.008),
        new THREE.Vector3(0.056, neckRelY - 0.018, neckRelZ + 0.042),
        new THREE.Vector3(0.06, camY + 0.09, frontZ + 0.008),
        new THREE.Vector3(0.059, camY + 0.022, camZ + 0.001),
      ];
      const strapCurve = new THREE.CatmullRomCurve3(strapPts);
      const strapMesh = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 44, 0.0054, 8, false), leatherMat);
      strapMesh.scale.z = 0.72;
      rig.accessoryGroup.add(strapMesh);
    } else if (config.accessory === 'backpack') {
      // The baked gallery outfits have fixed profiles, independent of the
      // wardrobe style. Fit the straps to the coat and shirt cross-sections.
      const packZ = gallery ? (female ? -0.127 : -0.181) : backZ - 0.048;
      const drop = gallery && female ? 0.067 : 0;
      const canvasMat = new THREE.MeshStandardMaterial({
        color: '#6b4c35',
        roughness: 0.78,
        metalness: 0.03,
      });
      const packGroup = new THREE.Group();
      packGroup.position.set(0, -0.04 - drop, packZ);

      const mainBag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.31, 0.115), canvasMat);
      mainBag.castShadow = true;
      packGroup.add(mainBag);

      const topFlap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.242, 18, 1, false, 0, Math.PI),
        leatherMat
      );
      topFlap.rotation.z = Math.PI / 2;
      topFlap.position.set(0, 0.152, 0);
      topFlap.castShadow = true;
      packGroup.add(topFlap);

      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.125, 0.032), canvasMat);
      pocket.position.set(0, -0.068, -0.068);
      packGroup.add(pocket);

      for (const s of [-0.062, 0.062]) {
        const lStrap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.25, 0.008), leatherMat);
        lStrap.position.set(s, 0.02, -0.064);
        packGroup.add(lStrap);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.02, 0.012), brassMat);
        buckle.position.set(s, -0.02, -0.068);
        packGroup.add(buckle);
      }
      rig.accessoryGroup.add(packGroup);

      for (const s of [-1, 1]) {
        const shCurve = new THREE.CatmullRomCurve3(gallery ? [
          new THREE.Vector3(s * 0.085, 0.09 - drop, packZ + 0.05),
          new THREE.Vector3(s * 0.106, female ? 0.075 : 0.151, female ? -0.04 : -0.064),
          new THREE.Vector3(s * 0.111, female ? 0.067 : 0.111, 0.012),
          new THREE.Vector3(s * 0.109, female ? 0.051 : 0.04, female ? 0.099 : 0.076),
          new THREE.Vector3(s * 0.107, -0.047, female ? 0.134 : 0.113),
          new THREE.Vector3(s * 0.145, -0.132, 0.069),
          new THREE.Vector3(s * 0.14, -0.145 - drop, -0.039),
          new THREE.Vector3(s * 0.102, -0.16 - drop, packZ + 0.05),
        ] : [
          new THREE.Vector3(s * 0.085, 0.09, packZ + 0.05),
          new THREE.Vector3(s * 0.112, 0.155, 0.01),
          new THREE.Vector3(s * 0.128, 0.05, frontZ + 0.012),
          new THREE.Vector3(s * 0.118, -0.11, frontZ - 0.01),
          new THREE.Vector3(s * 0.102, -0.16, packZ + 0.05),
        ]);
        const shMesh = new THREE.Mesh(new THREE.TubeGeometry(shCurve, 24, 0.0105, 8, false), leatherMat);
        rig.accessoryGroup.add(shMesh);
      }
    } else if (config.accessory === 'scarf') {
      const scarfMat = new THREE.MeshStandardMaterial({
        color: config.accentColor || '#e9c46a',
        roughness: 0.86,
        metalness: 0.02,
      });
      const scY = 0.142;
      const loop1 = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.025, 14, 28), scarfMat);
      loop1.rotation.x = Math.PI / 2 + 0.14;
      loop1.scale.set(1.02, 1.12, 0.95);
      loop1.position.set(0, scY, 0.015);
      loop1.castShadow = true;
      rig.accessoryGroup.add(loop1);

      const loop2 = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.021, 12, 28), scarfMat);
      loop2.rotation.x = Math.PI / 2 + 0.2;
      loop2.rotation.z = 0.18;
      loop2.position.set(0.004, scY - 0.024, 0.025);
      rig.accessoryGroup.add(loop2);

      const tailZ = frontZ + 0.016;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.21, 0.014), scarfMat);
      tailL.position.set(-0.032, scY - 0.125, tailZ);
      tailL.rotation.set(-0.09, 0.08, 0.05);
      tailL.castShadow = true;
      rig.accessoryGroup.add(tailL);

      const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.165, 0.014), scarfMat);
      tailR.position.set(0.034, scY - 0.102, tailZ - 0.005);
      tailR.rotation.set(-0.08, -0.08, -0.06);
      tailR.castShadow = true;
      rig.accessoryGroup.add(tailR);
    }
  }
}

/**
 * Configures next-gen Character Creator 4 (`Std_Skin_*`, `Std_Cornea_*`, `Std_Tearline_*`,
 * `Hair_Transparency*`, `Std_Eyelash*`) & standard PBR materials with `MeshPhysicalMaterial`
 * dermal subsurface scattering, wet corneal clearcoat, and MSAA `alphaToCoverage` hair wisps.
 */
function upgradeCharacterMaterial(
  origMat: THREE.Material,
  meshName: string,
  skinTint: THREE.Color,
  eyeTint: THREE.Color,
  hairColor: string,
  topColor: string,
  accentColor: string,
  trouserColor: string,
  shoeColor: string,
  topStyle?: TopStyle
): THREE.Material {
  const std = origMat as THREE.MeshStandardMaterial;
  const mn = (std.name || meshName || '').toLowerCase();

  // 0. Unified 4K Studio Photo-Baked Protagonist (`Protagonist_PBR` in `protagonist_female_v5.glb` / `_base.glb`)
  if (mn === 'protagonist_pbr') {
    return createUnifiedProtagonistMaterial({
      baseMat: std,
      topColorHex: topColor,
      hairColorHex: hairColor,
    });
  }

  // 1. CC4 Outer Cornea & Lower-Eyelid Wet Tearline Meniscus (premultipliedAlpha preserves 100% clearcoat specular!)
  if (mn.includes('cornea') || mn.includes('tearline')) {
    return new THREE.MeshPhysicalMaterial({
      name: std.name,
      color: mn.includes('tearline') ? 0xfff5f2 : 0xffffff,
      transparent: true,
      premultipliedAlpha: true,
      opacity: mn.includes('tearline') ? 0.12 : 0.08,
      roughness: 0.015,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      depthWrite: false,
    });
  }

  // 2. CC4 Upper/Lower Eyelid Contact Ambient Occlusion Shell (never render opaque/white texture over iris!)
  if (mn.includes('eye_occlusion') || mn.includes('eyeao')) {
    return new THREE.MeshBasicMaterial({
      name: std.name,
      color: 0x160c09,
      transparent: true,
      opacity: 0.03,
      depthWrite: false,
    });
  }

  // 3. CC4 Multi-Layer Alpha Hair Cards, Scalp & 3D Eyelashes (Anisotropic Silk Sheen + Soft Scalp Blending)
  if (
    mn.includes('hair_transparency') ||
    mn.includes('scalp_transparency') ||
    mn.includes('eyelash') ||
    mn.includes('brow_transparency') ||
    mn.startsWith('wolf3d_hair')
  ) {
    const hMat = std.clone();
    const isEyelash = mn.includes('eyelash');
    const isScalp = mn.includes('scalp');
    const mode = isScalp ? 'scalp' : isEyelash ? 'eyelash' : 'core';
    return enhanceHairMaterialWithAnisotropy(hMat, hairColor, mode);
  }

  // 4. CC4 & RPM Photorealistic Wet Iris Eyeball (Dual Corneal Sky Catchlight + Iris Caustic Depth)
  if (mn.includes('std_eye_') || meshName === 'EyeLeft' || meshName === 'EyeRight') {
    return createWetLivingEyeMaterial({
      name: std.name,
      map: std.map,
      normalMap: std.normalMap,
      color: eyeTint,
    });
  }

  // 5. CC4 4-Region Micro-Pore Human Skin (`Std_Skin_Head`, `Std_Skin_Body`, `Std_Skin_Arm`, `Std_Skin_Leg`, `Std_Nails`)
  if (mn.includes('std_skin') || mn.includes('std_nails') || meshName === 'Wolf3D_Head' || meshName === 'Wolf3D_Body') {
    const isHead = mn.includes('skin_head') || meshName === 'Wolf3D_Head';
    const isNails = mn.includes('nails');
    return createHumanSkinSSSMaterial({
      name: std.name,
      map: std.map,
      normalMap: std.normalMap,
      roughnessMap: std.roughnessMap,
      color: skinTint,
      isHead,
      isNails,
    });
  }

  // 6. Inner Crisp White Shirt (`Shirt_Material` under Female Blazer)
  if (mn === 'shirt_material') {
    return createTactileGarmentMaterial({
      baseMat: std,
      colorHex: '#f6f5f2',
      fabric: 'crisp_shirt',
    });
  }

  // 7. Primary Outerwear / Top (`Jacket_Material`, `Fit_shirts`, `Garment_Outer`, `Wolf3D_Outfit_Top`)
  if (
    mn === 'jacket_material' ||
    mn === 'fit_shirts' ||
    mn === 'garment_outer' ||
    meshName === 'Wolf3D_Outfit_Top'
  ) {
    return createTactileGarmentMaterial({
      baseMat: std,
      colorHex: topColor,
      fabric: topStyle === 'turtleneck' ? 'knit_sweater' : 'wool_coat',
    });
  }

  // 7b. Layered Inner Knit / Shirt (`Garment_Inner`)
  if (mn === 'garment_inner') {
    return createTactileGarmentMaterial({
      baseMat: std,
      colorHex: topStyle === 'plain' ? '#f6f5f2' : accentColor,
      fabric: 'knit_sweater',
    });
  }

  // 8. Tailored Trousers / Denim Jeans (`Pants_Material`, `Slim_Jeans`, `Garment_Bottom`, `Wolf3D_Outfit_Bottom`)
  if (
    mn === 'pants_material' ||
    mn === 'slim_jeans' ||
    mn === 'garment_bottom' ||
    meshName === 'Wolf3D_Outfit_Bottom'
  ) {
    return createTactileGarmentMaterial({
      baseMat: std,
      colorHex: trouserColor,
      fabric: 'denim_trouser',
    });
  }

  // 8b. Leather Waist Belt (`Belt_Material`, `Garment_Belt`)
  if (mn === 'belt_material' || mn === 'garment_belt') {
    const beltMat = std.clone();
    beltMat.transparent = false;
    beltMat.color.set('#221f20');
    beltMat.roughness = 0.44;
    beltMat.metalness = 0.24;
    return beltMat;
  }

  // 9. Footwear (`High_Heels`, `Sport_sneakers`, `Garment_Shoe`, `Garment_Boot`, `Wolf3D_Outfit_Footwear`)
  if (
    mn === 'high_heels' ||
    mn === 'sport_sneakers' ||
    mn === 'garment_shoe' ||
    mn === 'garment_boot' ||
    meshName === 'Wolf3D_Outfit_Footwear'
  ) {
    const isBoot = mn === 'garment_boot';
    const fMat = std.clone();
    // Smooth leather finish for Chelsea ankle boots (ignore sneaker canvas seam contrast)
    if (isBoot) fMat.map = null;
    fMat.transparent = false;
    fMat.color.set(shoeColor);
    fMat.roughness = isBoot ? 0.36 : 0.52;
    fMat.metalness = isBoot ? 0.09 : 0.05;
    return fMat;
  }

  const fallback = std.clone();
  fallback.transparent = false;
  return fallback;
}

export function updateRigFaceSculpt(rig: TravelerRig, config: AvatarConfig): void {
  if (!rig.facialLandmarks || !rig.faceSculptTargets) return;
  applyFaceSculptTargets(rig.faceSculptTargets, rig.facialLandmarks, config);
  const smileByPortrait: Record<string, number> = {
    lin: 0.18,
    chen: 0.08,
    arya: 0.28,
    classic: 0.14,
  };
  const cornerSmile = Math.max(0, Number(config.mouthCorner || 0)) * 0.28;
  rig.baseSmile = Math.min(0.65, (smileByPortrait[config.portrait ?? 'lin'] ?? 0.16) + cornerSmile);
  for (const entry of rig.morphMeshes) {
    if (entry.smileL !== undefined && entry.mesh.morphTargetInfluences) {
      entry.mesh.morphTargetInfluences[entry.smileL] = rig.baseSmile;
    }
    if (entry.smileR !== undefined && entry.mesh.morphTargetInfluences) {
      entry.mesh.morphTargetInfluences[entry.smileR] = rig.baseSmile;
    }
  }
}

function resolveModularPacks(bodyModel: HumanBodyModel, config: AvatarConfig, visitor: boolean) {
  const female = bodyModel === 'female';
  const cut = config.hairCut ?? (female ? 'lob' : 'original');
  const top = config.topStyle;
  const bot = config.bottomStyle;
  const shoe = config.shoeStyle;

  if (female) {
    if (visitor) {
      return { hairPack: null, topPack: null, botPack: null, shoePack: null };
    }
    const femaleHairMap: Partial<Record<NonNullable<AvatarConfig['hairCut']>, string>> = {
      pixie: 'hair_f5_pixie',
      short: 'hair_f5_bob',
      hush: 'hair_f5_hush',
      sleek: 'hair_f5_sleek',
      original: 'hair_f5_wavy',
      wavy: 'hair_f5_halfup',
      swept: 'hair_f5_highbun',
      bun: 'hair_f5_highbun',
      ponytail: 'hair_f5_ponytail',
      chignon: 'hair_f5_chignon',
    };
    return {
      hairPack: femaleHairMap[cut] ?? null,
      topPack: null,
      botPack: null,
      shoePack: null,
    };
  }

  let hairPack: string | null = null;
  const maleHairMap: Partial<Record<NonNullable<AvatarConfig['hairCut']>, string>> = {
    crop: 'hair_m_crop',
    ivy: 'hair_m_ivy',
    curtain: 'hair_m_curtain',
    short: 'hair_m_quiff',
    swept: 'hair_m_swept',
    wolf: 'hair_m_wolf_hd',
    broflow: 'hair_m_broflow',
    bun: 'hair_m_bun_hd',
  };
  hairPack = maleHairMap[cut] ?? null;

  let topPack: string | null = null;
  if (female) {
    if (top === 'trench') topPack = 'top_f_trench';
    else if (top === 'turtleneck' || top === 'stripe' || top === 'vest') topPack = 'top_f_turtleneck';
  } else {
    if (top === 'trench') topPack = 'top_m_trench';
    else if (top === 'turtleneck' || top === 'vest') topPack = 'top_m_turtleneck';
  }

  let botPack: string | null = null;
  if (female) {
    if (bot === 'jeans') botPack = 'bot_f_jeans';
    else if (bot === 'cargo') botPack = 'bot_f_cargo';
  } else {
    if (bot === 'cargo') botPack = 'bot_m_cargo';
  }

  let shoePack: string | null = null;
  if (female) {
    if (shoe === 'sneakers') shoePack = 'shoe_f_sneakers';
    else if (shoe === 'boots') shoePack = 'shoe_f_boots';
  } else {
    if (shoe === 'boots') shoePack = 'shoe_m_boots';
  }

  return { hairPack, topPack, botPack, shoePack };
}

export function buildTravelerRig(config: AvatarConfig, showLabel = false, visitor = false, gallery?: GalleryTier): TravelerRig {
  const root = new THREE.Group();
  const bodyModel: HumanBodyModel = config.bodyModel === 'male' ? 'male' : 'female';

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.82),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.003;
  root.add(contactShadow);

  const smileByPortrait: Record<string, number> = {
    lin: 0.18,
    chen: 0.08,
    arya: 0.28,
    classic: 0.14,
  };

  const rig: TravelerRig = {
    root,
    modelRoot: null,
    contactShadow,
    bodyModel,
    isCC4: false,
    naturalWalkSpeed: 1.45,
    naturalRunSpeed: 3.58,
    mixer: null,
    actions: {},
    activeActionName: 'idle',
    bones: {},
    accessoryGroup: new THREE.Group(),
    headAccessoryGroup: new THREE.Group(),
    morphMeshes: [],
    baseSmile: smileByPortrait[config.portrait ?? 'lin'] ?? 0.16,
    blinkSeed: (root.id % 37) * 0.43,
    wasAirborne: false,
    baseY: 0,
    currentBaseY: 0,
    clipBaseY: {},
    sitBlend: 0,
    jumpBlend: 0,
    ready: false,
  };

  if (showLabel && config.nickname) {
    rig.labelSprite = createNameSprite(config.nickname);
    root.add(rig.labelSprite);
  }

  if (gallery) {
    galleryUsers++;
    rig.releaseGallery = releaseGallery;
  }
  const modReq = gallery
    ? { hairPack: null, topPack: null, botPack: null, shoePack: null }
    : resolveModularPacks(bodyModel, config, visitor);
  const packIds = [modReq.hairPack, modReq.topPack, modReq.botPack, modReq.shoePack].filter(
    Boolean
  ) as string[];

  Promise.all([
    loadHumanAsset(bodyModel, false, bodyModel === 'female' && Boolean(modReq.hairPack), gallery, bodyModel === 'female' && config.hairCut === 'bun'),
    ...packIds.map((pid) => loadWardrobePack(pid).then((scene) => [pid, scene] as const).catch(() => null)),
  ])
    .then(([asset, ...loadedPacks]) => {
      if (rig.disposed) return;
      const packMap = new Map<string, THREE.Group>();
      for (const entry of loadedPacks) {
        if (entry) packMap.set(entry[0], entry[1]);
      }
      rig.naturalWalkSpeed = asset.naturalWalkSpeed;
      rig.naturalRunSpeed = asset.naturalRunSpeed;

      const cloned = SkeletonUtils.clone(asset.scene) as THREE.Group;
      rig.modelRoot = cloned;

      // Warm natural East Asian skin complexion balance relative to default #f3cfb6 swatch
      const targetSkin = new THREE.Color(config.skinColor || '#f3cfb6');
      const baseSkin = new THREE.Color('#f3cfb6');
      const warmBase = bodyModel === 'female' ? new THREE.Color('#f2ddd1') : new THREE.Color('#f5e5dc');
      const skinTint = new THREE.Color(
        THREE.MathUtils.clamp((targetSkin.r / baseSkin.r) * warmBase.r, 0.52, 1.08),
        THREE.MathUtils.clamp((targetSkin.g / baseSkin.g) * warmBase.g, 0.5, 1.08),
        THREE.MathUtils.clamp((targetSkin.b / baseSkin.b) * warmBase.b, 0.48, 1.08)
      );

      const { topColor, accentColor, trouserColor, shoeColor } = resolveOutfitColors(config);
      const hairColor = config.hairColor || '#231b18';

      const eyeTintByPortrait: Record<string, string> = {
        lin: '#ffffff',
        chen: '#e5e7eb',
        arya: '#fef3c7',
        classic: '#f1f5f9',
      };
      const eyeTint = new THREE.Color(eyeTintByPortrait[config.portrait ?? 'lin'] ?? '#ffffff');

      // Remove any embedded GLB punctual lights
      const strayLights: THREE.Object3D[] = [];
      cloned.traverse((child) => {
        if ((child as THREE.Light).isLight) strayLights.push(child);
        if (child.name) {
          const clean = child.name.replace(/^mixamorig:?/, '');
          if (!rig.bones[clean]) rig.bones[clean] = child;
          const alias = CC4_BONE_ALIASES[clean.toLowerCase()];
          if (alias) {
            rig.bones[alias] = child;
            rig.isCC4 = true;
          }
        }
      });
      for (const l of strayLights) l.removeFromParent();

      cloned.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mName = mesh.name || '';
          const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const rawNames = rawMats.map((m) => (m?.name || '').toLowerCase());
          if (
            mName === 'Underwear_Bottoms' ||
            mName === 'Boxers' ||
            (rawNames.length > 0 && rawNames.every((n) => n === 'std_skin_body'))
          ) {
            mesh.visible = false;
            return;
          }
          const noShadowAlphaCard = rawNames.some(
            (n) =>
              n.includes('hair_transparency') ||
              n.includes('scalp_transparency') ||
              n.includes('brow_transparency') ||
              n.includes('cornea') ||
              n.includes('tearline') ||
              n.includes('occlusion') ||
              n.includes('eyelash')
          );
          const isUnifiedProtagonistMesh = rawNames.some((n) => n === 'protagonist_pbr');
          const noFaceSelfShadow =
            isUnifiedProtagonistMesh ||
            rawNames.some(
              (n) =>
                n.includes('skin_head') ||
                n.includes('std_eye') ||
                n.includes('cornea') ||
                n.includes('tearline') ||
                n.includes('occlusion') ||
                n.includes('eyelash') ||
                n.includes('scalp_transparency') ||
                n.includes('brow_transparency')
            );
          mesh.castShadow = !visitor && !noShadowAlphaCard;
          mesh.receiveShadow = !noFaceSelfShadow;
          mesh.frustumCulled = false;

          // Register both CC4 (`Eye_Blink_L/R`, `Mouth_Smile_L/R`) and ARKit blendshapes
          if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
            const dict = mesh.morphTargetDictionary;
            const entry: MorphMeshEntry = {
              mesh,
              blinkL: dict['Eye_Blink_L'] ?? dict['eyeBlinkLeft'],
              blinkR: dict['Eye_Blink_R'] ?? dict['eyeBlinkRight'],
              smileL: dict['Mouth_Smile_L'] ?? dict['mouthSmileLeft'],
              smileR: dict['Mouth_Smile_R'] ?? dict['mouthSmileRight'],
            };
            if (entry.smileL !== undefined) mesh.morphTargetInfluences[entry.smileL] = rig.baseSmile;
            if (entry.smileR !== undefined) mesh.morphTargetInfluences[entry.smileR] = rig.baseSmile;
            if (
              entry.blinkL !== undefined ||
              entry.blinkR !== undefined ||
              entry.smileL !== undefined ||
              entry.smileR !== undefined
            ) {
              rig.morphMeshes.push(entry);
            }
          }

          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) =>
              upgradeCharacterMaterial(
                m,
                mName,
                skinTint,
                eyeTint,
                hairColor,
                topColor,
                accentColor,
                trouserColor,
                shoeColor,
                config.topStyle
              )
            );
          } else if (mesh.material) {
            const up = upgradeCharacterMaterial(
              mesh.material,
              mName,
              skinTint,
              eyeTint,
              hairColor,
              topColor,
              accentColor,
              trouserColor,
              shoeColor,
              config.topStyle
            );
            // Hair cards & cornea shouldn't cast blocky solid shadows across the face
            const lowMat = ((mesh.material as THREE.Material).name || '').toLowerCase();
            if (
              lowMat.includes('cornea') ||
              lowMat.includes('tearline') ||
              lowMat.includes('occlusion') ||
              lowMat.includes('eyelash')
            ) {
              mesh.castShadow = false;
            }
            mesh.material = up;
          }
        }
      });

      if (gallery) {
        cloned.name = 'Gallery ' + gallery + ' ' + (config.hairCut === 'bun' && bodyModel === 'female' ? 'bun' : bodyModel);
        cloned.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mat = obj.material as THREE.MeshStandardMaterial;
          if (mat.name === 'Hair_Transparency') {
            mat.alphaTest = .16;
            mat.alphaToCoverage = false;
          }
          if (/^Std_Eye_[LR]$/.test(mat.name)) {
            mat.color.multiplyScalar(.70);
            mat.roughness = .16;
            mat.envMapIntensity = .5;
          }
          if (mat.name === 'Std_Skin_Head') {
            const compile = mat.onBeforeCompile;
            mat.customProgramCacheKey = () => 'gallery-temples-2';
            mat.onBeforeCompile = (shader, renderer) => {
              compile.call(mat,shader,renderer);
              shader.uniforms.uRoots = {value:new THREE.Color(hairColor)};
              shader.uniforms.uBeard = {value:config.facialHair === 'full' ? .52 : .08};
              shader.fragmentShader = 'uniform vec3 uRoots; uniform float uBeard;\n'+shader.fragmentShader.replace(
                '#include <roughnessmap_fragment>',`
                #include <roughnessmap_fragment>
                vec3 pSkin = vSkinBindPos;
                float temples = smoothstep(.047,.079,abs(pSkin.x));
                float crown = 1.665 + .105*smoothstep(-.08,.045,pSkin.z) - .048*temples;
                float rootMask = smoothstep(crown-.01,crown+.014,pSkin.y);
                float chin = (1.-smoothstep(1.587,1.64,pSkin.y)) * smoothstep(.008,.053,pSkin.z);
                float sideburn = temples*smoothstep(1.614,1.66,pSkin.y)*(1.-smoothstep(-.018,.017,pSkin.z));
                float hairMask=max(rootMask,.76*sideburn);
                vec3 speck = fract(floor(pSkin*882.)*vec3(.1327,.1163,.1431));
                float pore = fract(dot(speck, speck.yzx+7.31))-.5;
                float nearMix = 1.-smoothstep(.0008,.0035,length(fwidth(pSkin)));
                float stubble = uBeard*chin*(1.+.65*pore*nearMix);
                roughnessFactor = clamp(roughnessFactor+.10*hairMask+.084*nearMix*pore,.34,.68);
                diffuseColor.rgb = mix(diffuseColor.rgb, uRoots*(.66+.23*pore*nearMix), max(stubble,.96*hairMask));
              `);
            };
          }
          if (mat.name === 'Protagonist_PBR') {
            mat.normalScale.setScalar(gallery === 'near' ? .32 : .22);
            if (mat.map) mat.map.anisotropy = 4;
            const compile = mat.onBeforeCompile;
            mat.defines = {...mat.defines, GALLERY_WOOL: 1};
            mat.customProgramCacheKey = () => 'gallery-wool-1';
            mat.onBeforeCompile = (shader, renderer) => {
              compile.call(mat, shader, renderer);
              shader.uniforms.uComplexion = { value: skinTint };
              shader.fragmentShader = 'uniform vec3 uComplexion;\n' + shader.fragmentShader
                .replace(
                '#include <roughnessmap_fragment>', `
                #include <roughnessmap_fragment>
                float face = smoothstep(1.435,1.48,vProtBindPos.y)*smoothstep(.025,.07,vProtBindPos.z);
                float exposed = face * smoothstep(.08,.24,diffuseColor.r);
                diffuseColor.rgb *= mix(vec3(1.),uComplexion,exposed);
                float jacket = smoothstep(.80,.86,vProtBindPos.y)*(1.-smoothstep(1.35,1.43,vProtBindPos.y));
                vec2 twill = vec2(vProtBindPos.x+vProtBindPos.z,vProtBindPos.y)*1460.;
                float micro = sin(twill.x+twill.y)*sin(twill.y-twill.x)*(1.-smoothstep(.7,2.6,length(fwidth(twill))));
                roughnessFactor = clamp(roughnessFactor + jacket*(.055+.07*micro),.18,1.);
                diffuseColor.rgb *= 1.+.045*jacket*micro;
              `);
            };
          }
        });
      }

      // Locate reference SkinnedMesh & Skeleton for modular 3D hair/garment binding (supports both CC4 `CC_Base_*` & unified 22-bone `Head`/`Spine2`!)
      let refSkinnedMesh: THREE.SkinnedMesh | null = null;
      let headJointIdx = 0;
      let spine2JointIdx = -1;
      cloned.traverse((n) => {
        if (!refSkinnedMesh && (n as THREE.SkinnedMesh).isSkinnedMesh) {
          refSkinnedMesh = n as THREE.SkinnedMesh;
          refSkinnedMesh.skeleton.bones.forEach((b, idx) => {
            const bn = (b.name || '').toLowerCase();
            if (bn === 'cc_base_head' || bn === 'head' || bn === 'mixamorighead') headJointIdx = idx;
            if (bn === 'cc_base_spine02' || bn === 'spine2' || bn === 'mixamorigspine2') spine2JointIdx = idx;
          });
        }
      });

      // Measure anatomical facial landmarks in bind pose BEFORE sculpting
      const landmarks = measureFacialLandmarks(cloned, bodyModel === 'female');
      rig.facialLandmarks = landmarks;

      // Bind loaded modular 3D CC4 hairstyles & garments directly onto the live 101-bone skeleton!
      const bindModularGroup = (packId: string | null) => {
        if (!packId || !packMap.has(packId) || !refSkinnedMesh) return false;
        const tpl = packMap.get(packId)!;
        const baseSkel = refSkinnedMesh.skeleton;
        const baseBind = refSkinnedMesh.bindMatrix;
        const hostParent = refSkinnedMesh.parent || cloned;

        tpl.traverse((srcNode) => {
          if (!(srcNode as THREE.Mesh).isMesh) return;
          const srcMesh = srcNode as THREE.Mesh;
          const geo = srcMesh.geometry.clone();
          const vCount = geo.attributes.position.count;
          const jAttr = geo.getAttribute('_joints_0');
          const wAttr = geo.getAttribute('_weights_0');
          if (jAttr && wAttr) {
            geo.setAttribute('skinIndex', jAttr);
            geo.setAttribute('skinWeight', wAttr);
            geo.deleteAttribute('_joints_0');
            geo.deleteAttribute('_weights_0');
          } else {
            const posA = geo.attributes.position as THREE.BufferAttribute;
            const jArr = new Uint16Array(vCount * 4);
            const wArr = new Float32Array(vCount * 4);
            const chestBone = spine2JointIdx >= 0 ? spine2JointIdx : headJointIdx;
            const isFemaleRig = bodyModel === 'female';
            for (let i = 0; i < vCount; i++) {
              const vy = posA.getY(i);
              // Blend chest/shoulder-draping long hair locks gently into Spine2 so breathing/nodding never clips into lapels
              const tChest =
                isFemaleRig && vy < 1.40
                  ? Math.min(0.22, Math.max(0, (1.40 - vy) / 0.22) * 0.22)
                  : 0;
              jArr[i * 4] = headJointIdx;
              wArr[i * 4] = 1.0 - tChest;
              jArr[i * 4 + 1] = chestBone;
              wArr[i * 4 + 1] = tChest;
            }
            geo.setAttribute('skinIndex', new THREE.BufferAttribute(jArr, 4));
            geo.setAttribute('skinWeight', new THREE.BufferAttribute(wArr, 4));
          }

          const origMat = Array.isArray(srcMesh.material) ? srcMesh.material[0] : srcMesh.material;
          const roleName = (origMat?.name || '').toLowerCase();
          const upMat = upgradeCharacterMaterial(
            origMat,
            srcMesh.name,
            skinTint,
            eyeTint,
            hairColor,
            topColor,
            accentColor,
            trouserColor,
            shoeColor,
            config.topStyle
          );

          const sk = new THREE.SkinnedMesh(geo, upMat);
          sk.name = srcMesh.name;
          sk.userData.__clonedGeo = true;
          sk.userData.__modularPack = packId;
          sk.castShadow =
            !visitor &&
            !roleName.includes('scalp') &&
            !roleName.includes('hair_transparency') &&
            !roleName.includes('eyelash');
          sk.receiveShadow = !roleName.includes('scalp');
          sk.frustumCulled = false;
          hostParent.add(sk);
          sk.bind(baseSkel, baseBind);
        });
        return true;
      };

      const hasModHair = bindModularGroup(modReq.hairPack);
      const hasModTop = bindModularGroup(modReq.topPack);
      const hasModBot = bindModularGroup(modReq.botPack);
      const hasModShoe = bindModularGroup(modReq.shoePack);

      // Hide replaced base hair / garment / shoe primitives ONLY when their modular 3D pack is bound!
      cloned.traverse((n) => {
        if (!(n as THREE.Mesh).isMesh || n.userData.__modularPack) return;
        const mesh = n as THREE.Mesh;
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
          (m?.name || '').toLowerCase()
        );
        if (hasModHair && mats.some((m) => m.includes('hair_transparency') || m.includes('scalp_transparency'))) {
          mesh.visible = false;
        }
        if (
          hasModTop &&
          mats.some((m) => m === 'jacket_material' || m === 'shirt_material' || m === 'fit_shirts')
        ) {
          mesh.visible = false;
        }
        // Strip hidden upper-arm/forearm triangles inside long sleeves while keeping 100% of wrists & hands!
        if (mats.some((m) => m.includes('skin_arm'))) {
          const wristMinX = bodyModel === 'male' ? 0.642 : hasModTop ? 0.598 : 0.58;
          mesh.geometry = mesh.geometry.clone();
          mesh.userData.__clonedGeo = true;
          const pA = mesh.geometry.attributes.position as THREE.BufferAttribute;
          const idxA = mesh.geometry.index;
          if (pA && idxA) {
            const srcIdx = idxA.array;
            const kept: number[] = [];
            for (let ti = 0; ti < srcIdx.length; ti += 3) {
              const i0 = srcIdx[ti], i1 = srcIdx[ti + 1], i2 = srcIdx[ti + 2];
              if (
                Math.abs(pA.getX(i0)) >= wristMinX ||
                Math.abs(pA.getX(i1)) >= wristMinX ||
                Math.abs(pA.getX(i2)) >= wristMinX
              ) {
                kept.push(i0, i1, i2);
              }
            }
            mesh.geometry.setIndex(kept);
          }
        }
        if (
          hasModBot &&
          mats.some((m) => m === 'pants_material' || m === 'belt_material' || m === 'slim_jeans')
        ) {
          mesh.visible = false;
        }
        if (
          hasModShoe &&
          mats.some(
            (m) =>
              m === 'high_heels' ||
              m === 'sport_sneakers' ||
              m.includes('skin_leg') ||
              m.includes('std_nails')
          )
        ) {
          mesh.visible = false;
        }
      });

      // Apply 3D analytical hair styling, 3D garment color-blocking/vest puff, and 3D trouser silhouette on visible meshes
      const hairCut = config.hairCut ?? 'original';
      cloned.traverse((n) => {
        if (!(n as THREE.Mesh).isMesh || !n.visible) return;
        const mesh = n as THREE.Mesh;
        const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
        const mn = (mat?.name || '').toLowerCase();

        if (mn.includes('hair_transparency') || mn.includes('scalp_transparency')) {
          if (gallery && (mn.includes('scalp') || bodyModel === 'female')) return;
          const hasHat = config.hairStyle === 'beret' || config.hairStyle === 'explorerHat';
          applyAnalyticalHairVariant(mesh, landmarks, bodyModel === 'female', hairCut, hasHat);
        } else if (mn === 'jacket_material' || mn === 'fit_shirts' || mn === 'garment_outer') {
          apply3DGarmentStyling(
            mesh,
            mat,
            landmarks,
            bodyModel === 'female',
            config.topStyle,
            topColor,
            accentColor,
            false
          );
        } else if (mn === 'shirt_material' || mn === 'garment_inner') {
          apply3DGarmentStyling(
            mesh,
            mat,
            landmarks,
            bodyModel === 'female',
            config.topStyle,
            topColor,
            accentColor,
            true
          );
        } else if (mn === 'pants_material' || mn === 'slim_jeans' || mn === 'garment_bottom') {
          apply3DTrouserSilhouette(mesh, landmarks, config.bottomStyle, config.trouserFit);
        }
      });

      // Attach lightweight Dual-Pass soft feathered hair wisp fringe on visible Hair_Transparency SkinnedMeshes (zero extra geometry RAM!)
      if (!visitor) {
        const hairCores: THREE.SkinnedMesh[] = [];
        cloned.traverse((n) => {
          if (!(n as THREE.SkinnedMesh).isSkinnedMesh || !n.visible || n.userData.__hairFringe) return;
          const sm = n as THREE.SkinnedMesh;
          const mat = (Array.isArray(sm.material) ? sm.material[0] : sm.material) as THREE.MeshStandardMaterial;
          const mn = (mat?.name || '').toLowerCase();
          if (mn.includes('hair_transparency') && mat.map) {
            hairCores.push(sm);
          }
        });
        for (const core of hairCores) {
          const baseMat = (Array.isArray(core.material) ? core.material[0] : core.material) as THREE.MeshStandardMaterial;
          const fringeMat = enhanceHairMaterialWithAnisotropy(baseMat.clone(), hairColor, 'fringe');
          const fringe = new THREE.SkinnedMesh(core.geometry, fringeMat);
          fringe.name = `${core.name}_wisp_fringe`;
          fringe.userData.__hairFringe = true;
          fringe.userData.__clonedGeo = false; // shares core.geometry directly!
          fringe.castShadow = false;
          fringe.receiveShadow = false;
          fringe.frustumCulled = false;
          fringe.renderOrder = 3;
          (core.parent || cloned).add(fringe);
          fringe.bind(core.skeleton, core.bindMatrix);
        }
      }

      // Gallery bodies retain their metric bind coordinates, including the unified mesh.
      let hasUnifiedProtagonist = false;
      cloned.traverse((n) => {
        if ((n as THREE.Mesh).isMesh) {
          const mat = Array.isArray((n as THREE.Mesh).material)
            ? ((n as THREE.Mesh).material as THREE.Material[])[0]
            : ((n as THREE.Mesh).material as THREE.Material);
          if ((mat?.name || '').toLowerCase() === 'protagonist_pbr') {
            hasUnifiedProtagonist = true;
          }
        }
      });
      if ((!visitor && !hasUnifiedProtagonist) || gallery) {
        rig.faceSculptTargets = collectFaceSculptTargets(cloned);
        for (const t of rig.faceSculptTargets) t.mesh.userData.__clonedGeo = true;
        if (gallery) {
          // Preserve the artist's split normals and tangents. Rebuilding them
          // in quantized storage erases small face triangles.
          applyFaceSculptTargets(rig.faceSculptTargets, landmarks, config, true);
          rig.faceSculptTargets = undefined;
        } else updateRigFaceSculpt(rig, config);
      }

      const mixer = new THREE.AnimationMixer(cloned);
      rig.mixer = mixer;

      for (const [k, clip] of Object.entries(asset.clips)) {
        const action = mixer.clipAction(clip);
        if (k === 'jump') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        rig.actions[k] = action;
      }

      // Collect active visible footwear SkinnedMeshes to measure exact posed sole grounding per clip
      const footwearMeshes: THREE.SkinnedMesh[] = [];
      cloned.traverse((n) => {
        if (!(n as THREE.SkinnedMesh).isSkinnedMesh || !n.visible) return;
        const sm = n as THREE.SkinnedMesh;
        const mats = (Array.isArray(sm.material) ? sm.material : [sm.material]).map((m) =>
          (m?.name || '').toLowerCase()
        );
        if (
          mats.some(
            (m) =>
              m === 'protagonist_pbr' ||
              m.includes('high_heels') ||
              m.includes('sport_sneakers') ||
              m.includes('garment_shoe') ||
              m.includes('garment_boot') ||
              sm.name.includes('Footwear')
          )
        ) {
          footwearMeshes.push(sm);
        }
      });

      const tmpV = new THREE.Vector3();
      const measureClipSoleY = (clipName: string, samples: number): number | null => {
        const act = rig.actions[clipName];
        if (!act || footwearMeshes.length === 0) return null;
        const dur = Math.max(0.01, act.getClip().duration);
        mixer.stopAllAction();
        act.enabled = true;
        act.paused = false;
        act.setEffectiveWeight(1);
        act.reset().play();
        let minY = Infinity;
        for (let si = 0; si < samples; si++) {
          const t = samples === 1 ? 0.001 : (si / samples) * dur;
          mixer.setTime(t);
          cloned.updateMatrixWorld(true);
          for (const sm of footwearMeshes) {
            const posAttr = sm.geometry.attributes.position;
            if (!posAttr) continue;
            const isUnified =
              ((Array.isArray(sm.material) ? sm.material[0] : sm.material)?.name || '').toLowerCase() ===
              'protagonist_pbr';
            const step = isUnified ? 2 : Math.max(1, Math.floor(posAttr.count / 360));
            for (let vi = 0; vi < posAttr.count; vi += step) {
              if (isUnified && posAttr.getY(vi) > 0.14) continue;
              tmpV.fromBufferAttribute(posAttr, vi);
              sm.applyBoneTransform(vi, tmpV);
              tmpV.applyMatrix4(sm.matrixWorld);
              if (tmpV.y < minY) minY = tmpV.y;
            }
          }
        }
        return Number.isFinite(minY) && Math.abs(minY) < 0.35 ? minY : null;
      };

      // Measure exact minimum sole Y for idle, walk, and run (CC4 walk/run hips sit lower than idle)
      const idleMinY = gallery ? null : measureClipSoleY('idle', 1);
      const idleBaseY = idleMinY !== null ? -idleMinY + 0.006 : 0;
      rig.clipBaseY.idle = idleBaseY;
      for (const k of ['walk', 'run'] as const) {
        const minY = gallery ? null : measureClipSoleY(k, 16);
        rig.clipBaseY[k] = minY !== null ? -minY + 0.008 : idleBaseY;
      }
      rig.baseY = idleBaseY;
      rig.currentBaseY = idleBaseY;

      // Restore `idle` frame 0 BEFORE measuring upright head/torso bounds for accessory fitting
      mixer.stopAllAction();
      if (rig.actions.idle) {
        rig.actions.idle.enabled = true;
        rig.actions.idle.setEffectiveWeight(1);
        rig.actions.idle.reset().play();
        rig.activeActionName = 'idle';
        mixer.setTime(0.001);
      }
      cloned.position.y = rig.baseY;
      cloned.updateMatrixWorld(true);

      const headBone = rig.bones['Head'];
      // Measure exact upright head & torso world bounding boxes for 1:1 world-meter accessory fitting
      const headBox = new THREE.Box3();
      const torsoBox = new THREE.Box3();
      cloned.traverse((n) => {
        if (!(n as THREE.Mesh).isMesh || !n.visible) return;
        const mesh = n as THREE.Mesh;
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
          (m?.name || '').toLowerCase()
        );
        if (mats.some((m) => m === 'protagonist_pbr')) {
          const posAttr = mesh.geometry.attributes.position;
          if (posAttr) {
            const p = new THREE.Vector3();
            for (let vi = 0; vi < posAttr.count; vi += 4) {
              const bx = posAttr.getX(vi);
              const by = posAttr.getY(vi);
              if (by >= 1.44 && Math.abs(bx) < 0.13) {
                p.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
                headBox.expandByPoint(p);
              } else if (by >= 0.80 && by <= 1.42 && Math.abs(bx) < 0.18) {
                p.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
                torsoBox.expandByPoint(p);
              }
            }
          }
          return;
        }
        if (mats.some((m) => m.includes('skin_head') || mesh.name === 'Wolf3D_Head')) {
          headBox.union(new THREE.Box3().setFromObject(mesh));
        }
        if (
          mats.some(
            (m) =>
              m.includes('jacket') ||
              m.includes('fit_shirts') ||
              m.includes('shirt_material') ||
              m.includes('garment_outer') ||
              mesh.name === 'Wolf3D_Outfit_Top'
          )
        ) {
          torsoBox.union(new THREE.Box3().setFromObject(mesh));
        }
      });

      if (headBone) headBone.add(rig.headAccessoryGroup);
      const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
      if (spineBone) spineBone.add(rig.accessoryGroup);

      attachBoneAccessories(rig, config, headBox, torsoBox, !!gallery);

      if (gallery && bodyModel === 'male') {
        rig.naturalWalkSpeed = 1.10;
      }
      if (visitor) {
        cloned.traverse((n) => {
          n.castShadow = false;
        });
        mixer.setTime((root.id % 17) * 0.23);
      }

      root.add(cloned);
      rig.ready = true;
    })
    .catch((err) => {
      rig.failed = true;
      if (gallery === 'near') {
        console.warn('Gallery retained base rig', err);
        return;
      }
      console.error('[AvatarBuilder] failed to load CC4 traveler GLB:', err);
    });

  return rig;
}

export function disposeTravelerRig(rig: TravelerRig) {
  if (rig.disposed) return;
  rig.disposed = true;
  rig.releaseGallery?.();
  rig.root.removeFromParent();
  rig.mixer?.stopAllAction();
  setRigChatBubble(rig, null);
  rig.labelSprite?.material.map?.dispose();
  rig.labelSprite?.material.dispose();
  const skeletons = new Set<THREE.Skeleton>();
  rig.root.traverse((n) => {
    if (n instanceof THREE.SkinnedMesh) skeletons.add(n.skeleton);
    if (!(n instanceof THREE.Mesh)) return;
    if (
      n === rig.contactShadow ||
      n.userData.__clonedGeo ||
      rig.accessoryGroup.getObjectById(n.id) !== undefined ||
      rig.headAccessoryGroup.getObjectById(n.id) !== undefined
    ) {
      n.geometry.dispose();
    }
    for (const mat of Array.isArray(n.material) ? n.material : [n.material]) mat.dispose();
  });
  for (const skeleton of skeletons) skeleton.dispose();
}

function fadeToAction(rig: TravelerRig, nextName: string, duration = 0.16): void {
  if (!rig.mixer || rig.activeActionName === nextName) return;
  const nextAction = rig.actions[nextName] || rig.actions.idle;
  if (!nextAction) return;

  const prevAction = rig.actions[rig.activeActionName];
  nextAction.enabled = true;
  nextAction.paused = false;
  nextAction.setEffectiveWeight(1);

  if (prevAction && prevAction !== nextAction) {
    nextAction.reset().fadeIn(duration).play();
    prevAction.fadeOut(duration);
  } else {
    nextAction.reset().fadeIn(duration).play();
  }
  rig.activeActionName = nextName;
}

function applyStandingAirPosture(rig: TravelerRig, amount: number): void {
  rig.bones.LeftUpLeg?.rotateX(0.24 * amount);
  rig.bones.RightUpLeg?.rotateX(0.16 * amount);
  rig.bones.LeftLeg?.rotateX(-0.42 * amount);
  rig.bones.RightLeg?.rotateX(-0.34 * amount);
}

function seatedPose(rig: TravelerRig, b: number, head: number) {
  const armSign = rig.isCC4 ? 1 : -1;
  rig.bones.LeftUpLeg?.rotateX(1.48 * b);
  rig.bones.RightUpLeg?.rotateX(1.48 * b);
  rig.bones.LeftLeg?.rotateX(-1.46 * b);
  rig.bones.RightLeg?.rotateX(-1.46 * b);
  // Rest hands gently forward on thighs/lap so arms never clip down through bench seats
  rig.bones.LeftArm?.rotateX(armSign * 0.34 * b);
  rig.bones.RightArm?.rotateX(armSign * 0.34 * b);
  rig.bones.LeftForeArm?.rotateX(armSign * 0.42 * b);
  rig.bones.RightForeArm?.rotateX(armSign * 0.42 * b);
  rig.bones.Head?.rotateX(head);
}

function cyclingPose(rig: TravelerRig, blend: number, phase: number): void {
  const lSin = Math.sin(phase);
  const rSin = Math.sin(phase + Math.PI);
  const armSign = rig.isCC4 ? 1 : -1;
  rig.bones.Spine?.rotateX(0.24 * blend);
  rig.bones.LeftArm?.rotateX(armSign * 0.72 * blend);
  rig.bones.RightArm?.rotateX(armSign * 0.72 * blend);
  rig.bones.LeftForeArm?.rotateX(armSign * 0.28 * blend);
  rig.bones.RightForeArm?.rotateX(armSign * 0.28 * blend);
  rig.bones.LeftUpLeg?.rotateX((0.92 + 0.36 * lSin) * blend);
  rig.bones.RightUpLeg?.rotateX((0.92 + 0.36 * rSin) * blend);
  rig.bones.LeftLeg?.rotateX((-0.96 - 0.34 * lSin) * blend);
  rig.bones.RightLeg?.rotateX((-0.96 - 0.34 * rSin) * blend);
}

function holdCamera(rig: TravelerRig, blend: number) {
  const armSign = rig.isCC4 ? 1 : -1;
  for (const side of ['Left', 'Right']) {
    rig.bones[side + 'Arm']?.rotateX(armSign * 0.85 * blend);
    rig.bones[side + 'ForeArm']?.rotateX(armSign * 0.42 * blend);
  }
}

function drivingPose(rig: TravelerRig, blend: number, steer: number): void {
  const armSign = rig.isCC4 ? 1 : -1;
  rig.bones.LeftUpLeg?.rotateX(1.38 * blend);
  rig.bones.RightUpLeg?.rotateX(1.38 * blend);
  rig.bones.LeftLeg?.rotateX(-1.12 * blend);
  rig.bones.RightLeg?.rotateX(-1.12 * blend);
  rig.bones.LeftArm?.rotateX(armSign * (0.78 - steer * 0.14) * blend);
  rig.bones.RightArm?.rotateX(armSign * (0.78 + steer * 0.14) * blend);
  rig.bones.LeftForeArm?.rotateX(armSign * 0.44 * blend);
  rig.bones.RightForeArm?.rotateX(armSign * 0.44 * blend);
}

const _coffeeHandQ = new THREE.Quaternion();
const _coffeeTiltQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.06);

function holdCoffeePose(rig: TravelerRig, blend: number): void {
  const armSign = rig.isCC4 ? 1 : -1;
  // Natural relaxed forearm bend holding a coffee cup near waist/mid-chest height
  rig.bones.RightArm?.rotateX(armSign * 0.26 * blend);
  rig.bones.RightArm?.rotateZ(armSign * 0.20 * blend);
  rig.bones.RightForeArm?.rotateX(armSign * 0.90 * blend);
}

function ensureCoffeeCup(rig: TravelerRig): THREE.Group | null {
  if (rig.coffeeCup) return rig.coffeeCup;
  const hand = rig.bones.RightHand;
  if (!hand) return null;
  const cup = new THREE.Group();
  cup.name = 'handheld-paris-coffee';
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.039, 0.028, 0.118, 14),
    new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.62 })
  );
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.032, 0.048, 14),
    new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.74 })
  );
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.040, 0.020, 14),
    new THREE.MeshStandardMaterial({ color: '#272320', roughness: 0.38 })
  );
  lid.position.y = 0.066;
  cup.add(body, sleeve, lid);
  // Seat cup sleeve directly inside the right hand palm center (measured from protagonist_female_v5.glb RightHand verts)
  cup.position.set(-0.026, -0.044, -0.006);
  cup.visible = false;
  hand.add(cup);
  rig.coffeeCup = cup;
  return cup;
}

export function animateTravelerRig(
  rig: TravelerRig,
  pose: TravelerPose,
  moveSpeed: number,
  dt: number,
  elapsed: number,
  heightAboveGround = 0,
  ridingBicycle = false,
  seatHeight?: number,
  drivingVehicle = false,
  holdingCoffee = false,
  steerInput = 0
): void {
  rig.contactShadow.position.y = 0.003 - heightAboveGround / rig.root.scale.y;
  const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = Math.max(0.12, 0.62 - heightAboveGround * 0.44);
  const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.25);
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  if (!rig.ready || !rig.mixer || !rig.modelRoot) return;

  const isAirborne = !ridingBicycle && !drivingVehicle && heightAboveGround > 0.025;

  let desiredClip = 'idle';
  if (!ridingBicycle && !drivingVehicle) {
    if (isAirborne && rig.actions.jump) {
      desiredClip = 'jump';
    } else if (pose === 'wave' && rig.actions.agree) {
      desiredClip = 'agree';
    } else if (pose !== 'sit' && moveSpeed > 0.12) {
      desiredClip = pose === 'run' || moveSpeed > 3.1 ? 'run' : 'walk';
    }
  }

  fadeToAction(rig, desiredClip, isAirborne !== rig.wasAirborne ? 0.1 : 0.16);
  rig.wasAirborne = isAirborne;

  const activeAct = rig.actions[rig.activeActionName];
  if (activeAct) {
    if (rig.activeActionName === 'walk') {
      activeAct.timeScale = THREE.MathUtils.clamp(moveSpeed / rig.naturalWalkSpeed, 0.6, 1.75);
    } else if (rig.activeActionName === 'run') {
      activeAct.timeScale = THREE.MathUtils.clamp(moveSpeed / rig.naturalRunSpeed, 0.78, 2.05);
    } else if (rig.activeActionName === 'jump') {
      activeAct.timeScale = 0.86;
    } else {
      activeAct.timeScale = 1.0;
    }
  }

  // Undo the EXACT procedural pose branch applied on the previous frame (prevents drift/contortion)
  if (rig.coffeeApplied) {
    holdCoffeePose(rig, -rig.coffeeApplied);
    rig.coffeeApplied = 0;
  }
  if (rig.appliedPose === 'bike' && rig.appliedBlend) {
    cyclingPose(rig, -rig.appliedBlend, rig.appliedExtra ?? 0);
  } else if (rig.appliedPose === 'drive' && rig.appliedBlend) {
    drivingPose(rig, -rig.appliedBlend, rig.appliedExtra ?? 0);
  } else if (rig.appliedPose === 'sit' && rig.appliedBlend) {
    seatedPose(rig, -rig.appliedBlend, -(rig.appliedExtra ?? 0));
  } else if (rig.appliedPose === 'photo' && rig.appliedBlend) {
    holdCamera(rig, -rig.appliedBlend);
  }
  rig.appliedPose = 'none';
  rig.appliedBlend = 0;
  rig.appliedExtra = 0;
  if (rig.jumpBlend) applyStandingAirPosture(rig, -rig.jumpBlend);

  rig.mixer.update(dt);

  rig.jumpBlend =
    !ridingBicycle && !drivingVehicle && !rig.actions.jump
      ? THREE.MathUtils.smoothstep(heightAboveGround, 0, 0.75)
      : 0;
  if (rig.jumpBlend) applyStandingAirPosture(rig, rig.jumpBlend);

  // Live CC4 facial micro-expressions: natural periodic blink + warm smile
  if (rig.morphMeshes.length > 0) {
    const blinkCycle = (elapsed + rig.blinkSeed) % 4.3;
    const restBlink = rig.bodyModel === 'male' ? 0.13 : 0.02;
    const blinkWeight =
      blinkCycle < 0.15
        ? Math.max(restBlink, Math.sin((blinkCycle / 0.15) * Math.PI))
        : restBlink;
    const smileWeight =
      pose === 'wave' || pose === 'photo' ? Math.min(0.4, rig.baseSmile + 0.14) : rig.baseSmile;
    for (const entry of rig.morphMeshes) {
      const inf = entry.mesh.morphTargetInfluences;
      if (!inf) continue;
      if (entry.blinkL !== undefined) inf[entry.blinkL] = blinkWeight;
      if (entry.blinkR !== undefined) inf[entry.blinkR] = blinkWeight;
      if (entry.smileL !== undefined) inf[entry.smileL] = smileWeight;
      if (entry.smileR !== undefined) inf[entry.smileR] = smileWeight;
    }
  }

  const targetDrive = drivingVehicle ? 1 : 0;
  rig.driveBlend = THREE.MathUtils.lerp(rig.driveBlend ?? 0, targetDrive, Math.min(1, dt * 10));
  if (rig.driveBlend < 0.001) rig.driveBlend = 0;

  const targetSit = !ridingBicycle && !drivingVehicle && pose === 'sit' ? 1 : 0;
  rig.sitBlend = THREE.MathUtils.lerp(rig.sitBlend, targetSit, Math.min(1, dt * 8));

  const targetBike = ridingBicycle && !drivingVehicle ? 1 : 0;
  rig.bikeBlend = THREE.MathUtils.lerp(rig.bikeBlend ?? 0, targetBike, Math.min(1, dt * 10));
  if (rig.bikeBlend < 0.001) rig.bikeBlend = 0;

  const targetClipBaseY = rig.clipBaseY[rig.activeActionName] ?? rig.baseY;
  const liftRate = targetClipBaseY > rig.currentBaseY ? 24 : 14;
  rig.currentBaseY = THREE.MathUtils.damp(rig.currentBaseY, targetClipBaseY, liftRate, dt);

  rig.contactShadow.position.z = 0.4 * rig.sitBlend;
  if (rig.driveBlend > 0.001) {
    const b = rig.driveBlend;
    drivingPose(rig, b, steerInput);
    rig.appliedPose = 'drive';
    rig.appliedBlend = b;
    rig.appliedExtra = steerInput;
    rig.modelRoot.position.y = rig.baseY - 0.14 * b;
    rig.modelRoot.position.z = -0.05 * b;
    rig.photoBlend = 0;
  } else if (rig.bikeBlend > 0.001) {
    rig.pedalPhase = (rig.pedalPhase ?? 0) + dt * Math.max(0, moveSpeed) * 0.72;
    cyclingPose(rig, rig.bikeBlend, rig.pedalPhase);
    rig.appliedPose = 'bike';
    rig.appliedBlend = rig.bikeBlend;
    rig.appliedExtra = rig.pedalPhase;
    rig.modelRoot.position.y = rig.baseY - 0.09 * rig.bikeBlend;
    rig.modelRoot.position.z = -0.17 * rig.bikeBlend;
    rig.photoBlend = 0;
  } else if (rig.sitBlend > 0.01) {
    const b = rig.sitBlend;
    rig.seatedHead = (-0.08 + Math.sin(elapsed * 0.7) * 0.03) * b;
    seatedPose(rig, b, rig.seatedHead);
    rig.appliedPose = 'sit';
    rig.appliedBlend = b;
    rig.appliedExtra = rig.seatedHead;
    // Align hips flush with chair cushion height when seated on a chair/bench, else sit on ground
    const sitDrop = seatHeight !== undefined ? Math.max(0.22, 0.85 - seatHeight) : 0.44;
    rig.modelRoot.position.y = rig.baseY - sitDrop * b;
    rig.modelRoot.position.z = seatHeight !== undefined ? 0.08 * b : 0;
  } else {
    rig.modelRoot.position.y = rig.currentBaseY;
    rig.modelRoot.position.z = 0;
    rig.photoBlend = THREE.MathUtils.damp(rig.photoBlend ?? 0, pose === 'photo' ? 1 : 0, 9, dt);
    if (rig.photoBlend < 0.001) rig.photoBlend = 0;
    if (rig.photoBlend) {
      holdCamera(rig, rig.photoBlend);
      rig.appliedPose = 'photo';
      rig.appliedBlend = rig.photoBlend;
    }
  }
  if (rig.sitBlend > 0.01) rig.photoBlend = 0;

  // Handheld Parisian takeaway latte cup (attached to RightHand bone; hidden while driving/biking/photo)
  const wantCoffee = holdingCoffee && !drivingVehicle && !ridingBicycle && pose !== 'photo' && pose !== 'wave';
  rig.coffeeBlend = THREE.MathUtils.lerp(rig.coffeeBlend ?? 0, wantCoffee ? 1 : 0, Math.min(1, dt * 8));
  if (rig.coffeeBlend < 0.001) rig.coffeeBlend = 0;
  if (rig.coffeeBlend > 0.01) {
    const cup = ensureCoffeeCup(rig);
    holdCoffeePose(rig, rig.coffeeBlend);
    rig.coffeeApplied = rig.coffeeBlend;
    if (cup && rig.bones.RightHand) {
      cup.visible = true;
      // Keep the coffee cup strictly upright in world space (+Y lid on top) regardless of arm animation!
      rig.root.updateMatrixWorld(true);
      rig.bones.RightHand.getWorldQuaternion(_coffeeHandQ);
      cup.quaternion.copy(_coffeeHandQ).invert().multiply(_coffeeTiltQ);
    }
  } else if (rig.coffeeCup) {
    rig.coffeeCup.visible = false;
  }
}
