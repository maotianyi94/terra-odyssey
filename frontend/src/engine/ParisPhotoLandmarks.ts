import { arcadeWalk } from './ArcadeWalk';
import { buildPalaceFronts } from './PalaceFronts';
import { limestoneGLSL, mineralMap } from './PalaceStone';
import { createClassicalFacadeTexture } from './proceduralTextures';
import * as T from 'three';
import { Batch, floor, paving, polygon, stone, tile } from './ParisGeometry';
import { paris } from '../data/paris';
import { seineBoatTransform } from './ParisSeine';
import { buildSeineBoat } from './SeineBoat';

export const pools = [
  [-1.5, 37.5, -37.8, 37.3, -19.9, 19.7],
  [2.2, 37.4, 37.8, 2.3, 37.6, 37.6],
  [38, -2.8, 2.2, -38, 38, -37.6],
  [-1.7, -38.2, -19.9, -20.6, -37.2, -38.8],
  [-18.3, -18.6, 0, -36.5, 18.7, -18.6],
  [18.7, -18.6, 36.5, 0, 18.5, 17.9],
  [18.5, 17.9, 0, 35.6, -18, 18.1],
];
type Reflection = {
  sky: T.IUniform<T.Texture | null>;
  offset: T.IUniform<number>;
  cloud: T.IUniform<number>;
  wet: T.IUniform<number>;
  clock: T.IUniform<number>;
};
// Sample the existing sky panorama along the reflected view ray. No mirror camera.
function reflectSky(mat: T.MeshStandardMaterial, reflection: Reflection, glass: boolean) {
  mat.customProgramCacheKey = () => (glass ? 'pyramid' : 'basin');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCloud = reflection.cloud;
    shader.uniforms.uWet = reflection.wet;
    shader.uniforms.uTime = reflection.clock;
    shader.vertexShader = 'varying vec3 vSite;\n' + shader.vertexShader.replace('#include <project_vertex>',`
      vec4 site = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        site = instanceMatrix * site;
      #endif
      vSite = (modelMatrix * site).xyz;
      #include <project_vertex>`);
    shader.uniforms.uSky = reflection.sky;
    shader.uniforms.uSkyOffset = reflection.offset;
    shader.fragmentShader =
      'varying vec3 vSite; uniform sampler2D uSky; uniform float uSkyOffset,uCloud,uTime,uWet;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(vViewPosition);
        vec3 dir = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        ${glass ? `
        // Adjacent diamond panes sit at slightly different angles.
        float run = max(abs(vSite.x),abs(vSite.z));
        float span = abs(vSite.x)>abs(vSite.z) ? vSite.z : vSite.x;
        vec2 panel = floor(vec2(span+run,span-run)*.51429);
        dir.xz += .009*sin(panel*3.741);
        ` : `
        vec2 w = vSite.xz;
        vec2 wave = sin(w*vec2(5.4,8.)+w.yx*3.4+uTime*vec2(2.,-2.3))
                  + .4*sin(w.yx*17.3+w*11.6-uTime*3.);
        dir.xz += wave*(.019+.018*uWet);
        dir.y += dot(wave,vec2(.009,.012));
        `}
        vec2 skyUV = vec2(fract(atan(dir.z,dir.x)*0.159155+0.5+uSkyOffset),asin(clamp(dir.y,-1.,1.))*.31831+.5);
        vec3 clouds = texture2D(uSky,skyUV).rgb;
        clouds=mix(clouds,vec3(.42,.48,.55)+min(.18,clouds.g*.3),uCloud*.91);
        clouds*=1.-uWet*.36;
        float rim = clamp(1.-abs(dot(eye,normal)),0.,1.);
        // Intersect the reflected ray with the three courtyard wings, in metres.
        float wallZ=(64.-sign(dir.z)*vSite.z)/max(.0001,abs(dir.z));
        float wallX=dir.x>.001 ? (128.-vSite.x)/dir.x : 10000.;
        vec3 hit=vSite+dir*min(wallX,wallZ);
        float u=wallX<wallZ? hit.z : hit.x-18.;
        float sill=abs(fract(u*.2+.5)-.5);
        float blur=clamp(length(fwidth(hit))*.095,0.,1.);
        float pane=mix((1.-smoothstep(.16,.28,sill))*(1.-smoothstep(.29,.44,abs(fract(hit.y*.15)-.5))),.3,blur);
        float roof=22.9+7.*(1.-smoothstep(5.,9.,abs(u)));
        float mask=(1.-smoothstep(roof-1.,roof+.6,hit.y))*smoothstep(-.5,1.,hit.y)*smoothstep(-91.,-86.,hit.x);
        vec3 palace=mix(vec3(.30,.25,.19)*(1.-pane*.78),vec3(.07,.08,.1),smoothstep(17.,19.,hit.y));
        vec3 reflected=mix(clouds, palace*max(.08,clouds.g*1.43), mask);
        float above = smoothstep(-.09,.09,dir.y);
        outgoingLight = mix(outgoingLight,reflected*vec3(.85,.95,.97),above*(${glass ? '.37+.55*rim' : '.15+.32*rim'}));
        ${glass ? 'diffuseColor.a = (.105+.21*above+.43*rim*rim)*(cameraPosition.y<-.2?.38:1.);' :
        'outgoingLight+=vec3(.09,.12,.12)*smoothstep(1.22,1.87,wave.x+wave.y)*clouds.g;'}
        #include <opaque_fragment>`
      );
  };
}

