import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { carLayout, type CarKind, type CloseKind } from './VehicleLayout';

const roles = ['Driver', 'Woman', 'Man'] as const;
type Role = (typeof roles)[number];
type Seat = { role: Role; transform: T.Matrix4; colour: T.Color };

function seat(role: Role, x: number, y: number, z: number, scale: number, yaw: number, shirt: number): Seat {
  const transform = new T.Matrix4()
    .makeRotationY(yaw)
    .scale(new T.Vector3(scale, scale, scale))
    .setPosition(x, y, z);
  return { role, transform, colour: new T.Color(shirt) };
}
// Baked origins are at the pelvis. Passengers sit ahead of the seat backs;
// the gaps on the door side of the bus are kept clear.
function carSeats(kind: CarKind) {
  const { offset, hip, front, scale, row } = carLayout(kind);
  const riders = [seat('Driver', offset, hip, front, scale, 0, 0x36557b)];
  if (kind !== 'van')
    riders.push(seat('Woman', -offset, hip, kind === 'taxi' ? row : front, scale, -0.078, 0xb46846));
  if (kind === 'suv' || kind === 'estate') riders.push(seat('Man', offset, hip, row, scale, 0.12, 0x337869));
  return riders;
}
function cyclist(bike: boolean) {
  const rider = seat('Driver', 0, bike ? 1.04 : 0.905, -0.123, 0.945, 0, bike ? 0x2b7894 : 0x353743);
  rider.transform.multiply(new T.Matrix4().makeRotationX(0.365));
  return [rider];
}
const carriage = [
  seat('Man', 0.82, 1.045, -1.65, 1, 0.08, 0x417565),
  seat('Woman', -0.82, 1.045, 1.1, 1, -0.12, 0xb46b42),
  seat('Woman', 0.82, 1.045, 1.91, 1, 0.04, 0x753450),
];
const seats: Record<CloseKind, Seat[]> = {
  sedan: carSeats('sedan'),
  compact: carSeats('compact'),
  estate: carSeats('estate'),
  suv: carSeats('suv'),
  coupe: carSeats('coupe'),
  taxi: carSeats('taxi'),
  van: carSeats('van'),
  bicycle: cyclist(true),
  motorcycle: cyclist(false),
  joint: [],
  coach: carriage,
  power: carriage,
  cab: [seat('Driver', 0, 1.16, 1.66, 1, 0, 0x2f4c72), seat('Woman', 0.82, 1.045, -2.18, 1, 0.04, 0x8f6744)],
  bus: [
    seat('Driver', 0.67, 1.104, 4.854, 1.035, 0, 0x285c83),
    seat('Woman', -0.67, 1.105, 3.845, 1.015, 0.04, 0xab4c3f),
    seat('Man', 0.67, 1.099, 3.046, 1.01, -0.055, 0x768996),
    seat('Man', -0.67, 1.109, 2.257, 0.96, -0.11, 0x31545d),
    seat('Woman', 0.67, 1.103, 1.497, 0.958, 0.09, 0xc2a76c),
    seat('Woman', -0.67, 1.106, -0.824, 0.987, -0.1, 0x4a786f),
    seat('Man', 0.67, 1.103, -1.64, 1.04, 0.062, 0x874634),
    seat('Man', -0.67, 1.104, -3.195, 1.012, -0.025, 0x504767),
    seat('Woman', 0.67, 1.1, -3.965, 1.022, 0.07, 0x435676),
  ],
};

