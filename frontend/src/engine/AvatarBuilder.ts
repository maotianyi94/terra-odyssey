import { prepareLongHair } from './SurfaceDetail';
import { addShortHair } from './ShortHair';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { applyPortrait, loadPortraits } from './Portrait';
import { dress, styleHead } from './TravelerStyle';
import { AvatarConfig, HumanBodyModel, TravelerPose } from '../types';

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
  g.addColorStop(0, 'rgba(5, 10, 20, 0.58)');
  g.addColorStop(0.45, 'rgba(5, 10, 20, 0.28)');
  g.addColorStop(1, 'rgba(5, 10, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedContactShadowTex = new THREE.CanvasTexture(c);
  return cachedContactShadowTex;
}

export function loadHumanAsset(modelType: HumanBodyModel, visitor = false): Promise<LoadedHumanAsset> {
  const cache = visitor ? visitorCache : assetCache;
  if (cache[modelType]) return cache[modelType]!;

  const promise = (async (): Promise<LoadedHumanAsset> => {
    const glbUrl =
      modelType === 'male' ? './models/human_male.glb' : './models/human_female.glb';

    const loader = gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = visitor
      ? await loader.loadAsync('./models/visitor_' + modelType + '.mo.glb')
      : await loader.loadAsync(glbUrl.replace('.glb', '.mo.glb')).catch(() => loader.loadAsync(glbUrl));
    const clips: Record<string, THREE.AnimationClip> = {};
    for (const clip of gltf.animations) {
      clips[clip.name] = clip;
    }

    return {
      scene: gltf.scene,
      clips,
      naturalWalkSpeed: modelType === 'male' ? 1.55 : 1.66,
      naturalRunSpeed: modelType === 'male' ? 2.29 : 2.41,
    };
  })();

  if (visitor) return (cache[modelType] = promise.catch(() => loadHumanAsset(modelType)));
  cache[modelType] = promise;
  promise.catch(() => { delete cache[modelType]; });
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
    // Live emerald online status dot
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
  sprite.position.set(0, 1.91, 0);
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

  // Speech bubble pointer tail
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
  sprite.position.set(0, rig.labelSprite ? 2.18 : 2.04, 0);
  rig.root.add(sprite);
  rig.chatSprite = sprite;
  rig.chatText = clean;
}

function attachBoneAccessories(rig: TravelerRig, config: AvatarConfig): void {
  rig.headAccessoryGroup.clear();
  rig.accessoryGroup.clear();

  const hatMat = new THREE.MeshStandardMaterial({ color: config.hatColor, roughness: 0.87 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: 0.42,
    metalness: 0.15,
  });

  const headBone = rig.bones['Head'];
  if (headBone) {
    const ws = new THREE.Vector3();
    headBone.getWorldScale(ws);
    const invScale = ws.x > 0.0001 ? 1 / ws.x : 1;
    rig.headAccessoryGroup.scale.setScalar(invScale);

    rig.headAccessoryGroup.position.set(0,0.017,rig.bodyModel === 'male' ? 0.052 : 0);
    if (config.hairStyle === 'beret') {
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 16), hatMat);
      beret.scale.set(1.08, 0.41, 1.1);
      beret.position.set(0.015, 0.145, -0.01);
      beret.rotation.z = -0.16;
      beret.castShadow = true;
      rig.headAccessoryGroup.add(beret);
    } else if (config.hairStyle === 'explorerHat') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.012, 28), hatMat);
      brim.position.set(0, 0.135, -0.01);
      brim.castShadow = true;
      rig.headAccessoryGroup.add(brim);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.088, 24), hatMat);
      crown.position.set(0, 0.178, -0.01);
      crown.castShadow = true;
      rig.headAccessoryGroup.add(crown);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.123, 0.018, 24), accentMat);
      band.position.set(0, 0.145, -0.01);
      rig.headAccessoryGroup.add(band);
    }
  }

  const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
  if (spineBone) {
    const ws = new THREE.Vector3();
    spineBone.getWorldScale(ws);
    const invScale = ws.x > 0.0001 ? 1 / ws.x : 1;
    rig.accessoryGroup.scale.setScalar(invScale);

    if (config.accessory === 'backpack') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.32, 0.13),
        new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.68 })
      );
      pack.position.set(0, 0.02, -0.16);
      pack.castShadow = true;
      rig.accessoryGroup.add(pack);
    } else if (config.accessory === 'scarf') {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 12, 24), accentMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.15, 0.01);
      rig.accessoryGroup.add(scarf);
    } else if (config.accessory === 'camera') {
      const camBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.065, 0.045),
        new THREE.MeshStandardMaterial({ color: '#181c22', roughness: 0.35, metalness: 0.55 })
      );
      camBody.position.set(0, -0.04, 0.155);
      rig.accessoryGroup.add(camBody);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.038, 18),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.2, metalness: 0.85 })
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, -0.04, 0.185);
      rig.accessoryGroup.add(lens);
    }
  }
}

