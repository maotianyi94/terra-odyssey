import * as T from 'three';
import { limestoneGLSL, mineralMap } from './PalaceStone';

let sharedMineralTex: T.DataTexture | null = null;
export function getShanghaiMineralMap(): T.DataTexture {
  if (!sharedMineralTex) {
    sharedMineralTex = mineralMap();
  }
  return sharedMineralTex;
}

const WORLD_VERT_COMMON = `
varying vec3 vShW;
varying vec3 vShN;
`;

const WORLD_VERT_BODY = `
#include <project_vertex>
mat4 shM = modelMatrix;
#ifdef USE_INSTANCING
  shM = modelMatrix * instanceMatrix;
#endif
vShW = (shM * vec4(transformed, 1.0)).xyz;
vShN = normalize(mat3(shM) * objectNormal);
`;

const HASH_GLSL = `
float shHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
`;

export interface ShanghaiPavingOptions {
  color: string;
  tileW?: number;
  tileH?: number;
  groutDark?: number;
  roughness?: number;
  metalness?: number;
  contrast?: number;
  cacheKey: string;
}

/**
 * World-space triplanar granite/stone paving material.
 * Completely eliminates stretched UVs on huge Bund promenade boxes, Pudong plazas, stairs, and Disney approaches.
 */
export function createShanghaiPavingMaterial(opts: ShanghaiPavingOptions): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: opts.color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.04,
  });
  const tileW = opts.tileW ?? 1.45;
  const tileH = opts.tileH ?? 0.95;
  const groutDark = opts.groutDark ?? 0.24;
  const contrast = opts.contrast ?? 0.14;
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uTileSize = { value: new T.Vector2(tileW, tileH) };
    s.uniforms.uGroutDark = { value: groutDark };
    s.uniforms.uContrast = { value: contrast };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec2 uTileSize;
        uniform float uGroutDark;
        uniform float uContrast;
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}
        ${HASH_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p2 = abs(vShN.y) > 0.55
          ? vShW.xz
          : vec2(abs(vShN.x) > 0.5 ? vShW.z : vShW.x, vShW.y);
        vec2 g = p2 / uTileSize;
        float row = floor(g.y);
        vec2 cg = vec2(g.x + 0.5 * mod(row, 2.0), g.y);
        vec2 id = floor(cg);
        float rnd = shHash21(id) - 0.5;
        float seam = mortar(cg, vec2(0.016, 0.022));
        float grain = mineral(p2 * 6.5) * 0.10 + mineral(p2 * 0.35) * 0.11;
        float warmShift = (shHash21(id + 17.3) - 0.5) * 0.045;
        float shade = 1.0 + rnd * uContrast + grain - seam * uGroutDark;
        // Subtle darkening on vertical risers / water edges
        float edgeShade = abs(vShN.y) > 0.55 ? 1.0 : 0.90;
        diffuseColor.rgb = diffuseColor.rgb * shade * edgeShade + vec3(warmShift, warmShift * 0.4, -warmShift * 0.6);`
      );
  };
  mat.customProgramCacheKey = () => `sh-paving-${opts.cacheKey}`;
  return mat;
}

export interface ShanghaiBundFacadeOptions {
  wallHex: string;
  trimHex: string;
  windowTint?: string;
  bayW?: number;
  floorH?: number;
  baseY?: number;
  style?: 'classical' | 'artdeco' | 'redbrick';
  nightU: { value: number };
  cacheKey: string;
}

/**
 * World-space procedural Shanghai Bund heritage facade shader.
 * Renders meter-accurate ashlar courses, vertical pilasters, recessed dark reflective glass windows,
 * deep upper reveal shadows, and authentic 2700K golden Bund night floodlighting + warm salon windows.
 */
export function createShanghaiBundFacadeMaterial(
  opts: ShanghaiBundFacadeOptions
): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: opts.wallHex,
    roughness: opts.style === 'redbrick' ? 0.8 : 0.72,
    metalness: 0.06,
  });
  const trimCol = new T.Color(opts.trimHex);
  const winCol = new T.Color(opts.windowTint ?? '#1b2634');
  const bayW = opts.bayW ?? 3.45;
  const floorH = opts.floorH ?? 4.15;
  const baseY = opts.baseY ?? 8.5;
  const styleId = opts.style === 'artdeco' ? 1.0 : opts.style === 'redbrick' ? 2.0 : 0.0;
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uNight = opts.nightU;
    s.uniforms.uTrimCol = { value: trimCol };
    s.uniforms.uWinCol = { value: winCol };
    s.uniforms.uGrid = { value: new T.Vector3(bayW, floorH, baseY) };
    s.uniforms.uStyle = { value: styleId };

    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);

    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight;
        uniform vec3 uTrimCol;
        uniform vec3 uWinCol;
        uniform vec3 uGrid;
        uniform float uStyle;
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}
        ${HASH_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isWall = 1.0 - smoothstep(0.45, 0.75, abs(vShN.y));
        float uH = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
        float relY = max(0.0, vShW.y - uGrid.z);
        vec2 pWall = vec2(uH, vShW.y);

        // Stone ashlar or red-brick base texture at true world meters
        vec3 baseStone = diffuseColor.rgb * limestone(pWall, relY, 0.85);
        if (uStyle > 1.5) {
          // Red brick courses with cream stone trim bands (Palace Hotel / Imperial Bank)
          vec2 bg = pWall / vec2(0.28, 0.095);
          bg.x += 0.5 * mod(floor(bg.y), 2.0);
          float bRnd = shHash21(floor(bg)) - 0.5;
          float bMortar = mortar(bg, vec2(0.055, 0.085));
          baseStone = mix(diffuseColor.rgb * (0.9 + bRnd * 0.22), vec3(0.76, 0.72, 0.65), bMortar * 0.68);
        }

        float bayIdx = floor(uH / uGrid.x);
        float flIdx = floor(relY / uGrid.y);
        float bayF = fract(uH / uGrid.x);
        float flF = fract(relY / uGrid.y);

        // Vertical pilasters & horizontal floor belt courses
        float pilasterW = uStyle > 0.5 && uStyle < 1.5 ? 0.14 : 0.11;
        float isPilaster = (1.0 - step(pilasterW, bayF)) + step(1.0 - pilasterW, bayF);
        float isBelt = step(flF, 0.11) + step(0.93, flF);
        vec3 masonry = mix(baseStone, uTrimCol * (0.95 + 0.1 * mineral(pWall * 2.0)), clamp(isPilaster * 0.48 + isBelt * 0.52, 0.0, 1.0));

        // Window opening & surround
        float wL = 0.21;
        float wR = 0.79;
        float wB = 0.20;
        float wT = 0.83;
        float inFrame = step(wL - 0.055, bayF) * step(bayF, wR + 0.055) * step(wB - 0.05, flF) * step(flF, wT + 0.06);
        float inWin = step(wL, bayF) * step(bayF, wR) * step(wB, flF) * step(flF, wT);
        float validWin = inWin * isWall * step(uGrid.z + 0.4, vShW.y);

        // Projecting stone sill + lintel shadow
        float isSill = step(wL - 0.07, bayF) * step(bayF, wR + 0.07) * step(wB - 0.065, flF) * step(flF, wB);
        masonry = mix(masonry, uTrimCol * 1.07, isSill * isWall * 0.85);
        masonry = mix(masonry, uTrimCol * 0.82, (inFrame - inWin) * isWall * 0.65);

        // Recessed dark reflective glass with subtle sky gradient, muntins & top reveal AO
        float winU = clamp((bayF - wL) / (wR - wL), 0.0, 1.0);
        float winV = clamp((flF - wB) / (wT - wB), 0.0, 1.0);
        float mullionV = step(abs(winU - 0.5), 0.042);
        float mullionH = step(abs(winV - 0.54), 0.036) + step(abs(winV - 0.26), 0.025);
        float muntin = clamp(mullionV + mullionH, 0.0, 1.0);
        float topRevealShadow = smoothstep(1.0, 0.72, winV);
        float skySheen = (0.35 + 0.65 * winV) * (0.85 + 0.15 * shHash21(vec2(bayIdx, flIdx)));
        vec3 glassCol = mix(uWinCol * 0.65, uWinCol * 1.45 + vec3(0.08, 0.12, 0.16), skySheen) * (0.55 + 0.45 * topRevealShadow);
        glassCol = mix(glassCol, uTrimCol * 0.72, muntin * 0.82);

        // Subtle base ambient occlusion
        float baseAO = 0.84 + 0.16 * smoothstep(uGrid.z, uGrid.z + 10.0, vShW.y);
        diffuseColor.rgb = mix(masonry * baseAO, glassCol, validWin);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rWall = 1.0 - smoothstep(0.45, 0.75, abs(vShN.y));
        float rU = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
        float rRelY = max(0.0, vShW.y - uGrid.z);
        float rBay = fract(rU / uGrid.x);
        float rFl = fract(rRelY / uGrid.y);
        float rWin = step(0.21, rBay) * step(rBay, 0.79) * step(0.20, rFl) * step(rFl, 0.83) * rWall * step(uGrid.z + 0.4, vShW.y);
        roughnessFactor = mix(roughnessFactor, 0.14, rWin);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.03) {
          float nWall = 1.0 - smoothstep(0.45, 0.75, abs(vShN.y));
          float nU = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
          float nRelY = max(0.0, vShW.y - uGrid.z);
          float nBayIdx = floor(nU / uGrid.x);
          float nFlIdx = floor(nRelY / uGrid.y);
          float nBay = fract(nU / uGrid.x);
          float nFl = fract(nRelY / uGrid.y);
          float nWin = step(0.22, nBay) * step(nBay, 0.78) * step(0.21, nFl) * step(nFl, 0.82) * nWall * step(uGrid.z + 0.4, vShW.y);
          float litProb = shHash21(vec2(nBayIdx * 1.7 + 3.1, nFlIdx * 2.3 + 5.7));
          float isLit = step(0.36, litProb);
          // Warm 2700K golden Bund architectural floodlight wash on stone pilasters & cornices
          float upWash = exp(-nFl * 2.4) * 0.36 + 0.14 * (1.0 - nWin);
          vec3 floodCol = vec3(1.0, 0.68, 0.28) * upWash * nWall * (1.0 - nWin * 0.75);
          vec3 salonCol = mix(vec3(1.0, 0.76, 0.36), vec3(1.0, 0.90, 0.62), fract(litProb * 7.3)) * nWin * isLit * 0.72;
          totalEmissiveRadiance += (floodCol + salonCol) * uNight;
        }`
      );
  };
  mat.customProgramCacheKey = () => `sh-bund-facade-${opts.cacheKey}`;
  return mat;
}

