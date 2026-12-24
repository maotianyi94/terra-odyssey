import * as T from 'three';
import type { AvatarConfig, TravelerPose } from '../types';
import { animateTravelerRig, buildTravelerRig, disposeTravelerRig, type TravelerRig } from './AvatarBuilder';

const point = new T.Vector3(),
  inverse = new T.Matrix4();
const origin = new T.Vector3(),
  elbow = new T.Vector3(),
  end = new T.Vector3();
const axis = new T.Vector3(),
  pole = new T.Vector3(),
  target = new T.Vector3();
const from = new T.Vector3(),
  to = new T.Vector3();
const turn = new T.Quaternion(),
  parentQ = new T.Quaternion(),
  local = new T.Quaternion();

const worldScale = new T.Vector3(), worldOffset = new T.Vector3();
function rotateWorld(bone: T.Object3D, delta: T.Quaternion, weight: number, refresh = true) {
  // Stance.apply has just updated the rig. Read the parent without walking
  // all the way up to the scene again for each IK joint.
  bone.parent!.matrixWorld.decompose(worldOffset, parentQ, worldScale);
  local.copy(parentQ).invert().multiply(delta).multiply(parentQ).multiply(bone.quaternion);
  bone.quaternion.slerp(local, weight);
  if (refresh) bone.updateWorldMatrix(false, true);
}

// Two-link reach, using the actual limb lengths. Keep the bend plane away
// from the chest and never scale joints, even close to full extension.
function reach(
  a: T.Object3D,
  b: T.Object3D,
  c: T.Object3D,
  goal: T.Vector3,
  bend: T.Vector3,
  weight: number,
) {
  origin.setFromMatrixPosition(a.matrixWorld);
  elbow.setFromMatrixPosition(b.matrixWorld);
  end.setFromMatrixPosition(c.matrixWorld);
  const u = origin.distanceTo(elbow),
    v = end.distanceTo(elbow);
  axis.subVectors(goal, origin);
  const d = T.MathUtils.clamp(axis.length(), Math.abs(u - v) + 0.001, (u + v) * 0.999);
  axis.normalize();
  const h = (u * u - v * v + d * d) / (2 * d);
  bend.addScaledVector(axis, -bend.dot(axis)).normalize();
  to.copy(axis)
    .multiplyScalar(h)
    .addScaledVector(bend, Math.sqrt(Math.max(0, u * u - h * h)))
    .normalize();
  from.subVectors(elbow, origin).normalize();
  rotateWorld(a, turn.setFromUnitVectors(from, to), weight);
  elbow.setFromMatrixPosition(b.matrixWorld);
  from.setFromMatrixPosition(c.matrixWorld).sub(elbow).normalize();
  to.subVectors(goal, elbow).normalize();
  rotateWorld(b, turn.setFromUnitVectors(from, to), weight);
}

