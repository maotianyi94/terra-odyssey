import * as THREE from 'three';

export type PlayerVehicleMode = 'none' | 'bike' | 'car' | 'heli';

export interface ConvertibleCarRig {
  group: THREE.Group;
  frontWheelL: THREE.Group;
  frontWheelR: THREE.Group;
  rearWheelL: THREE.Group;
  rearWheelR: THREE.Group;
  steerPivotL: THREE.Group;
  steerPivotR: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
}

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  strobeMat: THREE.MeshStandardMaterial;
}

/** Local passenger seat offset relative to vehicle origin (driver sits left x=-0.42, passenger sits right x=+0.42). */
export function getVehiclePassengerOffset(mode: PlayerVehicleMode): { x: number; y: number; z: number } | null {
  if (mode === 'car') return { x: 0.42, y: 0.0, z: -0.06 };
  if (mode === 'heli') return { x: 0.48, y: 0.12, z: 0.42 };
  return null;
}

/**
 * Classic open-top Parisian / Shanghai Grand-Tourer Convertible (4.15m × 1.82m).
 * Driver sits at local (x = -0.42, z = -0.06) facing +Z; passenger co-rider sits at (x = +0.42, z = -0.06).
 * Since OpenWorldScene attaches the vehicle to `playerRig.root` (where driver is at local x=0),
 * the entire car chassis is offset by +0.42 on X so the driver sits directly behind the steering wheel!
 */
export function buildConvertibleCar(bodyHex = '#9e2630'): ConvertibleCarRig {
  const group = new THREE.Group();
  group.name = 'player-convertible-car';
  // Shift chassis so driver at origin sits in the left seat (x = -0.42 in car-center coords)
  const chassis = new THREE.Group();
  chassis.position.set(0.42, 0, 0.06);
  group.add(chassis);

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.24,
    metalness: 0.58,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e5e7eb',
    roughness: 0.16,
    metalness: 0.9,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#6b3e26',
    roughness: 0.68,
    metalness: 0.05,
  });
  const dashMat = new THREE.MeshStandardMaterial({
    color: '#231f20',
    roughness: 0.55,
    metalness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.88,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#9ec8dc',
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    emissive: '#ffe7a8',
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    emissive: '#ef4444',
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  // Lower body floor & sculpted front/rear fenders
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 4.05), dashMat);
  floorPan.position.set(0, 0.32, 0);
  floorPan.castShadow = true;
  chassis.add(floorPan);

  // Front hood & nose
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.44, 1.55), paintMat);
  hood.position.set(0, 0.64, 1.28);
  hood.castShadow = true;
  chassis.add(hood);

  // Rear deck & trunk
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.46, 1.2), paintMat);
  trunk.position.set(0, 0.65, -1.42);
  trunk.castShadow = true;
  chassis.add(trunk);

  // Left & right doors + side sills
  for (const s of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 1.48), paintMat);
    door.position.set(s * 0.81, 0.64, -0.06);
    door.castShadow = true;
    chassis.add(door);
    const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 3.85), chromeMat);
    chromeTrim.position.set(s * 0.88, 0.62, 0);
    chassis.add(chromeTrim);
  }

  // Front chrome grille & bumpers
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.08), chromeMat);
  grille.position.set(0, 0.56, 2.06);
  chassis.add(grille);
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 0.14), chromeMat);
  fBumper.position.set(0, 0.36, 2.08);
  chassis.add(fBumper);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.1, 0.14), chromeMat);
  rBumper.position.set(0, 0.38, -2.04);
  chassis.add(rBumper);

  // Twin vintage round headlights & taillights
  const lampGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
  lampGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(s * 0.62, 0.68, 2.05);
    chassis.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), taillightMat);
    tl.position.set(s * 0.64, 0.68, -2.02);
    chassis.add(tl);
  }

  // Raked chrome-framed panoramic windshield
  const windFrame = new THREE.Group();
  windFrame.position.set(0, 0.86, 0.56);
  windFrame.rotation.x = -0.44;
  const windGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.54), glassMat);
  windGlass.position.set(0, 0.27, 0);
  windFrame.add(windGlass);
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.055, 0.055), chromeMat);
  topBar.position.set(0, 0.54, 0);
  windFrame.add(topBar);
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.05), chromeMat);
    pillar.position.set(s * 0.81, 0.27, 0);
    windFrame.add(pillar);
  }
  chassis.add(windFrame);

  // Dashboard, steering wheel (left side x = -0.42) & twin leather bucket seats
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 0.32), dashMat);
  dash.position.set(0, 0.8, 0.45);
  chassis.add(dash);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 18), dashMat);
  steerWheel.position.set(-0.42, 0.94, 0.26);
  steerWheel.rotation.x = 0.45;
  chassis.add(steerWheel);

  for (const sx of [-0.42, 0.42]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), leatherMat);
    cushion.position.set(sx, 0.48, -0.14);
    chassis.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.12), leatherMat);
    back.position.set(sx, 0.78, -0.4);
    back.rotation.x = -0.14;
    chassis.add(back);
  }

  // Four wheels with steering pivots on front axle
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.235, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const makeWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    wg.add(tire, rim);
    return wg;
  };

  const steerPivotL = new THREE.Group();
  steerPivotL.position.set(-0.86, 0.34, 1.32);
  const frontWheelL = makeWheel();
  steerPivotL.add(frontWheelL);
  chassis.add(steerPivotL);

  const steerPivotR = new THREE.Group();
  steerPivotR.position.set(0.86, 0.34, 1.32);
  const frontWheelR = makeWheel();
  steerPivotR.add(frontWheelR);
  chassis.add(steerPivotR);

  const rearWheelL = makeWheel();
  rearWheelL.position.set(-0.86, 0.34, -1.32);
  chassis.add(rearWheelL);

  const rearWheelR = makeWheel();
  rearWheelR.position.set(0.86, 0.34, -1.32);
  chassis.add(rearWheelR);

  return {
    group,
    frontWheelL,
    frontWheelR,
    rearWheelL,
    rearWheelR,
    steerPivotL,
    steerPivotR,
    headlightMat,
    taillightMat,
  };
}