export interface ShanghaiBrickOptions {
  baseHex: string;
  mortarHex?: string;
  bandHex?: string;
  bandPeriod?: number; // e.g., 14 rows for Shikumen red brick bands, 0 for uniform Broadway brown brick
  brickW?: number;
  brickH?: number;
  withWindows?: boolean;
  bayW?: number;
  floorH?: number;
  nightU?: { value: number };
  cacheKey: string;
}

/**
 * World-space weathered Shanghai brick shader:
 * - Xintiandi Shikumen: grey-blue Qing brick (#5d646d) with subtle warm-red horizontal bands & cream mortar
 * - Broadway Mansions: weathered warm Taishan brown brick (#784d3b) with Art-Deco recessed dark windows
 */
export function createShanghaiBrickMaterial(opts: ShanghaiBrickOptions): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: opts.baseHex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const mortarCol = new T.Color(opts.mortarHex ?? '#c9c2b5');
  const bandCol = new T.Color(opts.bandHex ?? '#9a4d3c');
  const brickW = opts.brickW ?? 0.28;
  const brickH = opts.brickH ?? 0.095;
  const bandPeriod = opts.bandPeriod ?? 0;
  const withWindows = opts.withWindows ? 1.0 : 0.0;
  const bayW = opts.bayW ?? 3.1;
  const floorH = opts.floorH ?? 3.6;
  const nightU = opts.nightU ?? { value: 0 };
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uMortar = { value: mortarCol };
    s.uniforms.uBandCol = { value: bandCol };
    s.uniforms.uBrickSz = { value: new T.Vector2(brickW, brickH) };
    s.uniforms.uBandPeriod = { value: bandPeriod };
    s.uniforms.uWithWin = { value: withWindows };
    s.uniforms.uWinGrid = { value: new T.Vector2(bayW, floorH) };
    s.uniforms.uNight = nightU;

    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);

    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uMortar;
        uniform vec3 uBandCol;
        uniform vec2 uBrickSz;
        uniform float uBandPeriod;
        uniform float uWithWin;
        uniform vec2 uWinGrid;
        uniform float uNight;
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}
        ${HASH_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isWall = 1.0 - smoothstep(0.5, 0.8, abs(vShN.y));
        float uH = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
        vec2 pW = vec2(uH, vShW.y);
        vec2 bg = pW / uBrickSz;
        float rowIdx = floor(bg.y);
        bg.x += 0.5 * mod(rowIdx, 2.0);
        vec2 bid = floor(bg);
        float rnd = shHash21(bid) - 0.5;
        float mJoint = mortar(bg, vec2(0.055, 0.095));

        vec3 brickRgb = diffuseColor.rgb;
        if (uBandPeriod > 1.0) {
          float rm = mod(rowIdx, uBandPeriod);
          float isRedBand = step(rm, 1.5);
          brickRgb = mix(brickRgb, uBandCol, isRedBand * 0.72);
        }
        float weather = 0.90 + 0.18 * mineral(pW * 0.55) + rnd * 0.22;
        float rainStreak = 1.0 - 0.12 * max(0.0, mineral(vec2(uH * 4.5, vShW.y * 0.25)));
        vec3 col = mix(brickRgb * weather * rainStreak, uMortar * (0.92 + 0.1 * mineral(pW * 2.0)), mJoint * 0.62);

        if (uWithWin > 0.5 && isWall > 0.5 && vShW.y > 4.2) {
          float bayF = fract(uH / uWinGrid.x);
          float flF = fract(vShW.y / uWinGrid.y);
          float inWin = step(0.24, bayF) * step(bayF, 0.76) * step(0.22, flF) * step(flF, 0.82);
          float sill = step(0.20, bayF) * step(bayF, 0.80) * step(0.16, flF) * step(flF, 0.22);
          col = mix(col, uMortar * 0.95, sill * 0.78);
          vec3 darkGlass = vec3(0.10, 0.13, 0.17) * (0.75 + 0.45 * flF);
          float muntin = step(abs(bayF - 0.5), 0.025) + step(abs(flF - 0.52), 0.024);
          darkGlass = mix(darkGlass, vec3(0.45, 0.42, 0.38), clamp(muntin, 0.0, 1.0) * 0.6);
          col = mix(col, darkGlass, inWin);
        }
        diffuseColor.rgb = col;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uWithWin > 0.5 && uNight > 0.03) {
          float isWall = 1.0 - smoothstep(0.5, 0.8, abs(vShN.y));
          float uH = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
          float bayIdx = floor(uH / uWinGrid.x);
          float flIdx = floor(vShW.y / uWinGrid.y);
          float bayF = fract(uH / uWinGrid.x);
          float flF = fract(vShW.y / uWinGrid.y);
          float inWin = step(0.25, bayF) * step(bayF, 0.75) * step(0.23, flF) * step(flF, 0.81) * isWall * step(4.2, vShW.y);
          float lit = step(0.42, shHash21(vec2(bayIdx + 2.3, flIdx * 3.1)));
          vec3 wash = vec3(1.0, 0.62, 0.30) * 0.16 * isWall * (1.0 - inWin);
          vec3 winGlow = vec3(1.0, 0.80, 0.44) * inWin * lit * 0.75;
          totalEmissiveRadiance += (wash + winGlow) * uNight;
        }`
      );
  };
  mat.customProgramCacheKey = () => `sh-brick-${opts.cacheKey}`;
  return mat;
}

export interface ShanghaiRoofOptions {
  baseHex: string;
  ribHex?: string;
  scale?: number;
  roughness?: number;
  metalness?: number;
  mode?: 'copper_seam' | 'slate_shingle' | 'clay_tile';
  nightU?: { value: number };
  cacheKey: string;
}

/**
 * World-space roof material for standing-seam copper (Peace Hotel / HSBC),
 * slate-cobalt shingles (Shanghai Disneyland Castle turrets), and dark grey clay tiles (Xintiandi Shikumen).
 */
export function createShanghaiRoofMaterial(opts: ShanghaiRoofOptions): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: opts.baseHex,
    roughness: opts.roughness ?? 0.48,
    metalness: opts.metalness ?? 0.24,
  });
  const ribCol = new T.Color(opts.ribHex ?? '#0f172a');
  const scale = opts.scale ?? 1.0;
  const modeId = opts.mode === 'copper_seam' ? 0.0 : opts.mode === 'slate_shingle' ? 1.0 : 2.0;
  const nightU = opts.nightU ?? { value: 0 };
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uRibCol = { value: ribCol };
    s.uniforms.uScale = { value: scale };
    s.uniforms.uMode = { value: modeId };
    s.uniforms.uNight = nightU;

    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);

    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRibCol;
        uniform float uScale;
        uniform float uMode;
        uniform float uNight;
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}
        ${HASH_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float uH = abs(vShN.x) > abs(vShN.z) ? vShW.z : vShW.x;
        vec2 pR = vec2(uH, vShW.y) * uScale;
        float patina = mineral(vShW.xz * 0.25 + vShW.y * 0.2);
        if (uMode < 0.5) {
          // Standing-seam verdigris copper ribs
          float rib = smoothstep(0.84, 0.96, abs(sin(uH * 3.4 * uScale + vShW.z * 1.4)));
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.92 + 0.22 * patina), uRibCol, rib * 0.35);
        } else if (uMode < 1.5) {
          // Diamond/rectangular slate-cobalt fairy-tale castle shingles
          vec2 sg = vec2((vShW.x + vShW.z) * 1.35, vShW.y * 2.4) * uScale;
          sg.x += 0.5 * mod(floor(sg.y), 2.0);
          float sRnd = shHash21(floor(sg)) - 0.5;
          float lap = smoothstep(0.0, 0.16, fract(sg.y));
          diffuseColor.rgb = diffuseColor.rgb * (0.86 + sRnd * 0.18 + 0.12 * lap + 0.10 * patina);
        } else {
          // Shanghai Shikumen dark grey curved clay roof tiles
          float ridge = 0.5 + 0.5 * sin(vShW.z * 9.5 * uScale + vShW.x * 9.5 * uScale);
          float course = smoothstep(0.0, 0.18, fract(vShW.y * 3.2 * uScale));
          diffuseColor.rgb = mix(uRibCol, diffuseColor.rgb * (0.90 + 0.18 * patina), 0.55 + 0.45 * ridge * course);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.04) {
          totalEmissiveRadiance += diffuseColor.rgb * (uMode < 0.5 ? 0.32 : 0.22) * uNight;
        }`
      );
  };
  mat.customProgramCacheKey = () => `sh-roof-${opts.cacheKey}`;
  return mat;
}