function pyramid(group: T.Group, base: number, height: number, door: boolean, reflection: Reflection) {
  const b = new Batch(),
    steel = stone('#83949b', 0.31, 0.64);
  const glass = new T.MeshStandardMaterial({
    color: '#75acbb',
    emissive: new T.Color('#ffcf7a'),
    emissiveIntensity: 0,
    metalness: 0.27,
    roughness: 0.085,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.23,
    side: T.DoubleSide,
    depthWrite: false,
  });
  glass.forceSinglePass = true;
  reflectSky(glass, reflection, true);
  const vertices: number[] = [];
  const apex = new T.Vector3(0, height, 0),
    a = base / 2;
  const corners = [
    [-a, -a],
    [-a, a],
    [a, a],
    [a, -a],
  ].map(([x, z]) => new T.Vector3(x, 0, z));
  const n = door ? 18 : 6;
  for (let f = 0; f < 4; f++) {
    const rotation = new T.Euler(0, (f * Math.PI) / 2, 0);
    const point = (i: number, j: number) =>
      new T.Vector3(-a + (a * j) / n, (height * j) / n, -a + (base * (i + j * 0.5)) / n);
    // Each straight mullion crosses many panes. Only cut the lower four
    // courses at the west entrance. The remaining glass is one triangle.
    const start = door && f === 0 ? 4 : 0;
    const write = (p: T.Vector3) => p.applyEuler(rotation).toArray(vertices, vertices.length);
    write(point(0, start));
    write(point(n - start, start));
    write(point(0, n));
    const width = door ? 0.068 : 0.044;
    for (let i = 1; i < n - start; i++) {
      const lower = point(i, start).applyEuler(rotation);
      b.beam(steel, lower, point(i, n - i).applyEuler(rotation), width);
      b.beam(steel, lower, point(0, i + start).applyEuler(rotation), width);
    }
    for (let j = 0; j < start; j++) {
      for (let i = 0; i + j < n; i++) {
        const p = point(i, j),
          q = point(i + 1, j),
          r = point(i, j + 1),
          u = point(i - 1, j + 1);
        if (Math.abs(p.z + q.z + r.z) > 9.45)
          vertices.push(...p.toArray(), ...q.toArray(), ...r.toArray());
        if (i && Math.abs(p.z + r.z + u.z) > 9.45)
          vertices.push(...p.toArray(), ...r.toArray(), ...u.toArray());
        if (i && Math.abs(p.z + r.z) >= 6.3) b.beam(steel, p, r, width);
        if (i && Math.abs(p.z + u.z) >= 6.3) b.beam(steel, p, u, width);
      }
    }
    b.beam(steel, corners[f], apex, door ? 0.18 : 0.08);
    if (!door || f !== 0) b.beam(steel, corners[f], corners[(f + 1) % 4], door ? 0.29 : 0.12);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  const pane = new T.Mesh(geo, glass);
  pane.renderOrder = 2;
  group.add(pane);
  if (door) {
    for (const sign of [-1, 1]) {
      const z = 3.36 * sign;
      b.box(steel, -17.5, 0.09, sign * 10.43, 0.28, 0.2, 14.14);
      b.box(steel, -17.5, 2.25, z, 0.16, 4.5, 0.16);
      b.box(steel, -14.1, 2.25, z, 0.14, 4.5, 0.14);
      b.box(steel, -15.8, 3.33, z, 3.51, 0.14, 0.14);
      b.box(glass, -15.8, 2.25, z, 3.35, 4.5, 0.055);
      b.box(steel, -17.52, 3.94, sign * 1.64, 0.09, 1.18, 0.09);
      b.box(steel, -15.86, 4.38, sign * 3.55, 5, 0.2, 0.14);
    }
    b.box(steel, -17.52, 3.32, 0, 0.14, 0.14, 6.84);
    b.box(glass, -17.52, 3.94, 0, 0.045, 1.16, 6.65);
    b.box(steel, -15.85, 4.56, 0, 5, 0.15, 7.3);
    b.box(steel, -15.85, 0.04, 0, 5, 0.08, 7.3);
  }
  b.finish(group, false);
  return glass;
}

export function courtyard(root: T.Group, reflection: Reflection) {
  const mineral = mineralMap();
  const pavingMat = new T.MeshStandardMaterial({
    map: tile('limestone_diff', 0.21),
    normalMap: tile('limestone_nor', 0.21),
    normalScale: new T.Vector2(0.145, 0.145),
    color: '#b3aba0',
    roughness: 0.73,
  });
  pavingMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMineral = { value: mineral };
    shader.uniforms.uWet = reflection.wet;
    shader.uniforms.uClock = reflection.clock;
    shader.fragmentShader =
      'uniform float uWet,uClock;\n' + limestoneGLSL +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 pos=vMapUv/.21;
      vec2 grid=pos/.243;
      grid.x+=mod(floor(grid.y),2.)*.45;
      grid+=vec2(mineral(pos*2.),mineral(pos.yx*2.))*.052;
      vec2 curb=abs(fract(pos/8.+.5)-.5)*8.;
      float border=1.-smoothstep(.13,.16,min(curb.x,curb.y));
      vec2 gap=abs(fract(grid+.5)-.5);
      float edge=min(gap.x,gap.y);
      float stones=mortar(grid,vec2(.029));
      float slab=mineral(floor(grid)+.5);
      vec3 grain=texture2D(map,vMapUv).rgb;
      float patina=mineral(pos*.43)+.55*mineral(pos*5.);
      float damp=uWet*smoothstep(-.64,.21,patina);
      float bevel=(1.-smoothstep(.022,.096,edge))*(1.-smoothstep(.06,.6,length(fwidth(grid))));
      float foot=min(64.-abs(pos.y),128.-pos.x);
      float apron=smoothstep(5.6,5.7,foot);
      float large=mortar(pos/vec2(.92,.54),vec2(.005,.008));
      float detail=1.-smoothstep(.09,.95,length(fwidth(grid)));
      float seams=mix(large,stones*(1.-border),apron);
      float scatter=mix(mineral(floor(pos/vec2(.92,.54))+.5)*.16,slab*detail*.36,apron)+mineral(pos*21.)*.26+mineral(pos*.8)*.2;
      float curbJoint=1.-smoothstep(.015,.045,abs(foot-5.65));
      diffuseColor.rgb*=mix(vec3(.71,.735,.76),vec3(1.),apron)*(1.-.48*curbJoint);
      diffuseColor.rgb *= max(.17,.71+grain.g*.36+scatter-.59*seams-.13*border*apron-.16*bevel+.12*patina);
      diffuseColor.rgb *= vec3(1.,.983,.953)*(1.-.36*damp);
      float column=abs(mod(pos.x-18.,5.)-2.5);
      float toe=length(vec2(max(column-.57,0.),max(foot-1.26,0.)));
      if (pos.x> -89. && pos.x<125.) diffuseColor.rgb*=.51+.49*smoothstep(0.,.98,toe);
      if(abs(abs(pos.y)-58.48)<1.7 && pos.x> -81. && pos.x<121.){
       vec2 v=vec2(mod(pos.x+1.25,2.5)-1.25,abs(pos.y)-58.48);
       float footShadow=1.-smoothstep(.13,.55,length(v));
       vec2 bin=vec2(mod(pos.x+13.88,30.)-15.,v.y-.53);
       diffuseColor.rgb*=1.-.69*max(footShadow,1.-smoothstep(.18,.55,length(bin)));
      }
      diffuseColor.rgb *= .23+.77*smoothstep(.58,4.6,foot);
      diffuseColor.rgb *= .62+.38*smoothstep(17.,19.6,max(abs(pos.x),abs(pos.y)));
      `
      ).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(.74+.18*patina,.24,damp);
      `).replace('#include <opaque_fragment>',`
        if(uWet>.005){
          float glint=1.-abs(dot(normal,normalize(vViewPosition)));
          float shimmer=.78+.33*mineral(pos*vec2(6.,14.)+uClock*.47);
          outgoingLight+=vec3(.16,.20,.23)*damp*shimmer*(.29+glint*glint);
        }
        #include <opaque_fragment>`
      );
  };
  pavingMat.addEventListener('dispose', () => mineral.dispose());
  pavingMat.map!.anisotropy = 4;
  // Keep the centre physically open to Hall Napoléon and the descending stair.
  for (const sign of [-1, 1]) {
    floor(root, pavingMat, sign * 75, 0, 0, 122, 128);
    floor(root, pavingMat, 0, 0, sign * 39, 28, 50);
  }
  const main = new T.Group();
  root.add(main);
  const pyrGlassMats: T.MeshStandardMaterial[] = [];
  pyrGlassMats.push(pyramid(main, 35, 21, true, reflection));
  // Subtle warm golden uplight core inside the main Louvre Pyramid at night
  const pyrNightGlowMat = new T.MeshBasicMaterial({
    color: '#ffd180',
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const pyrNightGlow = new T.Mesh(new T.ConeGeometry(13.5, 16.5, 4, 1, true), pyrNightGlowMat);
  pyrNightGlow.rotation.y = Math.PI / 4;
  pyrNightGlow.position.set(0, 8.2, 0);
  pyrNightGlow.renderOrder = 1;
  main.add(pyrNightGlow);
  for (const [x, z] of [
    [0, -46],
    [0.3, 45.5],
    [46, 0],
  ]) {
    const small = new T.Group();
    small.position.set(x, 0, z);
    small.rotation.y = Math.PI / 4;
    root.add(small);
    pyrGlassMats.push(pyramid(small, 7.6, 4.6, false, reflection));
  }
  const b = new Batch(),
    rim = stone('#686964',.49,.14),
    zinc = stone('#47535d', 0.48, 0.24);
  const water = new T.MeshStandardMaterial({
    color: '#455f65',
    roughness: 0.14,
    metalness: 0.35,
    envMapIntensity: 1.3,
    normalMap: pavingMat.normalMap!.clone(),
    normalScale: new T.Vector2(.028,.043),
  });
  water.normalMap!.repeat.set(0.07, 0.13);
  reflectSky(water, reflection, false);
  paving(
    root,
    pools.map((r) => [r]),
    water,
    0.16
  );
  // Keep the seat horizontal on diagonal basin edges too.
  const edging=stone('#a89f90',.8);
  for (const ring of pools)
    for (let i = 0; i < 6; i += 2) {
      const x=ring[i], z=ring[i+1], dx=ring[(i+2)%6]-x, dz=ring[(i+3)%6]-z;
      const yaw=-Math.atan2(dz,dx), length=Math.hypot(dx,dz);
      b.box(zinc,x+dx/2,.12,z+dz/2,length,.24,.38,yaw);
      b.box(rim,x+dx/2,.31,z+dz/2,length+.06,.15,.48,yaw);
      b.box(rim,x+dx/2,.398,z+dz/2,length,.035,.4,yaw);
    }
  // The sunken entrance must occlude the sky even before the interior is active.
  b.box(zinc,13.89,-1,0,.13,2,28);
  for (const z of [-14, 14]) b.box(zinc, 0, 0.12, z, 28, 0.24, 0.09);
  b.box(zinc, 14, 0.12, 0, 0.1, 0.24, 28);
  for (const [z,d] of [[-8.5,11],[9.93,8.14]]) b.box(zinc,-14,.12,z,.1,.24,d);
  for (let i = -126; i <= 126; i += 6) {
    if (Math.abs(i) > 39) b.box(edging, i, 0.008, 0, 0.06, 0.016, 126);
    if (Math.abs(i) < 15) continue;
    for (const sign of [-1, 1]) b.box(edging, i, 0.008, sign * 53, 6, 0.016, 0.12);
  }
  b.finish(root, false);
  // Fountain trajectories and low splash droplets share one buffer across seven basins.
  const drops = new Float32Array(7 * 148 * 3);
  const directions = Array.from({length:drops.length/3},(_,i)=>{
    const p=pools[i%7], theta=i*2.4;
    return [(p[0]+p[2]+p[4])/3,(p[1]+p[3]+p[5])/3,Math.cos(theta),Math.sin(theta)];
  });
  const jets = new T.BufferGeometry();
  jets.setAttribute('position', new T.BufferAttribute(drops, 3).setUsage(T.DynamicDrawUsage));
  const spray = new T.Points(
    jets,
    new T.PointsMaterial({
      color: '#f2fbff',
      size: 0.063,
      opacity: 0.58,
      transparent: true,
      depthWrite: false,
    })
  );
  jets.boundingSphere = new T.Sphere(new T.Vector3(), 56);
  root.add(spray);
  // Chamfered limestone reveals, cornice profiles, arched windows and slate roofs.
  const masonry = stone('#bdab8f'),
    trim = stone('#ddccb0'),
    slate = stone('#424c5a', 0.56, 0.22);
  const fronts = buildPalaceFronts(root, mineral);
  const walk = arcadeWalk(root, fronts.night,mineral);
  // The outer ranges extend past the main courtyard to the Tuileries.
  const facade = createClassicalFacadeTexture();
  facade.repeat.set(1, 1);
  const faceMat = new T.MeshStandardMaterial({ map: facade, roughness: 0.78 });
  const shell = new Batch();
  for (const [x, z, w, d] of palaceBlocks) {
    const outer = new T.BoxGeometry(w, 20, d);
    const uv = outer.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const span = i < 8 ? d : w;
      uv.setX(i, uv.getX(i) * Math.max(1, Math.round(span / 48)));
    }
    const range = new T.Mesh(outer, faceMat);
    range.position.set(x, 10, z);
    range.receiveShadow = true;
    root.add(range);
    shell.box(trim, x, 6.9, z, w + 0.64, 0.52, d + 0.64);
    shell.box(trim, x, 13.2, z, w + 0.62, 0.42, d + 0.62);
    shell.box(slate, x, 21.5, z, w, 3, d);
    shell.box(trim, x, 18.7, z, w + 0.6, 0.6, d + 0.6);
  }
  // Passage through the south range to Pont du Carrousel.
  shell.box(masonry, -137, 14, 134, 16, 12, 15);
  shell.box(slate, -137, 21.5, 134, 16, 3, 15);
  shell.box(trim, -137, 18.7, 134, 16, 0.6, 15.6);
  shell.column(zinc, 131, 34, 0, 0.16, 10);
  const flagGeo = new T.PlaneGeometry(4.5, 3, 16, 2);
  const flagVerts = flagGeo.attributes.position;
  const stripe = [];
  for (let i = 0; i < flagVerts.count; i++) {
    const u = flagVerts.getX(i);
    stripe.push(...new T.Color(u < -0.7 ? '#193567' : u < 0.7 ? '#faf5ed' : '#c2313a').toArray());
  }
  flagGeo.setAttribute('color', new T.Float32BufferAttribute(stripe, 3));
  const flag = new T.Mesh(
    flagGeo,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })
  );
  flag.rotation.y = -Math.PI / 2;
  flag.position.set(131, 37.35, 2.25);
  root.add(flag);
  shell.finish(root);
  const lighting = (t: number, night: number) => {
    for (let i = 0; i < flagVerts.count; i++) {
      const u = flagVerts.getX(i) + 2.25;
      flagVerts.setZ(i, Math.sin(2.4 * u - 4 * t) * 0.12 * u);
    }
    flagVerts.needsUpdate = true;
    fronts.night.value = night;
    for (const gm of pyrGlassMats) gm.emissiveIntensity = night * 0.42;
    pyrNightGlowMat.opacity = night * 0.16;
    pyrNightGlow.visible = night > 0.02;
    walk.tick(t);
    water.normalMap!.offset.set(t * 0.008, t * 0.005);
    for (let i = 0; i < drops.length / 3; i++) {
      const [x,z,c,d]=directions[i], splash = i>=7*96;
      const phase = (i*.618+t*(splash?3.7:.93))%1;
      const radius=splash?1.36+.26*phase:phase*1.4;
      drops[3*i]=x+c*radius;
      drops[3*i+1]=.18+phase*(1-phase)*(splash?.55:5.3+d*1.1);
      drops[3*i+2]=z+d*radius;
    }
    jets.attributes.position.needsUpdate = true;
  };
  return {
    lighting,
    facade: (x: number, z: number, low: boolean) => {
      fronts.update(x, z, low);
      walk.update(x, z, low);
    },
    mineral,
  };
}
// Centre and full footprint of each outer range, used by rendering and movement.
export const palaceBlocks = [
  [14, -99, 204, 66],
  [18, 103, 212, 74],
  [138, 0, 18, 172],
  [212, -72, 150, 20],
  [212, 72, 150, 20],
  [283, 0, 21, 160],
  [-221, -142, 273, 22],
  [-252.5, 134, 215, 15],
  [-104.5, 134, 49, 15],
  [-220, 117, 65, 19],
  [-363, 137, 27, 28],
];