/**
 * Sleek Panoramic Sightseeing Helicopter (Maverick / Paris Héli-Tour silhouette).
 * Pilot sits at origin (left front seat); co-pilot passenger sits at local (+0.48, +0.12, +0.42).
 */
export function buildSightseeingHelicopter(accentHex = '#1d4ed8'): HelicopterRig {
  const group = new THREE.Group();
  group.name = 'player-sightseeing-heli';
  const body = new THREE.Group();
  body.position.set(0.24, 0.45, -0.35);
  group.add(body);

  const hullMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.26,
    metalness: 0.35,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.3,
    metalness: 0.45,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.42,
    metalness: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    roughness: 0.08,
    metalness: 0.24,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: '#ff3b30',
    emissive: '#ff2d20',
    emissiveIntensity: 1.5,
  });

  // Cabin floor, rear fuselage & roof cowling
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 2.4), darkMetal);
  cabinFloor.position.set(0, 0.04, 0.1);
  body.add(cabinFloor);

  const rearPod = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.35, 1.35), hullMat);
  rearPod.position.set(0, 0.78, -0.68);
  rearPod.castShadow = true;
  body.add(rearPod);

  const accentBand = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 1.42), stripeMat);
  accentBand.position.set(0, 0.44, -0.68);
  body.add(accentBand);

  const noseLower = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 1.45), hullMat);
  noseLower.position.set(0, 0.24, 0.85);
  body.add(noseLower);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 2.35), hullMat);
  roof.position.set(0, 1.56, 0.12);
  body.add(roof);

  // Panoramic bubble cockpit glass (open side arches so seated pilot & passenger stay clearly visible!)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.1), glassMat);
  frontGlass.position.set(0, 0.96, 1.42);
  frontGlass.rotation.x = -0.32;
  body.add(frontGlass);
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.24, 0.06), darkMetal);
    strut.position.set(s * 0.78, 0.94, 1.24);
    strut.rotation.x = -0.26;
    body.add(strut);
  }

  // Twin landing skids
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.1, 8), darkMetal);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(s * 0.92, -0.4, 0.12);
    body.add(skid);
    for (const sz of [-0.65, 0.72]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 6), darkMetal);
      leg.position.set(s * 0.78, -0.16, sz);
      leg.rotation.z = s * 0.42;
      body.add(leg);
    }
  }

  // Tail boom + vertical stabilizer + tail rotor
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.24, 3.85, 8), hullMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 0.88, -3.15);
  body.add(boom);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.52), stripeMat);
  tailFin.position.set(0, 1.12, -5.05);
  tailFin.rotation.x = -0.25;
  body.add(tailFin);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.14, 1.02, -5.08);
  const trBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.92, 0.09), darkMetal);
  const trBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.92), darkMetal);
  tailRotor.add(trBlade1, trBlade2);
  body.add(tailRotor);

  // Navigation strobe light on tail fin tip
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), strobeMat);
  strobe.position.set(0, 1.72, -5.18);
  body.add(strobe);

  // Main 4-blade overhead rotor mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.48, 8), darkMetal);
  mast.position.set(0, 1.88, -0.08);
  body.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.12, -0.08);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10), darkMetal);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 3.5), darkMetal);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin((i * Math.PI) / 2) * 1.75, 0, Math.cos((i * Math.PI) / 2) * 1.75);
    mainRotor.add(blade);
  }
  body.add(mainRotor);

  return { group, mainRotor, tailRotor, strobeMat };
}
