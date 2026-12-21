import * as T from 'three';

// Shared organic 360° Île-de-France / Paris aerial basin shader (zero checkerboard!).
// Used by BOTH the 18 km outer horizon disc AND the base ground layer in LouvreAuthenticReplica
// so there is zero rectangular edge cutoff and zero repeating modular grid from Eiffel 1F/2F/282m.

const PARIS_BASIN_GLSL = /* glsl */ `
  float pbHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float pbNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(pbHash(i), pbHash(i + vec2(1.0, 0.0)), u.x),
      mix(pbHash(i + vec2(0.0, 1.0)), pbHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float pbFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * pbNoise(p);
      p = rot * p * 2.03 + vec2(17.3, 9.1);
      a *= 0.5;
    }
    return v;
  }
  vec2 pbRot(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  }
  // Signed distance to a line segment in XZ
  float pbSegDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
    return length(pa - ba * h);
  }
  // Real curving Seine River across the 18 km Paris basin (aligned with parisSeine.json & ParisEast)
  float pbSeineDist(vec2 p) {
    float d = 1e6;
    // Far SE Bercy -> Ivry -> Notre-Dame
    d = min(d, pbSegDist(p, vec2(7800.0, 4400.0), vec2(4400.0, 2350.0)));
    d = min(d, pbSegDist(p, vec2(4400.0, 2350.0), vec2(2200.0, 960.0)));
    d = min(d, pbSegDist(p, vec2(2200.0, 960.0), vec2(1380.0, 470.0)));
    // Core Seine: Notre-Dame -> Louvre -> Orsay -> Pont Alexandre III -> Pont d'Iéna
    d = min(d, pbSegDist(p, vec2(1380.0, 470.0), vec2(440.0, 225.0)));
    d = min(d, pbSegDist(p, vec2(440.0, 225.0), vec2(-600.0, 265.0)));
    d = min(d, pbSegDist(p, vec2(-600.0, 265.0), vec2(-1680.0, 265.0)));
    d = min(d, pbSegDist(p, vec2(-1680.0, 265.0), vec2(-2480.0, 660.0)));
    d = min(d, pbSegDist(p, vec2(-2480.0, 660.0), vec2(-2958.0, 1244.0)));
    // SW Seine past Eiffel -> Bir-Hakeim -> Île aux Cygnes -> Boulogne bend -> Saint-Cloud
    d = min(d, pbSegDist(p, vec2(-2958.0, 1244.0), vec2(-3120.0, 1840.0)));
    d = min(d, pbSegDist(p, vec2(-3120.0, 1840.0), vec2(-3560.0, 2860.0)));
    d = min(d, pbSegDist(p, vec2(-3560.0, 2860.0), vec2(-4680.0, 4520.0)));
    d = min(d, pbSegDist(p, vec2(-4680.0, 4520.0), vec2(-7200.0, 4200.0)));
    d = min(d, pbSegDist(p, vec2(-7200.0, 4200.0), vec2(-9600.0, 800.0)));
    return d;
  }
  // Voronoi-style organic Haussmann îlot fabric: each neighborhood has its own avenue angle & irregular lot sizes
  void pbUrbanFabric(vec2 pos, out vec3 col, out float nightRoad, out float nightWin) {
    // Low-frequency neighborhood selector so street orientations shift organically across Paris
    float nSec = pbFbm(pos * 0.00055 + vec2(3.1, 7.4));
    float angleA = mix(-0.34, 0.42, floor(nSec * 5.0) / 4.0);
    float angleB = mix(-0.18, 0.56, floor(fract(nSec * 2.3) * 4.0) / 3.0);
    float blendSec = smoothstep(0.32, 0.68, pbNoise(pos * 0.0011 + vec2(11.2, 4.7)));

    vec2 pA = pbRot(pos, angleA);
    vec2 pB = pbRot(pos, angleB);
    // Gentle non-uniform warp so avenues curve subtly instead of forming a sterile checkerboard
    vec2 warp = vec2(pbNoise(pos * 0.0009) - 0.5, pbNoise(pos * 0.0009 + 41.7) - 0.5) * 34.0;
    vec2 q = mix(pA, pB, blendSec) + warp;

    // Multi-scale irregular Haussmann blocks (primary avenues ~145 m, secondary streets ~68 m)
    vec2 g1 = q / vec2(152.0, 118.0);
    vec2 c1 = floor(g1);
    vec2 f1 = fract(g1);
    float h1 = pbHash(c1);
    float h2 = pbHash(c1 + vec2(19.3, 47.1));

    // Secondary subdivision inside each superblock with varied split ratio
    float splitX = 0.42 + h1 * 0.18;
    float splitY = 0.38 + h2 * 0.24;
    float subX = abs(f1.x - splitX);
    float subY = abs(f1.y - splitY);

    float majorAve = 1.0 - smoothstep(0.045, 0.095, min(min(f1.x, 1.0 - f1.x), min(f1.y, 1.0 - f1.y)));
    float minorSt = 1.0 - smoothstep(0.022, 0.055, min(subX, subY));
    float roadMask = clamp(majorAve + minorSt * 0.72, 0.0, 1.0);

    // Inner courtyard cutout (warm cream limestone cours inside Parisian îlots)
    vec2 subF = vec2(
      f1.x < splitX ? f1.x / splitX : (f1.x - splitX) / (1.0 - splitX),
      f1.y < splitY ? f1.y / splitY : (f1.y - splitY) / (1.0 - splitY)
    );
    float court = smoothstep(0.27, 0.38, subF.x) * smoothstep(0.27, 0.38, 1.0 - subF.x)
                * smoothstep(0.27, 0.38, subF.y) * smoothstep(0.27, 0.38, 1.0 - subF.y);

    // Authentic deeper Parisian zinc-blue/slate mansard + muted Lutetian limestone courtyard palette (avoids washed-out aerial ground!)
    float roofSeed = pbHash(c1 * 3.1 + floor(vec2(f1.x > splitX ? 1.0 : 0.0, f1.y > splitY ? 2.0 : 0.0)));
    vec3 zincBlue = vec3(0.32, 0.37, 0.43);
    vec3 slateGrey = vec3(0.27, 0.30, 0.35);
    vec3 warmOchre = vec3(0.50, 0.45, 0.38);
    vec3 terracotta = vec3(0.47, 0.36, 0.30);
    vec3 roofCol = mix(mix(zincBlue, slateGrey, roofSeed), mix(warmOchre, terracotta, fract(roofSeed * 7.3)), smoothstep(0.45, 0.90, h2) * 0.58);
    roofCol *= 0.88 + 0.22 * pbFbm(pos * 0.018);

    vec3 courtCol = vec3(0.48, 0.45, 0.40) * (0.90 + 0.16 * roofSeed);
    vec3 aveCol = mix(vec3(0.30, 0.31, 0.32), vec3(0.24, 0.34, 0.19), majorAve * 0.52 * smoothstep(0.28, 0.72, pbNoise(pos * 0.032)));
    vec3 blockCol = mix(roofCol, courtCol, court * 0.58);
    col = mix(blockCol, aveCol, roadMask);

    // Radial Haussmann star avenues converging on Étoile, Trocadéro & École Militaire
    float radStar = 0.0;
    vec2 dEt = pos - vec2(-3302.0, -282.0);
    if (length(dEt) < 1650.0) {
      float ang = atan(dEt.y, dEt.x);
      radStar = max(radStar, smoothstep(0.06, 0.015, abs(sin(ang * 6.0))) * (1.0 - smoothstep(1100.0, 1650.0, length(dEt))));
    }
    vec2 dTr = pos - vec2(-3313.0, 1121.0);
    if (length(dTr) < 1200.0) {
      float ang = atan(dTr.y, dTr.x);
      radStar = max(radStar, smoothstep(0.07, 0.018, abs(sin(ang * 3.0 + 0.4))) * (1.0 - smoothstep(750.0, 1200.0, length(dTr))));
    }
    col = mix(col, vec3(0.50, 0.49, 0.46), radStar * 0.65);

    // Real geographic Parisian parks & wooded hills (NO random green squares!)
    float parkMask = 0.0;
    // Bois de Boulogne (west of 16th)
    float boisB = 1.0 - smoothstep(950.0, 2100.0, length((pos - vec2(-6150.0, 1550.0)) * vec2(0.85, 0.62)));
    parkMask = max(parkMask, boisB);
    // Bois de Vincennes (far east)
    float boisV = 1.0 - smoothstep(1100.0, 2400.0, length((pos - vec2(7800.0, 1150.0)) * vec2(0.75, 0.85)));
    parkMask = max(parkMask, boisV);
    // Jardin du Luxembourg (Left Bank)
    float lux = 1.0 - smoothstep(210.0, 340.0, length((pos - vec2(670.0, 1508.0)) * vec2(1.0, 1.15)));
    parkMask = max(parkMask, lux * 0.92);
    // Champ de Mars corridor (Eiffel -> École Militaire)
    vec2 cdm = pbRot(pos - vec2(-2310.0, 1538.0), -0.372);
    float cdmMask = (1.0 - smoothstep(410.0, 490.0, abs(cdm.x))) * (1.0 - smoothstep(115.0, 165.0, abs(cdm.y)));
    parkMask = max(parkMask, cdmMask * 0.88);
    // Parc Monceau (NW of Concorde)
    float monceau = 1.0 - smoothstep(140.0, 250.0, length(pos - vec2(-2040.0, -1420.0)));
    parkMask = max(parkMask, monceau * 0.85);
    // Montmartre wooded slopes
    float montSlope = 1.0 - smoothstep(260.0, 620.0, length((pos - vec2(-502.0, -2862.0)) * vec2(0.8, 1.1)));
    parkMask = max(parkMask, montSlope * 0.55);

    float canopy = pbFbm(pos * 0.028);
    vec3 parkCol = mix(vec3(0.24, 0.34, 0.19), vec3(0.36, 0.46, 0.25), canopy);
    col = mix(col, parkCol, clamp(parkMask, 0.0, 0.94));

    // Real curving Seine water ribbon across the distant basin
    float dRiver = pbSeineDist(pos);
    float riverW = 72.0 + 18.0 * sin(pos.x * 0.0012);
    float waterMask = 1.0 - smoothstep(riverW * 0.78, riverW * 1.12, dRiver);
    float quayBand = (1.0 - smoothstep(riverW * 1.05, riverW * 1.42, dRiver)) * (1.0 - waterMask);
    vec3 seineCol = mix(vec3(0.18, 0.29, 0.31), vec3(0.24, 0.36, 0.38), pbNoise(pos * 0.035));
    col = mix(col, vec3(0.60, 0.58, 0.54), quayBand * 0.65);
    col = mix(col, seineCol, waterMask);

    // Night illumination masks: golden boulevard ribbons + clustered warm Parisian rooftops/windows
    float builtMask = (1.0 - waterMask) * (1.0 - parkMask * 0.88);
    nightRoad = clamp((majorAve * 0.9 + radStar * 1.0 + minorSt * 0.35 + quayBand * 0.7) * builtMask, 0.0, 1.0);
    float winCluster = smoothstep(0.44, 0.82, pbFbm(pos * 0.045 + vec2(roofSeed * 7.0, 2.3)));
    nightWin = (1.0 - roadMask) * builtMask * winCluster * (0.45 + 0.55 * h1);
  }
`;