export function buildTravelerRig(config: AvatarConfig, showLabel = false, visitor = false): TravelerRig {
  const root = new THREE.Group();
  const bodyModel: HumanBodyModel = config.bodyModel === 'male' ? 'male' : 'female';

  // Ground Ambient-Occlusion Contact Shadow right under the human's sneakers (eliminates any visual float!)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.82),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.014;
  root.add(contactShadow);

  const rig: TravelerRig = {
    root,
    modelRoot: null,
    contactShadow,
    bodyModel,
    naturalWalkSpeed: bodyModel === 'male' ? 1.55 : 1.66,
    naturalRunSpeed: bodyModel === 'male' ? 2.29 : 2.41,
    mixer: null,
    actions: {},
    activeActionName: 'idle',
    bones: {},
    accessoryGroup: new THREE.Group(),
    headAccessoryGroup: new THREE.Group(),
    sitBlend: 0,
    jumpBlend: 0,
    ready: false,
  };

  if (showLabel && config.nickname) {
    rig.labelSprite = createNameSprite(config.nickname);
    root.add(rig.labelSprite);
  }

  Promise.all([loadHumanAsset(bodyModel, visitor), loadPortraits(config)])
    .then(([asset]) => {
      if (rig.disposed) return;
      rig.naturalWalkSpeed = asset.naturalWalkSpeed;
      rig.naturalRunSpeed = asset.naturalRunSpeed;

      const cloned = SkeletonUtils.clone(asset.scene) as THREE.Group;
      rig.modelRoot = cloned;

      cloned.updateMatrixWorld(true);
      const skin = new THREE.Color(config.skinColor ?? '#f3cfb6');
      // The default swatch corresponds to the skin already present in the base texture.
      const base = new THREE.Color('#f3cfb6');
      skin.setRGB(skin.r/base.r,skin.g/base.g,skin.b/base.b);
      cloned.traverse((child) => {
        if (child.name) {
          const clean = child.name.replace(/^mixamorig:?/, '');
          if (!rig.bones[clean]) rig.bones[clean] = child;
        }
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = !visitor;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;

          const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          if (origMat) {
            const mat = origMat.clone() as THREE.MeshStandardMaterial;
            const name = mat.name.toLowerCase();
            if (bodyModel === 'female' && /eyeao|eyelash/.test(name)) mesh.visible = false;
            if (name.includes('hair_1')) mesh.castShadow = false;
            // These rigs only animate with closed lips. Recessed teeth would otherwise
            // poke through the lip or nose as the facial profile changes.
            if (/eyelashes|teeth|tongue/.test(name)) mesh.visible = false;
            const bind = mesh.matrixWorld.clone();
            if (/^eyes$|eyeball/.test(name)) {
              mat.metalness = 0;
              mat.roughness = 0.32;
              if (name.includes('eyeball') && mat.map) {
                // The opaque material needs a projected iris, including on the animated model.
                mesh.geometry.computeBoundingBox();
                const center = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3());
                mat.onBeforeCompile = shader => {
                  shader.uniforms.eyeCenter = { value: center };
                  shader.uniforms.eyeScale = { value: new THREE.Vector3().setFromMatrixScale(bind) };
                  shader.vertexShader = 'uniform vec3 eyeCenter, eyeScale;\n' + shader.vertexShader.replace(
                    '#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2(0.5,0.605)+(position.xy-eyeCenter.xy)*eyeScale.xy*vec2(16.0,-16.0);'
                  );
                };
              }
            } else if (/skin|head|body/.test(name)) {
              mat.color.copy(skin);
              mat.metalness = 0;
              mat.roughness = 0.78;
              if (name.includes('head')) styleHead(mat, bodyModel === 'female', false, config, bind);
            } else if (name.includes('hair')) {
              if (!visitor) prepareLongHair(mesh.geometry);
              styleHead(mat, true, true, config, bind);
            } else if (/outfit_|avaturn_look|shoes/.test(name)) {
              dress(mat, config, bind);
            }
            if (/head|^eyes$|eyeball/.test(name)) {
              applyPortrait(mat, bodyModel === 'female', !name.includes('head'), config, bind, skin);
            }
            mesh.material = mat;
          }
        }
      });

      const headBone = rig.bones['Head'];
      if (headBone) {
        headBone.add(rig.headAccessoryGroup);
        if (!visitor && bodyModel === 'male') addShortHair(headBone,config);
      }
      const spineBone = rig.bones['Spine2'] || rig.bones['Spine1'];
      if (spineBone) spineBone.add(rig.accessoryGroup);

      attachBoneAccessories(rig, config);
      if (visitor) cloned.traverse((n) => { n.castShadow = false; });

      const mixer = new THREE.AnimationMixer(cloned);
      rig.mixer = mixer;

      for (const [k, clip] of Object.entries(asset.clips)) {
        const action = mixer.clipAction(clip);
        rig.actions[k] = action;
      }

      if (rig.actions.idle) {
        rig.actions.idle.play();
        rig.activeActionName = 'idle';
      }

      if (visitor) mixer.setTime((root.id % 17) * 0.14);
      root.add(cloned);
      rig.ready = true;
    })
    .catch((err) => {
      rig.failed = true;
      console.error('[AvatarBuilder] failed to load photogrammetry human GLB:', err);
    });

  return rig;
}

