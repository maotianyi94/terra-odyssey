import * as THREE from 'three';
import {
  WORLD_DESTINATIONS,
  createWildernessDestination,
  describeEarthRegion,
  findNearestDestination,
} from '../data/worldDestinations';
import { DestinationConfig, FlightTelemetry, SeasonId } from '../types';
import { createEarthTextures } from './proceduralTextures';
import { createAtmosphereHaloMaterial, createEarthShaderMaterial } from './shaders';

const EARTH_RADIUS = 10;
const PLANE_ALT_OFFSET = 0.48;

export function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  return new THREE.Vector3(
    radius * Math.cos(latRad) * Math.cos(lngRad),
    radius * Math.sin(latRad),
    -radius * Math.cos(latRad) * Math.sin(lngRad)
  );
}

export function vec3ToLatLng(v: THREE.Vector3): { lat: number; lng: number } {
  const n = v.clone().normalize();
  const lat = (Math.asin(Math.max(-1, Math.min(1, n.y))) * 180) / Math.PI;
  const lng = (Math.atan2(-n.z, n.x) * 180) / Math.PI;
  return { lat, lng };
}

export class EarthFlightController {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;

  private earthMesh: THREE.Mesh;
  private earthMat: THREE.ShaderMaterial;
  private haloMat: THREE.ShaderMaterial;
  private cloudMesh: THREE.Mesh;
  private planeGroup: THREE.Group;
  private propLeft!: THREE.Mesh;
  private propRight!: THREE.Mesh;
  private contrailGeo: THREE.BufferGeometry;
  private contrailPositions: Float32Array;
  private beaconMeshes: Map<string, THREE.Group> = new Map();
  private routeArcLine: THREE.Line | null = null;
  private freePinMesh: THREE.Mesh;

  // Plane spherical state
  private planeNormal = new THREE.Vector3();
  private planeForward = new THREE.Vector3();
  private currentSpeed = 0.16; // radians/sec on globe
  private bankAngle = 0;

  // Autopilot great-circle flight
  private autopilotFrom: THREE.Vector3 | null = null;
  private autopilotTo: THREE.Vector3 | null = null;
  private autopilotDest: DestinationConfig | null = null;
  private autopilotProgress = 0;
  private travelled = 0;
  private arcAxis = new THREE.Vector3();
  private arcAngle = 0;

  public get travelledKm() { return this.travelled; }
  private pointOnArc(t: number) {
    return this.autopilotFrom!.clone().applyAxisAngle(this.arcAxis, this.arcAngle * t);
  }
  private onArriveCallback?: (dest: DestinationConfig, distanceKm: number) => void;

  // Camera orbit around aircraft (wider scenic globe view so continents & city beacons are clear!)
  private camYawOffset = 0;
  private camPitchOffset = 0.48;
  private camDistance = 5.3;