export async function loadCabin(signal: AbortSignal) {
  const response = await fetch('./models/cabin-v1.glb', { signal });
  if (!response.ok) throw Error('Cabin ' + response.status);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '');
  const geometry = new Map<Role, T.BufferGeometry>();
  const materials = new Set<T.MeshStandardMaterial>();
  const dispose = () => {
    geometry.forEach((g) => g.dispose());
    materials.forEach((m) => {
      m.map?.dispose();
      m.map?.image?.close?.();
      m.dispose();
    });
  };
  scene.traverse((node) => {
    if (node instanceof T.Mesh) {
      geometry.set(node.name as Role, node.geometry);
      materials.add(node.material);
    }
  });
  const material = materials.values().next().value;
  if (signal.aborted || !material?.map || materials.size !== 1 || roles.some((role) => !geometry.has(role))) {
    dispose();
    throw Error('Invalid cabin asset');
  }
  // The lower half of the shared atlas holds only clothing.
  // One set of joint angles per seat. Apply the same rotations to normals,
  // and feather each pivot through the neck, shoulders and elbows.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec4 gesture;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        float neck=smoothstep(.515,.615,position.y);
        float hand=smoothstep(.14,.335,position.z)*(1.-neck);
        float yaw=gesture.x*neck;
        float pitch=gesture.y*neck;
        float steer=gesture.w*hand;
        mat2 turn=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
        mat2 nod=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch));
        mat2 hands=mat2(cos(steer),sin(steer),-sin(steer),cos(steer));
        objectNormal.xy=hands*objectNormal.xy;
        objectNormal.yz=nod*objectNormal.yz;
        objectNormal.xz=turn*objectNormal.xz;
      `
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        transformed.xy=hands*(transformed.xy-vec2(0.,.407))+vec2(0.,.407);
        vec3 pivot=vec3(0.,.56,.042);
        transformed-=pivot;
        transformed.yz=nod*transformed.yz;
        transformed.xz=turn*transformed.xz;
        transformed+=pivot;
        transformed.y+=gesture.z*smoothstep(.05,.45,position.y)*(1.-hand);
      `
        );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      if(uv.y < .5){
        float shade = smoothstep(.03,.56,instanceColor.r);
        vColor.rgb = mix(vec3(.96,.91,.86),vec3(.64,.45,.34),shade);
        // Female hair occupies its own atlas cell. Vary hair independently of fabric.
        if(uv.x > .91666 && uv.y > .25 && uv.y < .375)
          vColor.rgb=mix(vec3(.07,.035,.022),vec3(.31,.14,.061),shade);
      }`
    );
  };
  return { geometry, material, dispose };
}
export function cabinBatch(parent: T.Group, asset: Awaited<ReturnType<typeof loadCabin>>, limit: number) {
  const batches = new Map<Role, T.InstancedMesh>();
  const matrix = new T.Matrix4();
  for (const role of roles) {
    const capacity =
      Math.max(...Object.values(seats).map((layout) => layout.filter((s) => s.role === role).length)) * limit;
    // Traffic and rail can share the source asset, but their instance data differs.
    const geometry = asset.geometry.get(role)!.clone();
    geometry.setAttribute(
      'gesture',
      new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage)
    );
    const mesh = new T.InstancedMesh(geometry, asset.material, capacity);
    mesh.name = 'Cabin' + role;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.visible = false;
    batches.set(role, mesh);
    parent.add(mesh);
  }
  return {
    start() {
      for (const mesh of batches.values()) mesh.count = 0;
    },
    put(
      kind: CloseKind,
      vehicle: T.Matrix4,
      time: number,
      phase: number,
      steering: number,
      activeCab: boolean
    ) {
      const rider = kind === 'bicycle' || kind === 'motorcycle';
      let order = 0;
      for (const s of seats[kind]) {
        const driver = s.role === 'Driver';
        if (driver && !activeCab) continue;
        const mesh = batches.get(s.role)!;
        const i = mesh.count++;
        mesh.setMatrixAt(i, matrix.multiplyMatrices(vehicle, s.transform));
        mesh.setColorAt(i, s.colour);
        const t = time + phase * 2.409 + order++ * 1.77;
        // Hold a glance, then look forward again. Drivers look into bends.
        const glance = Math.sin(t * 1.14) * Math.max(0, Math.sin(t * 0.78));
        const glanceYaw = driver ? steering * 0.47 + glance * 0.21 : glance * 0.68;
        const nod = driver ? 0.055 * Math.sin(t * 1.6) : 0.055 + 0.16 * Math.sin(t * 1.35);
        const breath = 0.006 * Math.sin(t * 2.14);
        mesh.geometry
          .getAttribute('gesture')
          .setXYZW(
            i,
            rider ? 0 : glanceYaw,
            rider ? -0.27 : nod,
            rider ? 0 : breath,
            driver && !rider && kind !== 'cab' ? steering : 0
          );
      }
    },
    end() {
      for (const mesh of batches.values()) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
        mesh.geometry.getAttribute('gesture').needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of batches.values()) {
        mesh.geometry.dispose();
        mesh.removeFromParent();
        mesh.dispose();
      }
    },
  };
}
