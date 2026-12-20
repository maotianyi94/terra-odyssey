import * as T from 'three';
import type { CloseKind, cabinBatch } from './VehicleDetail';
import { fleet, Kind, vehicle } from './VehicleAssets';

// One shader across the fleet. Spokes rotate from odometry, including stops.
export function coachMaterial(night: { value: number }) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
  material.onBeforeCompile = (s) => {
    s.uniforms.dusk = night;
    s.vertexShader =
      'attribute vec3 finish; attribute vec2 axle, motion; varying vec3 surface; varying float brake;\n' +
      s.vertexShader
        .replace(
          '#include <color_vertex>',
          `
    vColor = color * mix(vec3(1.), instanceColor, finish.x);
    surface=finish; brake=motion.y;
    float a=axle.x>0.?motion.x:0.;
    mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));`
        )
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\nobjectNormal.yz=spin*objectNormal.yz;'
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
    if(axle.x>0.) transformed.yz=axle+spin*(transformed.yz-axle);
    else if(axle.x<0.){
      float side=axle.y;
      float phase=.5*motion.x;
      vec2 pedal=.16*side*vec2(cos(phase)-1.,sin(phase));
      vec2 knee=pedal*vec2(.62,.34);
      float ky=.71+side*.113;
      float fy=.36+side*.16;
      vec2 delta=axle.x== -4.?pedal:
        axle.x== -3.?mix(pedal,knee,clamp((position.y-fy)/(ky-fy),0.,1.)):
        axle.x== -2.?knee*clamp((1.04-position.y)/(1.04-ky),0.,1.):
        pedal*clamp(abs(position.x)/.127,0.,1.);
      transformed.yz+=delta;
    }`
        );
    s.fragmentShader =
      'uniform float dusk; varying vec3 surface; varying float brake;\n' +
      s.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n#ifndef USE_ROUGHNESSMAP\nroughnessFactor=.89-.92*surface.y;\n#endif'
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n#ifndef USE_METALNESSMAP\nmetalnessFactor=.52*surface.y;\n#endif'
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
    // Sky tint and a narrow horizon reflection on the sloped glazing.
    if(surface.y>.74 && surface.y<.8){
      vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float sky=smoothstep(-.16,.36,reflection.y);
      totalEmissiveRadiance+=vec3(.085,.14,.19)*sky*(1.-.93*dusk);
    }
    if(surface.z>1.5)totalEmissiveRadiance+=vColor.rgb*1.1;
    else if(surface.z>.5)totalEmissiveRadiance+=vColor.rgb*(.14+2.7*dusk);
    else if(surface.z<-.5)totalEmissiveRadiance+=vColor.rgb*(.26+1.55*dusk+2.95*brake);`
        );
  };
  return material;
}
export function batch(g: T.BufferGeometry, mat: T.Material, max: number) {
  const motion = new T.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(T.DynamicDrawUsage);
  g.setAttribute('motion', motion);
  const im = new T.InstancedMesh(g, mat, max);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(
    T.DynamicDrawUsage
  );
  im.frustumCulled = false;
  im.count = 0;
  return im;
}
export function flush(im: T.InstancedMesh) {
  im.visible = im.count > 0;
  if (!im.visible) return;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  const m = im.geometry.getAttribute('motion');
  if (m) m.needsUpdate = true;
}
export const MAX_CLOSE_VEHICLES = 3;
export function streetFleet(parent: T.Group, max: number, roadY = 0.071, small = false) {
  const night = { value: 0 },
    material = coachMaterial(night);

  const groups = new Map<string, T.InstancedMesh>();
  const o = new T.Object3D();
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const d = ((x - 15.5) / 16) ** 4 + ((y - 15.5) / 16) ** 4;
      pixels[(y * 32 + x) * 4 + 3] = Math.round(136 * Math.max(0, 1 - d));
    }
  const map = new T.DataTexture(pixels, 32, 32);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const ao = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map });
  const contact = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), ao, max);
  contact.name = 'contact';
  contact.frustumCulled = false;
  parent.add(contact);
  const detail = closeFleet(parent, night, small);
  contact.onBeforeRender = detail.sense;
  return {
    start(n: number, clock = performance.now() * 0.001) {
      night.value = n;
      detail.start(clock);
      for (const m of groups.values()) m.count = 0;
      contact.count = 0;
    },
    put(
      kind: Kind,
      x: number,
      z: number,
      yaw: number,
      color: T.Color,
      spin: number,
      brake: boolean,
      fine: boolean,
      level: 0 | 1 | 2 = 0,
      phase = 0,
      steering = 0
    ) {
      o.position.set(x, roadY, z);
      const rider = kind === 'bicycle' || kind === 'motorcycle';
      o.rotation.set(0, yaw, rider ? -steering * 0.29 : 0, 'YXZ');
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      if (!level || !detail.put(kind, o.matrix, color, level, spin, brake, phase, steering)) {
        const key = kind + (fine ? '-near' : '-far');
        let im = groups.get(key);
        if (!im) {
          im = batch(vehicle(kind, fine), material, max);
          im.name = key;
          groups.set(key, im);
          parent.add(im);
        }
        instance(im, o.matrix, color, spin, brake);
      }
      if (fine) {
        const spec = fleet[kind];
        o.position.y = roadY + 0.009;
        o.rotation.z = 0;
        o.scale.set(spec.W * 1.39, 1, spec.L * 1.16);
        o.updateMatrix();
        contact.setMatrixAt(contact.count++, o.matrix);
      }
    },
    end() {
      for (const m of groups.values()) flush(m);
      flush(contact);
      detail.end();
    },
    dispose() {
      for (const m of [...groups.values(), contact]) {
        m.geometry.dispose();
        m.dispose();
        m.removeFromParent();
      }
      detail.dispose();
      material.dispose();
      ao.dispose();
      map.dispose();
      groups.clear();
    },
  };
}
function instance(im: T.InstancedMesh, model: T.Matrix4, color: T.Color, spin: number, brake: boolean) {
  const i = im.count++;
  im.setMatrixAt(i, model);
  im.setColorAt(i, color);
  im.geometry.getAttribute('motion').setXY(i, spin, +brake);
}
export function closeFleet(parent: T.Group, night: { value: number }, small = false) {
  const groups = new Map<string, T.InstancedMesh>();
  const neutral = new T.Color(0xffffff);
  // Wait for an actual street render before requesting any close-up assets.
  let etc: boolean | undefined,
    closed = false;
  function sense(r: T.WebGLRenderer) {
    etc ??= r.extensions.has('WEBGL_compressed_texture_etc');
  }
  const waiting = new Set<CloseKind>();
  const ready = new Set<CloseKind>();
  const requested = new Map<CloseKind, number>();
  let time = 0;
  let lease: AbortController | undefined;
  let surface: T.MeshStandardMaterial | undefined, glass: T.MeshStandardMaterial | undefined;
  let occupants: ReturnType<typeof cabinBatch> | undefined;
  let retryAt = 0;
  let lastRequest = 0;
  const grace = 650;
  // A district can be cached but stop ticking while its resources are in flight.
  function watching() {
    return parent.visible && parent.parent?.visible !== false && performance.now() - lastRequest < grace;
  }
  async function prepare(kind: CloseKind, compressed: boolean) {
    waiting.add(kind);
    const current = (lease ??= new AbortController());
    const watch = setInterval(() => {
      if (!surface && !watching() && lease === current) {
        lease = undefined;
        current.abort();
      }
    }, grace);
    try {
      const detail = await import('./VehicleDetail');
      if (closed || current.signal.aborted) return;
      if (!surface) {
        const textures = await detail.acquire(compressed, current.signal);
        if (closed || current !== lease) return;
        if (!surface) {
          occupants = detail.cabinBatch(parent, textures.cabin, MAX_CLOSE_VEHICLES);
          surface = coachMaterial(night);
          surface.normalMap = textures.normal;
          surface.normalScale.setScalar(0.75);
          surface.metalness = surface.roughness = 1;
          surface.aoMap = surface.roughnessMap = surface.metalnessMap = textures.orm;
          glass = new T.MeshStandardMaterial({
            color: 0x213b4c,
            roughness: 0.115,
            metalness: 0.21,
            envMapIntensity: 0.69,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
            side: T.FrontSide,
          });
          glass.onBeforeCompile = (shader) => {
            shader.uniforms.dusk = night;
            shader.fragmentShader =
              'uniform float dusk;\n' +
              shader.fragmentShader.replace(
                '#include <emissivemap_fragment>',
                `
              #include <emissivemap_fragment>
              vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              float horizon=smoothstep(-.04,.28,skyRay.y);
              float grazing=pow(1.-abs(clamp(dot(normalize(vViewPosition),normal),-1.,1.)),3.);
              totalEmissiveRadiance+=vec3(.098,.138,.184)*(.04+horizon+.64*grazing)*(1.-.97*dusk);
              diffuseColor.a=min(.95,diffuseColor.a+.3*grazing);
            `
              );
          };
        }
      }
      const model = await detail.prepareModel(
        kind,
        current.signal,
        () => watching() && performance.now() - (requested.get(kind) ?? 0) < grace,
        small
      );
      if (!model || closed) return;
      for (const part of ['body', 'glass'] as const) {
        if (!model[part].index?.count) {
          model[part].dispose();
          continue;
        }
        const im = batch(
          model[part],
          part === 'body' ? surface : glass!,
          kind === 'joint' ? 6 : MAX_CLOSE_VEHICLES
        );
        im.name = kind + '-detail-' + part;
        im.count = 0;
        im.visible = false;
        groups.set(im.name, im);
        parent.add(im);
      }
      ready.add(kind);
    } catch {
      if (current.signal.aborted) return;
      if (!surface) {
        lease?.abort();
        lease = undefined;
      }
      retryAt = performance.now() + 30000;
    } finally {
      clearInterval(watch);
      waiting.delete(kind);
    }
  }

  function release(m: T.InstancedMesh) {
    m.removeFromParent();
    m.geometry.dispose();
    m.dispose();
    groups.delete(m.name);
  }
  return {
    sense,
    start(clock: number) {
      time = clock;
      occupants?.start();
      for (const m of groups.values()) m.count = 0;
    },
    put(
      kind: CloseKind,
      model: T.Matrix4,
      color: T.Color,
      level: 1 | 2,
      spin: number,
      brake: boolean,
      phase: number,
      steering = 0,
      activeCab = true
    ) {
      requested.set(kind, performance.now());
      if (!ready.has(kind)) {
        lastRequest = performance.now();

        if (etc !== undefined && !waiting.has(kind) && lastRequest >= retryAt) void prepare(kind, etc);
        return false;
      }
      if (level !== 2) return false;
      // Mark only displayed models as recently used.
      ready.delete(kind);
      ready.add(kind);
      const body = groups.get(kind + '-detail-body')!;
      if (body.count >= body.instanceMatrix.count) return false;
      instance(body, model, color, spin, brake);
      const pane = groups.get(kind + '-detail-glass');
      if (pane) instance(pane, model, neutral, spin, brake);
      occupants!.put(kind, model, time, phase, steering, activeCab);
      return true;
    },
    end() {
      for (const m of groups.values()) flush(m);
      occupants?.end();
      // Keep a small warm cache for passing traffic. Never evict a visible batch.
      if (ready.size > (small ? 3 : 5))
        for (const kind of ready) {
          const body = groups.get(kind + '-detail-body')!;
          if (body.count || performance.now() - (requested.get(kind) ?? 0) < grace) continue;
          release(body);
          const pane = groups.get(kind + '-detail-glass');
          if (pane) release(pane);
          ready.delete(kind);
          if (ready.size <= (small ? 3 : 5)) break;
        }
    },
    dispose() {
      for (const m of groups.values()) release(m);
      closed = true;
      occupants?.dispose();
      lease?.abort();
      surface?.dispose();
      glass?.dispose();
    },
  };
}