// Geometry and texture maps on the loaded GLBs are shared with other rigs.
export function disposeTravelerRig(rig: TravelerRig) {
  if (rig.disposed) return;
  rig.disposed = true;
  rig.root.removeFromParent();
  rig.mixer?.stopAllAction();
  setRigChatBubble(rig, null);
  rig.labelSprite?.material.map?.dispose();
  rig.labelSprite?.material.dispose();
  const skeletons = new Set<THREE.Skeleton>();
  rig.root.traverse(n => {
    if (n instanceof THREE.SkinnedMesh) skeletons.add(n.skeleton);
    if (!(n instanceof THREE.Mesh)) return;
    if (n === rig.contactShadow || n.parent === rig.accessoryGroup || n.parent === rig.headAccessoryGroup)
      n.geometry.dispose();
    for (const mat of Array.isArray(n.material) ? n.material : [n.material]) mat.dispose();
  });
  for (const skeleton of skeletons) skeleton.dispose();
}

function fadeToAction(rig: TravelerRig, nextName: string, duration = 0.18): void {
  if (!rig.mixer || rig.activeActionName === nextName) return;
  const nextAction = rig.actions[nextName] || rig.actions.idle;
  if (!nextAction) return;

  const prevAction = rig.actions[rig.activeActionName];
  nextAction.enabled = true;
  nextAction.paused = false;
  nextAction.setEffectiveWeight(1);

  if (prevAction && prevAction !== nextAction) {
    nextAction.time = 0;
    nextAction.fadeIn(duration).play();
    prevAction.fadeOut(duration);
  } else {
    nextAction.reset().fadeIn(duration).play();
  }
  rig.activeActionName = nextName;
}