/**
 * Shanghai Disneyland Enchanted Storybook Castle authentic warm terracotta-rose & honey-sandstone ashlar wall shader.
 */
export function createDisneyCastleStoneMaterial(nightU: { value: number }): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: '#deb99f',
    roughness: 0.7,
    metalness: 0.03,
  });
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight;
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}
        ${HASH_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float uH = abs(vShN.x) > 0.5 ? vShW.z : vShW.x;
        vec2 pW = vec2(uH, vShW.y);
        vec2 ag = pW / vec2(1.15, 0.52);
        ag.x += 0.5 * mod(floor(ag.y), 2.0);
        float rnd = shHash21(floor(ag)) - 0.5;
        float seam = mortar(ag, vec2(0.015, 0.028));
        // Lower ramparts warmer terracotta-rose sandstone, upper towers honey-peach limestone (matches real_disney.jpg!)
        float hMix = smoothstep(4.0, 42.0, vShW.y);
        vec3 warmTerracotta = vec3(0.76, 0.50, 0.41);
        vec3 warmCream = vec3(0.89, 0.77, 0.68);
        vec3 stoneCol = mix(warmTerracotta, warmCream, hMix);
        float grain = mineral(pW * 1.4) * 0.09 + rnd * 0.14;
        diffuseColor.rgb = stoneCol * (1.0 + grain - seam * 0.22);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.04) {
          float wash = 0.22 + 0.18 * smoothstep(45.0, 4.0, vShW.y);
          totalEmissiveRadiance += vec3(0.98, 0.62, 0.52) * wash * uNight;
        }`
      );
  };
  mat.customProgramCacheKey = () => 'sh-disney-castle-stone-v1';
  return mat;
}

/**
 * Stratified sandstone & mossy cliff rockwork shader for Disney Castle moat embankment.
 */
export function createShanghaiRockworkMaterial(): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: '#7c6e60',
    roughness: 0.92,
    metalness: 0.02,
  });
  const mineral = getShanghaiMineralMap();

  mat.onBeforeCompile = (s) => {
    s.uniforms.uMineral = { value: mineral };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VERT_COMMON}`)
      .replace('#include <project_vertex>', WORLD_VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vShW;
        varying vec3 vShN;
        ${limestoneGLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float strata = sin(vShW.y * 3.8 + mineral(vShW.xz * 0.4) * 4.0) * 0.12;
        float grain = mineral(vShW.xz * 1.2 + vShW.y * 0.8) * 0.24;
        // Wet dark rock near water line (y < 0.8) & subtle green moss on upward ledges
        float wet = 1.0 - smoothstep(-0.6, 0.9, vShW.y);
        float moss = smoothstep(0.45, 0.85, vShN.y) * smoothstep(-0.2, 3.5, vShW.y);
        vec3 col = diffuseColor.rgb * (0.94 + strata + grain) * (1.0 - wet * 0.36);
        col = mix(col, vec3(0.24, 0.39, 0.22), moss * 0.48);
        diffuseColor.rgb = col;`
      );
  };
  mat.customProgramCacheKey = () => 'sh-rockwork-v1';
  return mat;
}
