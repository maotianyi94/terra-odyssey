import * as THREE from 'three';

/**
 * Global ambient urban night streetlamp bounce factor (0 in daylight/indoors, 0..1 outdoors at dusk/night).
 * Updated once per frame by `OpenWorldScene` so all human skin, eyes, hair, and fabrics stay naturally
 * illuminated on the Shanghai Bund & Paris Seine at night without projecting flashlight circles onto the ground.
 */
export const humanLightingUniforms = {
  uNightFill: { value: 0 },
};

export function setHumanNightFill(value: number): void {
  humanLightingUniforms.uNightFill.value = THREE.MathUtils.clamp(value, 0, 1);
}

let cachedWoolBumpTex: THREE.CanvasTexture | null = null;
let cachedKnitBumpTex: THREE.CanvasTexture | null = null;

export function getWoolTwillBumpMap(): THREE.CanvasTexture {
  if (cachedWoolBumpTex) return cachedWoolBumpTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const diag = ((x * 2 + y * 2) % 8) / 8;
      const twill = 0.5 + 0.32 * Math.sin(diag * Math.PI * 2);
      const cross = 0.5 + 0.14 * Math.cos(((x - y) % 6) * (Math.PI / 3));
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grain = (hash - Math.floor(hash) - 0.5) * 0.16;
      const v = Math.max(0, Math.min(255, Math.round((twill * 0.72 + cross * 0.28 + grain) * 255)));
      const i = (y * size + x) * 4;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  cachedWoolBumpTex = tex;
  return tex;
}

export function getRibbedKnitBumpMap(): THREE.CanvasTexture {
  if (cachedKnitBumpTex) return cachedKnitBumpTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ribPhase = (x % 16) / 16;
      const chevron = Math.abs(ribPhase - 0.5) * 2;
      const stitchRow = ((y + chevron * 5) % 8) / 8;
      const wale = Math.sin(ribPhase * Math.PI);
      const loop = 0.5 + 0.38 * Math.sin(stitchRow * Math.PI * 2);
      const v = Math.max(0, Math.min(255, Math.round((0.25 + 0.52 * wale * loop + 0.18 * wale) * 255)));
      const i = (y * size + x) * 4;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  cachedKnitBumpTex = tex;
  return tex;
}

/**
 * 1. Pre-Integrated Subsurface Scattering (SSS) 2K Pore-Level Human Skin Material
 * - Includes bind-space anatomical chin-to-neck & hairline warm dermal ambient occlusion
 *   for sculptural 3D jaw separation without blocky shadow-map stair-stepping.
 */