function tuckLegs(rig: TravelerRig, amount: number): void {
  rig.bones.LeftUpLeg?.rotateX(-0.62 * amount);
  rig.bones.RightUpLeg?.rotateX(-0.31 * amount);
  rig.bones.LeftLeg?.rotateX(0.9 * amount);
  rig.bones.RightLeg?.rotateX(0.75 * amount);
}

function seatedPose(rig:TravelerRig, b:number, head:number){
  rig.bones.LeftUpLeg?.rotateX(1.45*b);
  rig.bones.RightUpLeg?.rotateX(1.45*b);
  rig.bones.LeftLeg?.rotateX(-1.44*b);
  rig.bones.RightLeg?.rotateX(-1.44*b);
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

export function animateTravelerRig(
  rig: TravelerRig,
  pose: TravelerPose,
  moveSpeed: number,
  dt: number,
  elapsed: number,
  heightAboveGround = 0,
  ridingBicycle = false
): void {
  // Fade ground contact shadow smoothly if jumping off ground
  rig.contactShadow.position.y = 0.014 - heightAboveGround / rig.root.scale.y;
  const shadowMat = rig.contactShadow.material as THREE.MeshBasicMaterial;
  shadowMat.opacity = Math.max(0.12, 0.65 - heightAboveGround * 0.45);
  const shadowScale = Math.max(0.55, 1 - heightAboveGround * 0.25);
  rig.contactShadow.scale.set(shadowScale, shadowScale, 1);

  if (!rig.ready || !rig.mixer || !rig.modelRoot) return;

  let desiredClip = 'idle';
  if (!ridingBicycle) {
    if (pose === 'wave' && rig.actions.agree) {
      desiredClip = 'agree';
    } else if (pose !== 'sit' && moveSpeed > 0.12) {
      desiredClip = pose === 'run' || moveSpeed > 3.1 ? 'run' : 'walk';
    }
  }

  fadeToAction(rig, desiredClip, 0.16);

  // Crisp, responsive stride-to-ground-velocity synchronization (supports brisk walk, jog & 2.4x sprint!)
  const activeAct = rig.actions[rig.activeActionName];
  if (activeAct) {
    if (rig.activeActionName === 'walk') {
      activeAct.timeScale = THREE.MathUtils.clamp(moveSpeed / rig.naturalWalkSpeed, 0.55, 1.85);
    } else if (rig.activeActionName === 'run') {
      activeAct.timeScale = THREE.MathUtils.clamp(
        moveSpeed / (rig.naturalRunSpeed * 1.32),
        0.92,
        2.65
      );
    } else {
      activeAct.timeScale = 1.0;
    }
  }

  // Undo the last offset even if the mixer skips an unchanged animation track.
  if (rig.bikeBlend) cyclingPose(rig, -rig.bikeBlend, rig.pedalPhase ?? 0);
  if (rig.photoBlend) holdCamera(rig, -rig.photoBlend);
  if (rig.jumpBlend) tuckLegs(rig, -rig.jumpBlend);
  if (rig.sitBlend > 0.01) seatedPose(rig, -rig.sitBlend, -(rig.seatedHead ?? 0));
  rig.mixer.update(dt);
  rig.jumpBlend = ridingBicycle
    ? 0
    : THREE.MathUtils.smoothstep(heightAboveGround, 0, 0.8) * (moveSpeed > 0.12 ? 0.45 : 1);
  if (rig.jumpBlend) tuckLegs(rig, rig.jumpBlend);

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

function holdCamera(rig:TravelerRig,blend:number){
  for (const side of ['Left','Right']) {
    rig.bones[side+'Arm']?.rotateX(-.89*blend);
    rig.bones[side+'ForeArm']?.rotateX(-.45*blend);
  }
}