  constructor(aspect: number, initialDest: DestinationConfig) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#030613');

    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.05, 400);

    // 1. Deep space 5,500-star field with realistic stellar temperatures
    this.buildStarfield();

    // 2. Instant procedural fallback + progressive 2K NASA Satellite Blue Marble, Night City Lights, Relief Normal & Cloud Layer!
    const texBundle = createEarthTextures();
    this.earthMat = createEarthShaderMaterial(texBundle);
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 96, 64), this.earthMat);
    this.scene.add(this.earthMesh);

    const cloudMat = new THREE.MeshLambertMaterial({
      map: texBundle.cloudMap,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.011, 72, 48),
      cloudMat
    );
    this.scene.add(this.cloudMesh);

    const earthLoader = new THREE.TextureLoader();
    const upgradeUniformMap = (uniformName: string, url: string) => {
      earthLoader.load(
        url,
        (tex) => {
          tex.anisotropy = 8;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          const u = this.earthMat.uniforms[uniformName];
          if (u) {
            u.value?.dispose?.();
            u.value = tex;
          }
        },
        undefined,
        () => {}
      );
    };
    upgradeUniformMap('uDayMap', './textures/earth_atmos_2048.jpg');
    upgradeUniformMap('uNightMap', './textures/earth_lights_2048.png');
    upgradeUniformMap('uNormalMap', './textures/earth_normal_2048.jpg');
    upgradeUniformMap('uSpecMap', './textures/earth_specular_2048.jpg');
    earthLoader.load(
      './textures/earth_clouds_1024.png',
      (cloudTex) => {
        cloudTex.colorSpace = THREE.SRGBColorSpace;
        cloudTex.anisotropy = 4;
        cloudTex.wrapS = THREE.RepeatWrapping;
        cloudMat.map?.dispose();
        cloudMat.map = cloudTex;
        cloudMat.opacity = 0.46;
        cloudMat.needsUpdate = true;
      },
      undefined,
      () => {}
    );

    this.haloMat = createAtmosphereHaloMaterial();
    const haloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.09, 64, 48),
      this.haloMat
    );
    this.scene.add(haloMesh);

    // Ambient + Sun directional light for aircraft & clouds
    this.scene.add(new THREE.AmbientLight('#8fb8de', 0.65));
    const sunLight = new THREE.DirectionalLight('#fff5e0', 1.8);
    sunLight.position.set(30, 12, 18);
    this.scene.add(sunLight);

    // 3. Landmark glowing beacons on Earth
    for (const dest of WORLD_DESTINATIONS) {
      const beacon = this.createBeacon(dest);
      this.beaconMeshes.set(dest.id, beacon);
      this.scene.add(beacon);
    }

    // Free coordinate pin marker
    this.freePinMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    this.freePinMesh.visible = false;
    this.scene.add(this.freePinMesh);

    // 4. Sleek Twin-Prop Explorer Aircraft
    this.planeGroup = this.buildAircraftModel();
    this.scene.add(this.planeGroup);

    // Contrail ribbon
    const trailCount = 70;
    this.contrailPositions = new Float32Array(trailCount * 3);
    this.contrailGeo = new THREE.BufferGeometry();
    this.contrailGeo.setAttribute('position', new THREE.BufferAttribute(this.contrailPositions, 3));
    const contrailLine = new THREE.Line(
      this.contrailGeo,
      new THREE.LineBasicMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.45,
      })
    );
    this.scene.add(contrailLine);

    this.setPositionToDestination(initialDest);
  }

  private buildStarfield(): void {
    const count = 4800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#cad8ff'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#fff4e8'),
      new THREE.Color('#ffd2a1'),
    ];
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 140 + Math.random() * 80;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[i % palette.length];
      const b = 0.55 + Math.random() * 0.45;
      colors[i * 3] = c.r * b;
      colors[i * 3 + 1] = c.g * b;
      colors[i * 3 + 2] = c.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.92 })
    );
    this.scene.add(stars);
  }

  private createBeacon(dest: DestinationConfig): THREE.Group {
    const g = new THREE.Group();
    const normal = latLngToVec3(dest.lat, dest.lng, 1).normalize();
    g.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + 0.04));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

    const col = new THREE.Color(dest.accentHex);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8),
      new THREE.MeshBasicMaterial({ color: col })
    );
    stem.position.y = 0.21;
    stem.userData = { destinationId: dest.id };
    g.add(stem);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshBasicMaterial({ color: col })
    );
    gem.position.y = 0.46;
    gem.userData = { destinationId: dest.id };
    g.add(gem);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.24, 24),
      new THREE.MeshBasicMaterial({
        color: col,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    ring.userData = { destinationId: dest.id };
    g.add(ring);

    // Floating 3D City / Landmark Name Badge Sprite above beacon (clickable!)
    const lc = document.createElement('canvas');
    lc.width = 320;
    lc.height = 88;
    const lctx = lc.getContext('2d')!;
    lctx.fillStyle = 'rgba(8, 15, 30, 0.84)';
    lctx.beginPath();
    lctx.roundRect(8, 10, 304, 68, 34);
    lctx.fill();
    lctx.strokeStyle = dest.accentHex;
    lctx.lineWidth = 3.5;
    lctx.stroke();

    lctx.fillStyle = '#f8fafc';
    lctx.font = '700 26px "PingFang SC", "Plus Jakarta Sans", sans-serif';
    lctx.textAlign = 'center';
    lctx.fillText(dest.name.split(' · ')[0], 160, 44);
    lctx.fillStyle = '#93c5fd';
    lctx.font = '600 17px "PingFang SC", sans-serif';
    lctx.fillText(`${dest.country} · 点击执飞`, 160, 66);

    const labelTex = new THREE.CanvasTexture(lc);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
    );
    labelSprite.scale.set(1.25, 0.34, 1);
    labelSprite.position.y = 0.82;
    labelSprite.userData = { destinationId: dest.id };
    g.add(labelSprite);

    g.userData = { destinationId: dest.id, ring, gem };
    return g;
  }

  private buildAircraftModel(): THREE.Group {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.26,
      metalness: 0.32,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      roughness: 0.3,
      metalness: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.25,
      metalness: 0.65,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.1,
      metalness: 0.85,
    });

    // Fuselage aligned along +Z forward
    const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 8, 16), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    root.add(fuselage);

    // Cockpit canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), glassMat);
    canopy.scale.set(0.88, 0.72, 1.55);
    canopy.position.set(0, 0.038, 0.11);
    root.add(canopy);

    // Main swept wings
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.016, 0.13), bodyMat);
    wing.position.set(0, 0.0, 0.03);
    root.add(wing);

    const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.018, 0.032), trimMat);
    wingStripe.position.set(0, 0.001, 0.06);
    root.add(wingStripe);

    // Winglets
    for (const side of [-1, 1]) {
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.065, 0.06), goldMat);
      winglet.position.set(side * 0.39, 0.028, 0.01);
      root.add(winglet);

      // Wingtip navigation light (port red, starboard green)
      const navLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 8, 8),
        new THREE.MeshBasicMaterial({ color: side < 0 ? '#ef4444' : '#22c55e' })
      );
      navLight.position.set(side * 0.395, 0.06, 0.02);
      root.add(navLight);

      // Engine nacelle
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.12, 12), trimMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 0.18, -0.018, 0.06);
      root.add(nacelle);

      const prop = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.01, 0.008),
        new THREE.MeshBasicMaterial({ color: '#e2e8f0' })
      );
      prop.position.set(side * 0.18, -0.018, 0.125);
      root.add(prop);
      if (side < 0) this.propLeft = prop;
      else this.propRight = prop;
    }

    // Horizontal + vertical tail stabilizers
    const hTail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.075), trimMat);
    hTail.position.set(0, 0.015, -0.23);
    root.add(hTail);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.13, 0.095), trimMat);
    vTail.position.set(0, 0.075, -0.22);
    root.add(vTail);

    return root;
  }

  public setPositionToDestination(dest: DestinationConfig): void {
    this.cancelAutopilot();
    this.travelled = 0;
    this.planeNormal.copy(latLngToVec3(dest.lat, dest.lng, 1)).normalize();
    // Unit tangent along the specified meridian, including both poles.
    this.planeForward.copy(latLngToVec3(dest.lat + 90, dest.lng, 1)).normalize();
    this.bankAngle = 0;
    this.currentSpeed = 0.16;
    this.syncPlaneTransform();
    this.updateCamera(1);
    for (let i = 0; i < this.contrailPositions.length; i += 3) {
      this.planeGroup.position.toArray(this.contrailPositions, i);
    }
    this.contrailGeo.attributes.position.needsUpdate = true;
    this.contrailGeo.boundingSphere = null;
  }

  public startAutopilotFlight(
    target: DestinationConfig,
    onArrive?: (dest: DestinationConfig, distanceKm: number) => void
  ): void {
    this.autopilotFrom = this.planeNormal.clone().normalize();
    this.autopilotTo = latLngToVec3(target.lat, target.lng, 1).normalize();
    this.arcAxis.crossVectors(this.autopilotFrom, this.autopilotTo);
    this.arcAngle = Math.atan2(this.arcAxis.length(), this.autopilotFrom.dot(this.autopilotTo));
    if (this.arcAxis.lengthSq() < 1e-20) {
      // At antipodes there are infinitely many valid great circles.
      this.arcAxis.crossVectors(this.autopilotFrom, this.planeForward);
    }
    this.arcAxis.normalize();
    this.autopilotDest = target;
    this.autopilotProgress = 0;
    this.onArriveCallback = onArrive;

    // Build golden great-circle flight arc
    if (this.routeArcLine) {
      this.scene.remove(this.routeArcLine);
      this.routeArcLine.geometry.dispose();
      (this.routeArcLine.material as THREE.Material).dispose();
    }
    const pts: THREE.Vector3[] = [];
    const segs = 72;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const dir = this.pointOnArc(t);
      const arcBoost = Math.sin(t * Math.PI) * 0.55;
      pts.push(dir.multiplyScalar(EARTH_RADIUS + PLANE_ALT_OFFSET + arcBoost));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    this.routeArcLine = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.routeArcLine);

    if (target.id.startsWith('wild_')) {
      this.freePinMesh.position.copy(
        this.autopilotTo.clone().multiplyScalar(EARTH_RADIUS + 0.08)
      );
      this.freePinMesh.visible = true;
    } else {
      this.freePinMesh.visible = false;
    }
  }

  public skipAutopilotAndArrive(): void {
    if (this.autopilotFrom && this.autopilotTo && this.autopilotDest) {
      const totalKm = 6371 * this.arcAngle;
      const arrived = this.autopilotDest;
      const cb = this.onArriveCallback;
      const t = this.autopilotProgress;
      this.travelled += totalKm * (1 - t * t * (3 - 2 * t));
      this.planeNormal.copy(this.autopilotTo);
      this.syncPlaneTransform(0);
      this.cancelAutopilot();
      if (cb) cb(arrived, this.travelled);
    }
  }

  public cancelAutopilot(): void {
    this.autopilotFrom = null;
    this.autopilotTo = null;
    this.autopilotDest = null;
    this.onArriveCallback = undefined;
    this.freePinMesh.visible = false;
    this.autopilotProgress = 0;
    if (this.routeArcLine) {
      this.scene.remove(this.routeArcLine);
      this.routeArcLine.geometry.dispose();
      (this.routeArcLine.material as THREE.Material).dispose();
      this.routeArcLine = null;
    }
  }

  public orbitCamera(deltaX: number, deltaY: number): void {
    this.camYawOffset -= deltaX * 0.006;
    this.camPitchOffset = Math.max(0.14, Math.min(1.25, this.camPitchOffset + deltaY * 0.005));
  }

  public zoomCamera(deltaWheel: number): void {
    this.camDistance = Math.max(1.8, Math.min(14.5, this.camDistance + deltaWheel * 0.003));
  }

  public pickEarthPoint(
    ndcX: number,
    ndcY: number
  ): { destination: DestinationConfig; isLandmark: boolean } | null {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    // Only explicit, visible beacons select a landmark. Surface picks keep their coordinates.
    const eHits = raycaster.intersectObject(this.earthMesh, false);
    const beaconTargets: THREE.Object3D[] = [];
    this.beaconMeshes.forEach((g) => beaconTargets.push(...g.children));
    const bHits = raycaster.intersectObjects(beaconTargets, false);
    if (bHits.length && (!eHits.length || bHits[0].distance < eHits[0].distance)) {
      let obj: THREE.Object3D | null = bHits[0].object;
      while (obj && !obj.userData?.destinationId) obj = obj.parent;
      const id = obj?.userData?.destinationId;
      const found = WORLD_DESTINATIONS.find((d) => d.id === id);
      if (found) return { destination: found, isLandmark: true };
    }


    if (eHits.length > 0) {
      const { lat, lng } = vec3ToLatLng(eHits[0].point);
      return { destination: createWildernessDestination(lat, lng), isLandmark: false };
    }
    return null;
  }

  public getCurrentLandingDestination(): DestinationConfig {
    const { lat, lng } = vec3ToLatLng(this.planeNormal);
    const nearest = findNearestDestination(lat, lng);
    if (nearest.distanceKm < 1e-6) return nearest.destination;
    return createWildernessDestination(lat, lng);
  }

  public update(
    dt: number,
    elapsed: number,
    keys: Set<string>,
    utcHours: number,
    season: SeasonId,
    joystick?: { x: number; y: number; active: boolean }
  ): FlightTelemetry {
    // 晨昏线：太阳直射点经度 = (12 - UTC) × 15°；直射点纬度 = 太阳赤纬（夏至 +23.44° / 冬至 -23.44° / 春秋分 0°）。
    // 注意传入的是 UTC，而地面场景用的是当地太阳时，换算见 App.tsx（UTC = 当地时 - 经度/15）。
    const TILT = Math.tan((23.44 * Math.PI) / 180);
    const axialTilt = season === 'summer' ? TILT : season === 'winter' ? -TILT : 0;
    const sunLngAngle = ((12 - utcHours) / 24) * Math.PI * 2;
    const sunDir = new THREE.Vector3(
      Math.cos(sunLngAngle),
      axialTilt,
      -Math.sin(sunLngAngle)
    ).normalize();
    this.earthMat.uniforms.uSunDir.value.copy(sunDir);
    this.haloMat.uniforms.uSunDir.value.copy(sunDir);

    this.cloudMesh.rotation.y += dt * 0.008;

    // Spin propellers
    this.propLeft.rotation.z += dt * 42;
    this.propRight.rotation.z -= dt * 42;

    // Animate beacon pulse rings
    this.beaconMeshes.forEach((g) => {
      const ring = g.userData.ring as THREE.Mesh;
      const gem = g.userData.gem as THREE.Mesh;
      const s = 1 + 0.25 * Math.sin(elapsed * 3.2);
      ring.scale.set(s, s, 1);
      gem.rotation.y += dt * 1.8;
    });

    // Manual input (keyboard or analog virtual joystick) cancels autopilot
    const joyX = joystick && joystick.active ? joystick.x : 0;
    const joyY = joystick && joystick.active ? joystick.y : 0;
    const keyTurn =
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) -
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    const turnInput = Math.abs(joyX) > 0.08 ? -joyX : keyTurn;
    const throttleUp = keys.has('KeyW') || keys.has('ArrowUp') || joyY > 0.2;
    const throttleDown = keys.has('KeyS') || keys.has('ArrowDown') || joyY < -0.2;
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || joyY > 0.78;

    if (turnInput !== 0 || throttleUp || throttleDown) {
      if (this.autopilotDest) this.cancelAutopilot();
    }

    let arcBoost = 0;

    if (this.autopilotFrom && this.autopilotTo && this.autopilotDest) {
      const totalKm = 6371 * this.arcAngle;
      const prev = this.autopilotProgress;
      const flightDuration = Math.min(8.5, Math.max(3.2, totalKm / 1800));
      this.autopilotProgress = Math.min(1, this.autopilotProgress + dt / flightDuration);

      const t = this.autopilotProgress;
      const smoothT = t * t * (3 - 2 * t);
      this.travelled += totalKm * (smoothT - prev * prev * (3 - 2 * prev));
      const nextNormal = this.pointOnArc(smoothT);
      const tangent = nextNormal.clone().sub(this.planeNormal);
      if (tangent.lengthSq() > 1e-8) {
        this.planeForward
          .copy(tangent)
          .sub(nextNormal.clone().multiplyScalar(tangent.dot(nextNormal)))
          .normalize();
      }
      this.planeNormal.copy(nextNormal);
      arcBoost = Math.sin(smoothT * Math.PI) * 0.55;
      this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, 0, dt * 5);

      if (this.autopilotProgress >= 1) {
        const arrived = this.autopilotDest;
        const cb = this.onArriveCallback;
        this.cancelAutopilot();
        if (cb) cb(arrived, this.travelled);
      }
    } else {
      // Free pilot great-circle flight on Earth!
      const targetSpeed = boost ? 0.38 : throttleUp ? 0.24 : throttleDown ? 0.08 : 0.14;
      this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, targetSpeed, dt * 3.5);

      if (turnInput !== 0) {
        this.planeForward.applyAxisAngle(this.planeNormal, turnInput * dt * 1.45).normalize();
      }
      this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, -turnInput * 0.42, dt * 6);

      const angleStep = this.currentSpeed * dt;
      this.travelled += 6371 * angleStep;
      const rightAxis = new THREE.Vector3()
        .crossVectors(this.planeNormal, this.planeForward)
        .normalize();
      // Rotate both normal and forward around rightAxis (Wait: cross(normal, forward) -> let's use quaternion from normal to normal+forward*step!)
      const nextNormal = this.planeNormal
        .clone()
        .multiplyScalar(Math.cos(angleStep))
        .add(this.planeForward.clone().multiplyScalar(Math.sin(angleStep)))
        .normalize();
      this.planeForward = this.planeForward
        .clone()
        .multiplyScalar(Math.cos(angleStep))
        .sub(this.planeNormal.clone().multiplyScalar(Math.sin(angleStep)))
        .normalize();
      // Re-orthogonalize
      rightAxis.crossVectors(this.planeForward, nextNormal).normalize();
      this.planeForward.crossVectors(nextNormal, rightAxis).normalize();
      this.planeNormal.copy(nextNormal);
    }

    this.syncPlaneTransform(arcBoost);
    this.pushContrailPoint();
    this.updateCamera(dt);

    const { lat, lng } = vec3ToLatLng(this.planeNormal);
    const nearest = findNearestDestination(lat, lng);

    // Compute compass heading (0 = North, 90 = East)
    const up = this.planeNormal;
    const worldNorth = new THREE.Vector3(0, 1, 0);
    const localNorth = worldNorth
      .clone()
      .sub(up.clone().multiplyScalar(worldNorth.dot(up)))
      .normalize();
    const localEast = new THREE.Vector3().crossVectors(localNorth, up).normalize();
    const headingRad = Math.atan2(
      this.planeForward.dot(localEast),
      this.planeForward.dot(localNorth)
    );
    const headingDeg = ((headingRad * 180) / Math.PI + 360) % 360;

    return {
      lat,
      lng,
      altitudeKm: Math.round((10.5 + arcBoost * 18) * 10) / 10,
      speedKmh: Math.round(this.autopilotDest ? 940 : this.currentSpeed * 6371),
      headingDeg: Math.round(headingDeg),
      nearestDestination: nearest.destination,
      nearestDistanceKm: Math.round(nearest.distanceKm),
      autopilotTarget: this.autopilotDest,
      autopilotProgress: this.autopilotProgress,
      regionLabel: describeEarthRegion(lat, lng),
    };
  }

  private syncPlaneTransform(arcBoost = 0): void {
    const pos = this.planeNormal
      .clone()
      .multiplyScalar(EARTH_RADIUS + PLANE_ALT_OFFSET + arcBoost);
    this.planeGroup.position.copy(pos);

    const up = this.planeNormal.clone();
    const forward = this.planeForward.clone();
    const right = new THREE.Vector3().crossVectors(up, forward).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, up, forward);
    this.planeGroup.quaternion.setFromRotationMatrix(basis);
    this.planeGroup.rotateZ(this.bankAngle);
  }

  private pushContrailPoint(): void {
    const arr = this.contrailPositions;
    for (let i = arr.length - 1; i >= 3; i -= 3) {
      arr[i] = arr[i - 3];
      arr[i - 1] = arr[i - 4];
      arr[i - 2] = arr[i - 5];
    }
    arr[0] = this.planeGroup.position.x;
    arr[1] = this.planeGroup.position.y;
    arr[2] = this.planeGroup.position.z;
    this.contrailGeo.attributes.position.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    const up = this.planeNormal.clone();
    const back = this.planeForward.clone().negate();
    back.applyAxisAngle(up, this.camYawOffset);

    const desiredPos = this.planeGroup.position
      .clone()
      .add(back.multiplyScalar(this.camDistance * Math.cos(this.camPitchOffset)))
      .add(up.clone().multiplyScalar(this.camDistance * Math.sin(this.camPitchOffset)));

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6.5));
    this.camera.up.lerp(up, Math.min(1, dt * 6.5)).normalize();
    const lookTarget = this.planeGroup.position
      .clone()
      .add(this.planeForward.clone().multiplyScalar(0.65));
    this.camera.lookAt(lookTarget);
  }
}
