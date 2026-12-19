import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AvatarConfig, HumanBodyModel, TopStyle, TravelerPose } from '../types';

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
  baseSmile: number;
  blinkSeed: number;
  wasAirborne: boolean;
  sitBlend: number;
  seatedHead?: number;
  photoBlend?: number;
  bikeBlend?: number;
  pedalPhase?: number;
  jumpBlend: number;
  ready: boolean;
  disposed?: boolean;
  failed?: boolean;
  labelSprite?: THREE.Sprite;
  chatSprite?: THREE.Sprite;
  chatText?: string;
}

interface LoadedHumanAsset {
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

const visitorCache: Partial<Record<HumanBodyModel, Promise<LoadedHumanAsset>>> = {};
const assetCache: Partial<Record<HumanBodyModel, Promise<LoadedHumanAsset>>> = {};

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
 * - Player, online peers, 3D Wardrobe Studio, and walking NPCs load our Character Creator 4 photorealistic `traveler_female.glb` / `traveler_male.glb`.
 */
export function loadHumanAsset(modelType: HumanBodyModel, visitor = false): Promise<LoadedHumanAsset> {
  const cache = visitor ? visitorCache : assetCache;
  if (cache[modelType]) return cache[modelType]!;

  const promise = (async (): Promise<LoadedHumanAsset> => {
    const gltf = visitor
      ? await gltfLoader.loadAsync('./models/visitor_' + modelType + '.mo.glb')
      : await gltfLoader.loadAsync(
          modelType === 'male' ? './models/traveler_male.glb' : './models/traveler_female.glb'
        );
    const clips: Record<string, THREE.AnimationClip> = {};
    for (const clip of gltf.animations) {
      clips[clip.name] = clip;
    }

    return {
      scene: gltf.scene,
      clips,
      naturalWalkSpeed: 1.45,
      naturalRunSpeed: 3.58,
    };
  })();

  if (visitor) return (cache[modelType] = promise.catch(() => loadHumanAsset(modelType, false)));
  cache[modelType] = promise;
  promise.catch(() => {
    delete cache[modelType];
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
    parisian: { top: '#1d3557', accent: '#e9c46a', trouser: '#263040', shoe: '#f5f5f4' },
    arctic: { top: '#3b6e8c', accent: '#e2e8f0', trouser: '#1e293b', shoe: '#334155' },
    resort: { top: '#e7dfd3', accent: '#d4a373', trouser: '#334155', shoe: '#fafaf9' },
    royal: { top: '#7f1d32', accent: '#eab308', trouser: '#1e2430', shoe: '#27272a' },
  };
  const preset = styleDefaults[config.outfitStyle] || styleDefaults.parisian;
  return {
    topColor: config.primaryColor || preset.top,
    accentColor: config.accentColor || preset.accent,
    trouserColor: config.trouserColor || preset.trouser,
    shoeColor: config.shoeColor || preset.shoe,
  };
}

function applyTopPattern(
  mat: THREE.MeshStandardMaterial,
  topStyle: TopStyle | undefined,
  primaryHex: string,
  accentHex: string
): void {
  const primary = new THREE.Color(primaryHex);
  if (!topStyle || topStyle === 'plain') {
    mat.color.copy(primary);
    return;
  }
  const accent = new THREE.Color(accentHex);
  mat.color.set('#ffffff');
  mat.customProgramCacheKey = () => 'cc4-top-pattern-' + topStyle;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPrimaryCol = { value: primary };
    shader.uniforms.uAccentCol = { value: accent };
    shader.vertexShader =
      'varying vec3 vBindPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBindPos = position;');
    let mixExpr = '0.0';
    if (topStyle === 'stripe') {
      mixExpr = 'smoothstep(0.15, 0.25, sin(vBindPos.y * 112.0))';
    } else if (topStyle === 'varsity') {
      mixExpr = 'smoothstep(0.16, 0.185, abs(vBindPos.x))';
    } else if (topStyle === 'vest') {
      mixExpr = 'smoothstep(0.15, 0.175, abs(vBindPos.x))';
    }
    shader.fragmentShader =
      'uniform vec3 uPrimaryCol;\nuniform vec3 uAccentCol;\nvarying vec3 vBindPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float patMix = clamp(${mixExpr}, 0.0, 1.0);
        diffuseColor.rgb *= mix(uPrimaryCol, uAccentCol, patMix);`
      );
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
  torsoBox: THREE.Box3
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
    const frontZ = female ? 0.128 : 0.132;
    const backZ = female ? -0.105 : -0.118;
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
      const packZ = backZ - 0.048;
      const canvasMat = new THREE.MeshStandardMaterial({
        color: '#6b4c35',
        roughness: 0.78,
        metalness: 0.03,
      });
      const packGroup = new THREE.Group();
      packGroup.position.set(0, -0.04, packZ);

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
        const shCurve = new THREE.CatmullRomCurve3([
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

  // 1. CC4 Outer Cornea & Lower-Eyelid Wet Tearline Meniscus
  if (mn.includes('cornea') || mn.includes('tearline')) {
    return new THREE.MeshPhysicalMaterial({
      name: std.name,
      color: mn.includes('tearline') ? 0xfff5f2 : 0xffffff,
      transparent: true,
      opacity: mn.includes('tearline') ? 0.14 : 0.06,
      roughness: 0.02,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false,
    });
  }

  // 2. CC4 Upper/Lower Eyelid Contact Ambient Occlusion Shell (never render opaque/white texture over iris!)
  if (mn.includes('eye_occlusion') || mn.includes('eyeao')) {
    return new THREE.MeshBasicMaterial({
      name: std.name,
      color: 0x160c09,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
    });
  }

  // 3. CC4 Multi-Layer Alpha Hair Cards, Scalp & 3D Eyelashes (MSAA alphaToCoverage = razor-sharp wisps, 0 white edge halo!)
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
    if (mn.includes('transparency') || isEyelash) {
      hMat.transparent = false;
      hMat.alphaTest = isScalp ? 0.18 : isEyelash ? 0.15 : 0.25;
      (hMat as THREE.Material & { alphaToCoverage?: boolean }).alphaToCoverage = true;
      hMat.depthWrite = true;
      hMat.side = THREE.DoubleSide;
    }
    hMat.color.set(isEyelash ? '#14100e' : hairColor);
    hMat.roughness = isEyelash ? 0.5 : 0.74;
    hMat.metalness = 0.0;
    return hMat;
  }

  // 4. CC4 & RPM Photorealistic Wet Iris Eyeball
  if (mn.includes('std_eye_') || meshName === 'EyeLeft' || meshName === 'EyeRight') {
    return new THREE.MeshPhysicalMaterial({
      name: std.name,
      map: std.map,
      normalMap: std.normalMap,
      color: eyeTint,
      transparent: false,
      depthWrite: true,
      roughness: 0.1,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
    });
  }

  // 5. CC4 4-Region Micro-Pore Human Skin (`Std_Skin_Head`, `Std_Skin_Body`, `Std_Skin_Arm`, `Std_Skin_Leg`, `Std_Nails`)
  if (mn.includes('std_skin') || mn.includes('std_nails') || meshName === 'Wolf3D_Head' || meshName === 'Wolf3D_Body') {
    return new THREE.MeshPhysicalMaterial({
      name: std.name,
      map: std.map,
      normalMap: std.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: std.roughnessMap,
      color: skinTint,
      transparent: false,
      depthWrite: true,
      roughness: mn.includes('nails') ? 0.32 : 0.58,
      metalness: 0.0,
      clearcoat: mn.includes('nails') ? 0.45 : 0.06,
      clearcoatRoughness: 0.44,
      sheen: 0.32,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color('#e27d6a'),
    });
  }

  // 6. Inner Crisp White Shirt (`Shirt_Material` under Female Blazer)
  if (mn === 'shirt_material') {
    const sMat = std.clone();
    sMat.color.set('#f8fafc');
    sMat.roughness = 0.78;
    sMat.metalness = 0.01;
    return sMat;
  }

  // 7. Primary Outerwear / Top (`Jacket_Material`, `Fit_shirts`, `Wolf3D_Outfit_Top`)
  if (mn === 'jacket_material' || mn === 'fit_shirts' || meshName === 'Wolf3D_Outfit_Top') {
    const tMat = std.clone();
    tMat.transparent = false;
    tMat.roughness = 0.76;
    tMat.metalness = 0.02;
    applyTopPattern(tMat, topStyle, topColor, accentColor);
    return tMat;
  }

  // 8. Tailored Trousers / Denim Jeans (`Pants_Material`, `Slim_Jeans`, `Wolf3D_Outfit_Bottom`)
  if (mn === 'pants_material' || mn === 'slim_jeans' || meshName === 'Wolf3D_Outfit_Bottom') {
    const bMat = std.clone();
    bMat.transparent = false;
    bMat.color.set(trouserColor);
    bMat.roughness = 0.82;
    bMat.metalness = 0.02;
    return bMat;
  }

  // 9. Footwear (`High_Heels`, `Sport_sneakers`, `Wolf3D_Outfit_Footwear`)
  if (mn === 'high_heels' || mn === 'sport_sneakers' || meshName === 'Wolf3D_Outfit_Footwear') {
    const fMat = std.clone();
    fMat.transparent = false;
    fMat.color.set(shoeColor);
    fMat.roughness = 0.52;
    fMat.metalness = 0.05;
    return fMat;
  }

  const fallback = std.clone();
  fallback.transparent = false;
  return fallback;
}

export function buildTravelerRig(config: AvatarConfig, showLabel = false, visitor = false): TravelerRig {
  const root = new THREE.Group();
  const bodyModel: HumanBodyModel = config.bodyModel === 'male' ? 'male' : 'female';

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.82),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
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
    sitBlend: 0,
    jumpBlend: 0,
    ready: false,
  };

  if (showLabel && config.nickname) {
    rig.labelSprite = createNameSprite(config.nickname);
    root.add(rig.labelSprite);
  }

  loadHumanAsset(bodyModel, false)
    .then((asset) => {
      if (rig.disposed) return;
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
          if (mName === 'Underwear_Bottoms' || mName === 'Boxers') {
            mesh.visible = false;
            return;
          }
          mesh.castShadow = !visitor;
          mesh.receiveShadow = true;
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

      // Evaluate `idle` frame 0 BEFORE measuring world bounds & exact shoe sole grounding!
      if (rig.actions.idle) {
        rig.actions.idle.play();
        rig.activeActionName = 'idle';
        mixer.update(0.001);
      }
      cloned.updateMatrixWorld(true);

      // Plant footwear soles flush at y = 0.000m using live posed SkinnedMesh vertices
      let minSoleY = Infinity;
      const tmpV = new THREE.Vector3();
      cloned.traverse((n) => {
        if (!(n as THREE.SkinnedMesh).isSkinnedMesh) return;
        const sm = n as THREE.SkinnedMesh;
        const mats = (Array.isArray(sm.material) ? sm.material : [sm.material]).map((m) =>
          (m?.name || '').toLowerCase()
        );
        if (
          mats.some((m) => m.includes('high_heels') || m.includes('sport_sneakers') || sm.name.includes('Footwear'))
        ) {
          const posAttr = sm.geometry.attributes.position;
          if (posAttr) {
            const step = Math.max(1, Math.floor(posAttr.count / 400));
            for (let vi = 0; vi < posAttr.count; vi += step) {
              tmpV.fromBufferAttribute(posAttr, vi);
              sm.applyBoneTransform(vi, tmpV);
              tmpV.applyMatrix4(sm.matrixWorld);
              if (tmpV.y < minSoleY) minSoleY = tmpV.y;
            }
          }
        }
      });
      if (Number.isFinite(minSoleY) && Math.abs(minSoleY) < 0.22) {
        cloned.position.y -= minSoleY;
        cloned.updateMatrixWorld(true);
      }

      // Subtle head shape & trouser fit proportions
      const headBone = rig.bones['Head'];
      if (headBone) {
        const shapeScales: Record<string, [number, number, number]> = {
          natural: [1, 1, 1],
          round: [1.03, 0.985, 1.02],
          angular: [1.018, 0.992, 1.01],
          heart: [1.015, 0.995, 1.0],
          long: [0.978, 1.022, 0.99],
        };
        const hs = shapeScales[config.faceShape ?? 'natural'] ?? [1, 1, 1];
        headBone.scale.multiply(new THREE.Vector3(hs[0], hs[1], hs[2]));
      }
      cloned.updateMatrixWorld(true);

      // Measure exact upright head & torso world bounding boxes for 1:1 world-meter accessory fitting
      const headBox = new THREE.Box3();
      const torsoBox = new THREE.Box3();
      cloned.traverse((n) => {
        if (!(n as THREE.Mesh).isMesh) return;
        const mesh = n as THREE.Mesh;
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
          (m?.name || '').toLowerCase()
        );
        if (mats.some((m) => m.includes('skin_head') || mesh.name === 'Wolf3D_Head')) {
          headBox.union(new THREE.Box3().setFromObject(mesh));
        }
        if (
          mats.some(
            (m) =>
              m.includes('jacket') ||
              m.includes('fit_shirts') ||
              m.includes('shirt_material') ||
              mesh.name === 'Wolf3D_Outfit_Top'
          )
        ) {
          torsoBox.union(new THREE.Box3().setFromObject(mesh));
        }
      });

      if (headBone) headBone.add(rig.headAccessoryGroup);
      const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
      if (spineBone) spineBone.add(rig.accessoryGroup);

      attachBoneAccessories(rig, config, headBox, torsoBox);

      // Apply hair volume / cut variation cleanly on hair meshes so Wardrobe hairCut buttons stay responsive
      const hairCut = config.hairCut ?? 'original';
      if (hairCut !== 'original') {
        cloned.traverse((n) => {
          if (!(n as THREE.Mesh).isMesh) return;
          const mn = (((n as THREE.Mesh).material as THREE.Material)?.name || '').toLowerCase();
          if (mn.includes('hair_transparency')) {
            // Secondary long hair layer (`Hair_Transparency` vs `Hair_Transparency.001` crown/bangs)
            if (hairCut === 'short' && mn === 'hair_transparency' && bodyModel === 'female') {
              // Tuck long shoulder strands slightly for a sleek collar-length cut
              n.visible = false;
            }
          }
        });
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
      console.error('[AvatarBuilder] failed to load CC4 traveler GLB:', err);
    });

  return rig;
}

export function disposeTravelerRig(rig: TravelerRig) {
  if (rig.disposed) return;
  rig.disposed = true;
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
  rig.bones.LeftUpLeg?.rotateX(1.45 * b);
  rig.bones.RightUpLeg?.rotateX(1.45 * b);
  rig.bones.LeftLeg?.rotateX(-1.44 * b);
  rig.bones.RightLeg?.rotateX(-1.44 * b);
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

export function animateTravelerRig(
  rig: TravelerRig,
  pose: TravelerPose,
  moveSpeed: number,
  dt: number,
  elapsed: number,
  heightAboveGround = 0,
  ridingBicycle = false
): void {
  rig.contactShadow.position.y = 0.014 - heightAboveGround / rig.root.scale.y;
  const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = Math.max(0.12, 0.62 - heightAboveGround * 0.44);
  const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.25);
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  if (!rig.ready || !rig.mixer || !rig.modelRoot) return;

  const isAirborne = !ridingBicycle && heightAboveGround > 0.025;

  let desiredClip = 'idle';
  if (!ridingBicycle) {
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

  if (rig.bikeBlend) cyclingPose(rig, -rig.bikeBlend, rig.pedalPhase ?? 0);
  if (rig.photoBlend) holdCamera(rig, -rig.photoBlend);
  if (rig.jumpBlend) applyStandingAirPosture(rig, -rig.jumpBlend);
  if (rig.sitBlend > 0.01) seatedPose(rig, -rig.sitBlend, -(rig.seatedHead ?? 0));

  rig.mixer.update(dt);

  rig.jumpBlend =
    !ridingBicycle && !rig.actions.jump
      ? THREE.MathUtils.smoothstep(heightAboveGround, 0, 0.75)
      : 0;
  if (rig.jumpBlend) applyStandingAirPosture(rig, rig.jumpBlend);

  // Live CC4 facial micro-expressions: natural periodic blink + warm smile
  if (rig.morphMeshes.length > 0) {
    const blinkCycle = (elapsed + rig.blinkSeed) % 4.3;
    const blinkWeight =
      blinkCycle < 0.15 ? Math.sin((blinkCycle / 0.15) * Math.PI) : 0;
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

  const targetSit = !ridingBicycle && pose === 'sit' ? 1 : 0;
  rig.sitBlend = THREE.MathUtils.lerp(rig.sitBlend, targetSit, Math.min(1, dt * 8));

  const targetBike = ridingBicycle ? 1 : 0;
  rig.bikeBlend = THREE.MathUtils.lerp(rig.bikeBlend ?? 0, targetBike, Math.min(1, dt * 10));
  if (rig.bikeBlend < 0.001) rig.bikeBlend = 0;

  rig.contactShadow.position.z = 0.4 * rig.sitBlend;
  if (rig.bikeBlend > 0.001) {
    rig.pedalPhase = (rig.pedalPhase ?? 0) + dt * Math.max(0, moveSpeed) * 0.72;
    cyclingPose(rig, rig.bikeBlend, rig.pedalPhase);
    rig.modelRoot.position.y = -0.09 * rig.bikeBlend;
    rig.modelRoot.position.z = -0.17 * rig.bikeBlend;
    rig.photoBlend = 0;
  } else if (rig.sitBlend > 0.01) {
    const b = rig.sitBlend;
    rig.seatedHead = (-0.12 + Math.sin(elapsed * 0.7) * 0.03) * b;
    seatedPose(rig, b, rig.seatedHead);
    rig.modelRoot.position.y = -0.44 * b;
    rig.modelRoot.position.z = 0;
  } else {
    rig.modelRoot.position.y = 0;
    rig.modelRoot.position.z = 0;
    rig.photoBlend = THREE.MathUtils.damp(rig.photoBlend ?? 0, pose === 'photo' ? 1 : 0, 9, dt);
    if (rig.photoBlend < 0.001) rig.photoBlend = 0;
    if (rig.photoBlend) holdCamera(rig, rig.photoBlend);
  }
  if (rig.sitBlend > 0.01) rig.photoBlend = 0;
}