// Contact patches follow the actual skinned sole. Reduce each outsole to its
// lowest vertex per cell once, instead of evaluating the entire mesh per tick.
const soleIndices = new WeakMap<T.BufferGeometry, number[]>();
class Stance {
  shoe?: T.SkinnedMesh;
  samples: number[] = [];
  saved: [T.Object3D, T.Quaternion][] = [];
  lifted = false;
  left = new T.Vector3();
  right = new T.Vector3();
  feet: [T.Object3D, T.Quaternion][] = [];
  phone?: T.Mesh;
  constructor(readonly rig: TravelerRig) {
    rig.modelRoot!.traverse((o) => {
      if (
        !(o instanceof T.SkinnedMesh) ||
        !o.visible ||
        !/^(Sport_sneakers|Protagonist_PBR)$/i.test(o.material.name)
      )
        return;
      const cached = soleIndices.get(o.geometry);
      if (cached) this.samples = cached;
      else {
        const pos = o.geometry.attributes.position,
          bins = new Map<number, number>();
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) > 0.065) continue;
          const key = 64 * Math.floor(pos.getX(i) * 20) + Math.floor(pos.getZ(i) * 24);
          const j = bins.get(key);
          if (j === undefined || pos.getY(i) < pos.getY(j)) bins.set(key, i);
        }
        if (bins.size) {

          // Toe and heel extrema matter when the shoe rolls over at push-off.
          for (const sign of [-1, 1])
            for (const tilt of [-1.2, -0.65, -0.35, 0.35, 0.65, 1.2]) {
              let low = Infinity,
                index = -1;
              for (let i = 0; i < pos.count; i++) {
                if (pos.getX(i) * sign <= 0 || pos.getY(i) > 0.09) continue;
                const h = pos.getY(i) + tilt * pos.getZ(i);
                if (h < low) {
                  low = h;
                  index = i;
                }
              }
              if (index >= 0) bins.set(100000 + index, index);
            }
          this.samples = Array.from(new Set(bins.values()));
          soleIndices.set(o.geometry, this.samples);
        }
      }
      if (this.samples.length) {
        this.shoe = o;
        for (const name of ['LeftFoot', 'RightFoot']) {
          const foot = rig.bones[name];
          const index = o.skeleton.bones.indexOf(foot as T.Bone);
          if (index >= 0) {
            const q = new T.Quaternion();
            o.skeleton.boneInverses[index].clone().invert().decompose(point, q, axis);
            this.feet.push([foot, q]);
          }
        }
      }
    });
    const mat = rig.contactShadow.material as T.MeshBasicMaterial;
    mat.customProgramCacheKey = () => 'gallery-contact-1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.soleL = { value: this.left };
      shader.uniforms.soleR = { value: this.right };
      shader.fragmentShader =
        'uniform vec3 soleL,soleR;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec2 p=(vMapUv-.5)*vec2(1.08,1.38);
        vec2 l=(p-soleL.xy)*vec2(10.,6.);
        vec2 r=(p-soleR.xy)*vec2(10.,6.);
        float contact=max(exp(-dot(l,l))*soleL.z,exp(-dot(r,r))*soleR.z);
        diffuseColor=vec4(.018,.011,.012,.72*contact+.29*exp(-dot(p,p)*13.));
      `,
        );
    };
    mat.needsUpdate = true;
    for (const name of [
      'Head',
      'Spine2',
      'LeftArm',
      'LeftForeArm',
      'RightArm',
      'RightForeArm',
      'LeftUpLeg',
      'LeftLeg',
      'RightUpLeg',
      'RightLeg',
      'LeftFoot',
      'RightFoot',
    ]) {
      const b = rig.bones[name];
      if (b) this.saved.push([b, b.quaternion.clone()]);
    }
  }
  restore() {
    if (this.lifted) for (const [b, q] of this.saved) b.quaternion.copy(q);
    this.lifted = false;
  }
  apply(t: number, weight: number, reading: number, greeting: number, detail: boolean) {
    const { rig, shoe } = this;
    const { root, bones, modelRoot: model, contactShadow: shadow } = rig;
    const dx = Math.abs(root.position.x - 139),
      dz = Math.abs(root.position.z - 73);
    const radius = Math.max(dx, dz);
    const surface = Math.abs(root.position.y) < 0.05 && radius < 4.34 ? (radius < 3.84 ? 0.007 : 0.0105) : 0;
    shadow.position.y = (surface + 0.002) / root.scale.y;
    if (this.phone) this.phone.visible = false;
    if (!model || !shoe) return;
    if (rig.sitBlend > 0.01) {
      this.left.z = this.right.z = 0;
      return;
    }
    for (const [b, q] of this.saved) q.copy(b.quaternion);
    this.lifted = true;
    root.updateMatrixWorld(true);
    const yaw = root.rotation.y;
    const phase = t + rig.blinkSeed * 5;
    if (weight > 0.01 && detail) {
      const look = 0.15 * Math.sin(phase * 0.83) + 0.08 * Math.sin(phase * 0.39);
      const roll = 0.043 * Math.sin(phase * 1.31);
      if (bones.Spine2)
        rotateWorld(
          bones.Spine2,
          turn.setFromEuler(euler.set(0.018 * Math.sin(phase * 1.7), look * 0.27, roll)),
          weight,
          greeting > 0.005 || reading > 0.005,
        );
      if (greeting > 0.005 && bones.RightArm && bones.RightForeArm && bones.RightHand) {
        target
          .set(-0.32 + 0.042 * Math.sin(t * 7), rig.isCC4 ? 1.49 : 1.4, 0.34)
          .applyMatrix4(root.matrixWorld);
        pole.set(-0.43, -1, 0.06).applyQuaternion(root.quaternion);
        reach(bones.RightArm, bones.RightForeArm, bones.RightHand, target, pole, greeting);
      }
      if (bones.Head) {
        const pitch =
          -0.108 + 0.067 * Math.sin(phase * 0.93) + reading * 0.38 + greeting * 0.105 * Math.sin(t * 5);
        turn.setFromAxisAngle(axis.set(Math.cos(yaw), 0, -Math.sin(yaw)), pitch);
        turn.premultiply(local.setFromAxisAngle(axis.set(0, 1, 0), look));
        rotateWorld(bones.Head, turn, weight, false);
      }
    }
    if (weight > 0.001) {
      // Retarget the two standing poses at equal ankle height. Keep weight
      // transfer in the pelvis, not in the heel angle of the source clip.
      let ankleY = -Infinity;
      const width = 0.111 + 0.017 * Math.sin(rig.blinkSeed);
      const depth = 0.041 * Math.cos(rig.blinkSeed * 3.7);
      if (detail)
        for (const [foot] of this.feet) {
          const sign = foot === bones.LeftFoot ? 1 : -1;
          const id = sign === 1 ? 'Left' : 'Right';
          const thigh = bones[id + 'UpLeg'],
            shin = bones[id + 'Leg'];
          if (!thigh || !shin) continue;
          origin.setFromMatrixPosition(thigh.matrixWorld);
          elbow.setFromMatrixPosition(shin.matrixWorld);
          end.setFromMatrixPosition(foot.matrixWorld);
          target.set(sign * width, 0, sign * depth).applyMatrix4(root.matrixWorld);
          const length = origin.distanceTo(elbow) + elbow.distanceTo(end) - 0.004 * root.scale.y;
          const run = (origin.x - target.x) ** 2 + (origin.z - target.z) ** 2;
          ankleY = Math.max(ankleY, origin.y - Math.sqrt(Math.max(0, length * length - run)));
        }
      for (const [foot, flat] of this.feet) {
        const sign = foot === bones.LeftFoot ? 1 : -1;
        const id = sign === 1 ? 'Left' : 'Right';
        const thigh = bones[id + 'UpLeg'],
          shin = bones[id + 'Leg'];
        if (detail && thigh && shin) {
          target.set(sign * width, 0, sign * depth).applyMatrix4(root.matrixWorld);
          target.y = ankleY;
          pole.set(sign * 0.14, 0, 1).applyQuaternion(root.quaternion);
          reach(thigh, shin, foot, target, pole, weight);
        }
        foot.parent!.matrixWorld.decompose(worldOffset, parentQ, worldScale);
        local.copy(parentQ).invert().multiply(root.quaternion).multiply(flat);
        foot.quaternion.slerp(local, weight);
        foot.updateWorldMatrix(false, true);
      }
    }
    if (reading > 0.005 && bones.LeftHand && bones.RightHand) {
      const h = rig.isCC4 ? 1.7 : 1.59;
      for (const sign of [-1, 1]) {
        const id = sign === 1 ? 'Left' : 'Right';
        const a = bones[id + 'Arm'],
          b = bones[id + 'ForeArm'],
          c = bones[id + 'Hand'];
        if (!a || !b || !c) continue;
        target
          .set(sign * 0.086, h - 0.22 + 0.038 * Math.sin(phase * 0.85), 0.36)
          .applyMatrix4(root.matrixWorld);
        pole.set(sign * 0.42, -1, 0.04).applyQuaternion(root.quaternion);
        reach(a, b, c, target, pole, reading);
      }
    }
    if (reading > 0.55 && !this.phone && bones.LeftHand && bones.RightHand) {
      const phone = new T.Mesh(
        new T.BoxGeometry(0.15, 0.078, 0.011),
        new T.MeshStandardMaterial({ color: 0x29282b, roughness: 0.28, metalness: 0.52 }),
      );
      phone.name = 'Gallery phone';
      phone.userData.__clonedGeo = true;
      this.phone = phone;
      root.add(phone);
    }
    if (this.phone) {
      this.phone.visible = reading > 0.55;
      if (this.phone.visible) {
        this.phone.position
          .setFromMatrixPosition(bones.LeftHand.matrixWorld)
          .lerp(point.setFromMatrixPosition(bones.RightHand.matrixWorld), 0.5)
          .applyMatrix4(inverse.copy(root.matrixWorld).invert());
        this.phone.position.z += 0.046;
        this.phone.position.y += 0.033;
        this.phone.rotation.x = -0.21;
      }
    }
    inverse.copy(root.matrixWorld).invert().multiply(shoe.matrixWorld);
    let lowL = Infinity,
      lowR = Infinity;
    for (const i of this.samples) {
      shoe.getVertexPosition(i, point).applyMatrix4(inverse);
      if (shoe.geometry.attributes.position.getX(i) > 0) lowL = Math.min(lowL, point.y);
      else lowR = Math.min(lowR, point.y);
    }
    const low = Math.min(lowL, lowR);
    if (!Number.isFinite(low) || Math.abs(low) > 0.4) return;
    const correction = (surface + 0.002) / root.scale.y - low;
    model.position.y += correction;
    if (this.phone?.visible) this.phone.position.y += correction;
    inverse.copy(root.matrixWorld).invert();
    for (const [foot] of this.feet) {
      const left = foot === bones.LeftFoot;
      const toe = left ? bones.LeftToeBase : bones.RightToeBase;
      const centre = left ? this.left : this.right;
      centre.setFromMatrixPosition(foot.matrixWorld);
      if (toe) centre.lerp(point.setFromMatrixPosition(toe.matrixWorld), 0.5);
      centre.applyMatrix4(inverse);
      centre.set(centre.x, -centre.z, 1 - T.MathUtils.smoothstep((left ? lowL : lowR) - low, 0.008, 0.115));
    }
    shadow.scale.set(1.08 / 0.82, 1.38 / 0.82, 1);
    (shadow.material as T.MeshBasicMaterial).opacity = 0.85;
  }
}
const euler = new T.Euler();

// Keep a single visible root. A high tier can finish decoding after the
// camera has moved or the pool has been cleared. Swap only on a live frame.
export class GalleryVisitor {
  private near?: TravelerRig;
  private active: TravelerRig;
  private stance?: Stance;
  private readonly poses = new WeakMap<TravelerRig, Stance>();
  private warm = 0;
  private hold = 0;
  private read = 0;
  private wave = 0;
  private failed = false;
  constructor(
    readonly base: TravelerRig,
    private config: AvatarConfig,
  ) {
    this.active = base;
  }
  update(want: boolean, dt: number) {
    if (this.base.ready) this.warm += dt;
    if (want && this.warm > 0.9 && !this.near && !this.failed) {
      this.near = buildTravelerRig(this.config, false, true, 'near');
      this.near.root.scale.copy(this.base.root.scale);
      this.near.blinkSeed = this.base.blinkSeed;
    }
    if (this.near?.failed) {
      disposeTravelerRig(this.near);
      this.near = undefined;
      this.failed = true;
    }
    const next = want && this.near?.ready ? this.near : this.base;
    const prev = this.active;
    if (prev !== next) {
      this.stance?.restore();
      this.stance = undefined;
      next.root.position.copy(prev.root.position);
      next.root.rotation.copy(prev.root.rotation);
      next.root.visible = prev.root.visible;
      next.sitBlend = prev.sitBlend;
      next.photoBlend = prev.photoBlend;
      const name = prev.activeActionName;
      if (next.actions[name]) {
        next.mixer!.stopAllAction();
        next.activeActionName = name;
        const act = next.actions[name].reset().setEffectiveWeight(1).play();
        act.time = prev.actions[name].time;
        next.mixer!.update(0);
      }
      if (prev.chatSprite) {
        next.chatSprite = prev.chatSprite;
        next.chatText = prev.chatText;
        next.root.add(prev.chatSprite);
        prev.chatSprite = undefined;
        prev.chatText = undefined;
      }
      prev.root.parent?.add(next.root);
      prev.root.removeFromParent();
      this.active = next;
    }
    if (!want && this.near) {
      disposeTravelerRig(this.near);
      this.near = undefined;
    }
    return next;
  }
  animate(pose: TravelerPose, speed: number, dt: number, t: number, d2: number) {
    const rig = this.active;
    this.stance?.restore();
    const stop = speed < 0.12 && pose !== 'sit';
    this.hold = T.MathUtils.damp(this.hold, stop ? 1 : 0, 6, dt);
    this.read = T.MathUtils.damp(this.read, pose === 'photo' ? 1 : 0, 6, dt);
    this.wave = T.MathUtils.damp(this.wave, pose === 'wave' ? 1 : 0, 6, dt);
    // The full-body agreement clip shifts the actor backwards. Layer the
    // greeting over the planted idle instead, even when conversation changes.
    animateTravelerRig(
      rig,
      pose === 'photo' || pose === 'wave' ? 'idle' : pose,
      speed / rig.root.scale.y,
      dt,
      t,
      0,
    );
    if (!rig.ready) return;
    if (!this.stance) {
      this.stance = this.poses.get(rig) ?? new Stance(rig);
      this.poses.set(rig, this.stance);
    }
    this.stance.apply(t, this.hold, this.read, this.wave, d2 < 49 || this.wave > 0.005 || this.read > 0.005);
  }
  clear() {
    if (this.near) disposeTravelerRig(this.near);
    disposeTravelerRig(this.base);
  }
}