export function monuments(root: T.Group) {
  const b = new Batch(),
    limestone = stone('#d6c5a6'),
    marble = stone('#ba8871'),
    iron = stone('#554d47', 0.6, 0.3),
    gold = stone('#c9a056', 0.28, 0.72);
  // The Étoile arch is built at true scale in ArcDeTriomphe.ts; only the Carrousel arch here.
  for (const big of [false]) {
    const [x, z] = big ? paris.etoile : paris.carrousel;
    const height = big ? 50 : 19,
      width = big ? 45 : 23,
      depth = big ? 22 : 7;
    const hole = big ? 14.62 : 6.42,
      radius = hole / 2,
      spring = big ? 21.8 : 5.7;
    const arch = (center: number, r: number, h: number) => {
      const profile = new T.Shape();
      profile.moveTo(center - r, h);
      profile.absarc(center, h, r, Math.PI, 0, true);
      profile.lineTo(center + r, height - 1);
      profile.lineTo(center - r, height - 1);
      profile.closePath();
      const geo = new T.ExtrudeGeometry(profile, { depth, bevelEnabled: false, curveSegments: 12 });
      const mesh = new T.Mesh(geo, limestone);
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(x + depth / 2, 0, z);
      mesh.castShadow = true;
      root.add(mesh);
    };
    arch(0, radius, spring);
    for (const sign of [-1, 1]) {
      const pier = (a: number, end: number) =>
        b.box(limestone, x, height / 2, z + (sign * (a + end)) / 2, depth, height, end - a);
      if (big) pier(radius, width / 2);
      else {
        pier(radius, 5.6);
        pier(8.45, width / 2);
        arch(sign * 7.025, 1.425, 4.2);
      }
      for (const face of [-1, 1])
        for (const dz of big ? [9, 20] : [4.25, 10]) {
          b.column(
            big ? limestone : marble,
            x + face * (depth / 2 + 0.22),
            height * 0.39,
            z + sign * dz,
            big ? 1.8 : 0.74,
            height * 0.75
          );
          b.box(
            limestone,
            x + face * (depth / 2 + 0.22),
            height * 0.77,
            z + sign * dz,
            big ? 2.5 : 1.1,
            0.8,
            big ? 2.5 : 1.1
          );
        }
    }
    for (const h of [0.78, 0.89, 0.99]) b.box(limestone, x, h * height, z, depth + 1.6, 1, width + 1);
    if (!big) {
      b.box(iron, x, 19.8, z, 4, 1.5, 6);
      for (const dz of [-2, -1, 0, 1, 2]) b.column(gold, x, 21, z + dz, 0.56, 1.4);
    }
  }
  // Luxor Obelisk, Concorde & Tuileries fountains -> ParisSquares.ts; Eiffel Tower -> EiffelTower.ts.
  b.finish(root, false);
}