export function createHumanSkinSSSMaterial(params: {
  name?: string;
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  color: THREE.Color;
  isHead: boolean;
  isNails: boolean;
}): THREE.MeshPhysicalMaterial {
  if (params.map) params.map.anisotropy = 8;
  if (params.normalMap) params.normalMap.anisotropy = 8;

  const mat = new THREE.MeshPhysicalMaterial({
    name: params.name,
    map: params.map,
    normalMap: params.normalMap,
    normalScale: params.isHead ? new THREE.Vector2(0.44, 0.44) : new THREE.Vector2(0.54, 0.54),
    roughnessMap: params.roughnessMap,
    color: params.color,
    transparent: false,
    depthWrite: true,
    roughness: params.isNails ? 0.26 : params.isHead ? 0.44 : 0.52,
    metalness: 0.0,
    clearcoat: params.isNails ? 0.5 : 0.14,
    clearcoatRoughness: params.isNails ? 0.2 : 0.38,
    sheen: 0.28,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#eca492'),
  });

  mat.customProgramCacheKey = () => (params.isHead ? 'human-sss-skin-head-v3' : 'human-sss-skin-body-v3');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFill = humanLightingUniforms.uNightFill;

    shader.vertexShader =
      `varying vec3 vSkinBindPos;\nvarying vec3 vSkinBindNrm;\n` +
      shader.vertexShader.replace(
        `#include <begin_vertex>`,
        `#include <begin_vertex>\nvSkinBindPos = position;\nvSkinBindNrm = objectNormal;`
      );

    shader.fragmentShader =
      `uniform float uNightFill;\nvarying vec3 vSkinBindPos;\nvarying vec3 vSkinBindNrm;\n` +
      shader.fragmentShader
        .replace(
          `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );`,
          `
          float sssRawNL = dot( geometryNormal, directLight.direction );
          vec3 sssWrap = vec3(
            saturate( ( sssRawNL + 0.50 ) / 1.50 ),
            saturate( ( sssRawNL + 0.26 ) / 1.26 ),
            saturate( ( sssRawNL + 0.14 ) / 1.14 )
          );
          float sssTerminator = exp( -pow( ( sssRawNL + 0.04 ) * 3.0, 2.0 ) );
          vec3 sssIrrad = ( sssWrap + vec3( 0.25, 0.078, 0.044 ) * sssTerminator ) * directLight.color;
          float backSun = saturate( dot( -directLight.direction, geometryViewDir ) );
          float rimFres = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.1 );
          vec3 sssTrans = vec3( 0.28, 0.098, 0.050 ) * backSun * rimFres * directLight.color;
          reflectedLight.directDiffuse += ( sssIrrad + sssTrans ) * BRDF_Lambert( material.diffuseColor );
          `
        )
        .replace(
          `#include <opaque_fragment>`,
          `
          float sssViewFill = saturate( dot( geometryNormal, geometryViewDir ) * 0.62 + 0.38 );
          float sssSkyUp = saturate( geometryNormal.y * 0.5 + 0.5 );
          vec3 portraitReflector = material.diffuseColor * vec3( 0.145, 0.124, 0.114 ) * sssViewFill * ( 0.62 + 0.38 * sssSkyUp );
          vec3 nightPromenadeFill = material.diffuseColor * vec3( 0.26, 0.21, 0.175 ) * uNightFill * ( 0.42 + 0.58 * sssViewFill );
          outgoingLight += portraitReflector + nightPromenadeFill;

          ${
            params.isHead
              ? `
          // Anatomical under-chin & upper-neck warm dermal self-occlusion (strictly below lower lip y < 1.535m)
          float underJaw = smoothstep( -0.08, -0.62, vSkinBindNrm.y ) * ( 1.0 - smoothstep( 1.47, 1.532, vSkinBindPos.y ) );
          float neckCrease = ( 1.0 - smoothstep( 1.445, 1.52, vSkinBindPos.y ) )
            * smoothstep( -0.02, 0.038, vSkinBindPos.z )
            * ( 1.0 - smoothstep( 0.038, 0.072, abs( vSkinBindPos.x ) ) );
          float hairBrowCrown = smoothstep( 1.65, 1.71, vSkinBindPos.y ) * 0.25;
          float skinAO = clamp( max( underJaw * 0.75, neckCrease * 0.65 ) + hairBrowCrown, 0.0, 0.75 );
          outgoingLight *= mix( vec3( 1.0 ), vec3( 0.80, 0.72, 0.69 ), skinAO );
          `
              : ``
          }
          #include <opaque_fragment>
          `
        );
  };
  return mat;
}

/**
 * 2. Wet Living Human Eyeball Material (Pinpoint Corneal Catchlight + Upper-Lid Ambient Shadow)
 */
