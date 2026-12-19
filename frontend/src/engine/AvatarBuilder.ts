import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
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

const gltfLoader = new GLTFLoader();
const visitorCache: Partial<Record<HumanBodyModel, Promise<LoadedHumanAsset>>> = {};
const assetCache: Partial<Record<HumanBodyModel, Promise<LoadedHumanAsset>>> = {};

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
 * - `visitor === true` is reserved for `MonaCrowd.ts`'s static instanced gallery audience UV atlases (`visitor_*.mo.glb`).
 * - Player, online peers, 3D Wardrobe preview, and walking NPCs load our sculpted Ready Player Me `traveler_female.glb` / `traveler_male.glb`.
 */
export function loadHumanAsset(modelType: HumanBodyModel, visitor = false): Promise<LoadedHumanAsset> {
  const cache = visitor ? visitorCache : assetCache;
  if (cache[modelType]) return cache[modelType]!;

  const promise = (async (): Promise<LoadedHumanAsset> => {
    const loader = gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = visitor
      ? await loader.loadAsync('./models/visitor_' + modelType + '.mo.glb')
      : await loader.loadAsync(
          modelType === 'male' ? './models/traveler_male.glb' : './models/traveler_female.glb'
        );
    const clips: Record<string, THREE.AnimationClip> = {};
    for (const clip of gltf.animations) {
      clips[clip.name] = clip;
    }

    return {
      scene: gltf.scene,
      clips,
      naturalWalkSpeed: modelType === 'male' ? 1.67 : 1.41,
      naturalRunSpeed: modelType === 'male' ? 3.59 : 3.58,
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

/**
 * Resolves default outfit palette when individual fields are omitted.
 */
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

/**
 * Applies optional two-tone or Breton-stripe styling on `Wolf3D_Outfit_Top`
 * in bind-pose object coordinates so patterns move seamlessly with cloth deformation.
 */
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
  mat.customProgramCacheKey = () => 'rpm-top-pattern-' + topStyle;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPrimaryCol = { value: primary };
    shader.uniforms.uAccentCol = { value: accent };
    shader.vertexShader =
      'varying vec3 vBindPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBindPos = position;');
    let mixExpr = '0.0';
    if (topStyle === 'stripe') {
      // Crisp French marinière horizontal stripes across chest & sleeves (solid collar/hood above y=1.42)
      mixExpr =
        '(1.0 - smoothstep(1.39, 1.43, vBindPos.y)) * smoothstep(0.15, 0.25, sin(vBindPos.y * 108.0))';
    } else if (topStyle === 'varsity') {
      // Sporty raglan contrast sleeves + hood trim
      mixExpr = 'max(smoothstep(0.155, 0.175, abs(vBindPos.x)), smoothstep(1.44, 1.48, vBindPos.y))';
    } else if (topStyle === 'vest') {
      // Layered travel gilet over contrast long-sleeve inner shirt
      mixExpr = 'max(smoothstep(0.148, 0.168, abs(vBindPos.x)), smoothstep(1.42, 1.46, vBindPos.y))';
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
 * Builds finely crafted, anatomically fitted 3D headwear and travel gear
 * calibrated directly to the Ready Player Me female & male bind skeletons.
 */
function attachBoneAccessories(rig: TravelerRig, config: AvatarConfig): void {
  rig.headAccessoryGroup.clear();
  rig.accessoryGroup.clear();

  const female = rig.bodyModel === 'female';
  const hatMat = new THREE.MeshStandardMaterial({
    color: config.hatColor || '#9e2a2b',
    roughness: 0.82,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor || '#e9c46a',
    roughness: 0.48,
    metalness: 0.14,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#4a2e1b',
    roughness: 0.58,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    roughness: 0.28,
    metalness: 0.82,
  });

  // 1. Headwear fitted to skull crown (`Head` bone)
  const headBone = rig.bones['Head'];
  if (headBone) {
    // Counter-rotate Head bone's rest pitch (+0.14 on female, +0.007 on male) so hats sit level and snug
    rig.headAccessoryGroup.rotation.set(female ? -0.14 : -0.01, 0, 0);
    rig.headAccessoryGroup.position.set(0, female ? 0.146 : 0.148, female ? 0.012 : 0.015);

    if (config.hairStyle === 'beret') {
      const beretWrap = new THREE.Group();
      // Classic Parisian side-tilt seated snugly on the crown
      beretWrap.rotation.set(-0.05, 0.05, -0.17);
      beretWrap.position.set(0.012, 0.002, -0.004);

      // Subtle fitted inner wool headband rim
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(
          female ? 0.114 : 0.106,
          female ? 0.112 : 0.104,
          0.01,
          32
        ),
        new THREE.MeshStandardMaterial({ color: '#232730', roughness: 0.78 })
      );
      band.position.y = 0.003;
      beretWrap.add(band);

      // Sculpted Lathe wool beret drape profile (snug base flaring smoothly into soft flat crown)
      const rScale = female ? 1.05 : 0.99;
      const profile = [
        new THREE.Vector2(0.108 * rScale, 0.003),
        new THREE.Vector2(0.132 * rScale, 0.016),
        new THREE.Vector2(0.138 * rScale, 0.03),
        new THREE.Vector2(0.118 * rScale, 0.045),
        new THREE.Vector2(0.072 * rScale, 0.054),
        new THREE.Vector2(0.0, 0.057),
      ];
      const crown = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), hatMat);
      crown.position.set(0.01, 0, 0.003);
      crown.scale.set(1.04, 1.0, 1.07);
      crown.castShadow = true;
      beretWrap.add(crown);

      // Authentic French beret top wool stem ("cabillou")
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.014, 10), hatMat);
      pip.position.set(0.01, 0.06, 0.003);
      pip.rotation.z = -0.15;
      beretWrap.add(pip);

      rig.headAccessoryGroup.add(beretWrap);
    } else if (config.hairStyle === 'explorerHat') {
      const hatWrap = new THREE.Group();
      hatWrap.rotation.x = -0.04;
      hatWrap.position.y = -0.004;

      // Sculpted curved traveler fedora brim
      const brimProfile = [
        new THREE.Vector2(0.098, 0.006),
        new THREE.Vector2(0.145, 0.002),
        new THREE.Vector2(0.186, 0.008),
        new THREE.Vector2(0.194, 0.014),
      ];
      const brim = new THREE.Mesh(new THREE.LatheGeometry(brimProfile, 36), hatMat);
      brim.scale.set(1.0, 1.0, 1.09);
      brim.castShadow = true;
      hatWrap.add(brim);

      // Tapered crown
      const crownProfile = [
        new THREE.Vector2(0.106, 0.004),
        new THREE.Vector2(0.101, 0.045),
        new THREE.Vector2(0.091, 0.078),
        new THREE.Vector2(0.055, 0.084),
        new THREE.Vector2(0.0, 0.081),
      ];
      const crown = new THREE.Mesh(new THREE.LatheGeometry(crownProfile, 32), hatMat);
      crown.scale.set(0.98, 1.0, 1.08);
      crown.castShadow = true;
      hatWrap.add(crown);

      // Grosgrain ribbon band
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.107, 0.019, 32), accentMat);
      ribbon.scale.set(0.99, 1.0, 1.085);
      ribbon.position.y = 0.015;
      hatWrap.add(ribbon);

      rig.headAccessoryGroup.add(hatWrap);
    }
  }

  // 2. Torso Travel Gear (`Spine2` bone: female wp=[0,1.344,0.007], male wp=[0,1.368,-0.021])
  const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
  if (spineBone) {
    rig.accessoryGroup.rotation.set(female ? 0.033 : 0.075, 0, 0);

    if (config.accessory === 'camera') {
      // Vintage Leica M Rangefinder Camera resting naturally at lower sternum/ribcage WITH leather neck straps!
      const camZ = female ? 0.184 : 0.168;
      const camY = -0.145;
      const camGroup = new THREE.Group();
      camGroup.position.set(0, camY, camZ);
      camGroup.rotation.x = 0.07;

      const silverAlloy = new THREE.MeshStandardMaterial({
        color: '#dce2ec',
        roughness: 0.26,
        metalness: 0.82,
      });
      const blackVulcanite = new THREE.MeshStandardMaterial({
        color: '#1b1f26',
        roughness: 0.62,
        metalness: 0.18,
      });
      const lensGlass = new THREE.MeshStandardMaterial({
        color: '#0b1324',
        roughness: 0.08,
        metalness: 0.92,
      });

      // Main vulcanite leatherette body
      const bodyMid = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.052, 0.034), blackVulcanite);
      bodyMid.castShadow = true;
      camGroup.add(bodyMid);

      // Brushed silver top rangefinder plate & bottom baseplate
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.017, 0.035), silverAlloy);
      topPlate.position.y = 0.033;
      camGroup.add(topPlate);

      const botPlate = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.008, 0.035), silverAlloy);
      botPlate.position.y = -0.029;
      camGroup.add(botPlate);

      // Shutter speed dial, release button & rangefinder glass windows
      const shutterDial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 16), silverAlloy);
      shutterDial.position.set(-0.034, 0.044, 0.002);
      camGroup.add(shutterDial);

      const vfWin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.003), lensGlass);
      vfWin.position.set(0.036, 0.033, 0.0175);
      camGroup.add(vfWin);

      // Classic red dot emblem
      const redDot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.002, 12),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
      );
      redDot.rotation.x = Math.PI / 2;
      redDot.position.set(-0.018, 0.033, 0.018);
      camGroup.add(redDot);

      // Stepped Summicron 35mm lens barrel + dark multi-coated optical front glass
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

      // Brass side strap eyelets
      for (const s of [-1, 1]) {
        const lug = new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0016, 8, 14), brassMat);
        lug.position.set(s * 0.059, 0.022, 0);
        camGroup.add(lug);
      }
      rig.accessoryGroup.add(camGroup);

      // Continuous saddle-leather neck strap curving cleanly outside chest fabric up over collar & behind neck!
      const chestZ = female ? 0.212 : 0.178;
      const upperChestZ = female ? 0.192 : 0.158;
      const collarSideX = female ? 0.086 : 0.078;
      const strapPts = [
        new THREE.Vector3(-0.059, camY + 0.024, camZ + 0.002),
        new THREE.Vector3(-0.074, -0.045, chestZ),
        new THREE.Vector3(-collarSideX, 0.065, upperChestZ),
        new THREE.Vector3(-0.078, 0.142, female ? 0.055 : 0.042),
        new THREE.Vector3(0, 0.156, female ? -0.068 : -0.048),
        new THREE.Vector3(0.078, 0.142, female ? 0.055 : 0.042),
        new THREE.Vector3(collarSideX, 0.065, upperChestZ),
        new THREE.Vector3(0.074, -0.045, chestZ),
        new THREE.Vector3(0.059, camY + 0.024, camZ + 0.002),
      ];
      const strapCurve = new THREE.CatmullRomCurve3(strapPts);
      const strapGeo = new THREE.TubeGeometry(strapCurve, 44, 0.0058, 8, false);
      const strapMesh = new THREE.Mesh(strapGeo, leatherMat);
      strapMesh.scale.z = 0.72;
      rig.accessoryGroup.add(strapMesh);
    } else if (config.accessory === 'backpack') {
      // Heritage Canvas & Leather Daypack with curved top flap, brass buckles & padded shoulder straps
      const packZ = female ? -0.178 : -0.148;
      const canvasMat = new THREE.MeshStandardMaterial({
        color: '#6b4c35',
        roughness: 0.78,
        metalness: 0.03,
      });
      const packGroup = new THREE.Group();
      packGroup.position.set(0, -0.05, packZ);

      const mainBag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.31, 0.115), canvasMat);
      mainBag.castShadow = true;
      packGroup.add(mainBag);

      // Rounded top roll/flap
      const topFlap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.242, 18, 1, false, 0, Math.PI),
        leatherMat
      );
      topFlap.rotation.z = Math.PI / 2;
      topFlap.position.set(0, 0.152, 0);
      topFlap.castShadow = true;
      packGroup.add(topFlap);

      // Lower front utility pocket
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.125, 0.032), canvasMat);
      pocket.position.set(0, -0.068, -0.068);
      packGroup.add(pocket);

      // Twin vertical saddle-leather buckle straps
      for (const s of [-0.062, 0.062]) {
        const lStrap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.25, 0.008), leatherMat);
        lStrap.position.set(s, 0.02, -0.064);
        packGroup.add(lStrap);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.02, 0.012), brassMat);
        buckle.position.set(s, -0.02, -0.068);
        packGroup.add(buckle);
      }
      rig.accessoryGroup.add(packGroup);

      // Left & right shoulder straps wrapping over shoulders
      for (const s of [-1, 1]) {
        const shCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.085, 0.09, packZ + 0.05),
          new THREE.Vector3(s * 0.115, 0.148, female ? 0.0 : 0.02),
          new THREE.Vector3(s * 0.132, 0.05, female ? 0.152 : 0.145),
          new THREE.Vector3(s * 0.122, -0.11, female ? 0.12 : 0.11),
          new THREE.Vector3(s * 0.105, -0.16, packZ + 0.05),
        ]);
        const shMesh = new THREE.Mesh(new THREE.TubeGeometry(shCurve, 24, 0.011, 8, false), leatherMat);
        rig.accessoryGroup.add(shMesh);
      }
    } else if (config.accessory === 'scarf') {
      // Cozy layered Parisian knit collar wrap + twin asymmetric draped tails
      const scarfMat = new THREE.MeshStandardMaterial({
        color: config.accentColor || '#e9c46a',
        roughness: 0.86,
        metalness: 0.02,
      });
      const collarY = female ? 0.128 : 0.142;
      const collarZ = female ? 0.018 : 0.028;

      const loop1 = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.026, 14, 28), scarfMat);
      loop1.rotation.x = Math.PI / 2 + 0.14;
      loop1.scale.set(1.02, 1.12, 0.95);
      loop1.position.set(0, collarY, collarZ);
      loop1.castShadow = true;
      rig.accessoryGroup.add(loop1);

      const loop2 = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.022, 12, 28), scarfMat);
      loop2.rotation.x = Math.PI / 2 + 0.2;
      loop2.rotation.z = 0.18;
      loop2.position.set(0.004, collarY - 0.024, collarZ + 0.012);
      rig.accessoryGroup.add(loop2);

      // Asymmetric draped front tails
      const frontZ = female ? 0.172 : 0.162;
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.21, 0.014), scarfMat);
      tailL.position.set(-0.032, collarY - 0.125, frontZ);
      tailL.rotation.set(-0.09, 0.08, 0.05);
      tailL.castShadow = true;
      rig.accessoryGroup.add(tailL);

      const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.165, 0.014), scarfMat);
      tailR.position.set(0.034, collarY - 0.102, frontZ - 0.005);
      tailR.rotation.set(-0.08, -0.08, -0.06);
      tailR.castShadow = true;
      rig.accessoryGroup.add(tailR);
    }
  }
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
    lin: 0.24,
    chen: 0.14,
    arya: 0.32,
    classic: 0.2,
  };

  const rig: TravelerRig = {
    root,
    modelRoot: null,
    contactShadow,
    bodyModel,
    naturalWalkSpeed: bodyModel === 'male' ? 1.67 : 1.41,
    naturalRunSpeed: bodyModel === 'male' ? 3.59 : 3.58,
    mixer: null,
    actions: {},
    activeActionName: 'idle',
    bones: {},
    accessoryGroup: new THREE.Group(),
    headAccessoryGroup: new THREE.Group(),
    morphMeshes: [],
    baseSmile: smileByPortrait[config.portrait ?? 'lin'] ?? 0.22,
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

  // Always load the high-aesthetic Ready Player Me traveler GLB (shared single cache per gender);
  // `visitor === true` simply disables shadow casting on background walking NPCs.
  loadHumanAsset(bodyModel, false)
    .then((asset) => {
      if (rig.disposed) return;
      rig.naturalWalkSpeed = asset.naturalWalkSpeed;
      rig.naturalRunSpeed = asset.naturalRunSpeed;

      const cloned = SkeletonUtils.clone(asset.scene) as THREE.Group;
      rig.modelRoot = cloned;
      cloned.updateMatrixWorld(true);

      // Clean warm PBR skin tint relative to neutral fair-peach base (#f3cfb6)
      const targetSkin = new THREE.Color(config.skinColor || '#f3cfb6');
      const baseSkin = new THREE.Color('#f3cfb6');
      const skinTint = new THREE.Color(
        THREE.MathUtils.clamp(targetSkin.r / baseSkin.r, 0.54, 1.12),
        THREE.MathUtils.clamp(targetSkin.g / baseSkin.g, 0.52, 1.12),
        THREE.MathUtils.clamp(targetSkin.b / baseSkin.b, 0.5, 1.14)
      );

      const { topColor, accentColor, trouserColor, shoeColor } = resolveOutfitColors(config);
      const wearingHat = config.hairStyle === 'beret' || config.hairStyle === 'explorerHat';
      const hairCut = config.hairCut ?? 'original';

      // Choose active sculpted 3D hair mesh based on gender, cut & headwear (preventing top-bun hat clipping)
      let activeHairMesh = 'Wolf3D_Hair';
      if (bodyModel === 'female') {
        if (hairCut === 'short') {
          activeHairMesh = 'Wolf3D_Hair'; // Sleek Parisian bob
        } else if (hairCut === 'swept' && !wearingHat) {
          activeHairMesh = 'Wolf3D_Hair_Updo'; // Chic high braided bun
        } else if (wearingHat) {
          activeHairMesh = hairCut === 'wavy' ? 'Wolf3D_Hair_Waves' : 'Wolf3D_Hair';
        } else {
          activeHairMesh = 'Wolf3D_Hair_Waves'; // Romantic shoulder wavy curls
        }
      } else {
        activeHairMesh = hairCut === 'short' || wearingHat ? 'Wolf3D_Hair_Short' : 'Wolf3D_Hair';
      }

      // Optional subtle iris tint by portrait preset
      const eyeTintByPortrait: Record<string, string> = {
        lin: '#ffffff',
        chen: '#e5e7eb',
        arya: '#fef3c7',
        classic: '#f1f5f9',
      };
      const eyeTint = new THREE.Color(eyeTintByPortrait[config.portrait ?? 'lin'] ?? '#ffffff');

      cloned.traverse((child) => {
        if (child.name) {
          const clean = child.name.replace(/^mixamorig:?/, '');
          if (!rig.bones[clean]) rig.bones[clean] = child;
        }
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mName = mesh.name;
          mesh.castShadow = !visitor;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;

          // Register ARKit blendshape indices for live blinking & natural warm smile
          if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
            const dict = mesh.morphTargetDictionary;
            const entry: MorphMeshEntry = {
              mesh,
              blinkL: dict['eyeBlinkLeft'],
              blinkR: dict['eyeBlinkRight'],
              smileL: dict['mouthSmileLeft'],
              smileR: dict['mouthSmileRight'],
            };
            if (entry.smileL !== undefined) mesh.morphTargetInfluences[entry.smileL] = rig.baseSmile;
            if (entry.smileR !== undefined) mesh.morphTargetInfluences[entry.smileR] = rig.baseSmile;
            rig.morphMeshes.push(entry);
          }

          if (mName.startsWith('Wolf3D_Hair')) {
            mesh.visible = mName === activeHairMesh;
            if (!mesh.visible) return;
          }

          const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          if (origMat) {
            const mat = origMat.clone() as THREE.MeshStandardMaterial;
            if (mName === 'EyeLeft' || mName === 'EyeRight') {
              mat.color.copy(eyeTint);
              mat.roughness = 0.16;
              mat.metalness = 0.0;
            } else if (mName === 'Wolf3D_Head' || mName === 'Wolf3D_Body') {
              mat.color.copy(skinTint);
              mat.roughness = 0.58;
              mat.metalness = 0.0;
            } else if (mName === 'Wolf3D_Teeth') {
              mat.roughness = 0.35;
              mat.metalness = 0.0;
            } else if (mName.startsWith('Wolf3D_Hair')) {
              mat.color.set(config.hairColor || '#2c221e');
              mat.roughness = 0.64;
              mat.metalness = 0.04;
            } else if (mName === 'Wolf3D_Outfit_Top') {
              mat.roughness = 0.78;
              mat.metalness = 0.02;
              applyTopPattern(mat, config.topStyle, topColor, accentColor);
            } else if (mName === 'Wolf3D_Outfit_Bottom') {
              mat.color.set(trouserColor);
              mat.roughness = 0.82;
              mat.metalness = 0.02;
            } else if (mName === 'Wolf3D_Outfit_Footwear') {
              mat.color.set(shoeColor);
              mat.roughness = 0.56;
              mat.metalness = 0.05;
            }
            mesh.material = mat;
          }
        }
      });

      // Subtle, natural head shape & trouser fit proportions (never uncanny!)
      const headBone = rig.bones['Head'];
      if (headBone) {
        const shapeScales: Record<string, [number, number, number]> = {
          natural: [1, 1, 1],
          round: [1.035, 0.98, 1.02],
          angular: [1.02, 0.99, 1.01],
          heart: [1.015, 0.995, 1.0],
          long: [0.975, 1.025, 0.99],
        };
        const hs = shapeScales[config.faceShape ?? 'natural'] ?? [1, 1, 1];
        headBone.scale.set(hs[0], hs[1], hs[2]);
        headBone.add(rig.headAccessoryGroup);
      }

      if (config.trouserFit && config.trouserFit !== 'straight') {
        const legW = config.trouserFit === 'wide' ? 1.07 : 0.95;
        rig.bones['LeftLeg']?.scale.set(legW, 1, legW);
        rig.bones['RightLeg']?.scale.set(legW, 1, legW);
      }

      const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
      if (spineBone) spineBone.add(rig.accessoryGroup);

      attachBoneAccessories(rig, config);
      if (visitor) {
        cloned.traverse((n) => {
          n.castShadow = false;
        });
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

      if (rig.actions.idle) {
        rig.actions.idle.play();
        rig.activeActionName = 'idle';
      }

      if (visitor) mixer.setTime((root.id % 17) * 0.23);
      root.add(cloned);
      rig.ready = true;
    })
    .catch((err) => {
      rig.failed = true;
      console.error('[AvatarBuilder] failed to load traveler GLB:', err);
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

/**
 * Anatomically accurate subtle standing-jump knee bend (ONLY used as gentle air polish when stationary):
 * On our RPM humanoid skeleton:
 * - `+X` on `UpLeg` flexes the hip FORWARD
 * - `-X` on `Leg` flexes the knee BACKWARD (never `+X` forward hyperextension!)
 */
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
  rig.bones.Spine?.rotateX(0.24 * blend);
  rig.bones.LeftArm?.rotateX(-0.74 * blend);
  rig.bones.RightArm?.rotateX(-0.74 * blend);
  rig.bones.LeftForeArm?.rotateX(-0.28 * blend);
  rig.bones.RightForeArm?.rotateX(-0.28 * blend);
  rig.bones.LeftUpLeg?.rotateX((0.92 + 0.36 * lSin) * blend);
  rig.bones.RightUpLeg?.rotateX((0.92 + 0.36 * rSin) * blend);
  rig.bones.LeftLeg?.rotateX((-0.96 - 0.34 * lSin) * blend);
  rig.bones.RightLeg?.rotateX((-0.96 - 0.34 * rSin) * blend);
}

function holdCamera(rig: TravelerRig, blend: number) {
  for (const side of ['Left', 'Right']) {
    rig.bones[side + 'Arm']?.rotateX(-0.88 * blend);
    rig.bones[side + 'ForeArm']?.rotateX(-0.44 * blend);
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
  // Ground contact shadow fades and shrinks smoothly while jumping
  rig.contactShadow.position.y = 0.014 - heightAboveGround / rig.root.scale.y;
  const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = Math.max(0.12, 0.62 - heightAboveGround * 0.44);
  const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.25);
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  if (!rig.ready || !rig.mixer || !rig.modelRoot) return;

  const isAirborne = !ridingBicycle && heightAboveGround > 0.025;

  // Choose motion-captured animation clip (including dedicated real mocap `jump` clip when airborne!)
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
      // Match the ~0.62s mocap jump arc smoothly to the physics jump parabola (~0.72s)
      activeAct.timeScale = 0.86;
    } else {
      activeAct.timeScale = 1.0;
    }
  }

  // Undo previous procedural bone offsets before mixer evaluation
  if (rig.bikeBlend) cyclingPose(rig, -rig.bikeBlend, rig.pedalPhase ?? 0);
  if (rig.photoBlend) holdCamera(rig, -rig.photoBlend);
  if (rig.jumpBlend) applyStandingAirPosture(rig, -rig.jumpBlend);
  if (rig.sitBlend > 0.01) seatedPose(rig, -rig.sitBlend, -(rig.seatedHead ?? 0));

  rig.mixer.update(dt);

  // Only add subtle backward-knee flexion if jumping without a mocap `jump` clip
  rig.jumpBlend =
    !ridingBicycle && !rig.actions.jump
      ? THREE.MathUtils.smoothstep(heightAboveGround, 0, 0.75)
      : 0;
  if (rig.jumpBlend) applyStandingAirPosture(rig, rig.jumpBlend);

  // Live facial animation: natural periodic blink + cheerful smile boost on wave/photo
  if (rig.morphMeshes.length > 0) {
    const blinkCycle = (elapsed + rig.blinkSeed) % 4.3;
    const blinkWeight =
      blinkCycle < 0.15 ? Math.sin((blinkCycle / 0.15) * Math.PI) : 0;
    const smileWeight =
      pose === 'wave' || pose === 'photo' ? Math.min(0.45, rig.baseSmile + 0.14) : rig.baseSmile;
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