type Polygons = Record<string, number[][][]>;
// Layout written by scripts/bake-paris.mjs. No polygon triangulation or
// extrusion in the frame that receives the street data.
export function streets(root: T.Group, raw: ArrayBuffer) {
  const view = new DataView(raw);
  let offset = 0;
  const layers = new T.Group();
  for (const [color, y] of [
    ['#78875a', 0.025],
    ['#d4c5a9', 0.047],
    ['#696b6b', 0.062],
    ['#c0b7a3', 0],
    ['#cebfaa', 0],
    ['#b7ab98', 0],
  ] as const) {
    const count = view.getUint32(offset, true),
      indices = view.getUint32(offset + 4, true);
    offset += 8;
    if (count > 65535 || offset + 9 * count + indices * 2 > raw.byteLength)
      throw Error('Invalid Paris geometry');
    const pos = new Float32Array(count * 3),
      norm = new Int8Array(count * 3);
    for (let i = 0; i < count; i++, offset += 9) {
      for (let j = 0; j < 3; j++) {
        pos[3 * i + j] = view.getInt16(offset + j * 2, true) * 0.1 - (j === 0 ? 1500 : 0);
        norm[3 * i + j] = view.getInt8(offset + 6 + j);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(norm, 3, true));
    if (indices) {
      const idx = new Uint16Array(indices);
      for (let i = 0; i < indices; i++, offset += 2) idx[i] = view.getUint16(offset, true);
      geo.setIndex(new T.BufferAttribute(idx, 1));
    }
    const mesh = new T.Mesh(geo, stone(color));
    mesh.position.y = y;
    mesh.receiveShadow = y > 0;
    layers.add(mesh);
  }
  root.add(layers);
}
export function banks(root: T.Group, data: Polygons) {
  // The Seine itself (largest water polygon) is sunk and built by ParisSeine.ts; only the
  // garden basins and fountains stay as flat water here.
  const area = (r: number[]) => {
    let a = 0;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
    return Math.abs(a / 2);
  };
  const seineIdx = data.water.reduce((best, p, i, all) => (area(p[0]) > area(all[best][0]) ? i : best), 0);
  paving(root, data.water.filter((_, i) => i !== seineIdx), stone('#436b70', 0.16, 0.32), 0.105);
  paving(root, data.bridge, stone('#b8ad97'), 0.12);
  const bridges = data.bridge.map(polygon),
    rivers = data.water.map(polygon);
  return (x: number, z: number) =>
    rivers.some((test) => test(x, z)) && !bridges.some((test) => test(x, z));
}

// The tour boat runs Pont des Arts ↔ Pont d'Iéna on the sunken Seine (ParisSeine.ts).
export function getSeineBoatTransform(time: number) {
  return seineBoatTransform(time);
}

export function riverTraffic(city: T.Group) {
  const boat = buildSeineBoat(city);
  const railing = new Batch(),
    metal = stone('#44534d', 0.5, 0.44);
  for (const side of [-1, 1]) {
    const x = -137 + side * 16.2;
    for (const y of [0.36, 1.19]) railing.box(metal, x, y, 249, 0.18, 0.14, 121);
    for (let z = 189; z < 310; z += 0.55) railing.box(metal, x, 0.68, z, 0.07, 1.08, 0.065);
  }
  railing.finish(city, false);
  return boat;
}