export function createWetLivingEyeMaterial(params: {
  name?: string;
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  color: THREE.Color;
}): THREE.MeshPhysicalMaterial {
  if (params.map) params.map.anisotropy = 8;
  const mat = new THREE.MeshPhysicalMaterial({
    name: params.name,
    map: params.map,
    normalMap: params.normalMap,
    color: params.color.clone().multiply(new THREE.Color('#ece6e1')),
    transparent: false,
    depthWrite: true,
    roughness: 0.05,
    metalness: 0.0,
    ior: 1.376,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
  });

  mat.customProgramCacheKey = () => 'human-wet-living-eye-v3';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFill = humanLightingUniforms.uNightFill;
    shader.fragmentShader =
      `uniform float uNightFill;\n` +
      shader.fragmentShader.replace(
        `#include <opaque_fragment>`,
        `
        float upperLidAO = mix( 1.0, 0.58, smoothstep( 0.03, 0.36, geometryNormal.y ) );
        outgoingLight *= upperLidAO;

        vec3 eyeRefl = reflect( -geometryViewDir, geometryNormal );
        vec3 keyCatchDir = normalize( vec3( -0.26, 0.38, 0.887 ) );
        vec3 secCatchDir = normalize( vec3( 0.32, -0.22, 0.921 ) );
        float catchPrimary = smoothstep( 0.9948, 0.9991, dot( eyeRefl, keyCatchDir ) );
        float catchSoft = smoothstep( 0.984, 0.9965, dot( eyeRefl, keyCatchDir ) ) * 0.11;
        float catchSecondary = smoothstep( 0.9962, 0.9995, dot( eyeRefl, secCatchDir ) ) * 0.24;
        outgoingLight += material.diffuseColor * ( 0.11 + 0.18 * uNightFill ) * upperLidAO;
        outgoingLight += vec3( 1.52, 1.46, 1.40 ) * ( catchPrimary + catchSoft + catchSecondary );
        #include <opaque_fragment>
        `
      );
  };
  return mat;
}

/**
 * 3. Sub-Pixel MSAA Alpha-to-Coverage Anisotropic Human Hair & Eyelash Material
 */
export function enhanceHairMaterialWithAnisotropy(
  mat: THREE.MeshStandardMaterial,
  hairHex: string,
  mode: 'core' | 'fringe' | 'scalp' | 'eyelash'
): THREE.MeshStandardMaterial {
  if (mat.map) mat.map.anisotropy = 8;
  const c = new THREE.Color(hairHex || '#281c16');
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (mode !== 'eyelash') {
    hsl.l = Math.max(0.055, Math.min(0.76, hsl.l));
    if (hsl.s < 0.12) {
      hsl.h = 0.065;
      hsl.s = 0.24;
    }
    c.setHSL(hsl.h, hsl.s, hsl.l);
  } else {
    c.set('#140e0c');
  }

  mat.color.copy(c);
  mat.metalness = 0.0;
  mat.roughness = mode === 'eyelash' ? 0.45 : 0.50;
  mat.side = THREE.DoubleSide;

  if (mode === 'scalp') {
    mat.transparent = true;
    mat.alphaTest = 0.0;
    mat.opacity = 0.92;
    mat.depthWrite = false;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -2;
    return mat;
  }

  if (mode === 'eyelash') {
    mat.transparent = false;
    mat.alphaTest = 0.10;
    (mat as THREE.Material & { alphaToCoverage?: boolean }).alphaToCoverage = Boolean(mat.map);
    mat.depthWrite = true;
    return mat;
  }

  if (mode === 'core') {
    mat.transparent = false;
    mat.alphaTest = mat.map ? 0.28 : 0.0;
    (mat as THREE.Material & { alphaToCoverage?: boolean }).alphaToCoverage = Boolean(mat.map);
    mat.depthWrite = true;
  } else {
    mat.transparent = true;
    mat.opacity = 0.72;
    mat.alphaTest = 0.02;
    mat.depthWrite = false;
  }

  mat.customProgramCacheKey = () => `human-aniso-hair-${mode}-v3`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFill = humanLightingUniforms.uNightFill;
    shader.fragmentShader =
      `uniform float uNightFill;\n` +
      shader.fragmentShader.replace(
        `#include <opaque_fragment>`,
        `
        vec3 upView = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
        vec3 hairTangent = normalize( upView - geometryNormal * dot( upView, geometryNormal ) + vec3( 1e-4 ) );
        vec3 crownHalf = normalize( geometryViewDir + normalize( vec3( 0.15, 0.80, 0.55 ) ) );

        float dotTH1 = dot( hairTangent, normalize( crownHalf + geometryNormal * 0.12 ) );
        float sinTH1 = sqrt( max( 0.0, 1.0 - dotTH1 * dotTH1 ) );
        float anisoPrimary = pow( sinTH1, 64.0 );

        float dotTH2 = dot( hairTangent, normalize( crownHalf - geometryNormal * 0.20 ) );
        float sinTH2 = sqrt( max( 0.0, 1.0 - dotTH2 * dotTH2 ) );
        float anisoSecondary = pow( sinTH2, 24.0 );

        float lightEnergy = clamp( dot( outgoingLight, vec3( 0.333 ) ) * 2.2 + 0.25, 0.2, 1.35 );
        vec3 hairTintBoost = material.diffuseColor * 1.95 + vec3( 0.058, 0.034, 0.019 );
        vec3 warmHairSheen = ( hairTintBoost * ( 0.085 * anisoPrimary + 0.135 * anisoSecondary ) ) * lightEnergy;

        float hairRim = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 3.4 );
        vec3 rimGlow = ( material.diffuseColor * 1.65 + vec3( 0.075, 0.042, 0.022 ) ) * hairRim * 0.16 * lightEnergy;
        vec3 nightHairFill = material.diffuseColor * ( 0.22 * uNightFill );
        outgoingLight += warmHairSheen + rimGlow + nightHairFill;
        #include <opaque_fragment>
        `
      );
  };
  return mat;
}

