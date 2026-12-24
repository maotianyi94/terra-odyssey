import { conveyor,beltSpeed } from '../data/escalators';
import { mineralMap } from './PalaceStone';
import { slowLink } from './RenderBudget';
import {axis, levels, parisWest} from '../data/paris';
import { rooms, inside, daruLight } from '../data/palace';
import { sculptures } from '../data/sculptures';
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import {
  ArtworkDetail,
  AvatarConfig,
  CulturalHotspot,
  DestinationConfig,
  FootprintItem,
  PeerTraveler,
  SeasonId,
  TravelerPose,
} from '../types';
import {
  TravelerRig,
  animateTravelerRig,
  buildTravelerRig,
  disposeTravelerRig,
  setRigChatBubble,
} from './AvatarBuilder';
import { setHumanNightFill } from './HumanRealismShader';
import { atRail, immersion, MonaAudience, queueHint } from './MonaApproach';
import { NpcCrowdManager } from './NpcCrowdManager';
import { buildParis, type LouvreFloorTag } from './LouvreAuthenticReplica';
import { getSeineBoatTransform } from './ParisPhotoLandmarks';
import { seineBridgeCeiling, seineLanding } from './ParisSeine';
import { disposeObjectTree } from './disposeUtils';
import {
  ORIENTAL_PEARL_POS,
  SHANGHAI_BOUNDS,
  huangpuBoatTransform,
  huangpuLanding,
} from '../data/shanghai';
import {
  BOAT_UPPER_Y,
  boatZoneLabel,
  findNearestBoatSeat,
  initialBoatState,
  stepOnBoat,
  type BoatSeat,
  type BoatViewSpot,
  type BoatWalkState,
} from './SeineBoat';
import { eastBridgeCeiling, eiffelDeckWorldSpawn, type EiffelDeckId } from '../data/parisBounds';
import { paris, parisEast } from '../data/paris';
import type { BuiltWorldBiome, WorldSeat } from './WorldArchitectures';
import {
  buildConvertibleCar,
  buildSightseeingHelicopter,
  getVehiclePassengerOffset,
  type ConvertibleCarRig,
  type HelicopterRig,
  type PlayerVehicleMode,
} from './PlayerVehicles';
import {
  RING_COURSES,
  RingChallengeManager,
  type RingChallengeCourse,
  type RingChallengeStatus,
} from './RingChallenge';
import { SpectacleShowManager } from './SpectacleShow';

import {
  createAuroraDomeMaterial,
  createSkyDomeMaterial,
} from './shaders';

// Pre-allocated scratch colors & vectors to eliminate per-frame GC churn in update()
const _colNightFog = new THREE.Color('#060c1d');
const _colDuskFog = new THREE.Color('#df7a5e');
const _colDayFog = new THREE.Color('#a4d2f6');
const _colTmp = new THREE.Color();
const _colFogOut = new THREE.Color();
const _colSunTwilight = new THREE.Color('#ff8c4a');
const _colSunNight = new THREE.Color('#7c9ec0');
const _colWaterTwilight = new THREE.Color('#ff7b39');
const _colWaterNight = new THREE.Color('#38bdf8');
const _upAxis = new THREE.Vector3(0, 1, 0);
const _sunDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _focusPoint = new THREE.Vector3();
const _shoulderTmp = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _probeCam = new THREE.Vector3();
const _skyAim = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _eyeTmp = new THREE.Vector3();

// Paris has no dependency on the satellite, DEM or vector tile builders.
let externalBuilder: typeof import('./WorldArchitectures')['buildWorldBiome'] | undefined;
export async function prepareOtherWorlds() {
  externalBuilder ??= (await import('./WorldArchitectures')).buildWorldBiome;
}
function buildWorldBiome(dest:DestinationConfig) {
  if (dest.biomeType==='parisian_plaza') return buildParis();
  if (!externalBuilder) throw Error('Destination was not prepared');
  return externalBuilder(dest);
}

const museumPieces = Object.values(sculptures);

export type ParisWeather = 'clear' | 'overcast' | 'rain';

export interface OpenWorldFrameState {
  playerPos: [number, number, number];
  playerRotY: number;
  playerSpeed: number;
  pose: TravelerPose;
  floorTag: LouvreFloorTag;
  activeHotspot: CulturalHotspot | null;
  nearbyFootprint: FootprintItem | null;
  distanceToWater: number;
  stepTriggered: boolean;
  isIndoors: boolean;
  ridingBike: boolean;
  vehicleMode: PlayerVehicleMode;
  aboardSeineBoat: boolean;
  boatZone: string;
  nearbySeatLabel: string | null;
  seatedLabel: string | null;
  holdingCoffee: boolean;
  cinematicCamera: boolean;
  firstPerson: boolean;
  nearbyRidePeer: { key: string; name: string; vehicle: 'car' | 'heli' } | null;
  passengerOfPeer: { key: string; name: string; vehicle: 'car' | 'heli' } | null;
  ringStatus: RingChallengeStatus | null;
  ringPassed?: { index: number; total: number; label: string };
  ringFinished?: { course: RingChallengeCourse; timeSec: number; bestSec: number; isNewBest: boolean };
  spectacleActive: boolean;
  spectacleLabel: string;
  fireworkBurst: boolean;
  spectacleAutoStarted: string | null;
}

interface LivePeerEntry {
  rig: TravelerRig;
  name: string;
  avatarHash: string;
  targetPos: THREE.Vector3;
  targetRotY: number;
  groundY: number;
  reportedSpeed: number;
  pose: TravelerPose;
  vehicle: PlayerVehicleMode;
  peerCar?: ConvertibleCarRig;
  peerHeli?: HelicopterRig;
  chatText: string;
  chatExpiresAt: number;
  lastSeenAt: number;
}

function buildVintageParisBicycle(frameHex: string): {
  group: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'paris-vintage-bicycle';

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameHex || '#2b5d52',
    roughness: 0.32,
    metalness: 0.45,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.18,
    metalness: 0.86,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#1f242d',
    roughness: 0.85,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#6b3e26',
    roughness: 0.55,
  });
  const wickerMat = new THREE.MeshStandardMaterial({
    color: '#c89d66',
    roughness: 0.78,
  });

  const makeWheel = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 10, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.012, 8, 24), chromeMat);
    rim.rotation.y = Math.PI / 2;
    w.add(tire, rim);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.58, 6), chromeMat);
      spoke.rotation.x = (i * Math.PI) / 6;
      w.add(spoke);
    }
    return w;
  };

  const frontWheel = makeWheel();
  frontWheel.position.set(0, 0.34, 0.55);
  const rearWheel = makeWheel();
  rearWheel.position.set(0, 0.34, -0.53);
  group.add(frontWheel, rearWheel);

  const addTube = (
    p1: [number, number, number],
    p2: [number, number, number],
    r = 0.018,
    mat: THREE.Material = frameMat
  ) => {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    tube.position.copy(a).addScaledVector(dir, 0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(tube);
  };

  // Step-through vintage Parisian cruiser geometry
  addTube([0, 0.34, -0.53], [0, 0.75, -0.2], 0.017);
  addTube([0, 0.34, -0.53], [0, 0.34, -0.06], 0.016);
  addTube([0, 0.34, -0.06], [0, 0.82, -0.22], 0.02);
  addTube([0, 0.34, -0.06], [0, 0.78, 0.39], 0.02);
  addTube([0, 0.56, -0.14], [0, 0.74, 0.39], 0.017);
  // Front fork & steering stem
  addTube([0, 0.34, 0.55], [0, 0.94, 0.37], 0.017, chromeMat);
  // Swept-back Parisian handlebars
  addTube([-0.24, 0.96, 0.31], [0.24, 0.96, 0.31], 0.014, chromeMat);
  addTube([-0.24, 0.96, 0.31], [-0.27, 0.94, 0.2], 0.016, leatherMat);
  addTube([0.24, 0.96, 0.31], [0.27, 0.94, 0.2], 0.016, leatherMat);

  // Brooks leather saddle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.25), leatherMat);
  saddle.position.set(0, 0.85, -0.23);
  group.add(saddle);

  // Wicker front basket + warm headlamp
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.22), wickerMat);
  basket.position.set(0, 0.83, 0.52);
  group.add(basket);

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 10),
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: new THREE.Color('#fde68a'),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  lamp.position.set(0, 0.74, 0.64);
  group.add(lamp);

  return { group, frontWheel, rearWheel };
}

function createSoftParticleSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(32, 32, 26, 18, 0.35, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

export class OpenWorldController {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private destination: DestinationConfig;
  private skyMat: THREE.ShaderMaterial;
  private auroraMat: THREE.ShaderMaterial;
  private auroraDome: THREE.Mesh;
  private constellationsEnabled = true;
  private waterMirror: Water;
  private skyGroup = new THREE.Group();
  private dead = false;
  private loadSky:(hour:number)=>void;
  public economy = false;
  public weather: ParisWeather = 'clear';
  private cloudiness = 0;
  private rainAmount = 0;
  private indoorMix = 0;
  private shower?: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private cloudNoise = mineralMap();
  private npcTimer=0;

  // One local curtain of drops, anchored in world space as the camera moves.
  private rain(dt: number, visible: boolean) {
    if (!visible || this.rainAmount < .015) {
      if (this.shower) this.shower.visible = false;
      return;
    }
    if (!this.shower) {
      const geometry = new THREE.BufferGeometry();
      const data = new Float32Array(900 * 6);
      for (let j = 0; j < data.length; j += 6) {
        data[j] = Math.random()*24-12;
        data[j+1] = Math.random()*11;
        data[j+2] = Math.random()*24-12;
      }
      geometry.setAttribute('position', new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
      const mat = new THREE.LineBasicMaterial({ color: 0xc7d7e2, transparent:true, depthWrite:false });
      this.shower = new THREE.LineSegments(geometry,mat);
      this.shower.name = 'Weather curtain';
      this.shower.frustumCulled = false;
      this.shower.position.copy(this.playerPos);
      this.scene.add(this.shower);
    }
    const rain = this.shower;
    const isSnowStorm = this.destination.biomeType === 'arctic_fjord' || this.currentSeason === 'winter';
    rain.material.color.setHex(isSnowStorm ? 0xf8fafc : 0xc7d7e2);
    const dx = rain.position.x-this.playerPos.x, dz = rain.position.z-this.playerPos.z;
    rain.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    rain.visible = true;
    rain.material.opacity = (isSnowStorm ? 0.52 : 0.33) * this.rainAmount;
    const count = this.economy ? 300 : 900;
    rain.geometry.setDrawRange(0,count*2);
    const attr = rain.geometry.attributes.position;
    const data = attr.array;
    const fallBase = isSnowStorm ? 2.6 : 7.5;
    const windDrift = isSnowStorm ? 2.8 : 1.3;
    const streak = isSnowStorm ? 0.014 : 0.025;
    for (let j=0; j<count*6; j+=6) {
      const fall = fallBase + (j%7)*(isSnowStorm ? 0.22 : 0.47);
      data[j+3] = (data[j] = THREE.MathUtils.euclideanModulo(data[j]+dx+12+dt*windDrift,24)-12) + (isSnowStorm ? 0.08 : 0.032);
      data[j+4] = Math.max(-2,(data[j+1] = (data[j+1]+11-dt*fall)%11)-fall*streak);
      data[j+5] = data[j+2] = THREE.MathUtils.euclideanModulo(data[j+2]+dz+12,24)-12;
    }
    attr.needsUpdate = true;
  }

  private audience?: MonaAudience;
  private firstPerson=false;
  private showPlayer=true;
  private portraitInspect = false;
  public ridingBike = false;
  public vehicleMode: PlayerVehicleMode = 'none';
  public aboardSeineBoat = false;
  public holdingCoffee = false;
  public cinematicCamera = false;
  private cinematicStartedAt = 0;
  private bikeMesh?: ReturnType<typeof buildVintageParisBicycle>;
  private carMesh?: ConvertibleCarRig;
  private carColorKey = '';
  private heliMesh?: HelicopterRig;
  private heliColorKey = '';
  private vehicleVelocity = 0;
  private heliVelY = 0;
  private heliManualVert: -1 | 0 | 1 = 0;
  private steerVisual = 0;
  private passengerOfPeerKey: string | null = null;
  private nearbyRidePeer: { key: string; name: string; vehicle: 'car' | 'heli' } | null = null;
  private ringChallenge = new RingChallengeManager();
  private spectacleShow = new SpectacleShowManager();
  private waterFrameParity = 0;
  private boatWalk: BoatWalkState = initialBoatState('upper');
  private activeBoatSeat: BoatSeat | null = null;
  private activeWorldSeat: WorldSeat | null = null;
  private nearbySeatLabel: string | null = null;
  private bridgeCamCeilY: number | null = null;
  private lastElapsed = 0;
  private pearlElevatorCooldown = 0;
  private pickRaycaster = new THREE.Raycaster();
  private pickNdc = new THREE.Vector2();

  private getRiverBoatTransform(elapsed: number) {
    return this.destination.id === 'shanghai'
      ? huangpuBoatTransform(elapsed)
      : getSeineBoatTransform(elapsed);
  }

  public isOnPearlSkywalk(): boolean {
    return this.destination.id === 'shanghai' && this.playerPos.y > 160;
  }

  public getEiffelDeck(): EiffelDeckId | null {
    if (this.destination.id !== 'louvre' || this.playerPos.y < 45) return null;
    if (this.playerPos.y > 240) return 'summit';
    if (this.playerPos.y > 95) return '2F';
    return '1F';
  }

  public goToEiffelDeck(target: EiffelDeckId | 'ground'): EiffelDeckId | null {
    if (this.destination.id !== 'louvre') return null;
    this.setBicycleRiding(false);
    this.aboardSeineBoat = false;
    this.builtBiome.ensureExteriorLandmarks?.();
    if (target === 'ground') {
      const [ex, ez] = paris.eiffel;
      this.teleportToCoords(ex + 96, 0.064, ez, -Math.PI / 2);
      this.camPitch = this.firstPerson ? 0 : -0.22; // look up at the towering Eiffel lattice
      return null;
    }
    const sp = eiffelDeckWorldSpawn(target);
    this.teleportToCoords(sp.x, sp.y, sp.z, sp.heading);
    this.camPitch = this.firstPerson ? 0.14 : 0.22; // panoramic Paris vista downward tilt over the city!
    return target;
  }

  public togglePearlSkywalk(): boolean {
    if (this.destination.id !== 'shanghai') return false;
    this.setBicycleRiding(false);
    this.aboardSeineBoat = false;
    this.pearlElevatorCooldown = 4.0;
    if (this.isOnPearlSkywalk()) {
      this.teleportToCoords(
        ORIENTAL_PEARL_POS.x - 52,
        0.55,
        ORIENTAL_PEARL_POS.z,
        Math.PI / 2
      );
      return false;
    }
    this.teleportToCoords(
      ORIENTAL_PEARL_POS.x - 18.2,
      ORIENTAL_PEARL_POS.skywalkY,
      ORIENTAL_PEARL_POS.z,
      -Math.PI / 2
    );
    return true;
  }

  public isFirstPerson(): boolean {
    return this.firstPerson;
  }

  public setVehicleMode(next: PlayerVehicleMode): PlayerVehicleMode {
    if (next === 'none') {
      const wasHeli = this.vehicleMode === 'heli';
      this.vehicleMode = 'none';
      this.ridingBike = false;
      this.vehicleVelocity = 0;
      this.heliVelY = 0;
      this.steerVisual = 0;
      if (this.bikeMesh) this.bikeMesh.group.visible = false;
      if (this.carMesh) this.carMesh.group.visible = false;
      if (this.heliMesh) this.heliMesh.group.visible = false;
      this.playerRig.root.rotation.x = 0;
      this.playerRig.root.rotation.z = 0;
      if (wasHeli) {
        const gy = this.builtBiome.getGroundHeight(this.playerPos.x, this.playerPos.z, 0);
        this.playerPos.y = gy;
        this.resetJump();
      }
      if (this.camDistance > 6.5) this.camDistance = 4.6;
      return 'none';
    }

    const canVehicleCity = this.destination.id === 'louvre' || this.destination.id === 'shanghai';
    if (!canVehicleCity || this.aboardSeineBoat || this.isOnPearlSkywalk() || this.getEiffelDeck() !== null) {
      return this.vehicleMode;
    }
    const ceil = this.builtBiome.getIndoorCeiling(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y - this.airHeight
    );
    if (ceil !== null) return this.vehicleMode;

    // Exit current seat / passenger ride / previous vehicle cleanly
    this.exitPeerVehicle();
    this.standUpFromSeat(false);
    if (this.pose === 'sit') this.pose = 'idle';
    if (this.bikeMesh) this.bikeMesh.group.visible = false;
    if (this.carMesh) this.carMesh.group.visible = false;
    if (this.heliMesh) this.heliMesh.group.visible = false;
    this.playerRig.root.rotation.x = 0;
    this.playerRig.root.rotation.z = 0;
    this.builtBiome.ensureExteriorLandmarks?.();

    if (next === 'bike') {
      if (!this.bikeMesh) {
        this.bikeMesh = buildVintageParisBicycle(this.avatarConfig.accentColor || '#2b5d52');
      }
      if (this.bikeMesh.group.parent !== this.playerRig.root) {
        this.playerRig.root.add(this.bikeMesh.group);
      }
      this.bikeMesh.group.visible = true;
      this.ridingBike = true;
      this.vehicleMode = 'bike';
      this.camDistance = Math.min(Math.max(this.camDistance, 4.4), 7.5);
      return 'bike';
    }

    if (next === 'car') {
      const targetHex = this.destination.id === 'shanghai' ? '#0f5e4b' : '#9e2630';
      if (!this.carMesh || this.carColorKey !== targetHex) {
        if (this.carMesh) {
          this.carMesh.group.removeFromParent();
          disposeObjectTree(this.carMesh.group);
        }
        this.carMesh = buildConvertibleCar(targetHex);
        this.carColorKey = targetHex;
      }
      if (this.carMesh.group.parent !== this.playerRig.root) {
        this.playerRig.root.add(this.carMesh.group);
      }
      this.carMesh.group.visible = true;
      this.ridingBike = false;
      this.vehicleMode = 'car';
      this.vehicleVelocity = 0;
      const gy = this.builtBiome.getGroundHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      this.playerPos.y = gy;
      this.resetJump();
      this.camDistance = Math.max(this.camDistance, 6.8);
      this.camPitch = this.firstPerson ? 0.02 : 0.19;
      return 'car';
    }

    // Helicopter takeoff
    const heliHex = this.destination.id === 'shanghai' ? '#e11d48' : '#1d4ed8';
    if (!this.heliMesh || this.heliColorKey !== heliHex) {
      if (this.heliMesh) {
        this.heliMesh.group.removeFromParent();
        disposeObjectTree(this.heliMesh.group);
      }
      this.heliMesh = buildSightseeingHelicopter(heliHex);
      this.heliColorKey = heliHex;
    }
    if (this.heliMesh.group.parent !== this.playerRig.root) {
      this.playerRig.root.add(this.heliMesh.group);
    }
    this.heliMesh.group.visible = true;
    this.ridingBike = false;
    this.vehicleMode = 'heli';
    this.vehicleVelocity = 0;
    this.heliVelY = 0;
    const gy = this.builtBiome.getGroundHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    this.playerPos.y = Math.max(this.playerPos.y, gy + 2.4);
    this.resetJump();
    this.camDistance = Math.max(this.camDistance, 11.2);
    this.camPitch = this.firstPerson ? 0.04 : 0.24;
    return 'heli';
  }

  public setHeliVerticalInput(dir: -1 | 0 | 1): void {
    this.heliManualVert = dir;
  }

  public honkVehicleHorn(): boolean {
    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'bike') return false;
    this.builtBiome.notifyPedestrians?.(this.playerPos.x, this.playerPos.z, 18);
    this.npcCrowd.onPlayerWave(this.playerPos);
    return true;
  }

  public toggleCoffee(): boolean {
    this.holdingCoffee = !this.holdingCoffee;
    return this.holdingCoffee;
  }

  public setCinematicCamera(next: boolean): boolean {
    this.cinematicCamera = next;
    if (next) {
      this.cinematicStartedAt = this.lastElapsed;
      if (this.firstPerson) this.togglePerspective();
    }
    return this.cinematicCamera;
  }

  public toggleCinematicCamera(): boolean {
    return this.setCinematicCamera(!this.cinematicCamera);
  }

  public startRingChallenge(courseId: string): RingChallengeCourse | null {
    const course = RING_COURSES.find((c) => c.id === courseId);
    if (!course || course.destinationId !== this.destination.id) return null;
    this.clearTransientMovementState();
    this.builtBiome.ensureExteriorLandmarks?.();
    const first = course.checkpoints[0];
    // Spawn cleanly ~34m behind first checkpoint facing directly into it
    const spawnDist = course.recommendedVehicle === 'heli' ? 48 : 34;
    const sx = first.x - Math.sin(course.startHeading) * spawnDist;
    const sz = first.z - Math.cos(course.startHeading) * spawnDist;
    const sy =
      course.recommendedVehicle === 'heli'
        ? Math.max(22, first.y - 4)
        : this.builtBiome.getGroundHeight(sx, sz, 0);
    if (course.recommendedVehicle === 'heli') {
      this.playerPos.set(sx, sy, sz);
      this.playerHeading = course.startHeading;
      this.camYaw = course.startHeading + Math.PI;
      this.setVehicleMode('heli');
      this.playerPos.y = sy;
    } else {
      this.teleportToCoords(sx, sy, sz, course.startHeading);
      this.setVehicleMode(course.recommendedVehicle);
    }
    this.ringChallenge.start(course);
    return course;
  }

  public stopRingChallenge(): void {
    this.ringChallenge.stop();
  }

  public triggerSpectacleShow(durationSec = 42): string {
    return this.spectacleShow.trigger(this.destination.id, durationSec);
  }

  public boardPeerVehicle(peerKey: string): { boarded: boolean; name?: string; vehicle?: 'car' | 'heli' } {
    const entry = this.peerRigs.get(peerKey);
    if (!entry || (entry.vehicle !== 'car' && entry.vehicle !== 'heli')) {
      return { boarded: false };
    }
    this.setVehicleMode('none');
    this.aboardSeineBoat = false;
    this.standUpFromSeat(false);
    this.passengerOfPeerKey = peerKey;
    this.pose = 'sit';
    this.currentSpeed = 0;
    this.camDistance = Math.max(this.camDistance, entry.vehicle === 'heli' ? 10.5 : 6.4);
    return { boarded: true, name: entry.name, vehicle: entry.vehicle };
  }

  public exitPeerVehicle(): void {
    if (!this.passengerOfPeerKey) return;
    const peer = this.peerRigs.get(this.passengerOfPeerKey);
    this.passengerOfPeerKey = null;
    this.pose = 'idle';
    if (peer) {
      const yaw = peer.rig.root.rotation.y;
      const sx = peer.rig.root.position.x + Math.cos(yaw) * 2.2;
      const sz = peer.rig.root.position.z - Math.sin(yaw) * 2.2;
      const gy = this.builtBiome.getGroundHeight(sx, sz, 0);
      this.playerPos.set(sx, gy, sz);
      this.resetJump();
    }
  }

  public setBicycleRiding(next: boolean): boolean {
    if (!next) {
      if (this.vehicleMode === 'bike') this.setVehicleMode('none');
      return false;
    }
    return this.setVehicleMode('bike') === 'bike';
  }

  public toggleBicycle(): boolean {
    return this.setBicycleRiding(this.vehicleMode !== 'bike');
  }

  public setBoatViewSpot(spot: BoatViewSpot): boolean {
    if (!this.aboardSeineBoat) return false;
    this.activeBoatSeat = null;
    this.activeWorldSeat = null;
    if (this.pose === 'sit') this.pose = 'idle';
    this.boatWalk = initialBoatState(spot);
    const boat = this.getRiverBoatTransform(this.lastElapsed);
    const c = Math.cos(boat.yaw);
    const s = Math.sin(boat.yaw);
    this.playerPos.set(
      boat.x + this.boatWalk.u * c + this.boatWalk.w * s,
      boat.y + this.boatWalk.y,
      boat.z - this.boatWalk.u * s + this.boatWalk.w * c
    );
    this.playerHeading = (spot === 'stern' ? -Math.PI / 2 : Math.PI / 2) + boat.yaw;
    this.camYaw = this.playerHeading + Math.PI;
    this.camPitch = this.firstPerson ? 0.02 : spot === 'lower' ? 0.04 : 0.14;
    if (spot === 'lower') this.camDistance = Math.min(this.camDistance, 3.4);
    return true;
  }

  public setSeineBoatBoarding(next: boolean, spot: BoatViewSpot = 'upper'): boolean {
    const hasCruise = this.destination.id === 'louvre' || this.destination.id === 'shanghai';
    if (next && !hasCruise) return false;
    this.activeBoatSeat = null;
    this.activeWorldSeat = null;
    this.bridgeCamCeilY = null;
    if (this.pose === 'sit') this.pose = 'idle';
    if (next) {
      this.setBicycleRiding(false);
      this.builtBiome.ensureExteriorLandmarks?.();
      this.aboardSeineBoat = true;
      this.boatWalk = initialBoatState(spot);
      this.resetJump();
      const boat = this.getRiverBoatTransform(this.lastElapsed);
      const c = Math.cos(boat.yaw);
      const s = Math.sin(boat.yaw);
      this.playerPos.set(
        boat.x + this.boatWalk.u * c + this.boatWalk.w * s,
        boat.y + this.boatWalk.y,
        boat.z - this.boatWalk.u * s + this.boatWalk.w * c
      );
      this.playerHeading = (spot === 'stern' ? -Math.PI / 2 : Math.PI / 2) + boat.yaw;
      this.camYaw = this.playerHeading + Math.PI;
      this.camPitch = this.firstPerson ? 0.02 : spot === 'lower' ? 0.04 : 0.14;
      return true;
    }
    if (this.aboardSeineBoat) {
      this.aboardSeineBoat = false;
      const boat = this.getRiverBoatTransform(this.lastElapsed);
      if (this.destination.id === 'shanghai') {
        const [lx, ly, lz, heading] = huangpuLanding(boat.x, boat.z);
        this.teleportToCoords(lx, ly, lz, heading);
      } else {
        const [lx, lz] = seineLanding(boat.x, boat.z);
        this.teleportToCoords(lx, 0, lz, 0);
      }
    }
    return false;
  }

  public toggleSeineBoat(): boolean {
    return this.setSeineBoatBoarding(!this.aboardSeineBoat);
  }

  public pickArtworkAt(ndcX: number, ndcY: number): ArtworkDetail | null {
    this.pickNdc.set(ndcX, ndcY);
    this.pickRaycaster.far = 24;
    this.pickRaycaster.setFromCamera(this.pickNdc, this.camera);
    // Three's recursive raycast also tests hidden floors and distant rooms.
    // Keep opaque occluders, but skip all hidden branches before testing triangles.
    const meshes: THREE.Mesh[] = [];
    this.builtBiome.root.traverseVisible(obj => {
      if (obj instanceof THREE.Mesh) meshes.push(obj);
    });
    const hits = this.pickRaycaster.intersectObjects(meshes, false);
    let firstSolidDist = Infinity;
    for (const hit of hits) {
      if (hit.distance < 0.12) continue;
      if (hit.distance > firstSolidDist + 0.36) break;
      const obj = hit.object;
      const sheetArts = obj.userData?.sheetArtworks as (ArtworkDetail | undefined)[] | undefined;
      if (sheetArts && typeof hit.faceIndex === 'number') {
        const picked = sheetArts[Math.floor(hit.faceIndex / 2)];
        if (picked) return picked;
      }
      let cur: THREE.Object3D | null = obj;
      while (cur && cur !== this.builtBiome.root) {
        if (cur.userData?.inspectArtwork) {
          const art = cur.userData.inspectArtwork as ArtworkDetail;
          const { x, y, z } = this.playerPos;
          if (art.id === 'art-mona_lisa' && !atRail(x, y, z)) return null;
          return art;
        }
        cur = cur.parent;
      }
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const opaque = mats.some((m) => m && (!m.transparent || m.opacity > 0.72));
        if (opaque && hit.distance < firstSolidDist) {
          firstSolidDist = hit.distance;
        }
      }
    }
    return null;
  }
  private daruPitch() {
    const {x,y,z}=this.playerPos;
    if(this.destination.id==='louvre'&&x>=49&&x<=71&&Math.abs(z-75)<4.1&&y>=0)
      return this.firstPerson ? (x<65 ? -.39 : -.337) : -.21;
  }
  public tripod: number | null = null;
  public takingPhoto = false;
  public togglePerspective(){
    if (this.takingPhoto) return;
    this.firstPerson=!this.firstPerson;
    this.syncCameraProjection(this.camera.aspect);
    this.playerRig.root.visible=this.showPlayer&&!this.firstPerson;
    this.camPitch=this.daruPitch() ?? (this.firstPerson?0:.16);
  }
  private clearTransientMovementState(): void {
    this.exitPeerVehicle();
    this.setVehicleMode('none');
    this.aboardSeineBoat = false;
    this.activeWorldSeat = null;
    this.activeBoatSeat = null;
    this.nearbySeatLabel = null;
    this.bridgeCamCeilY = null;
    this.pearlElevatorCooldown = 0;
  }
  public dispose(){
    this.shower?.geometry.dispose();
    this.shower?.material.dispose();
    this.cloudNoise.dispose();
    this.dead = true;
    clearTimeout(this.npcTimer);
    for(const slot of ['Day','Sunset','Night'])this.skyMat.uniforms['u'+slot+'SkyMap'].value.dispose();
    this.setFootprints([]);
    this.audience?.dispose();
    if (this.bikeMesh) {
      this.bikeMesh.group.removeFromParent();
      disposeObjectTree(this.bikeMesh.group);
      this.bikeMesh = undefined;
    }
    if (this.carMesh) {
      this.carMesh.group.removeFromParent();
      disposeObjectTree(this.carMesh.group);
      this.carMesh = undefined;
    }
    if (this.heliMesh) {
      this.heliMesh.group.removeFromParent();
      disposeObjectTree(this.heliMesh.group);
      this.heliMesh = undefined;
    }
    this.ringChallenge.dispose();
    this.spectacleShow.dispose();
    disposeObjectTree(this.hotspotBeacons);
    this.hotspotBeacons.clear();
    if (this.citywalkGroup) {
      disposeObjectTree(this.citywalkGroup);
      this.citywalkGroup.removeFromParent();
      this.citywalkGroup = null;
      this.citywalkLine = null;
      this.citywalkRing = null;
    }
    disposeTravelerRig(this.playerRig);
    for (const entry of this.peerRigs.values()) {
      if (entry.peerCar) {
        entry.peerCar.group.removeFromParent();
        disposeObjectTree(entry.peerCar.group);
        entry.peerCar = undefined;
      }
      if (entry.peerHeli) {
        entry.peerHeli.group.removeFromParent();
        disposeObjectTree(entry.peerHeli.group);
        entry.peerHeli = undefined;
      }
      disposeTravelerRig(entry.rig);
    }
    this.peerRigs.clear();
    this.builtBiome.dispose(); this.npcCrowd.clear();
    disposeObjectTree(this.skyGroup);
    this.skyGroup.clear();
    if (this.particlePoints) disposeObjectTree(this.particlePoints);
    this.waterMirror.material.uniforms.normalSampler.value?.dispose();
    this.waterMirror.geometry.dispose();
    (this.waterMirror.material as THREE.Material).dispose();
    (this.waterMirror as unknown as { renderTarget?: THREE.WebGLRenderTarget }).renderTarget?.dispose();
  }
  private starPoints: THREE.Points;
  private starMat: THREE.ShaderMaterial;
  private constellationLines: THREE.LineSegments;
  private constellationMat: THREE.LineBasicMaterial;
  private shootingStarLine: THREE.Line;
  private shootingStarTimer = 0;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  private builtBiome: BuiltWorldBiome;
  private hotspotBeacons: THREE.Group;
  private citywalkGroup: THREE.Group | null = null;
  private citywalkLine: THREE.Line | null = null;
  private citywalkRing: THREE.Mesh | null = null;
  private citywalkTarget: { x: number; y: number; z: number } | null = null;

  private particlePoints: THREE.Points;
  private particleMat: THREE.PointsMaterial;
  private particlePositions: Float32Array;
  private currentSeason: SeasonId;

  private playerRig: TravelerRig;
  private avatarConfig: AvatarConfig;
  private playerPos = new THREE.Vector3(0, 0, 20);
  private playerVelY = 0;
  private airHeight = 0;
  private playerHeading = 0;
  private currentSpeed = 0;
  private speedMultiplier = 1.0;
  private moveDirection = new THREE.Vector3(0, 0, 1);
  private stepDistAccum = 0;
  private pose: TravelerPose = 'idle';
  private emoteTimer = 0;

  private camYaw = 0;
  private camPitch = 0.21;
  private camDistance = 4.45;
  private liveCamDist = 4.45;
  private baseRoamFov = 40;
  private manualFovOverride: number | null = null;

  public syncCameraProjection(aspect: number): void {
    const safeAspect = Math.max(0.35, aspect || 1);
    this.camera.aspect = safeAspect;
    // Desktop uses a flattering 52mm cinematic lens (vertical FOV 40°) for zero wide-angle distortion;
    // narrow mobile portrait screens widen smoothly to 58° so full architecture + 7.5-head silhouette fit gracefully.
    const portraitFactor = THREE.MathUtils.clamp((1.0 - safeAspect) / 0.55, 0, 1);
    this.baseRoamFov = THREE.MathUtils.lerp(40, 58, portraitFactor);
    if (!this.portraitInspect && this.manualFovOverride === null) {
      this.camera.fov = this.baseRoamFov;
    }
    this.camera.updateProjectionMatrix();
  }
  private lastManualOrbitAt = 0;
  private localChatTimer = 0;

  private footprintGroup: THREE.Group;
  private footprintItems: FootprintItem[] = [];
  private npcCrowd: NpcCrowdManager;
  private peerGroup: THREE.Group;
  private peerRigs: Map<string, LivePeerEntry> = new Map();

  constructor(aspect: number, initialDest: DestinationConfig, initialAvatar: AvatarConfig) {
    this.destination = initialDest;
    this.avatarConfig = initialAvatar;
    this.currentSeason = initialDest.recommendedSeason;

    this.scene = new THREE.Scene();
    // Realistic atmospheric distance haze supporting 34km real DEM mountains (Mount Fuji, Tromso Fjords!)
    this.scene.fog = new THREE.FogExp2('#9ec5e8', 0.000055);

    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.22, 45000);
    this.syncCameraProjection(aspect);

    // 1. Real 360° Photographic Equirectangular Sky Dome (PolyHaven Pure-Sky + ESO Milky Way) + Aurora + Stars
    // Start texture requests on the first frame that can see the sky.
    const skyLoader = new THREE.TextureLoader();
    const applySkyFiltering = (t: THREE.Texture): THREE.Texture => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      return t;
    };
    const makePlaceholderSky = (hex: string): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      const ctx2 = c.getContext('2d')!;
      ctx2.fillStyle = hex;
      ctx2.fillRect(0, 0, 4, 4);
      return applySkyFiltering(new THREE.CanvasTexture(c)) as THREE.CanvasTexture;
    };

    this.skyMat = createSkyDomeMaterial({
      daySkyMap: makePlaceholderSky('#74a8dc'),
      sunsetSkyMap: makePlaceholderSky('#c98364'),
      nightSkyMap: makePlaceholderSky('#081022'),
    });
    this.skyMat.uniforms.uCloudNoise={value:this.cloudNoise};
    const loaded=new Set<string>();
    const retry = new Map<string,number>();
    const request=(slot:string)=>{
      if(loaded.has(slot) || (retry.get(slot) ?? 0)>performance.now())return;
      loaded.add(slot);
      const uniform=this.skyMat.uniforms['u'+slot+'SkyMap'];
      skyLoader.load('./textures/sky/sky_'+slot.toLowerCase()+'_2k.jpg', texture=>{
        if (this.dead) { texture.dispose(); return; }
        uniform.value.dispose();
        uniform.value=applySkyFiltering(texture);
      }, undefined, ()=>{
        loaded.delete(slot);
        retry.set(slot,performance.now()+15000);
      });
    };
    // Prefetch neighbouring slots only as the simulated sun approaches twilight.
    // Night sky is rendered physically in GLSL (moon, moonlit clouds, urban glow & pinpoint 3D stars),
    // so we no longer download the heavy starry wallpaper texture.
    this.loadSky=(hour)=>{
      if(hour>=6.8&&hour<17.5 && (this.destination.id!=='louvre' || this.weather==='clear'))request('Day');
      if((hour>=4.7&&hour<8.1)||(hour>=16&&hour<20.1))request('Sunset');
    };
    this.scene.add(this.skyGroup);
    this.skyMat.fog = false;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(38000, 56, 36), this.skyMat);
    this.skyGroup.add(skyDome);

    this.auroraMat = createAuroraDomeMaterial();
    this.auroraMat.fog = false;
    this.auroraDome = new THREE.Mesh(new THREE.SphereGeometry(36000, 64, 32), this.auroraMat);
    this.skyGroup.add(this.auroraDome);

    const { stars, mat: sMat } = this.buildNightSkyStars();
    this.starPoints = stars;
    this.starMat = sMat;
    this.skyGroup.add(this.starPoints);

    const { lines: cLines, mat: cMat } = this.buildConstellations();
    this.constellationLines = cLines;
    this.constellationMat = cMat;
    this.constellationLines.visible = true;
    this.skyGroup.add(this.constellationLines);

    const shootGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 12000, 9000),
      new THREE.Vector3(1400, 11200, 9000),
    ]);
    this.shootingStarLine = new THREE.Line(
      shootGeo,
      new THREE.LineBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        fog: false,
      })
    );
    this.skyGroup.add(this.shootingStarLine);

    // 2. Dynamic Sun & Hemisphere Lighting
    this.hemiLight = new THREE.HemisphereLight('#d6ebff', '#5c5346', 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff4dc', 2.3);
    this.sunLight.castShadow = true;
    const shadowSize = 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 140;
    const d = 15;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.015;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3. Real Planar-Mirror Physical Water (256x256 FBO + frame-throttled reflection pass for 2x GPU speedup!)
    const waterGeo = new THREE.PlaneGeometry(24000, 24000);
    this.waterMirror = new Water(waterGeo, {
      textureWidth: 256,
      textureHeight: 256,

      sunDirection: new THREE.Vector3(0.4, 0.25, 0.8),
      sunColor: 0xfff1d0,
      waterColor: 0x0b3c5d,
      distortionScale: 2.8,
      fog: true,
    });
    const origWaterBeforeRender = this.waterMirror.onBeforeRender;
    this.waterMirror.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      this.waterFrameParity = (this.waterFrameParity + 1) & 3;
      // Update planar reflection every 2nd frame (every 4th in economy tier) — slashes GPU scene re-render overhead
      const stride = this.economy ? 4 : 2;
      if (this.waterFrameParity % stride !== 0) return;
      origWaterBeforeRender.call(this.waterMirror, renderer, scene, camera, geometry, material, group);
    };
    this.waterMirror.rotation.x = -Math.PI / 2;
    this.waterMirror.position.set(
      0,
      initialDest.waterLevel,
      initialDest.biomeType === 'shanghai_metropolis' ? 0 : 12018
    );
    this.scene.add(this.waterMirror);
    this.selectWater(initialDest);

    // Timed Checkpoint Ring Challenges & Synchronized Spectacle Shows
    this.scene.add(this.ringChallenge.group);
    this.scene.add(this.spectacleShow.group);

    // 4. Soft Organic Seasonal Atmospheric Particles (no square pixels!)
    const pCount = 360;
    this.particlePositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.particlePositions[i * 3] = (Math.random() - 0.5) * 90;
      this.particlePositions[i * 3 + 1] = Math.random() * 18;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 0.17,
      map: createSoftParticleSprite(),
      color: '#ffd6e0',
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      alphaTest: 0.02,
    });
    this.particlePoints = new THREE.Points(pGeo, this.particleMat);
    this.scene.add(this.particlePoints);

    // 5. Real-World GIS + Architectural Biome, Hotspots, Footprints & Peers
    this.builtBiome = buildWorldBiome(initialDest);
    this.scene.add(this.builtBiome.root);

    this.hotspotBeacons = new THREE.Group();
    this.scene.add(this.hotspotBeacons);
    this.rebuildHotspotMarkers();

    this.footprintGroup = new THREE.Group();
    this.scene.add(this.footprintGroup);

    // 5b. Autonomous Photogrammetry Passersby & Museum Visitors (staggered 1.8s after boot so player's own avatar renders first!)
    this.npcCrowd = new NpcCrowdManager();
    this.scene.add(this.npcCrowd.group);
    this.npcTimer=window.setTimeout(() => {
      if (this.destination.id === initialDest.id) {
        this.npcCrowd.rebuildForDestination(this.destination, this.builtBiome);
      }
    }, initialDest.id === 'louvre' && slowLink() ? 4500 : 1800);

    // 5c. Real-Time Online Multiplayer Friends
    this.peerGroup = new THREE.Group();
    this.scene.add(this.peerGroup);

    // 6. Photorealistic Rigged Human Traveler
    this.playerRig = buildTravelerRig(initialAvatar, false);
    this.scene.add(this.playerRig.root);

    this.respawnAtDestination(initialDest);
    this.setSeason(this.currentSeason);
  }

  private buildNightSkyStars(): { stars: THREE.Points; mat: THREE.ShaderMaterial } {
    // Realistic astronomical star catalog: 1,650 stars with power-law magnitude distribution,
    // soft circular pinpoint sprites, subtle twinkling, and urban light-pollution horizon extinction.
    const count = 1650;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const mags = new Float32Array(count);
    const phases = new Float32Array(count);
    const starTints = [
      new THREE.Color('#c8dcff'), // O/B blue-white
      new THREE.Color('#eef4ff'), // A white
      new THREE.Color('#fff7e8'), // F/G warm white
      new THREE.Color('#ffdcb5'), // K pale amber
    ];
    let seed = 42197;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const u = 0.07 + rand() * 0.93;
      const phi = Math.acos(u);
      const r = 34000;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = starTints[Math.floor(rand() * starTints.length)];
      // Power-law astronomical magnitude: ~40 crisp bright stars, hundreds of delicate dim stars
      const bright = Math.pow(rand(), 4.2);
      const lum = 0.22 + bright * 0.78;
      cols[i * 3] = c.r * lum;
      cols[i * 3 + 1] = c.g * lum;
      cols[i * 3 + 2] = c.b * lum;
      sizes[i] = 1.6 + bright * 3.8;
      mags[i] = bright;
      phases[i] = rand() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aMag', new THREE.BufferAttribute(mags, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uUrbanGlow: { value: 0.9 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aMag;
        attribute float aPhase;
        uniform float uTime;
        uniform float uUrbanGlow;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 dir = normalize(position);
          // Atmospheric & urban light-pollution horizon extinction
          float elevMask = smoothstep(0.08 + uUrbanGlow * 0.14, 0.42 + uUrbanGlow * 0.20, dir.y);
          // In bright cities only the brightest ~1st/2nd magnitude stars pierce the skyglow
          float cityThreshold = mix(0.0, 0.24, uUrbanGlow);
          float magMask = smoothstep(cityThreshold, cityThreshold + 0.35, aMag);
          float twinkle = 0.84 + 0.16 * sin(uTime * (1.2 + aMag * 2.1) + aPhase);
          vColor = color;
          vAlpha = elevMask * magMask * twinkle;
          gl_PointSize = aSize * uPixelRatio * (0.85 + 0.15 * twinkle);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          // Pinpoint bright core + soft optical Airy halo (never a square block)
          float core = smoothstep(0.24, 0.0, dist);
          float halo = smoothstep(0.5, 0.08, dist) * 0.42;
          float alpha = (core + halo) * vAlpha * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * (1.0 + core * 0.6), alpha);
        }
      `,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    return { stars: new THREE.Points(geo, mat), mat };
  }

  private buildConstellations(): { lines: THREE.LineSegments; mat: THREE.LineBasicMaterial } {
    const toDome = (azDeg: number, altDeg: number): THREE.Vector3 => {
      const az = (azDeg * Math.PI) / 180;
      const alt = (altDeg * Math.PI) / 180;
      const r = 33000;
      return new THREE.Vector3(
        r * Math.cos(alt) * Math.sin(az),
        r * Math.sin(alt),
        r * Math.cos(alt) * Math.cos(az)
      );
    };

    const bigDipper = [
      toDome(-35, 52), toDome(-27, 54), toDome(-21, 50), toDome(-14, 48),
      toDome(-13, 41), toDome(-4, 42), toDome(-3, 49),
    ];
    const orion = [
      toDome(155, 52), toDome(168, 50), toDome(160, 41), toDome(163, 40),
      toDome(166, 39), toDome(157, 30), toDome(170, 29),
    ];
    const cassiopeia = [
      toDome(32, 58), toDome(38, 53), toDome(43, 56), toDome(48, 51), toDome(54, 57),
    ];

    const segs: THREE.Vector3[] = [
      bigDipper[0], bigDipper[1], bigDipper[1], bigDipper[2], bigDipper[2], bigDipper[3],
      bigDipper[3], bigDipper[4], bigDipper[4], bigDipper[5], bigDipper[5], bigDipper[6],
      bigDipper[6], bigDipper[3],
      orion[0], orion[2], orion[1], orion[4], orion[2], orion[3], orion[3], orion[4],
      orion[2], orion[5], orion[4], orion[6], orion[5], orion[6], orion[0], orion[1],
      cassiopeia[0], cassiopeia[1], cassiopeia[1], cassiopeia[2],
      cassiopeia[2], cassiopeia[3], cassiopeia[3], cassiopeia[4],
    ];

    const geo = new THREE.BufferGeometry().setFromPoints(segs);
    const mat = new THREE.LineBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    return { lines: new THREE.LineSegments(geo, mat), mat };
  }

  private selectWater(dest:DestinationConfig){
    this.waterMirror.visible=dest.biomeType!=='parisian_plaza';
    const normals=this.waterMirror.material.uniforms.normalSampler;
    if(this.waterMirror.visible&&!normals.value){
      normals.value=new THREE.TextureLoader().load('./textures/waternormals.jpg',tex=>{
        if (this.dead) { tex.dispose(); return; }
        tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
      });
    }
  }

  public loadDestination(dest: DestinationConfig): void {
    this.clearTransientMovementState();
    this.ringChallenge.stop();
    this.ringChallenge.stop();
    this.setCitywalkTarget(null);
    this.setFootprints([]);
    this.audience?.dispose();
    this.audience = undefined;
    this.destination = dest;
    this.scene.remove(this.builtBiome.root);
    this.builtBiome.dispose();
    clearTimeout(this.npcTimer);
    this.selectWater(dest);
    this.builtBiome = buildWorldBiome(dest);
    this.scene.add(this.builtBiome.root);
    this.waterMirror.position.set(
      0,
      dest.waterLevel,
      dest.biomeType === 'shanghai_metropolis' ? 0 : 12018
    );
    this.rebuildHotspotMarkers();
    this.npcCrowd.rebuildForDestination(dest, this.builtBiome);
    // Clear remote rigs from previous destination; active peers in new destination re-populate immediately
    for (const entry of this.peerRigs.values()) disposeTravelerRig(entry.rig);
    this.peerGroup.clear();
    this.peerRigs.clear();
    this.respawnAtDestination(dest);
    this.builtBiome.applySeason(this.currentSeason);
  }

  private respawnAtDestination(dest: DestinationConfig): void {
    const [sx, syHint, sz] = dest.spawnPoint;
    const sy = this.builtBiome.getGroundHeight(sx, sz, syHint);
    this.currentSpeed=0;
    this.playerPos.set(sx, sy, sz);
    this.resetJump();
    this.playerHeading = dest.spawnHeading;
    this.camYaw = dest.spawnHeading + Math.PI;
    this.camPitch = this.firstPerson
      ? 0
      : dest.id === 'louvre'
      ? -0.025
      : dest.id === 'shanghai'
      ? -0.155
      : 0.22;
    (this.scene.fog as THREE.FogExp2).density=dest.id==='louvre'?.00053:.000055;
    this.pose = 'idle';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerHeading;
  }

  public teleportToCoords(x: number, yHint: number, z: number, heading?: number): void {
    this.exitPeerVehicle();
    this.aboardSeineBoat = false;
    this.activeBoatSeat = null;
    this.activeWorldSeat = null;
    this.bridgeCamCeilY = null;
    if (Math.abs(yHint) > 1.5 || (Math.abs(x) < 160 && Math.abs(z) < 145 && yHint < -1)) {
      this.setVehicleMode('none');
    }
    const safe = this.builtBiome.resolveMovement(x, z, x, z, 0.46, yHint);
    const sy = this.builtBiome.getGroundHeight(safe.x, safe.z, yHint);
    this.playerPos.set(safe.x, sy, safe.z);
    this.currentSpeed=0;
    this.camPitch =
      this.daruPitch() ??
      (this.firstPerson
        ? 0
        : this.destination.id === 'louvre'
        ? yHint > 5
          ? -0.07
          : -0.025
        : this.destination.id === 'shanghai'
        ? yHint > 160
          ? 0.34
          : -0.145
        : 0.12);
    this.resetJump();
    if (typeof heading === 'number') {
      this.playerHeading = heading;
      this.camYaw = heading + Math.PI;
    }
    this.pose = 'idle';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerHeading;
  }

  private rebuildHotspotMarkers(): void {
    disposeObjectTree(this.hotspotBeacons);
    this.hotspotBeacons.clear();
    if (this.citywalkGroup) {
      disposeObjectTree(this.citywalkGroup);
      this.citywalkGroup.removeFromParent();
      this.citywalkGroup = null;
      this.citywalkLine = null;
      this.citywalkRing = null;
    }
    const accent = new THREE.Color(this.destination.accentHex);
    for (const hs of this.destination.hotspots) {
      const [hx, hyHint, hz] = hs.position;
      const hy = this.builtBiome.getGroundHeight(hx, hz, hyHint + 0.25);

      const g = new THREE.Group();
      g.position.set(hx, hy + 0.06, hz);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.08, 32),
        new THREE.MeshBasicMaterial({
          color: accent,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      g.add(ring);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      crystal.position.y = 1.35;
      g.add(crystal);

      g.userData = { crystal, ring };
      this.hotspotBeacons.add(g);
    }
  }

  public updateAvatar(config: AvatarConfig): void {
    const prevVehicle = this.vehicleMode;
    this.ridingBike = false;
    this.avatarConfig = config;
    // Detach mounted vehicles BEFORE disposing playerRig so vehicle meshes aren't disposed prematurely
    if (this.bikeMesh) {
      this.bikeMesh.group.removeFromParent();
      disposeObjectTree(this.bikeMesh.group);
      this.bikeMesh = undefined;
    }
    if (this.carMesh) this.carMesh.group.removeFromParent();
    if (this.heliMesh) this.heliMesh.group.removeFromParent();
    disposeTravelerRig(this.playerRig);
    this.playerRig = buildTravelerRig(config, false);
    this.playerRig.root.visible = this.showPlayer&&!this.firstPerson;
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerHeading;
    this.scene.add(this.playerRig.root);
    if (prevVehicle === 'bike') {
      this.setVehicleMode('bike');
    } else if (prevVehicle === 'car' && this.carMesh) {
      this.playerRig.root.add(this.carMesh.group);
      this.carMesh.group.visible = true;
    } else if (prevVehicle === 'heli' && this.heliMesh) {
      this.playerRig.root.add(this.heliMesh.group);
      this.heliMesh.group.visible = true;
    }
  }

  public setPlayerVisible(visible: boolean): void {
    this.showPlayer=visible; this.playerRig.root.visible = visible&&!this.firstPerson;
  }

  public setInspectCameraView(view: 'portrait' | 'fullbody' | 'roam'): void {
    this.firstPerson = false;
    this.tripod = null;
    this.showPlayer = true;
    this.manualFovOverride = null;
    if (view === 'portrait') {
      // 68mm portrait telephoto lens (FOV 31° @ 1.94m): flattering DSLR facial proportions with ZERO wide-angle distortion!
      this.portraitInspect = true;
      this.setCameraFov(31);
      this.camYaw = this.playerHeading + 0.22;
      this.camPitch = 0.032;
      this.camDistance = 1.94;
      this.liveCamDist = 1.94;
    } else if (view === 'fullbody') {
      // 58mm editorial full-body lens (FOV 36° @ 3.45m)
      this.portraitInspect = true;
      this.setCameraFov(36);
      this.camYaw = this.playerHeading + 0.26;
      this.camPitch = 0.04;
      this.camDistance = 3.45;
      this.liveCamDist = 3.45;
    } else {
      this.portraitInspect = false;
      this.setCameraFov(this.baseRoamFov);
      this.camYaw = this.playerHeading + Math.PI;
      this.camPitch =
        this.destination.id === 'shanghai'
          ? -0.12
          : this.destination.id === 'louvre'
          ? -0.02
          : 0.12;
      this.camDistance = 3.85;
      this.liveCamDist = 3.85;
    }
    this.playerRig.root.visible = true;
  }

  public setCitywalkTarget(target: { x: number; y: number; z: number } | null): void {
    this.citywalkTarget = target ? { ...target } : null;
    if (!target) {
      if (this.citywalkGroup) this.citywalkGroup.visible = false;
      return;
    }
    if (!this.citywalkGroup) {
      const g = new THREE.Group();
      g.name = 'citywalk-3d-guide';
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 36, 16, 1, true), beamMat);
      beam.position.y = 18;
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.24;
      const beacon = new THREE.Group();
      beacon.name = 'citywalk-beacon';
      beacon.add(beam, ring);
      g.add(beacon);

      const linePos = new Float32Array(24 * 3);
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      line.frustumCulled = false;
      g.add(line);
      this.scene.add(g);
      this.citywalkGroup = g;
      this.citywalkLine = line;
      this.citywalkRing = ring;
    }
    const beacon = this.citywalkGroup.getObjectByName('citywalk-beacon');
    if (beacon) {
      const gy = this.builtBiome.getGroundHeight(target.x, target.z, target.y);
      beacon.position.set(target.x, gy, target.z);
    }
    this.citywalkGroup.visible = true;
  }

  public setConstellationsVisible(visible: boolean): void {
    this.constellationsEnabled = visible;
  }

  public setSeason(season: SeasonId): void {
    this.currentSeason = season;
    this.builtBiome.applySeason(season);

    if (season === 'spring') {
      this.particleMat.color.set('#ffb3c6');
      this.particleMat.size = 0.17;
      this.skyMat.uniforms.uSeasonTint.value.set(1.0, 1.02, 1.04);
    } else if (season === 'summer') {
      this.particleMat.color.set('#d9f99d');
      this.particleMat.size = 0.14;
      this.skyMat.uniforms.uSeasonTint.value.set(0.96, 1.02, 1.08);
    } else if (season === 'autumn') {
      this.particleMat.color.set('#f59e0b');
      this.particleMat.size = 0.18;
      this.skyMat.uniforms.uSeasonTint.value.set(1.04, 0.99, 0.95);
    } else {
      this.particleMat.color.set('#ffffff');
      this.particleMat.size = 0.17;
      this.skyMat.uniforms.uSeasonTint.value.set(0.94, 0.99, 1.08);
    }
  }

  private resetJump(): void {
    this.playerVelY = 0;
    this.airHeight = 0;
  }

  private standUpFromSeat(snapToStandPos = true): void {
    if (this.activeBoatSeat) {
      const seat = this.activeBoatSeat;
      this.activeBoatSeat = null;
      if (snapToStandPos && this.aboardSeineBoat) {
        const next: BoatWalkState = {
          u: seat.standU,
          w: seat.standW,
          y: seat.deckY,
          deck: seat.deck,
          stair: null,
          zone: '',
        };
        next.zone = boatZoneLabel(next);
        this.boatWalk = next;
        const boat = this.getRiverBoatTransform(this.lastElapsed);
        const c = Math.cos(boat.yaw);
        const s = Math.sin(boat.yaw);
        this.playerPos.set(
          boat.x + next.u * c + next.w * s,
          boat.y + next.y,
          boat.z - next.u * s + next.w * c
        );
      }
    }
    if (this.activeWorldSeat) {
      const seat = this.activeWorldSeat;
      this.activeWorldSeat = null;
      if (snapToStandPos && !this.aboardSeineBoat) {
        const safe = this.builtBiome.resolveMovement(
          seat.x,
          seat.z,
          seat.standX,
          seat.standZ,
          0.46,
          seat.y
        );
        const gy = this.builtBiome.getGroundHeight(safe.x, safe.z, seat.y);
        this.playerPos.set(safe.x, gy, safe.z);
      }
    }
    if (this.pose === 'sit') {
      this.pose = 'idle';
    }
  }

  public sitOnNearestSeat(): { seated: boolean; label: string | null } {
    // 1. If currently co-riding a friend's vehicle, hop out cleanly
    if (this.passengerOfPeerKey) {
      this.exitPeerVehicle();
      return { seated: false, label: null };
    }
    // 2. If driving own car or helicopter, pressing F exits vehicle
    if (this.vehicleMode === 'car' || this.vehicleMode === 'heli') {
      this.setVehicleMode('none');
      return { seated: false, label: null };
    }
    // 3. If standing near a friend driving a car or helicopter, board their passenger seat!
    if (this.nearbyRidePeer && this.pose !== 'sit') {
      const r = this.boardPeerVehicle(this.nearbyRidePeer.key);
      if (r.boarded) {
        return {
          seated: true,
          label: `${r.name} 的${r.vehicle === 'heli' ? '观光直升机副驾' : '敞篷车副驾'}`,
        };
      }
    }
    if (this.pose === 'sit' || this.activeBoatSeat || this.activeWorldSeat) {
      this.standUpFromSeat(true);
      this.emoteTimer = 0;
      return { seated: false, label: null };
    }
    if (this.aboardSeineBoat) {
      if (this.boatWalk.stair) {
        return { seated: false, label: null };
      }
      const seat = findNearestBoatSeat(this.boatWalk, 4.5);
      if (seat) {
        this.activeBoatSeat = seat;
        this.activeWorldSeat = null;
        const next: BoatWalkState = {
          u: seat.u,
          w: seat.w,
          y: seat.deckY,
          deck: seat.deck,
          stair: null,
          zone: '',
        };
        next.zone = boatZoneLabel(next);
        this.boatWalk = next;
        const boat = this.getRiverBoatTransform(this.lastElapsed);
        const c = Math.cos(boat.yaw);
        const s = Math.sin(boat.yaw);
        this.playerPos.set(
          boat.x + seat.u * c + seat.w * s,
          boat.y + seat.deckY,
          boat.z - seat.u * s + seat.w * c
        );
        this.playerHeading = seat.localHeading + boat.yaw;
        this.pose = 'sit';
        this.currentSpeed = 0;
        this.emoteTimer = 0;
        return { seated: true, label: seat.label };
      }
      this.pose = 'sit';
      this.emoteTimer = 0;
      return { seated: true, label: null };
    }
    this.setBicycleRiding(false);
    const worldSeat = this.builtBiome.findNearestSeat?.(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      3.0
    );
    if (worldSeat) {
      this.activeWorldSeat = worldSeat;
      this.activeBoatSeat = null;
      this.resetJump();
      this.playerPos.set(worldSeat.x, worldSeat.y, worldSeat.z);
      this.playerHeading = worldSeat.heading;
      this.pose = 'sit';
      this.currentSpeed = 0;
      this.emoteTimer = 0;
      return { seated: true, label: worldSeat.label };
    }
    this.pose = 'sit';
    this.emoteTimer = 0;
    return { seated: true, label: null };
  }

  public requestJump(): void {
    if (this.vehicleMode === 'heli') return; // Space climbs in helicopter mode
    if (this.vehicleMode === 'car') {
      this.honkVehicleHorn();
      return;
    }
    if (this.passengerOfPeerKey) {
      this.exitPeerVehicle();
      return;
    }
    if (this.pose === 'sit' || this.activeBoatSeat || this.activeWorldSeat) {
      this.standUpFromSeat(true);
      return;
    }
    if (this.airHeight > 0 || this.playerVelY !== 0) return;
    if (this.destination.id === 'louvre' && immersion(this.playerPos) >= 0.2) return;
    this.playerVelY = 5;
  }

  public triggerPose(nextPose: TravelerPose): { seated?: boolean; label?: string | null } {
    if (nextPose === 'sit') {
      return this.sitOnNearestSeat();
    } else {
      this.standUpFromSeat(false);
      this.pose = nextPose;
      this.emoteTimer = 3.0;
      if (nextPose === 'wave') {
        this.npcCrowd.onPlayerWave(this.playerPos);
        this.builtBiome.notifyPedestrians?.(this.playerPos.x, this.playerPos.z, 15);
      }
      return {};
    }
  }

  public showLocalChatBubble(message: string): void {
    setRigChatBubble(this.playerRig, message);
    this.localChatTimer = 6.5;
  }

  public showPeerChatBubble(clientKey: string, message: string): void {
    const entry = this.peerRigs.get(clientKey);
    if (entry) {
      entry.chatText = message;
      entry.chatExpiresAt = performance.now() + 6500;
      setRigChatBubble(entry.rig, message);
    }
  }

  public teleportNearPeer(peer: PeerTraveler): void {
    this.clearTransientMovementState();
    const offsetAngle = peer.rotY + Math.PI * 0.45;
    const desiredX = peer.x + Math.sin(offsetAngle) * 1.45;
    const desiredZ = peer.z + Math.cos(offsetAngle) * 1.45;
    const safe = this.builtBiome.resolveMovement(peer.x, peer.z, desiredX, desiredZ, 0.48, peer.y);
    const gy = this.builtBiome.getGroundHeight(safe.x, safe.z, peer.y);
    this.playerPos.set(safe.x, gy, safe.z);
    this.resetJump();
    this.playerHeading = peer.rotY;
    this.camYaw = peer.rotY + Math.PI;
    this.pose = 'idle';
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerHeading;
  }

  get viewpoint() {
    const {x,y,z} = this.playerPos;
    return { x, y: y - this.airHeight, z, heading: this.playerHeading, yaw: this.camYaw,
      pitch: this.camPitch, zoom: this.camDistance, first: this.firstPerson };
  }

  restoreView(v: OpenWorldController['viewpoint']) {
    this.firstPerson = v.first === true;
    this.playerRig.root.visible = this.showPlayer && !this.firstPerson;
    this.teleportToCoords(v.x, v.y, v.z, v.heading);
    this.camYaw = v.yaw;
    this.camPitch = THREE.MathUtils.clamp(v.pitch, -1.48, 1.52);
    this.liveCamDist = this.camDistance = THREE.MathUtils.clamp(v.zoom, 1.8, 88.0);
  }

  canWalk(x: number, z: number, y: number, tx: number, tz: number, ty: number) {
    const q = this.builtBiome.resolveMovement(x,z,tx,tz,0.46,y);
    return Math.hypot(q.x-tx,q.z-tz)<0.04 && Math.abs(this.builtBiome.getGroundHeight(tx,tz,ty)-ty)<0.2;
  }

  private safeFootprint(fp:FootprintItem){
    if(this.destination.id!=='louvre')return fp;
    let y = fp.posY;
    if (y == null) {
      // Old records cannot distinguish stacked rooms. Infer only a unique interior.
      const candidates = rooms.filter(r => inside(r.box,fp.posX,fp.posZ));
      y = candidates.length === 1 && Math.abs(fp.posZ) > 20 ? levels[candidates[0].floor] : 0;
    }
    const {x,z}=this.builtBiome.resolveMovement(fp.posX,fp.posZ,fp.posX,fp.posZ,.46,y);
    return {...fp,posX:x,posZ:z,posY:this.builtBiome.getGroundHeight(x,z,y)};
  }

  public setFootprints(items: FootprintItem[]): void {
    // Likes and other metadata changes keep the same geometry.
    if (items.length === this.footprintItems.length && items.every((fp, i) => {
      const prev = this.footprintItems[i];
      return fp.id === prev.id && fp.posX === prev.posX && fp.posZ === prev.posZ && fp.posY === prev.posY;
    })) {
      this.footprintItems = items;
      return;
    }
    items=items.map(fp=>this.safeFootprint(fp));
    this.footprintItems = items;
    for (const marker of this.footprintGroup.children) {
      for (const mesh of marker.children) if (mesh instanceof THREE.Mesh) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    this.footprintGroup.clear();

    for (const item of items) {
      const gy = this.builtBiome.getGroundHeight(item.posX, item.posZ, item.posY ?? 0);
      const g = new THREE.Group();
      g.position.set(item.posX, gy, item.posZ);

      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 0.44, 14),
        new THREE.MeshPhysicalMaterial({
          color: '#7dd3fc',
          emissive: new THREE.Color('#38bdf8'),
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.85,
          roughness: 0.08,
        })
      );
      bottle.position.y = 0.3;
      g.add(bottle);

      const starCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      starCore.position.y = 0.34;
      g.add(starCore);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.4, 24),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.03;
      g.add(halo);

      g.userData = { footprintId: item.id, starCore, bottle };
      this.footprintGroup.add(g);
    }
  }

  public teleportToFootprint(fp: FootprintItem): void {
    this.clearTransientMovementState();
    if(this.destination.id==='louvre'){
      const safe=this.safeFootprint(fp);
      this.teleportToCoords(safe.posX,safe.posY ?? 0,safe.posZ);
      return;
    }
    this.teleportToCoords(fp.posX + 1.1, fp.posY ?? 0, fp.posZ + 1.1);
  }

  public upsertSinglePeer(p: PeerTraveler): void {
    if (p.mode !== 'world' || p.landmarkId !== this.destination.id) {
      const stale = this.peerRigs.get(p.key);
      if (stale) {
        disposeTravelerRig(stale.rig);
        this.peerRigs.delete(p.key);
      }
      return;
    }

    const hash = `${p.name}|${JSON.stringify(p.avatar || {})}`;
    let entry = this.peerRigs.get(p.key);
    const gy = this.builtBiome.getGroundHeight(p.x, p.z, p.y);
    const nextY = Math.max(gy, p.y);

    if (!entry || entry.avatarHash !== hash) {
      if (entry) disposeTravelerRig(entry.rig);
      const peerBase: AvatarConfig = {
        nickname: p.name,
        title: '寰宇旅人',
        bodyModel: 'female',
        skinColor: '#f3cfb6',
        hairStyle: 'natural',
        hairColor: '#2c221e',
        hatColor: '#9e2a2b',
        outfitStyle: 'parisian',
        primaryColor: '#1d3557',
        accentColor: '#e9c46a',
        accessory: 'none',
      };
      const rig = buildTravelerRig({ ...peerBase, ...p.avatar, nickname: p.name }, true);
      rig.root.position.set(p.x, nextY, p.z);
      rig.root.rotation.y = p.rotY;
      this.peerGroup.add(rig.root);
      entry = {
        rig,
        name: p.name,
        avatarHash: hash,
        targetPos: new THREE.Vector3(p.x, nextY, p.z),
        targetRotY: p.rotY,
        groundY: gy,
        reportedSpeed: p.speed ?? 0,
        pose: p.pose,
        vehicle: p.vehicle ?? 'none',
        chatText: p.chatText || '',
        chatExpiresAt: p.chatText ? performance.now() + 6500 : 0,
        lastSeenAt: performance.now(),
      };
      if (p.chatText) setRigChatBubble(rig, p.chatText);
      this.peerRigs.set(p.key, entry);
      return;
    }

    entry.name = p.name;
    entry.targetPos.set(p.x, nextY, p.z);
    entry.targetRotY = p.rotY;
    entry.groundY = gy;
    entry.reportedSpeed = p.speed ?? 0;
    entry.pose = p.pose;
    entry.vehicle = p.vehicle ?? 'none';
    entry.lastSeenAt = performance.now();
    if (p.chatText && p.chatText !== entry.chatText) {
      entry.chatText = p.chatText;
      entry.chatExpiresAt = performance.now() + 6500;
      setRigChatBubble(entry.rig, p.chatText);
    }
  }

  public syncPeers(peers: PeerTraveler[]): void {
    const activeKeys = new Set<string>();
    for (const p of peers) {
      if (p.mode === 'world' && p.landmarkId === this.destination.id) {
        activeKeys.add(p.key);
        this.upsertSinglePeer(p);
      }
    }

    for (const [k, entry] of this.peerRigs.entries()) {
      if (!activeKeys.has(k)) {
        disposeTravelerRig(entry.rig);
        this.peerRigs.delete(k);
      }
    }
  }

  private updatePeersFrame(dt: number, elapsed: number): void {
    const nowMs = performance.now();
    for (const [k, entry] of this.peerRigs.entries()) {
      if (nowMs - entry.lastSeenAt > 28000) {
        disposeTravelerRig(entry.rig);
        this.peerRigs.delete(k);
        continue;
      }

      const curPos = entry.rig.root.position;
      const dist = Math.hypot(entry.targetPos.x - curPos.x, entry.targetPos.z - curPos.z);

      if (dist > 14 || Math.abs(entry.targetPos.y - curPos.y) > 3) {
        // Large teleport jump
        curPos.copy(entry.targetPos);
      } else {
        curPos.lerp(entry.targetPos, Math.min(1, dt * 10));
      }

      // Everyone spawns at the same point. Compare footprints, so jumping never
      // reveals a second body below the local player. Leave the peer connected.
      const dx = curPos.x - this.playerPos.x;
      const dz = curPos.z - this.playerPos.z;
      const radius = entry.rig.root.visible ? 0.6 : 0.75;
      const isDriverOfLocal = this.passengerOfPeerKey === k;
      entry.rig.root.visible =
        isDriverOfLocal ||
        Math.abs(entry.groundY - (this.playerPos.y - this.airHeight)) > 1.5 ||
        dx * dx + dz * dz > radius * radius;

      // Sync peer vehicle meshes (convertible car & sightseeing helicopter) for multiplayer co-riding!
      if (entry.vehicle === 'car') {
        if (!entry.peerCar) {
          entry.peerCar = buildConvertibleCar('#b91c1c');
          entry.rig.root.add(entry.peerCar.group);
        }
        entry.peerCar.group.visible = true;
        if (entry.peerHeli) entry.peerHeli.group.visible = false;
      } else if (entry.vehicle === 'heli') {
        if (!entry.peerHeli) {
          entry.peerHeli = buildSightseeingHelicopter('#2563eb');
          entry.rig.root.add(entry.peerHeli.group);
        }
        entry.peerHeli.group.visible = true;
        entry.peerHeli.mainRotor.rotation.y += dt * 22;
        entry.peerHeli.tailRotor.rotation.x += dt * 32;
        if (entry.peerCar) entry.peerCar.group.visible = false;
      } else {
        if (entry.peerCar) entry.peerCar.group.visible = false;
        if (entry.peerHeli) entry.peerHeli.group.visible = false;
      }

      let yawDiff = entry.targetRotY - entry.rig.root.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      entry.rig.root.rotation.y += yawDiff * Math.min(1, dt * 12);

      // Compute smooth skeletal stride speed from both position delta & reported velocity
      const interpSpeed = dist > 0.04 ? Math.min(3.6, dist * 7.5) : 0;
      const animSpeed = Math.max(
        entry.reportedSpeed,
        interpSpeed,
        entry.pose === 'run' ? 2.6 : entry.pose === 'walk' ? 1.45 : 0
      );
      const effectivePose: TravelerPose =
        entry.pose === 'sit' || entry.pose === 'wave' || entry.pose === 'photo'
          ? entry.pose
          : animSpeed > 2.3
          ? 'run'
          : animSpeed > 0.14
          ? 'walk'
          : 'idle';

      if (entry.rig.root.visible) {
        const peerDriving = entry.vehicle === 'car' || entry.vehicle === 'heli';
        animateTravelerRig(
          entry.rig,
          effectivePose,
          animSpeed,
          dt,
          elapsed,
          peerDriving ? 0 : Math.max(0, curPos.y - entry.groundY),
          entry.vehicle === 'bike',
          undefined,
          peerDriving
        );
      }

      if (entry.chatText && entry.chatExpiresAt > 0 && nowMs > entry.chatExpiresAt) {
        entry.chatText = '';
        entry.chatExpiresAt = 0;
        setRigChatBubble(entry.rig, null);
      }
    }
  }

  public orbitCamera(deltaX: number, deltaY: number): void {
    if (this.cinematicCamera && Math.hypot(deltaX, deltaY) > 6) {
      this.cinematicCamera = false;
    }
    const sensitivity = Math.min(1,this.camera.fov/52);
    deltaX*=sensitivity; deltaY*=sensitivity;
    this.camYaw -= deltaX * 0.0052;
    // Full 360° horizontal orbit + vertical tilt from straight up into the sky (-85°) to overhead bird's-eye (+87°)
    const maxPitch = this.firstPerson || this.tripod !== null ? 1.48 : 1.52;
    this.camPitch = Math.max(-1.48, Math.min(maxPitch, this.camPitch + deltaY * 0.0046));
    this.lastManualOrbitAt = performance.now();
  }

  public zoomCamera(deltaWheel: number): void {
    if (this.takingPhoto) return;
    if (this.firstPerson) {
      this.setCameraFov(THREE.MathUtils.clamp(this.camera.fov+deltaWheel*.044,24,78));
      return;
    }
    // Proportional zoom from close shoulder (1.8 m) all the way up into the sky (88 m)
    const factor = 1 + Math.max(-0.35, Math.min(0.45, deltaWheel * 0.0012));
    this.camDistance = Math.max(1.8, Math.min(88.0, this.camDistance * factor));
  }

  public setCameraOrbit(pitch?: number, distance?: number): void {
    if (typeof pitch === 'number' && Number.isFinite(pitch)) {
      this.camPitch = THREE.MathUtils.clamp(pitch, -1.48, 1.52);
    }
    if (typeof distance === 'number' && Number.isFinite(distance)) {
      this.liveCamDist = this.camDistance = THREE.MathUtils.clamp(distance, 1.8, 88.0);
    }
    this.lastManualOrbitAt = performance.now();
  }

  public restorePhotoPitch(pitch:number) {
    this.camPitch=THREE.MathUtils.clamp(pitch,-1.48,1.52);
  }

  public setCameraFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = THREE.MathUtils.clamp(mult, 0.5, 3.0);
  }

  public isPlayerAvatarReady(): boolean {
    return this.playerRig.ready;
  }

  /** Solid circle-circle separation against NPCs, Paris walkers/traffic, and online peers (never clips through people or pushes through walls). */
  private resolveActorCollisions(
    prevX: number,
    prevZ: number,
    x: number,
    z: number,
    y: number,
    r: number
  ): { x: number; z: number } {
    let cur = this.npcCrowd.pushOutOfNpcs(x, z, y, r);
    if (this.builtBiome.pushOutOfPeople) {
      cur = this.builtBiome.pushOutOfPeople(cur.x, cur.z, y, r);
    }
    for (const [key, entry] of this.peerRigs.entries()) {
      if (key === this.passengerOfPeerKey || !entry.rig.root.visible) continue;
      if (Math.abs(entry.rig.root.position.y - y) > 1.8) continue;
      const peerR = entry.vehicle === 'car' ? 1.15 : entry.vehicle === 'heli' ? 1.45 : 0.38;
      const minD = r + peerR;
      const dx = cur.x - entry.rig.root.position.x;
      const dz = cur.z - entry.rig.root.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        cur.x += (dx / d) * push;
        cur.z += (dz / d) * push;
      }
    }
    if (Math.abs(cur.x - x) > 1e-4 || Math.abs(cur.z - z) > 1e-4) {
      return this.builtBiome.resolveMovement(prevX, prevZ, cur.x, cur.z, r, y);
    }
    return cur;
  }

  public update(
    dt: number,
    elapsed: number,
    keys: Set<string>,
    timeOfDay: number,
    forceAurora: boolean,
    joystick?: { x: number; y: number; active: boolean }
  ): OpenWorldFrameState {
    const solarPhase = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const maxElev =
      this.currentSeason === 'summer'
        ? 0.92
        : this.currentSeason === 'winter'
        ? 0.56
        : 0.76;
    const sunY = Math.sin(solarPhase) * maxElev;
    const sunX = Math.cos(solarPhase) * 0.78;
    const sunZ = Math.abs(Math.cos(solarPhase)) * 0.52 + 0.34;
    const sunDir = _sunDir.set(sunX, sunY, sunZ).normalize();
    if(this.destination.id==='louvre')sunDir.applyAxisAngle(_upAxis,axis);

    this.skyMat.uniforms.uSunDir.value.copy(sunDir);
    this.skyMat.uniforms.uTime.value = elapsed;

    // Update Three.js Physical Planar-Mirror Water uniforms
    const waterUniforms = this.waterMirror.material.uniforms;
    if (waterUniforms.time) waterUniforms.time.value = elapsed * 0.75;
    if (waterUniforms.sunDirection) waterUniforms.sunDirection.value.copy(sunDir);

    const dayFactor = THREE.MathUtils.smoothstep(sunDir.y, -0.14, 0.28);
    const nightFactor = 1 - THREE.MathUtils.smoothstep(sunDir.y, -0.22, 0.04);
    const twilightFactor = Math.exp(-Math.pow((sunDir.y - 0.02) * 5.0, 2));

    // Diffuse courtyard & regional biome weather (rain / arctic snowstorm / sahara dust / sakura flurry / sea mist)
    this.lastElapsed = elapsed;
    const paris = this.destination.id === 'louvre';
    const biome = this.destination.biomeType;
    const hasCurtainPrecip =
      biome === 'parisian_plaza' ||
      biome === 'shanghai_metropolis' ||
      biome === 'royal_garden' ||
      biome === 'arctic_fjord';
    this.cloudiness = THREE.MathUtils.damp(this.cloudiness, this.weather === 'clear' ? 0 : 1, 3, dt);
    this.rainAmount = THREE.MathUtils.damp(
      this.rainAmount,
      this.weather === 'rain' ? 1 : 0,
      2,
      dt
    );
    const wet = hasCurtainPrecip ? this.rainAmount : 0;
    const specialAtmos = !hasCurtainPrecip ? this.rainAmount : 0;
    const cloud = THREE.MathUtils.smoothstep(sunDir.y, -0.05, 0.28) * this.cloudiness;
    const urbanGlow =
      biome === 'parisian_plaza' || biome === 'shanghai_metropolis'
        ? 0.92
        : biome === 'royal_garden'
        ? 0.55
        : biome === 'aegean_cliff' || biome === 'fuji_lake'
        ? 0.22
        : 0.04;
    this.skyMat.uniforms.uUrbanGlow.value = urbanGlow;
    this.skyMat.uniforms.uCloudCover.value = this.cloudiness;
    this.skyMat.uniforms.uRain.value = wet;
    if (paris) {
      const highTower = this.playerPos.y > 45;
      const baseFog = highTower ? 0.000058 : 0.00022;
      (this.scene.fog as THREE.FogExp2).density = baseFog + cloud * 0.00048 + wet * 0.0018;
    } else if (biome === 'desert_oasis') {
      (this.scene.fog as THREE.FogExp2).density = 0.00008 + cloud * 0.00045 + specialAtmos * 0.0042;
    } else if (biome === 'fuji_lake') {
      (this.scene.fog as THREE.FogExp2).density = 0.000055 + cloud * 0.00024 + specialAtmos * 0.00012;
    } else if (biome === 'arctic_fjord') {
      (this.scene.fog as THREE.FogExp2).density = 0.000065 + cloud * 0.00038 + wet * 0.0022;
    } else {
      (this.scene.fog as THREE.FogExp2).density =
        0.000055 + cloud * 0.00032 + (wet + specialAtmos) * 0.0014;
    }
    _colDayFog.set('#a4d2f6');
    if (cloud > 0) {
      const overcastHex =
        biome === 'desert_oasis'
          ? '#d8b480'
          : biome === 'aegean_cliff'
          ? '#d9c2bc'
          : '#c5c9ca';
      _colDayFog.lerp(_colTmp.set(overcastHex), cloud);
    }
    if (specialAtmos > 0.01) {
      if (biome === 'desert_oasis') _colDayFog.lerp(_colTmp.set('#d69e5c'), specialAtmos * 0.88);
      else if (biome === 'aegean_cliff') _colDayFog.lerp(_colTmp.set('#e8b4a6'), specialAtmos * 0.72);
      else if (biome === 'fuji_lake') _colDayFog.lerp(_colTmp.set('#f5d0de'), specialAtmos * 0.45);
    }
    _colFogOut.copy(_colNightFog).lerp(_colDayFog, dayFactor).lerp(_colDuskFog, twilightFactor * 0.72);
    (this.scene.fog as THREE.FogExp2).color.copy(_colFogOut);

    if (waterUniforms.sunColor) {
      waterUniforms.sunColor.value
        .set('#fff5e0')
        .lerp(_colWaterTwilight, twilightFactor * 0.85)
        .lerp(_colWaterNight, nightFactor * 0.6);
    }

    const indoorCeiling = this.builtBiome.getIndoorCeiling(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y-this.airHeight
    );
    const isIndoors = indoorCeiling !== null;
    this.skyGroup.visible = this.destination.id!=='louvre' || !isIndoors ||
      (Math.abs(this.playerPos.x)<28 && Math.abs(this.playerPos.z)<22);
    if (this.skyGroup.visible) {
      this.loadSky(timeOfDay);
      if (this.builtBiome.setSkyReflection) {
        const day = timeOfDay>=7.3 && timeOfDay<17.2;
        const dusk = !day && timeOfDay>=5.4 && timeOfDay<19.5;
        const slot = day ? 'Day' : dusk ? 'Sunset' : 'Night';
        const offset = day || dusk ? (day ? 0.11 : 0.13) - Math.atan2(sunDir.z,sunDir.x)/(Math.PI*2) + elapsed*0.00035 : elapsed*0.00008;
        this.builtBiome.setSkyReflection(this.skyMat.uniforms['u'+slot+'SkyMap'].value, offset,cloud,wet);
      }
    }

    // The enclosed galleries use local light and contact shadows.
    this.sunLight.castShadow = this.skyGroup.visible && !this.economy && cloud < .94;
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.position.copy(this.playerPos).addScaledVector(sunDir, 55);
    this.indoorMix = paris ? THREE.MathUtils.damp(this.indoorMix,isIndoors?1:0,5,dt) : 0;
    const outsideSun = .18 + dayFactor*(2.25-1.93*cloud) + twilightFactor*.9;
    this.sunLight.intensity = THREE.MathUtils.lerp(outsideSun*(1-.35*wet),.14,this.indoorMix);
    this.sunLight.color
      .set('#fff6e5')
      .lerp(_colSunTwilight, twilightFactor * 0.8)
      .lerp(_colSunNight, nightFactor * 0.7);
    const hemi = .32 + dayFactor * .75 + cloud*.155 - wet*.18;
    const env = .26 + dayFactor * .62 - cloud*.47 - wet*.09;
    if (paris) {
      const {x,y,z}=this.playerPos;
      const foyer = y < -1 && Math.abs(x)<24 && z>17 && z<65;
      // Let side light model relief in the vaulted galleries. Feather at doorways.
      const bay = Math.min(x-97,154-x,z-18, (y>5?144:111)-z, 12-y, y+5);
      const dim = 1-.35*daruLight(x,y,z)-(foyer?.16:0)-.36*THREE.MathUtils.smoothstep(bay,0,4);
      this.hemiLight.intensity = THREE.MathUtils.lerp(hemi,(.95+dayFactor*.35)*dim,this.indoorMix);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(env,.44*dim,this.indoorMix);
    } else {
      this.hemiLight.intensity = isIndoors ? .95+dayFactor*.35 : hemi;
      this.scene.environmentIntensity = isIndoors ? .65 : env;
    }
    if (isIndoors && this.vehicleMode !== 'none') {
      this.setVehicleMode('none');
    }
    this.rain(dt, hasCurtainPrecip && !isIndoors);
    const starOpacity = nightFactor * (1 - wet) * (1 - this.cloudiness * 0.85);
    this.starMat.uniforms.uOpacity.value = starOpacity;
    this.starMat.uniforms.uTime.value = elapsed;
    this.starMat.uniforms.uUrbanGlow.value = urbanGlow;
    this.constellationMat.opacity = nightFactor * 0.22 * (1 - urbanGlow * 0.48) * (1 - wet) * (1 - this.cloudiness * 0.85);

    this.shootingStarTimer -= dt;
    const shootMat = this.shootingStarLine.material as THREE.LineBasicMaterial;
    if (nightFactor > 0.5 && this.shootingStarTimer <= 0) {
      this.shootingStarTimer = 6 + Math.random() * 8;
      const sx = (Math.random() - 0.5) * 18000;
      const sy = 11000 + Math.random() * 8000;
      const sz = 8000 + Math.random() * 12000;
      this.shootingStarLine.geometry.setFromPoints([
        new THREE.Vector3(sx, sy, sz),
        new THREE.Vector3(sx + 1800, sy - 950, sz - 450),
      ]);
      shootMat.opacity = 0.95;
    } else {
      shootMat.opacity = Math.max(0, shootMat.opacity - dt * 1.6);
    }

    const autoAurora = this.destination.auroraCapable || this.currentSeason === 'winter' ? 0.85 : 0;
    const targetAurora = forceAurora ? Math.max(0.88, nightFactor) : nightFactor * autoAurora*(1-wet);
    this.auroraMat.uniforms.uTime.value = elapsed;
    this.auroraMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.auroraMat.uniforms.uIntensity.value,
      targetAurora,
      dt * 2
    );

    // Fully transparent sky layers still consume fill rate on mobile.
    this.starPoints.visible = starOpacity > 0.004;
    this.constellationLines.visible = this.constellationsEnabled && this.constellationMat.opacity>.001;
    this.shootingStarLine.visible = shootMat.opacity>.001 && wet<.4;
    this.auroraDome.visible = this.auroraMat.uniforms.uIntensity.value>.001;
    this.particlePoints.visible =
      !isIndoors &&
      wet < 0.01 &&
      (cloud < 0.35 ||
        this.currentSeason === 'winter' ||
        (biome === 'fuji_lake' && this.weather === 'rain') ||
        (biome === 'desert_oasis' && this.weather === 'rain'));
    if (this.particlePoints.visible) {
      this.updateSeasonalParticles(dt, elapsed, nightFactor);
    }
    this.builtBiome.updateDynamic(dt, elapsed, nightFactor, twilightFactor, this.weather === 'rain');
    if (this.citywalkGroup) {
      this.citywalkGroup.visible = Boolean(
        this.citywalkTarget && !isIndoors && this.destination.id === 'louvre'
      );
    }
    if (this.citywalkGroup?.visible && this.citywalkTarget && this.citywalkLine && this.citywalkRing) {
      const pulse = 1 + 0.16 * Math.sin(elapsed * 3.4);
      this.citywalkRing.scale.set(pulse, pulse, 1);
      const posAttr = this.citywalkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      const px = this.playerPos.x, py = this.playerPos.y + 0.35, pz = this.playerPos.z;
      const tx = this.citywalkTarget.x, tz = this.citywalkTarget.z;
      const dx = tx - px, dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      const span = Math.min(dist, 95); // guide ribbon extends up to 95 m ahead toward next Citywalk stop
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : 0;
      const n = posAttr.count;
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const sx = px + nx * span * f;
        const sz = pz + nz * span * f;
        const sy = Math.max(py, this.builtBiome.getGroundHeight(sx, sz, py) + 0.35) + Math.sin(f * Math.PI) * 0.28;
        posAttr.setXYZ(i, sx, sy, sz);
      }
      posAttr.needsUpdate = true;
    }

    // PC Keyboard Camera Orbit (Q / E keys, or Left/Right Arrows when WASD is driving forward/back!)
    const wasdDriving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD');
    const keyCamYaw =
      (keys.has('KeyQ') || (wasdDriving && keys.has('ArrowLeft')) ? 1 : 0) -
      (keys.has('KeyE') || (wasdDriving && keys.has('ArrowRight')) ? 1 : 0);
    if (keyCamYaw !== 0) {
      this.camYaw += keyCamYaw * dt * 2.05;
      this.lastManualOrbitAt = performance.now();
    }

    // Third-person realistic rigged human movement (WASD / Arrows + 360° analog virtual thumbstick)
    const keyForward =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const keyStrafe =
      (keys.has('KeyD') || (!wasdDriving && keys.has('ArrowRight')) ? 1 : 0) -
      (keys.has('KeyA') || (!wasdDriving && keys.has('ArrowLeft')) ? 1 : 0);

    // If steering purely with ArrowLeft/ArrowRight, gently swing camera with turn
    if (!wasdDriving && (keys.has('ArrowLeft') || keys.has('ArrowRight'))) {
      const arrowTurn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);
      this.camYaw += arrowTurn * dt * 1.45;
    }

    const joyActive = Boolean(joystick && joystick.active && Math.hypot(joystick.x, joystick.y) > 0.08);
    const forwardInput = joyActive ? joystick!.y : keyForward;
    const strafeInput = joyActive ? joystick!.x : keyStrafe;
    const inputMag = Math.min(1, Math.hypot(forwardInput, strafeInput));
    const sprinting =
      keys.has('ShiftLeft') || keys.has('ShiftRight') || (joyActive && inputMag >= 0.78);

    const inLouvre = this.destination.id === 'louvre';
    const pressure = inLouvre ? immersion(this.playerPos) : 0;
    let targetSpeed = 0;
    let stepTriggered = false;
    const isDrivingCar = this.vehicleMode === 'car';
    const isFlyingHeli = this.vehicleMode === 'heli';
    const isCoRiding = this.passengerOfPeerKey !== null;

    if (isCoRiding) {
      // Pressing WASD while co-riding hops smoothly out of the friend's vehicle!
      if (inputMag > 0.15) {
        this.exitPeerVehicle();
      }
    } else if (isDrivingCar) {
      // GTA-style arcade convertible driving physics (W/S throttle & brake/reverse, A/D steer)
      if (this.portraitInspect) this.portraitInspect = false;
      const boost = sprinting ? 1.35 : 1.0;
      const maxFwd = 28 * boost * this.speedMultiplier;
      const maxRev = -10 * this.speedMultiplier;
      if (forwardInput > 0.08) {
        this.vehicleVelocity = THREE.MathUtils.lerp(this.vehicleVelocity, forwardInput * maxFwd, Math.min(1, dt * 3.8));
      } else if (forwardInput < -0.08) {
        const brakeRate = this.vehicleVelocity > 0.5 ? 7.5 : 3.2;
        this.vehicleVelocity = THREE.MathUtils.lerp(this.vehicleVelocity, forwardInput * Math.abs(maxRev), Math.min(1, dt * brakeRate));
      } else {
        this.vehicleVelocity = THREE.MathUtils.lerp(this.vehicleVelocity, 0, Math.min(1, dt * 2.8));
        if (Math.abs(this.vehicleVelocity) < 0.08) this.vehicleVelocity = 0;
      }
      this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, strafeInput, Math.min(1, dt * 10));
      const turnDir = this.vehicleVelocity >= -0.2 ? 1 : -1;
      const speedFactor = THREE.MathUtils.clamp(Math.abs(this.vehicleVelocity) / 6.0, 0, 1);
      if (Math.abs(strafeInput) > 0.05 && speedFactor > 0.02) {
        this.playerHeading -= strafeInput * dt * 2.15 * speedFactor * turnDir;
      }
      // Smooth behind-the-car chase camera follow when driving
      if (!this.firstPerson && !this.cinematicCamera && Math.abs(this.vehicleVelocity) > 1.5 && performance.now() - this.lastManualOrbitAt > 1200) {
        const idealCamYaw = this.playerHeading + Math.PI;
        let cd = idealCamYaw - this.camYaw;
        while (cd > Math.PI) cd -= Math.PI * 2;
        while (cd < -Math.PI) cd += Math.PI * 2;
        this.camYaw += cd * Math.min(1, dt * 3.4);
      }
      this.currentSpeed = Math.abs(this.vehicleVelocity);
      this.moveDirection.set(Math.sin(this.playerHeading), 0, Math.cos(this.playerHeading));
      this.pose = 'sit';
    } else if (isFlyingHeli) {
      // Smooth 3D Sightseeing Helicopter flight (W/S forward-back, A/D yaw, Space climb, Z/Ctrl descend)
      if (this.portraitInspect) this.portraitInspect = false;
      const boost = sprinting ? 1.38 : 1.0;
      const maxCruise = 38 * boost * this.speedMultiplier;
      const wantFwd = forwardInput * maxCruise;
      this.vehicleVelocity = THREE.MathUtils.lerp(this.vehicleVelocity, wantFwd, Math.min(1, dt * 3.0));
      if (Math.abs(this.vehicleVelocity) < 0.08 && Math.abs(forwardInput) < 0.05) this.vehicleVelocity = 0;
      this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, strafeInput, Math.min(1, dt * 8));
      if (Math.abs(strafeInput) > 0.05) {
        this.playerHeading -= strafeInput * dt * 1.65;
      }
      const vertCmd =
        (keys.has('Space') || this.heliManualVert > 0 ? 1 : 0) -
        (keys.has('KeyZ') || keys.has('ControlLeft') || keys.has('ControlRight') || this.heliManualVert < 0 ? 1 : 0);
      this.heliVelY = THREE.MathUtils.lerp(this.heliVelY, vertCmd * 16.5, Math.min(1, dt * 4.2));
      if (!this.firstPerson && !this.cinematicCamera && Math.abs(this.vehicleVelocity) > 2 && performance.now() - this.lastManualOrbitAt > 1400) {
        const idealCamYaw = this.playerHeading + Math.PI;
        let cd = idealCamYaw - this.camYaw;
        while (cd > Math.PI) cd -= Math.PI * 2;
        while (cd < -Math.PI) cd += Math.PI * 2;
        this.camYaw += cd * Math.min(1, dt * 2.5);
      }
      this.currentSpeed = Math.hypot(this.vehicleVelocity, this.heliVelY);
      this.moveDirection.set(Math.sin(this.playerHeading), 0, Math.cos(this.playerHeading));
      this.pose = 'sit';
    } else if (inputMag > 0.08) {
      if (this.portraitInspect) {
        this.portraitInspect = false;
      }
      if (this.activeBoatSeat || this.activeWorldSeat) {
        this.standUpFromSeat(true);
      }
      this.emoteTimer = 0;
      const camForward = _camForward.set(
        -Math.sin(this.camYaw),
        0,
        -Math.cos(this.camYaw)
      ).normalize();
      const camRight = _camRight.set(camForward.z, 0, -camForward.x).normalize();

      this.moveDirection
        .set(0, 0, 0)
        .addScaledVector(camForward, forwardInput)
        .addScaledVector(camRight, -strafeInput)
        .normalize();

      // Museum walking speed is in metres per second. Riding the vintage Parisian bicycle outdoors boosts cruising to 16.5-25 m/s!
      const bikeCruise = this.ridingBike && !isIndoors;
      const briskWalk =
        (bikeCruise ? 15.5 : this.destination.id === 'louvre' ? 1.65 : 4.8) * this.speedMultiplier;
      const sprintSpeed =
        (bikeCruise ? 24.5 : this.destination.id === 'louvre' ? 4.5 : 9.6) * this.speedMultiplier;
      targetSpeed = sprinting
        ? sprintSpeed
        : briskWalk * (joyActive ? Math.max(0.45, inputMag / 0.78) : 1.0);

      if (pressure > 0) {
        // Slow each step between shoulders. Backing out remains easy even on a thumbstick.
        const pushing = this.moveDirection.z < -0.1;
        const pace = pushing ? 0.94 + 0.16 * Math.sin((this.playerPos.z - 96.74) * 9.17) : 1.46;
        targetSpeed = THREE.MathUtils.lerp(targetSpeed, Math.min(targetSpeed, pace), pressure);
      }
      const targetYaw = Math.atan2(this.moveDirection.x, this.moveDirection.z);
      let diff = targetYaw - this.playerHeading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerHeading += diff * Math.min(1, dt * 12);

      // Gentle behind-the-back camera follow when turning with A/D without touching mouse
      if (
        !joyActive && !this.firstPerson && this.tripod===null && !this.cinematicCamera &&
        Math.abs(strafeInput) > 0.1 &&
        forwardInput >= 0 &&
        performance.now() - this.lastManualOrbitAt > 1100
      ) {
        this.camYaw -= strafeInput * dt * 0.92;
      }

      this.pose = (sprinting && pressure < 0.5) || targetSpeed > 3.2 ? 'run' : 'walk';
    } else if (this.pose !== 'sit') {
      if (this.emoteTimer > 0) {
        this.emoteTimer -= dt;
        if (this.emoteTimer <= 0) this.pose = 'idle';
      } else {
        this.pose = 'idle';
      }
    }

    if (!isDrivingCar && !isFlyingHeli && !isCoRiding) {
      // Crisp human body momentum acceleration & braking (instant response!)
      this.currentSpeed = THREE.MathUtils.lerp(
        this.currentSpeed,
        targetSpeed,
        Math.min(1, dt * (targetSpeed > this.currentSpeed ? 14.5 : 16))
      );
      if (this.currentSpeed < 0.04) this.currentSpeed = 0;
    }

    // Collision and floor selection use the feet on the ground, even at the apex.
    let groundY = 0;
    if (this.passengerOfPeerKey) {
      const driver = this.peerRigs.get(this.passengerOfPeerKey);
      const off = driver ? getVehiclePassengerOffset(driver.vehicle) : null;
      if (!driver || !off) {
        this.exitPeerVehicle();
      } else {
        const dyaw = driver.rig.root.rotation.y;
        const c = Math.cos(dyaw);
        const s = Math.sin(dyaw);
        // Passenger sits on right side of driver (+x local -> (+cos, -sin) world)
        this.playerPos.set(
          driver.rig.root.position.x + off.x * c + off.z * s,
          driver.rig.root.position.y + off.y,
          driver.rig.root.position.z - off.x * s + off.z * c
        );
        this.playerHeading = dyaw;
        groundY = this.playerPos.y;
        this.pose = 'sit';
        this.resetJump();
      }
    } else if (isFlyingHeli) {
      const isParis = this.destination.biomeType === 'parisian_plaza';
      const isShanghai = this.destination.biomeType === 'shanghai_metropolis';
      const nx = THREE.MathUtils.clamp(
        this.playerPos.x + Math.sin(this.playerHeading) * this.vehicleVelocity * dt,
        isParis ? parisWest : isShanghai ? SHANGHAI_BOUNDS.minX : -120,
        isParis ? parisEast : isShanghai ? SHANGHAI_BOUNDS.maxX : 120
      );
      const nz = THREE.MathUtils.clamp(
        this.playerPos.z + Math.cos(this.playerHeading) * this.vehicleVelocity * dt,
        isParis ? -520 : isShanghai ? SHANGHAI_BOUNDS.minZ : -120,
        isParis ? 1500 : isShanghai ? SHANGHAI_BOUNDS.maxZ : 120
      );
      groundY = this.builtBiome.getGroundHeight(nx, nz, 0);
      const minFlyY = Math.max(groundY + 0.5, this.destination.waterLevel + 2.5);
      const ny = THREE.MathUtils.clamp(this.playerPos.y + this.heliVelY * dt, minFlyY, 360);
      this.playerPos.set(nx, ny, nz);
      this.resetJump();
    } else if (isDrivingCar) {
      const supportY = this.playerPos.y;
      const isParis = this.destination.biomeType === 'parisian_plaza';
      const isShanghai = this.destination.biomeType === 'shanghai_metropolis';
      if (Math.abs(this.vehicleVelocity) > 0.05) {
        const stepDist = this.vehicleVelocity * dt;
        const candidateX = THREE.MathUtils.clamp(
          this.playerPos.x + Math.sin(this.playerHeading) * stepDist,
          isParis ? parisWest : isShanghai ? SHANGHAI_BOUNDS.minX : -53,
          isParis ? parisEast : isShanghai ? SHANGHAI_BOUNDS.maxX : 52
        );
        const candidateZ = THREE.MathUtils.clamp(
          this.playerPos.z + Math.cos(this.playerHeading) * stepDist,
          isParis ? -520 : isShanghai ? SHANGHAI_BOUNDS.minZ : -46,
          isParis ? 1500 : isShanghai ? SHANGHAI_BOUNDS.maxZ : 48
        );
        const resolvedRaw = this.builtBiome.resolveMovement(
          this.playerPos.x,
          this.playerPos.z,
          candidateX,
          candidateZ,
          1.02,
          supportY
        );
        const resolved = this.resolveActorCollisions(
          this.playerPos.x,
          this.playerPos.z,
          resolvedRaw.x,
          resolvedRaw.z,
          supportY,
          1.02
        );
        const nextGroundY = this.builtBiome.getGroundHeight(resolved.x, resolved.z, supportY);
        const isWaterHazard = !isParis && nextGroundY < this.destination.waterLevel - 0.15;
        if (!isWaterHazard) {
          const moved = Math.hypot(resolved.x - this.playerPos.x, resolved.z - this.playerPos.z);
          if (moved < Math.abs(stepDist) * 0.25) {
            this.vehicleVelocity *= 0.35; // soft bump deceleration on curb/wall
          }
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
        } else {
          this.vehicleVelocity = 0;
        }
      }
      groundY = this.builtBiome.getGroundHeight(this.playerPos.x, this.playerPos.z, supportY);
      this.playerPos.y = groundY;
      this.resetJump();
    } else if (
      this.aboardSeineBoat &&
      (this.destination.id === 'louvre' || this.destination.id === 'shanghai')
    ) {
      const boat = this.getRiverBoatTransform(elapsed);
      const c = Math.cos(boat.yaw);
      const s = Math.sin(boat.yaw);
      if (this.activeBoatSeat) {
        this.boatWalk.u = this.activeBoatSeat.u;
        this.boatWalk.w = this.activeBoatSeat.w;
        this.boatWalk.y = this.activeBoatSeat.deckY;
        this.boatWalk.deck = this.activeBoatSeat.deck;
        this.boatWalk.stair = null;
        this.playerHeading = this.activeBoatSeat.localHeading + boat.yaw;
      } else if (this.currentSpeed > 0) {
        const stepDist = Math.min(3.2, this.currentSpeed) * dt;
        const worldDx = this.moveDirection.x * stepDist;
        const worldDz = this.moveDirection.z * stepDist;
        // Project world movement onto boat local deck axes (u along hull bow, w port-starboard)
        const du = worldDx * c - worldDz * s;
        const dw = worldDx * s + worldDz * c;
        this.boatWalk = stepOnBoat(this.boatWalk, du, dw);
      }
      groundY = boat.y + this.boatWalk.y;
      this.playerPos.set(
        boat.x + this.boatWalk.u * c + this.boatWalk.w * s,
        groundY,
        boat.z - this.boatWalk.u * s + this.boatWalk.w * c
      );
      this.resetJump();
    } else if (this.activeWorldSeat) {
      groundY = this.activeWorldSeat.y;
      this.playerPos.set(this.activeWorldSeat.x, groundY, this.activeWorldSeat.z);
      this.playerHeading = this.activeWorldSeat.heading;
      this.resetJump();
    } else {
      const supportY = this.playerPos.y - this.airHeight;
      if (this.currentSpeed > 0) {
        const stepDist = this.currentSpeed * dt;
        const isParis = this.destination.biomeType === 'parisian_plaza';
        const isShanghai = this.destination.biomeType === 'shanghai_metropolis';
        const candidateX = THREE.MathUtils.clamp(
          this.playerPos.x + this.moveDirection.x * stepDist,
          isParis ? parisWest : isShanghai ? SHANGHAI_BOUNDS.minX : -53,
          isParis ? parisEast : isShanghai ? SHANGHAI_BOUNDS.maxX : 52
        );
        const candidateZ = THREE.MathUtils.clamp(
          this.playerPos.z + this.moveDirection.z * stepDist,
          isParis ? -520 : isShanghai ? SHANGHAI_BOUNDS.minZ : -46,
          isParis ? 1500 : isShanghai ? SHANGHAI_BOUNDS.maxZ : 48
        );
        const resolvedRaw = this.builtBiome.resolveMovement(
          this.playerPos.x,
          this.playerPos.z,
          candidateX,
          candidateZ,
          0.46,
          supportY
        );
        const resolved = this.resolveActorCollisions(
          this.playerPos.x,
          this.playerPos.z,
          resolvedRaw.x,
          resolvedRaw.z,
          supportY,
          0.46
        );
        const nextGroundY = this.builtBiome.getGroundHeight(
          resolved.x,
          resolved.z,
          supportY
        );
        const isWaterHazard = !isParis && nextGroundY < this.destination.waterLevel - 0.15;
        if (!isWaterHazard) {
          const actualMoved = Math.hypot(
            resolved.x - this.playerPos.x,
            resolved.z - this.playerPos.z
          );
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;

          if (!this.ridingBike && this.airHeight === 0 && this.playerVelY === 0) {
            this.stepDistAccum += actualMoved;
          }
          const strideLen = this.pose === 'run' ? 1.15 : 0.84;
          if (this.stepDistAccum >= strideLen) {
            this.stepDistAccum %= strideLen;
            stepTriggered = true;
          }
        }
      } else {
        this.stepDistAccum = 0;
        // Even while standing still, prevent passing pedestrians/cars/peers from clipping through the player
        const separated = this.resolveActorCollisions(
          this.playerPos.x,
          this.playerPos.z,
          this.playerPos.x,
          this.playerPos.z,
          supportY,
          0.46
        );
        this.playerPos.x = separated.x;
        this.playerPos.z = separated.z;
      }

      // Riders travel with the moving tread even at rest, without triggering footsteps.
      if (this.destination.id === 'louvre' && !this.airHeight && !this.playerVelY) {
        const { x, z } = this.playerPos;
        const ride = conveyor(x, supportY, z);
        if (ride) {
          const d = ride.direction * beltSpeed * dt;
          const point = this.builtBiome.resolveMovement(
            x,
            z,
            x + (ride.s.dx ? d : 0),
            z + (ride.s.dz ? d : 0),
            0.46,
            supportY
          );
          this.playerPos.x = point.x;
          this.playerPos.z = point.z;
        }
      }
      groundY = this.builtBiome.getGroundHeight(
        this.playerPos.x,
        this.playerPos.z,
        supportY
      );
      // Follow shallow steps only when grounded. During a jump integrate the full arc.
      if (this.airHeight === 0 && this.playerVelY === 0 && supportY - groundY < 0.72) {
        this.playerPos.y = groundY;
      } else {
        const gravity = 15;
        this.playerPos.y += (this.playerVelY - 0.5 * gravity * dt) * dt;
        this.playerVelY -= gravity * dt;
        this.airHeight = Math.max(0, this.playerPos.y - groundY);
        if (this.airHeight === 0 && (dt > 0 || this.playerVelY <= 0)) {
          this.playerPos.y = groundY;
          this.resetJump();
        }
      }

      // Walk-in Oriental Pearl High-Speed Sightseeing Glass Elevator Portal at ground center (235, 1.8, -15)
      if (this.destination.id === 'shanghai') {
        if (this.pearlElevatorCooldown > 0) {
          this.pearlElevatorCooldown = Math.max(0, this.pearlElevatorCooldown - dt);
        } else if (
          this.playerPos.y < 10 &&
          Math.hypot(
            this.playerPos.x - ORIENTAL_PEARL_POS.x,
            this.playerPos.z - ORIENTAL_PEARL_POS.z
          ) < 2.65
        ) {
          this.togglePearlSkywalk();
          groundY = this.playerPos.y;
        }
      }
    }

    if (this.ridingBike && this.bikeMesh) {
      const wheelSpin = (this.currentSpeed / 0.32) * dt;
      this.bikeMesh.frontWheel.rotation.x += wheelSpin;
      this.bikeMesh.rearWheel.rotation.x += wheelSpin;
    }
    if (this.vehicleMode === 'car' && this.carMesh) {
      const spin = (this.vehicleVelocity / 0.34) * dt;
      this.carMesh.frontWheelL.rotation.x += spin;
      this.carMesh.frontWheelR.rotation.x += spin;
      this.carMesh.rearWheelL.rotation.x += spin;
      this.carMesh.rearWheelR.rotation.x += spin;
      const steerAngle = -this.steerVisual * 0.42;
      this.carMesh.steerPivotL.rotation.y = steerAngle;
      this.carMesh.steerPivotR.rotation.y = steerAngle;
      this.carMesh.headlightMat.emissiveIntensity = 0.6 + nightFactor * 2.2;
      this.carMesh.taillightMat.emissiveIntensity = forwardInput < -0.1 ? 2.4 : 0.65 + nightFactor * 1.2;
    }
    if (this.vehicleMode === 'heli' && this.heliMesh) {
      this.heliMesh.mainRotor.rotation.y += dt * 26;
      this.heliMesh.tailRotor.rotation.x += dt * 36;
      this.heliMesh.strobeMat.emissiveIntensity = Math.sin(elapsed * 9) > 0.6 ? 3.2 : 0.25;
    }

    if (this.localChatTimer > 0) {
      this.localChatTimer -= dt;
      if (this.localChatTimer <= 0) {
        setRigChatBubble(this.playerRig, null);
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerHeading;
    if (this.vehicleMode === 'heli') {
      const targetPitch = THREE.MathUtils.clamp((this.vehicleVelocity / 36) * 0.22, -0.18, 0.24);
      const targetRoll = THREE.MathUtils.clamp(-this.steerVisual * 0.28, -0.32, 0.32);
      this.playerRig.root.rotation.x = THREE.MathUtils.lerp(this.playerRig.root.rotation.x, targetPitch, Math.min(1, dt * 6));
      this.playerRig.root.rotation.z = THREE.MathUtils.lerp(this.playerRig.root.rotation.z, targetRoll, Math.min(1, dt * 6));
    } else if (this.vehicleMode === 'car') {
      const turnRoll = THREE.MathUtils.clamp(this.steerVisual * (this.vehicleVelocity / 26) * 0.055, -0.06, 0.06);
      this.playerRig.root.rotation.x = 0;
      this.playerRig.root.rotation.z = THREE.MathUtils.lerp(this.playerRig.root.rotation.z, turnRoll, Math.min(1, dt * 8));
    } else {
      this.playerRig.root.rotation.x = 0;
      this.playerRig.root.rotation.z = 0;
    }
    const nightUrban = isIndoors ? 0 : (1 - dayFactor) * (0.35 + 0.65 * urbanGlow);
    setHumanNightFill(nightUrban);
    const activeSeatHeight = this.activeBoatSeat?.seatHeight ?? this.activeWorldSeat?.seatHeight;
    animateTravelerRig(
      this.playerRig,
      this.pose,
      this.currentSpeed,
      dt,
      elapsed,
      this.vehicleMode === 'heli' || this.passengerOfPeerKey ? 0 : this.airHeight,
      this.ridingBike,
      activeSeatHeight,
      this.vehicleMode === 'car' || this.vehicleMode === 'heli',
      this.holdingCoffee,
      this.steerVisual
    );

    this.updatePeersFrame(dt, elapsed);

    // Update GTA Timed Checkpoint Rings & Synchronized Fireworks/Sparkle Show
    const ringTick = this.ringChallenge.update(dt, elapsed, this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const spectacleTick = this.spectacleShow.update(dt, this.destination.id, this.playerPos.x, this.playerPos.z);

    this.builtBiome.visit?.(this.playerPos.x, groundY, this.playerPos.z, this.economy);

    // GTA Cinematic Camera Mode: smooth auto-sweeping dramatic angles (orbital hero, low upward, side dolly, aerial)
    if (this.cinematicCamera && !this.firstPerson && this.tripod === null) {
      const cineT = elapsed - this.cinematicStartedAt;
      const shot = Math.floor(cineT / 7.5) % 4;
      const distBase = this.vehicleMode === 'heli' ? 14.5 : this.vehicleMode === 'car' ? 8.2 : this.aboardSeineBoat ? 7.8 : 5.4;
      let targetYaw = this.playerHeading + Math.PI + Math.sin(cineT * 0.28) * 1.3;
      let targetPitch = 0.16;
      let targetDist = distBase;
      if (shot === 1) {
        // Low dramatic upward angle framing architecture & skyline
        targetYaw = this.playerHeading + Math.PI * 0.72 + cineT * 0.08;
        targetPitch = -0.14;
        targetDist = distBase * 0.88;
      } else if (shot === 2) {
        // Parallel side tracking dolly
        targetYaw = this.playerHeading + Math.PI * 0.5;
        targetPitch = 0.08;
        targetDist = distBase * 1.05;
      } else if (shot === 3) {
        // Sweeping elevated aerial shot
        targetYaw = this.playerHeading + Math.PI - 0.55 + Math.cos(cineT * 0.22) * 0.5;
        targetPitch = 0.34;
        targetDist = distBase * 1.28;
      }
      let dy = targetYaw - this.camYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.camYaw += dy * Math.min(1, dt * 1.9);
      this.camPitch = THREE.MathUtils.lerp(this.camPitch, targetPitch, Math.min(1, dt * 1.8));
      this.camDistance = THREE.MathUtils.lerp(this.camDistance, targetDist, Math.min(1, dt * 1.6));
    }

    const isPortrait = this.camera.aspect < 0.85;
    const closeZoomT = THREE.MathUtils.clamp((3.8 - this.liveCamDist) / 1.8, 0, 1);
    const standingFocusY =
      this.portraitInspect && this.camDistance < 2.35
        ? 1.45
        : this.portraitInspect
        ? 0.92
        : THREE.MathUtils.lerp(isPortrait ? 1.08 : 1.22, 1.44, closeZoomT);
    const lookHeight = this.pose === 'sit' ? 0.98 : this.firstPerson ? 1.48 : standingFocusY;
    const focusPoint = _focusPoint.set(
      this.playerPos.x,
      this.playerPos.y + lookHeight - (this.firstPerson ? 0 : 0.65 * Math.min(0.84, this.airHeight)),
      this.playerPos.z
    );
    if (!this.firstPerson && !this.portraitInspect && this.tripod === null) {
      if (isIndoors) {
        // Ease into an over-shoulder view indoors on ALL biomes so character never blocks exhibits on mobile/touch.
        let offset = this.destination.id === 'louvre' ? (this.playerPos.y > 6 ? 0.64 : 0.28) : 0.42;
        if (this.destination.id === 'louvre') {
          for (const { x, y, z } of museumPieces) {
            if (Math.abs(y - this.playerPos.y) > 2) continue;
            const d2 = (x - this.playerPos.x) ** 2 + (z - this.playerPos.z) ** 2;
            offset = Math.max(offset, 0.76 * THREE.MathUtils.smoothstep(256 - d2, 0, 135));
          }
        }
        if (offset > 0) {
          _shoulderTmp.copy(focusPoint);
          _shoulderTmp.x += Math.cos(this.camYaw) * offset;
          _shoulderTmp.z -= Math.sin(this.camYaw) * offset;
          focusPoint.copy(this.builtBiome.clipCameraRay(focusPoint, _shoulderTmp));
        }
      } else if (this.vehicleMode === 'none') {
        // Subtle outdoor cinematic over-the-shoulder travel framing (0.18m right-shoulder bias)
        const outdoorShoulder = 0.18 * THREE.MathUtils.smoothstep(this.liveCamDist, 1.65, 3.1);
        if (outdoorShoulder > 0.005) {
          _shoulderTmp.copy(focusPoint);
          _shoulderTmp.x += Math.cos(this.camYaw) * outdoorShoulder;
          _shoulderTmp.z -= Math.sin(this.camYaw) * outdoorShoulder;
          focusPoint.copy(this.builtBiome.clipCameraRay(focusPoint, _shoulderTmp));
        }
      }
    }

    // Dynamic anti-distortion portrait dolly-zoom: smoothly narrow FOV toward 31° (68mm portrait lens) when zooming close
    if (!this.firstPerson && !this.portraitInspect && this.tripod === null) {
      const closeLensT = THREE.MathUtils.smoothstep(2.55 - this.liveCamDist, 0, 1.25);
      const targetLensFov = THREE.MathUtils.lerp(this.baseRoamFov, Math.min(this.baseRoamFov, 31.5), closeLensT);
      if (Math.abs(this.camera.fov - targetLensFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetLensFov, 10, dt);
        this.camera.updateProjectionMatrix();
      }
    }
    const inBoatSalon =
      this.aboardSeineBoat &&
      this.boatWalk.deck === 'lower' &&
      !this.boatWalk.stair &&
      this.boatWalk.u > -10.5 &&
      this.boatWalk.u < 11.2;
    const skyLookT = this.firstPerson ? 0 : THREE.MathUtils.smoothstep(-this.camPitch, 0.16, 0.88);
    const baseMaxDist = isIndoors
      ? Math.min(this.camDistance, 3.25)
      : inBoatSalon
        ? Math.min(this.camDistance, 3.35)
        : this.camDistance;
    // When tilting steeply upward to gaze at the sky/monuments, ease camera distance closer so it stays above ground.
    const maxTargetDist = skyLookT > 0 ? THREE.MathUtils.lerp(baseMaxDist, Math.min(baseMaxDist, 2.3), skyLookT) : baseMaxDist;
    let pitch=this.camPitch;
    // Follow the ascent while looking up the Daru flight, leaving deliberate camera input intact.
    if(this.tripod===null && this.destination.id==='louvre' && this.playerPos.y>=0 && Math.abs(this.playerPos.z-75)<4 && Math.abs(pitch)<.18){
      const sx=this.playerPos.x;
      const slope=THREE.MathUtils.smoothstep(sx,43,51)*(1-THREE.MathUtils.smoothstep(sx,65,73));
      pitch-=slope*THREE.MathUtils.smoothstep(-Math.sin(this.camYaw),.6,1)*(this.firstPerson?.37:.21)
        *(1-THREE.MathUtils.smoothstep(Math.abs(pitch),.05,.18));
    }
    const rayDir = _rayDir.set(
      Math.sin(this.camYaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(this.camYaw) * Math.cos(pitch)
    ).normalize();

    const probeCam = _probeCam.copy(focusPoint).addScaledVector(rayDir, maxTargetDist);
    const safeProbe = this.firstPerson || this.vehicleMode === 'heli' ? probeCam : this.builtBiome.clipCameraRay(focusPoint, probeCam);
    const maxSafeDist = Math.max(0.75, focusPoint.distanceTo(safeProbe));

    // Instant pull-in when wall/doorway obstructs; smooth ease-out when clear (NEVER lerps across solid walls!)
    if (maxSafeDist < this.liveCamDist) {
      this.liveCamDist = THREE.MathUtils.lerp(this.liveCamDist, maxSafeDist, Math.min(1, dt * 34));
    } else {
      this.liveCamDist = THREE.MathUtils.lerp(this.liveCamDist, maxSafeDist, Math.min(1, dt * 7));
    }

    const desiredRaw = _shoulderTmp.copy(focusPoint).addScaledVector(rayDir, this.liveCamDist);
    const finalDesired = this.firstPerson || this.vehicleMode === 'heli'
      ? desiredRaw
      : this.builtBiome.clipCameraRay(focusPoint, desiredRaw);
    const camGround = this.builtBiome.getGroundHeight(
      finalDesired.x,
      finalDesired.z,
      this.playerPos.y
    );
    const minWaterClamp =
      this.destination.biomeType === 'parisian_plaza'
        ? -15
        : this.destination.waterLevel;
    const floorMinY = this.aboardSeineBoat ? groundY + 0.35 : Math.max(camGround, minWaterClamp) + 0.36;
    finalDesired.y = Math.max(finalDesired.y, floorMinY);

    // Keep camera cleanly beneath the 1F salon ceiling and beneath every Paris Seine bridge arch!
    if (this.aboardSeineBoat && !this.firstPerson) {
      let maxCamY: number | null = null;
      if (inBoatSalon) {
        const boat = this.getRiverBoatTransform(elapsed);
        maxCamY = boat.y + BOAT_UPPER_Y - 0.34;
      }
      if (this.destination.id === 'louvre') {
        const midX = (focusPoint.x + finalDesired.x) * 0.5;
        const midZ = (focusPoint.z + finalDesired.z) * 0.5;
        for (const [qx, qz] of [
          [finalDesired.x, finalDesired.z],
          [midX, midZ],
          [this.playerPos.x, this.playerPos.z],
        ]) {
          const c1 = seineBridgeCeiling(qx, qz, 4.5);
          const c2 = eastBridgeCeiling(qx, qz, 4.5);
          const bc = c1 !== null && c2 !== null ? Math.min(c1, c2) : c1 ?? c2;
          if (bc !== null) {
            const safeCeil = bc - 0.32;
            maxCamY = maxCamY === null ? safeCeil : Math.min(maxCamY, safeCeil);
          }
        }
      }
      if (maxCamY !== null) {
        const clampedTarget = Math.max(floorMinY, maxCamY);
        this.bridgeCamCeilY =
          this.bridgeCamCeilY === null
            ? clampedTarget
            : THREE.MathUtils.damp(this.bridgeCamCeilY, clampedTarget, 12, dt);
        finalDesired.y = Math.min(finalDesired.y, this.bridgeCamCeilY);
      } else if (this.bridgeCamCeilY !== null) {
        this.bridgeCamCeilY = THREE.MathUtils.damp(
          this.bridgeCamCeilY,
          Math.max(finalDesired.y, this.bridgeCamCeilY) + 0.5,
          6,
          dt
        );
        if (this.bridgeCamCeilY >= finalDesired.y + 0.05) {
          this.bridgeCamCeilY = null;
        } else {
          finalDesired.y = Math.min(finalDesired.y, this.bridgeCamCeilY);
        }
      }
    } else {
      this.bridgeCamCeilY = null;
    }

    this.camera.position.copy(finalDesired);
    this.camera.up.set(0, 1, 0);
    if (skyLookT > 0.01) {
      // Smoothly aim straight up into the sky / monument crown when looking steeply upward in 3rd-person
      _skyAim.copy(finalDesired).addScaledVector(rayDir, -14);
      _lookTarget.copy(focusPoint).lerp(_skyAim, skyLookT);
      this.camera.lookAt(_lookTarget);
    } else {
      this.camera.lookAt(focusPoint);
    }
    if(this.firstPerson){
      this.camera.position.copy(focusPoint);this.camera.position.y+=.18;
      _lookTarget.copy(this.camera.position).sub(rayDir);
      this.camera.lookAt(_lookTarget);
    }

    const closeView = inLouvre ? immersion(this.playerPos) : 0;
    if (!this.firstPerson && closeView > 0) {
      // Leave the orbit settings intact. Looking through heads breaks the illusion of a crowd.
      _eyeTmp.copy(this.playerPos);
      _eyeTmp.y += lookHeight + 0.18;
      this.camera.position.lerp(_eyeTmp, closeView);
      _lookTarget.copy(this.camera.position).sub(rayDir);
      this.camera.lookAt(_lookTarget);
    }
    if (this.tripod !== null) {
      // Lock the lens to accessible floor space. A high camera must not
      // bypass the waiting line in room 711 or cross a sloping ceiling.
      const height = Math.min(this.tripod, closeView>0 ? 1.62 : 2.45,
        (indoorCeiling??Infinity)-groundY-.24);
      this.camera.position.set(this.playerPos.x,groundY+Math.max(.52,height),this.playerPos.z);
      _lookTarget.copy(this.camera.position).sub(rayDir);
      this.camera.lookAt(_lookTarget);
    }
    this.playerRig.root.visible =
      this.tripod === null &&
      this.showPlayer &&
      !this.firstPerson &&
      closeView < 0.52 &&
      skyLookT < 0.45 &&
      this.liveCamDist > 0.96;

    // Use the current view for visitor culling, including the first frame after a teleport.
    this.camera.updateMatrixWorld();
    if (inLouvre) {
      this.audience ??= new MonaAudience();
      this.audience.update(this.scene, this.playerPos, this.camera, elapsed, this.economy);
    }
    this.npcCrowd.update(
      dt,
      elapsed,
      this.builtBiome,
      this.destination.waterLevel,
      this.playerPos,
      this.camera,
      this.economy
    );

    let activeHotspot: CulturalHotspot | null = null;
    let bestDist = Infinity;
    this.hotspotBeacons.children.forEach((child, idx) => {
      const crystal = child.userData.crystal as THREE.Mesh;
      const ring = child.userData.ring as THREE.Mesh;
      crystal.rotation.y += dt * 1.6;
      crystal.position.y = 1.35 + Math.sin(elapsed * 2.5 + idx) * 0.14;
      const s = 1 + 0.12 * Math.sin(elapsed * 3 + idx);
      ring.scale.set(s, s, 1);

      const hs = this.destination.hotspots[idx];
      if (hs) {
        const distXZ = Math.hypot(
          this.playerPos.x - hs.position[0],
          this.playerPos.z - hs.position[2]
        );
        const distY = Math.abs(this.playerPos.y - hs.position[1]);
        if(this.destination.id==='louvre') child.visible=distY<2.2&&distXZ<18&&distXZ>7;
        if (distY <= 2.6 && distXZ <= hs.triggerRadius && distXZ < bestDist) {
          bestDist = distXZ;
          const { x, y, z } = this.playerPos;
          activeHotspot = hs.id === 'paris-v2-mona' && !atRail(x, y, z) ? queueHint(hs) : hs;
        }
      }
    });

    activeHotspot = this.builtBiome.nearbyPainting ?? activeHotspot;
    let nearbyFootprint: FootprintItem | null = null;
    let bestFpDist = 4.2;
    this.footprintGroup.children.forEach((g, idx) => {
      const d2 = (g.position.x-this.playerPos.x)**2 + (g.position.z-this.playerPos.z)**2;
      g.visible = this.destination.id !== 'louvre' ||
        (Math.abs(g.position.y - groundY) < 2 && d2 < 60 ** 2);
      if (!g.visible) return;
      const starCore = g.userData.starCore as THREE.Mesh;
      const bottle = g.userData.bottle as THREE.Mesh;
      starCore.rotation.y += dt * 2.4;
      bottle.position.y = 0.3 + Math.sin(elapsed * 2.4 + idx) * 0.05;

      const fp = this.footprintItems[idx];
      if (fp) {
        const d = Math.sqrt(d2);
        if (Math.abs(g.position.y-groundY)<2 && d < bestFpDist) {
          bestFpDist = d;
          nearbyFootprint = fp;
        }
      }
    });

    const distanceToWater =
      this.builtBiome.waterDistance
        ? this.builtBiome.waterDistance(this.playerPos.x,this.playerPos.z)
        : Math.max(0, 34 - this.playerPos.z);
    const floorTag = this.builtBiome.getFloorTag(
      this.playerPos.x,
      this.playerPos.z,
      groundY
    );

    // Detect nearby peer vehicle for multiplayer co-riding
    this.nearbyRidePeer = null;
    if (!this.passengerOfPeerKey && this.vehicleMode === 'none' && !this.aboardSeineBoat) {
      let bestRideD = 7.5;
      for (const [k, entry] of this.peerRigs.entries()) {
        if (entry.vehicle !== 'car' && entry.vehicle !== 'heli') continue;
        const d = Math.hypot(
          entry.rig.root.position.x - this.playerPos.x,
          entry.rig.root.position.y - this.playerPos.y,
          entry.rig.root.position.z - this.playerPos.z
        );
        if (d < bestRideD) {
          bestRideD = d;
          this.nearbyRidePeer = { key: k, name: entry.name, vehicle: entry.vehicle };
        }
      }
    }

    // Detect nearby interactive chair/bench for proximity sit prompt
    if (
      this.activeBoatSeat ||
      this.activeWorldSeat ||
      this.pose === 'sit' ||
      this.vehicleMode !== 'none' ||
      this.passengerOfPeerKey
    ) {
      this.nearbySeatLabel = null;
    } else if (this.aboardSeineBoat) {
      this.nearbySeatLabel = findNearestBoatSeat(this.boatWalk, 3.2)?.label ?? null;
    } else {
      this.nearbySeatLabel =
        this.builtBiome.findNearestSeat?.(this.playerPos.x, this.playerPos.y, this.playerPos.z, 2.6)
          ?.label ?? null;
    }

    const driverPeer = this.passengerOfPeerKey ? this.peerRigs.get(this.passengerOfPeerKey) : null;
    const passengerOfPeer =
      driverPeer && (driverPeer.vehicle === 'car' || driverPeer.vehicle === 'heli')
        ? { key: this.passengerOfPeerKey!, name: driverPeer.name, vehicle: driverPeer.vehicle }
        : null;

    return {
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      playerRotY: this.playerHeading,
      playerSpeed: this.currentSpeed,
      pose: this.pose,
      floorTag,
      activeHotspot,
      nearbyFootprint,
      distanceToWater,
      stepTriggered,
      isIndoors,
      ridingBike: this.ridingBike,
      vehicleMode: this.vehicleMode,
      aboardSeineBoat: this.aboardSeineBoat,
      boatZone: this.aboardSeineBoat ? this.boatWalk.zone : '',
      nearbySeatLabel: this.nearbySeatLabel,
      seatedLabel: this.activeBoatSeat?.label ?? this.activeWorldSeat?.label ?? null,
      holdingCoffee: this.holdingCoffee,
      cinematicCamera: this.cinematicCamera,
      firstPerson: this.firstPerson,
      nearbyRidePeer: this.nearbyRidePeer,
      passengerOfPeer,
      ringStatus: ringTick.status,
      ringPassed: ringTick.passedCheckpoint,
      ringFinished: ringTick.finished,
      spectacleActive: this.spectacleShow.isActive(),
      spectacleLabel: this.spectacleShow.getLabel(),
      fireworkBurst: spectacleTick.burstTriggered,
      spectacleAutoStarted: spectacleTick.autoStartedLabel,
    };
  }

  private updateSeasonalParticles(dt: number, elapsed: number, nightFactor: number): void {
    const arr = this.particlePositions;
    const isDesertSandstorm =
      this.destination.biomeType === 'desert_oasis' && this.weather === 'rain';
    const isSakuraBlizzard =
      this.destination.biomeType === 'fuji_lake' && this.weather === 'rain';
    if (isDesertSandstorm) {
      this.particleMat.color.set('#e5b879');
      this.particleMat.size = 0.21;
    } else if (isSakuraBlizzard) {
      this.particleMat.color.set(this.currentSeason === 'autumn' ? '#f97316' : '#ffb3c6');
      this.particleMat.size = 0.22;
    }
    const isFireflies = this.currentSeason === 'summer' && !isDesertSandstorm && !isSakuraBlizzard;
    this.particleMat.opacity = isDesertSandstorm
      ? 0.68
      : isSakuraBlizzard
      ? 0.92
      : isFireflies
      ? 0.25 + nightFactor * 0.72
      : 0.82;

    for (let i = 0; i < arr.length; i += 3) {
      if (isDesertSandstorm) {
        arr[i] += (6.5 + (i % 5) * 0.9) * dt;
        arr[i + 1] += Math.sin(elapsed * 2.4 + i) * dt * 0.55;
        arr[i + 2] += (2.2 + Math.cos(elapsed + i) * 0.8) * dt;
        if (Math.abs(arr[i] - this.playerPos.x) > 36) {
          arr[i] = this.playerPos.x - 34;
          arr[i + 1] = 0.3 + Math.random() * 9;
          arr[i + 2] = this.playerPos.z + (Math.random() - 0.5) * 64;
        }
      } else if (isFireflies) {
        arr[i] += Math.sin(elapsed * 1.4 + i) * dt * 0.6;
        arr[i + 1] += Math.cos(elapsed * 1.8 + i * 0.5) * dt * 0.45;
        if (arr[i + 1] < 0.4) arr[i + 1] = 2.8;
        if (arr[i + 1] > 8) arr[i + 1] = 1.5;
      } else {
        const fallSpeed = isSakuraBlizzard
          ? 2.2
          : this.currentSeason === 'winter'
          ? 1.8
          : 1.25;
        const windX = isSakuraBlizzard ? 2.6 : 0.9;
        arr[i] += (Math.sin(elapsed * 1.1 + i) * windX + (isSakuraBlizzard ? 1.8 : 0)) * dt;
        arr[i + 1] -= fallSpeed * dt;
        arr[i + 2] += Math.cos(elapsed * 0.9 + i) * dt * (isSakuraBlizzard ? 1.4 : 0.5);
        if (arr[i + 1] < 0) {
          arr[i] = this.playerPos.x + (Math.random() - 0.5) * 68;
          arr[i + 1] = 18 + Math.random() * 8;
          arr[i + 2] = this.playerPos.z + (Math.random() - 0.5) * 68;
        }
      }
    }
    this.particlePoints.geometry.attributes.position.needsUpdate = true;
  }
}