export interface BuiltParisHorizon {
  mesh: T.Mesh;
  setNight(night: number): void;
}

export function createParisBaseGroundMaterial(
  nightUniform: { value: number }
): T.MeshStandardMaterial {
  const mat = new T.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.94,
    metalness: 0.0,
  });

  mat.onBeforeCompile = (s) => {
    s.uniforms.uNight = nightUniform;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPBPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPBPos = (modelMatrix * vec4(position, 1.0)).xz;'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uNight;\nvarying vec2 vPBPos;\n${PARIS_BASIN_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 pbCol; float pbRoad; float pbWin;
        pbUrbanFabric(vPBPos, pbCol, pbRoad, pbWin);
        // Keep clean warm limestone gravel inside the walkable Louvre, Tuileries, Concorde, Parvis Notre-Dame & Eiffel plazas
        float inLouvre = (1.0 - smoothstep(230.0, 340.0, abs(vPBPos.x - 40.0))) * (1.0 - smoothstep(130.0, 195.0, abs(vPBPos.y)));
        float inEiffelPlaza = 1.0 - smoothstep(75.0, 125.0, length(vPBPos - vec2(-2735.0, 1349.0)));
        float inNdPlaza = 1.0 - smoothstep(120.0, 220.0, length(vPBPos - vec2(1240.0, 465.0)));
        float plazaMask = clamp(max(inLouvre, max(inEiffelPlaza, inNdPlaza)), 0.0, 1.0);
        vec3 gravelCol = vec3(0.79, 0.74, 0.64) * (0.94 + 0.12 * pbNoise(vPBPos * 0.25));
        // Darken nocturnal ground albedo so Paris reads as a deep dark velvet city studded with warm golden avenues
        diffuseColor.rgb = mix(pbCol, gravelCol, plazaMask) * mix(1.0, 0.18, uNight * (1.0 - plazaMask * 0.55));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.04) {
          vec3 _c; float _r; float _w;
          pbUrbanFabric(vPBPos, _c, _r, _w);
          float coreFade = smoothstep(550.0, 1450.0, length(vPBPos - vec2(-1200.0, 450.0)));
          vec3 aveGlow = vec3(1.0, 0.72, 0.34) * _r * 0.56;
          vec3 winGlow = vec3(1.0, 0.84, 0.56) * _w * 0.34;
          totalEmissiveRadiance += (aveGlow + winGlow) * uNight * (0.30 + 0.70 * coreFade);
        }`
      );
  };
  mat.customProgramCacheKey = () => 'paris-base-basin-v2';
  return mat;
}

export function buildParisHorizon(parent: T.Group): BuiltParisHorizon {
  const nightU = { value: 0 };

  const geo = new T.CircleGeometry(18000, 96);
  geo.rotateX(-Math.PI / 2);

  const mat = new T.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    metalness: 0.0,
  });

  mat.onBeforeCompile = (s) => {
    s.uniforms.uNight = nightU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHPos = (modelMatrix * vec4(position, 1.0)).xz;'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uNight;\nvarying vec2 vHPos;\n${PARIS_BASIN_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 city; float nRoad; float nWin;
        pbUrbanFabric(vHPos, city, nRoad, nWin);
        // Gentle Île-de-France peripheral wooded green hills + soft atmospheric aerial perspective beyond 5 km
        float dist = length(vHPos - vec2(-1500.0, 400.0));
        float hills = smoothstep(6500.0, 13500.0, dist);
        vec3 hillside = mix(vec3(0.44, 0.49, 0.42), vec3(0.62, 0.66, 0.70), smoothstep(8500.0, 16000.0, dist));
        diffuseColor.rgb = mix(city, hillside, hills * 0.78) * mix(1.0, 0.14, uNight);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uNight > 0.04) {
          vec3 _c; float _r; float _w;
          pbUrbanFabric(vHPos, _c, _r, _w);
          float dist = length(vHPos - vec2(-1500.0, 400.0));
          float outerFalloff = 1.0 - smoothstep(4800.0, 12200.0, dist);
          vec3 aveGlow = vec3(1.0, 0.70, 0.30) * _r * 0.78;
          vec3 winGlow = vec3(1.0, 0.86, 0.58) * _w * 0.44;
          totalEmissiveRadiance += (aveGlow + winGlow) * uNight * outerFalloff;
        }`
      );
  };
  mat.customProgramCacheKey = () => 'paris-horizon-basin-v2';

  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(-1500, -0.22, 400);
  mesh.receiveShadow = false;
  mesh.renderOrder = -2;
  parent.add(mesh);

  return {
    mesh,
    setNight(night: number) {
      nightU.value = Math.max(0, Math.min(1, night));
    },
  };
}