/**
 * 4. High-Definition Tailored Garment Material (Subdivided Wool Trench + 3D Ribbed Cashmere Knit + Collar Contact AO)
 */
export function createTactileGarmentMaterial(params: {
  baseMat: THREE.MeshStandardMaterial;
  colorHex: string;
  fabric: 'wool_coat' | 'knit_sweater' | 'denim_trouser' | 'crisp_shirt';
}): THREE.MeshPhysicalMaterial {
  const { baseMat, colorHex, fabric } = params;
  const col = new THREE.Color(colorHex);

  if (baseMat.map) baseMat.map.anisotropy = 8;
  if (baseMat.normalMap) baseMat.normalMap.anisotropy = 8;

  const isKnit = fabric === 'knit_sweater';
  const isWool = fabric === 'wool_coat';
  const bumpMap = isKnit ? getRibbedKnitBumpMap() : isWool ? getWoolTwillBumpMap() : null;

  const mat = new THREE.MeshPhysicalMaterial({
    name: baseMat.name,
    map: baseMat.map,
    normalMap: baseMat.normalMap,
    normalScale: isKnit ? new THREE.Vector2(1.15, 1.15) : new THREE.Vector2(0.96, 0.96),
    bumpMap,
    bumpScale: isKnit ? 0.008 : isWool ? 0.005 : 0,
    color: col,
    transparent: false,
    depthWrite: true,
    roughness: isKnit ? 0.85 : isWool ? 0.72 : fabric === 'denim_trouser' ? 0.82 : 0.76,
    metalness: 0.01,
    sheen: isKnit || isWool ? 0.36 : 0.12,
    sheenRoughness: isKnit ? 0.74 : 0.66,
    sheenColor: col.clone().lerp(new THREE.Color('#fff7ed'), 0.42),
  });

  mat.customProgramCacheKey = () => `human-tactile-garment-${fabric}-v3`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFill = humanLightingUniforms.uNightFill;

    shader.vertexShader =
      `varying vec3 vClothBindPos;\n` +
      shader.vertexShader.replace(
        `#include <begin_vertex>`,
        `#include <begin_vertex>\nvClothBindPos = position;`
      );

    shader.fragmentShader =
      `uniform float uNightFill;\nvarying vec3 vClothBindPos;\n` +
      shader.fragmentShader.replace(
        `#include <opaque_fragment>`,
        `
        float clothView = saturate( dot( geometryNormal, geometryViewDir ) * 0.55 + 0.45 );
        outgoingLight += material.diffuseColor * ( 0.045 * clothView + 0.24 * uNightFill * clothView );
        // Soft chin & jaw ambient occlusion onto upper turtleneck collar & inner lapels
        float collarChinAO = smoothstep( 1.44, 1.525, vClothBindPos.y )
          * ( 1.0 - smoothstep( 0.045, 0.105, abs( vClothBindPos.x ) ) )
          * smoothstep( -0.02, 0.06, vClothBindPos.z );
        outgoingLight *= ( 1.0 - 0.17 * collarChinAO );
        #include <opaque_fragment>
        `
      );
  };
  return mat;
}

