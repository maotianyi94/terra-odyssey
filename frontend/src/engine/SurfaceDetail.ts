import * as T from 'three';

// A single repeating, mip-filtered tile for all avatars. RG encodes the local
// slope of skin pores, B chromatic variation, A fibres running along the V axis.
let tile: T.DataTexture | undefined;
export function surfaceTile() {
  if (tile) return tile;
  const size = 128;
  let seed = 2193;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const lines = Float32Array.from({ length: size }, random);
  const index = (x: number, y: number) => (x & 127) + (y & 127) * size;
  for (let i = 0; i < height.length; i++) height[i] = random() ** 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = index(x, y);
      data[p * 4] = 128 + 125 * (height[index(x - 1, y)] - height[index(x + 1, y)]);
      data[p * 4 + 1] = 128 + 125 * (height[index(x, y - 1)] - height[index(x, y + 1)]);
      data[p * 4 + 2] = 255 * (0.55 * random() + 0.45 * height[p]);
      data[p * 4 + 3] = 255 * (0.94 * lines[x] + 0.06 * random());
    }
  }
  tile = new T.DataTexture(data, size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.magFilter = T.LinearFilter;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  return tile;
}

// Resolve the lost alpha of the original hair cards from their white matte.
// Only the outer wisps blend. The dense inner locks still write depth.
export function cardColor(wisps: boolean) {
  return `
    vec2 strandUV = vMapUv;
    strandUV.x += 0.0025*sin(strandUV.y*48.0+strandUV.x*24.0) + 0.0015*sin(strandUV.y*96.0);
    float strand = texture2D(surfaceDetail, strandUV*vec2(6.5,0.65)).a;
    float bundle = texture2D(surfaceDetail, strandUV*vec2(1.18,0.33)).a;
    float root = max(0.0,lightness);
    float fade = 1.0-smoothstep(0.16,0.94,root);
    float tip = hairLimit + (strand-0.5)*0.021 + (bundle-0.5)*0.013;
    ${
      wisps
        ? `
      float coverage = fade * (0.07+0.93*strand) * smoothstep(-0.008,0.01,tip);
      if (coverage < 0.08) discard;
      diffuseColor.a = coverage * 0.72;
    `
        : `
      if (fade+0.23*strand < 0.32 || tip < 0.0) discard;
    `
    }
    float fiberTone = (0.24 + 1.04*strand + 0.60*bundle) * (0.54 + 1.28*sqrt(root));
    dyed = (hairTint+0.006)*fiberTone;
  `;
}

// Kajiya-Kay longitudinal lobes, with a weaker pigmented secondary reflection.
// Recover the direction along the lock from derivatives of the deformed card.
export const hairReflection = `
  vec3 hairV = normalize(vViewPosition);
  #ifdef USE_TANGENT
  vec3 along = normalize(vBitangent);
  #else
  vec3 along = dFdx(vViewPosition)*dFdy(strandUV.x)-dFdy(vViewPosition)*dFdx(strandUV.x);
  along *= inversesqrt(max(dot(along,along),1e-20));
  if (dot(along,dFdy(vViewPosition))<0.0) along = -along;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vec3 shine = vec3(0.0);
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      vec3 lightAxis = directionalLights[i].direction;
      vec3 halfAxis = normalize(hairV+lightAxis);
      float slope = dot(halfAxis,along) + 0.08*(bundle-0.5);
      float lobe = exp(-43.0*pow(abs(slope-0.085),2.0));
      float glint = exp(-17.0*pow(abs(slope+0.18),2.0));
      shine += directionalLights[i].color * (0.23+0.77*max(0.0,dot(normal,lightAxis))) *
        (vec3(0.011)*lobe + 0.031*sqrt(diffuseColor.rgb)*glint) * (0.18+1.12*strand);
    }
    outgoingLight += shine;
  #endif
`;

export const skinSurface = `
  // All distances here are in head space. Let the detail disappear below a pixel.
  vec3 skinP = vPortrait.xyz;
  float skinX = abs(skinP.x);
  float skinY = -skinP.y;
  float skinZone = smoothstep(-76.0,-21.0,skinP.z+0.26*max(0.0,skinY-96.0))*(1.0-smoothstep(38.0,70.0,skinP.y));
  float lipZone = (1.0-smoothstep(0.65,1.08,length(vec2(skinX/27.0,(skinY-65.0)/10.0))));
  float tzone = (1.0-smoothstep(7.0,25.0,skinX))*(1.0-smoothstep(36.0,55.0,skinY));
  float eyeRim = 1.0-smoothstep(0.54,1.05,length(vec2((skinX-32.0)/22.0,skinY/10.0)));
  vec2 poresUV = (skinP.xy + skinP.z*vec2(0.22,0.12))/69.0;
  vec3 grain = texture2D(surfaceDetail,poresUV).rgb;
  vec3 mottling = texture2D(surfaceDetail,poresUV*0.18).rgb;
  float relief = skinZone*(1.0-0.82*eyeRim);
  diffuseColor.rgb *= 1.0+relief*(0.175*(grain.b-0.37)+vec3(0.056,0.10,0.115)*(mottling.b-0.37));
  roughnessFactor = mix(roughnessFactor,0.565 - 0.12*tzone - 0.13*lipZone +
    0.14*(grain.b-0.37)+0.05*(mottling.b-0.37),relief);
  normal = normalize(normal + relief * vec3((grain.rg-0.5)*0.255,(mottling.r-0.5)*0.065));
`;

export const skinWrap = `
  // Diffuse red scatter near the light terminator. Keep dark areas responsive to light.
  #if NUM_DIR_LIGHTS > 0
    float incident = dot(normal, directionalLights[0].direction);
    float scatterEdge = max(0.0,(incident+0.42)/1.42)-max(0.0,incident);
    outgoingLight += relief * scatterEdge * vec3(0.26,0.106,0.073) * diffuseColor.rgb * directionalLights[0].color;
  #endif
`;

// Ease the hard bends along each ribbon once per shared asset. Use UV direction
// to keep the width, roots, ends and disconnected locks intact.
const prepared = new WeakSet<T.BufferGeometry>();
export function prepareLongHair(geometry: T.BufferGeometry) {
  if (!geometry.index || prepared.has(geometry)) return;
  const { position, uv } = geometry.attributes;
  const prev = new Int32Array(position.count).fill(-1);
  const next = new Int32Array(position.count).fill(-1);
  const indices = geometry.index.array;
  const connect = (a: number, b: number) => {
    const dv = uv.getY(b) - uv.getY(a);
    if (!dv || Math.abs(uv.getX(b) - uv.getX(a)) > 0.06 * Math.abs(dv)) return;
    (dv > 0 ? next : prev)[a] = b;
  };
  for (let i = 0; i < indices.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)];
      connect(a, b);
      connect(b, a);
    }
  const original = position.clone();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    p = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (prev[i] < 0 || next[i] < 0) continue;
    p.fromBufferAttribute(original, i);
    a.fromBufferAttribute(original, prev[i]);
    b.fromBufferAttribute(original, next[i]);
    const d = p.distanceTo(a);
    const length = d + p.distanceTo(b);
    if (length === 0) continue;
    a.lerp(b, d / length)
      .sub(p)
      .multiplyScalar(0.32)
      .clampLength(0, 0.003);
    p.add(a);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  position.needsUpdate = true;
  if (!geometry.attributes.tangent) geometry.computeTangents();
  prepared.add(geometry);
}