/**
 * 5. Unified 4K Multi-View + Micro-PBR Protagonist Material (`Protagonist_PBR`)
 * - Consumes high-density `4096x4096` seamless multi-view albedo (`map`), tangent-space micro-relief
 *   (`normalMap` for hair strands, wool twill, cashmere knit, and fine dermal grain), and spatially-varying
 *   glTF ORM (`roughnessMap` / `aoMap`: wet 0.06 eyes, 0.30 satin lips, 0.50 natural skin, 0.42 hair strands,
 *   0.90 ultra-matte wool/knit/denim — eliminating any plastic/inflatable-doll vinyl sheen).
 * - Applies dermal subsurface scattering ONLY on skin pixels while keeping crisp sculptural 3D shadow depth
 *   on nose bridge, orbital sockets, jawline, hair locks, and tailored coat folds.
 */
export function createUnifiedProtagonistMaterial(params: {
  baseMat: THREE.MeshStandardMaterial;
  topColorHex: string;
  hairColorHex?: string;
}): THREE.MeshPhysicalMaterial {
  const { baseMat, topColorHex, hairColorHex } = params;
  for (const tex of [baseMat.map, baseMat.normalMap, baseMat.roughnessMap, baseMat.aoMap]) {
    if (tex) {
      tex.anisotropy = 16;
    }
  }

  const normHex = (topColorHex || '#b89066').trim().toLowerCase();
  const isDefaultCamel = normHex === '#b89066';
  const targetCoat = new THREE.Color(isDefaultCamel ? '#b89066' : topColorHex);

  const normHair = (hairColorHex || '#231b18').trim().toLowerCase();
  const isDefaultHair =
    normHair === '#231b18' || normHair === '#2c221e' || normHair === '#211c1c' || normHair === '#181515';
  const targetHair = new THREE.Color(hairColorHex || '#231b18');

  const hasRoughMap = Boolean(baseMat.roughnessMap);
  const mat = new THREE.MeshPhysicalMaterial({
    name: baseMat.name || 'Protagonist_PBR',
    map: baseMat.map,
    normalMap: baseMat.normalMap || null,
    // Gentle normal & AO scale eliminates mottled shadow blotches on cheek, hairline & denim folds
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: baseMat.roughnessMap || null,
    aoMap: baseMat.aoMap || baseMat.roughnessMap || null,
    aoMapIntensity: baseMat.aoMap || baseMat.roughnessMap ? 0.08 : 0.0,
    envMapIntensity: 0.32,
    color: 0xffffff,
    transparent: false,
    depthWrite: true,
    roughness: hasRoughMap ? 1.0 : 0.86,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.05,
    sheenRoughness: 0.88,
    sheenColor: new THREE.Color('#fff5eb'),
  });

  const coatMix = isDefaultCamel ? 0.0 : 1.0;
  const hairMix = isDefaultHair ? 0.0 : 1.0;
  mat.customProgramCacheKey = () => 'unified-protagonist-pbr-v6';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightFill = humanLightingUniforms.uNightFill;
    shader.uniforms.uTargetCoat = { value: targetCoat };
    shader.uniforms.uCoatMix = { value: coatMix };
    shader.uniforms.uTargetHair = { value: targetHair };
    shader.uniforms.uHairMix = { value: hairMix };

    shader.vertexShader =
      `varying vec3 vProtBindPos;\n` +
      shader.vertexShader.replace(
        `#include <begin_vertex>`,
        `#include <begin_vertex>\nvProtBindPos = position;`
      );

    shader.fragmentShader =
      `uniform float uNightFill;\nuniform vec3 uTargetCoat;\nuniform float uCoatMix;\nuniform vec3 uTargetHair;\nuniform float uHairMix;\nvarying vec3 vProtBindPos;\n` +
      shader.fragmentShader
        .replace(
          `#include <map_fragment>`,
          `
          #include <map_fragment>
          // Clean baked hand/cuff multi-view projection artifacts on the dark indigo jeans (hip sides & inner thigh).
          // In A-pose bind coordinates, jeans sit strictly inside Y in [0.14, 0.855] and |X| < 0.205,
          // while the actual arms/hands are well outside at |X| > 0.26.
          {
            float inJeansY = smoothstep( 0.14, 0.18, vProtBindPos.y ) * ( 1.0 - smoothstep( 0.858, 0.884, vProtBindPos.y ) );
            float inJeansX = 1.0 - smoothstep( 0.190, 0.222, abs( vProtBindPos.x ) );
            float inJeansZone = inJeansY * inJeansX;
            if ( inJeansZone > 0.01 ) {
              // Authentic indigo denim always has B > R; any warm skin/camel bleed has R >= B - 0.022 or high brightness
              float warmBleed = smoothstep( -0.028, 0.005, diffuseColor.r - diffuseColor.b );
              float brightBleed = smoothstep( 0.115, 0.175, max( diffuseColor.r, diffuseColor.g ) );
              float artifactMask = clamp( max( warmBleed, brightBleed ) * inJeansZone, 0.0, 1.0 );
              if ( artifactMask > 0.005 ) {
                float weave = 0.92 + 0.08 * sin( vProtBindPos.y * 190.0 + vProtBindPos.x * 85.0 );
                float thighShade = 0.82 + 0.18 * smoothstep( 0.0, 0.11, abs( vProtBindPos.x ) );
                vec3 cleanDenim = vec3( 0.044, 0.074, 0.145 ) * weave * thighShade;
                diffuseColor.rgb = mix( diffuseColor.rgb, cleanDenim, artifactMask );
              }
            }
          }
          if ( uHairMix > 0.01 ) {
            // Recolor baked Lob hair or cranial hair-root under-cap while protecting eyes, eyebrows & facial skin
            float inHairY = smoothstep( 1.355, 1.385, vProtBindPos.y );
            float inFaceBox = ( 1.0 - smoothstep( 0.048, 0.058, abs( vProtBindPos.x ) ) )
              * smoothstep( 1.48, 1.50, vProtBindPos.y )
              * ( 1.0 - smoothstep( 1.638, 1.652, vProtBindPos.y ) )
              * smoothstep( 0.055, 0.075, vProtBindPos.z );
            float hLum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
            float darkHairMask = ( 1.0 - smoothstep( 0.12, 0.26, hLum ) ) * inHairY * ( 1.0 - inFaceBox );
            vec3 dyedHair = clamp( uTargetHair * ( 0.38 + hLum * 5.2 ), 0.0, 1.0 );
            diffuseColor.rgb = mix( diffuseColor.rgb, dyedHair, clamp( darkHairMask * uHairMix, 0.0, 1.0 ) );
          }
          if ( uCoatMix > 0.01 ) {
            // Restrict optional coat recoloring strictly to camel wool blazer region (excluding face, hair, hands & cream inner turtleneck)
            #ifdef GALLERY_WOOL
            // The lightweight atlas loses chroma at the collar. Follow the
            // lapel in bind space to preserve the cream sweater underneath.
            float inCoatY = smoothstep(.78,.82,vProtBindPos.y)*(1.-smoothstep(1.46,1.48,vProtBindPos.y));
            float notHands = 1.-smoothstep(.41,.46,abs(vProtBindPos.x));
            float lapel = abs(vProtBindPos.x)-.062*smoothstep(1.23,1.46,vProtBindPos.y);
            float scarf = smoothstep(-.004,.005,lapel)+(1.-smoothstep(1.21,1.28,vProtBindPos.y));
            float front = smoothstep(.02,.085,vProtBindPos.z);
            float mask = inCoatY*notHands*mix(1.,clamp(scarf,0.,1.),front)*uCoatMix;
            mask *= smoothstep(.016,.095,diffuseColor.r);
            #else
            float inCoatY = smoothstep( 0.78, 0.82, vProtBindPos.y ) * ( 1.0 - smoothstep( 1.385, 1.425, vProtBindPos.y ) );
            float notHands = 1.0 - smoothstep( 0.41, 0.46, abs( vProtBindPos.x ) );
            float cMin = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
            float camelMask = smoothstep( 0.06, 0.16, diffuseColor.r - diffuseColor.b ) * ( 1.0 - smoothstep( 0.68, 0.82, cMin ) );
            float mask = clamp( inCoatY * notHands * camelMask * uCoatMix, 0.0, 1.0 );
            #endif
            float lum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
            vec3 tinted = clamp( uTargetCoat * ( lum / 0.40 ), 0.0, 1.0 );
            diffuseColor.rgb = mix( diffuseColor.rgb, tinted, mask );
          }
          `
        )
        .replace(
          `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );`,
          `
          float rawNL = dot( normal, directLight.direction );
          // Cover full face, cheeks, jaw & temples (|X| < 0.108m, Y > 1.43m) so cheeks never get a dark vertical seam!
          float isFaceSkinPos = smoothstep( 1.430, 1.460, vProtBindPos.y ) * ( 1.0 - smoothstep( 0.085, 0.112, abs( vProtBindPos.x ) ) );
          float isHandSkinPos = smoothstep( 0.36, 0.42, abs( vProtBindPos.x ) );
          float isFaceOrHandPos = clamp( isFaceSkinPos + isHandSkinPos, 0.0, 1.0 );
          float skinChroma = smoothstep( 0.04, 0.13, material.diffuseColor.r - material.diffuseColor.b )
            * smoothstep( 0.18, 0.32, material.diffuseColor.g )
            * ( 1.0 - smoothstep( 0.76, 0.88, min( material.diffuseColor.r, min( material.diffuseColor.g, material.diffuseColor.b ) ) ) );
          float skinMask = clamp( isFaceOrHandPos * skinChroma, 0.0, 1.0 );

          vec3 clothNL = vec3( saturate( ( rawNL + 0.22 ) / 1.22 ) );
          // Soft portrait wrap lighting for skin eliminates harsh grey cheek & nose shadows
          vec3 skinWrap = vec3(
            saturate( ( rawNL + 0.56 ) / 1.56 ),
            saturate( ( rawNL + 0.44 ) / 1.44 ),
            saturate( ( rawNL + 0.36 ) / 1.36 )
          );
          float sssTerm = exp( -pow( ( rawNL + 0.04 ) * 3.0, 2.0 ) );
          vec3 skinIrrad = skinWrap + vec3( 0.11, 0.042, 0.022 ) * sssTerm;
          vec3 finalNL = mix( clothNL, skinIrrad, skinMask );

          float rimFres = pow( 1.0 - saturate( dot( normal, geometryViewDir ) ), 3.6 );
          float backSun = saturate( dot( -directLight.direction, geometryViewDir ) );
          vec3 warmRim = vec3( 0.10, 0.065, 0.04 ) * rimFres * backSun * directLight.color;
          reflectedLight.directDiffuse += ( finalNL * directLight.color + warmRim ) * BRDF_Lambert( material.diffuseColor );
          `
        )
        .replace(
          `#include <opaque_fragment>`,
          `
          float viewFill = saturate( dot( normal, geometryViewDir ) * 0.55 + 0.45 );
          float faceFillMask = smoothstep( 1.430, 1.460, vProtBindPos.y ) * ( 1.0 - smoothstep( 0.085, 0.112, abs( vProtBindPos.x ) ) );
          vec3 daySoftFill = material.diffuseColor * mix( vec3( 0.055, 0.050, 0.048 ), vec3( 0.145, 0.125, 0.115 ), faceFillMask ) * viewFill;
          vec3 nightSoftFill = material.diffuseColor * vec3( 0.30, 0.25, 0.215 ) * uNightFill * ( 0.45 + 0.55 * viewFill );
          outgoingLight += daySoftFill + nightSoftFill;
          #include <opaque_fragment>
          `
        );
  };
  return mat;
}
