import * as THREE from 'three';
import { EarthTextureBundle } from './proceduralTextures';

export function createEarthShaderMaterial(textures: EarthTextureBundle): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: textures.dayMap },
      uNightMap: { value: textures.nightMap },
      uNormalMap: { value: textures.normalMap },
      uSpecMap: { value: textures.specMap },
      uSunDir: { value: new THREE.Vector3(1, 0.2, 0.4).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uNormalMap;
      uniform sampler2D uSpecMap;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 mapN = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        vec3 upRef = abs(baseN.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(upRef, baseN));
        vec3 B = cross(baseN, T);
        vec3 N = normalize(baseN + (T * mapN.x + B * mapN.y) * 0.45);

        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float ndl = dot(N, L);
        float sphereNdl = dot(baseN, L);
        float dayFactor = smoothstep(-0.15, 0.2, sphereNdl);
        float twilight = exp(-pow((sphereNdl + 0.02) * 7.5, 2.0));

        vec3 dayCol = texture2D(uDayMap, vUv).rgb;
        vec3 nightCol = texture2D(uNightMap, vUv).rgb;
        float specMask = texture2D(uSpecMap, vUv).r;

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(baseN, H), 0.0), 56.0) * specMask * smoothstep(-0.05, 0.25, sphereNdl);
        vec3 glintCol = vec3(1.0, 0.9, 0.72) * spec * 0.9;

        float fresnel = pow(1.0 - max(dot(baseN, V), 0.0), 3.4);
        vec3 atmoDay = vec3(0.26, 0.62, 1.0) * fresnel * (0.35 + 0.65 * dayFactor);
        vec3 atmoSunset = vec3(1.0, 0.46, 0.18) * twilight * (0.26 + 0.48 * fresnel);

        vec3 litDay = dayCol * (0.12 + 0.98 * max(ndl, 0.0));
        vec3 litNight = nightCol * (1.0 - smoothstep(-0.18, 0.08, sphereNdl)) * 1.65 + dayCol * 0.028;

        vec3 col = mix(litNight, litDay, dayFactor) + glintCol + atmoDay + atmoSunset;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createAtmosphereHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(1, 0.2, 0.4).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(0.72 - max(dot(N, -V), 0.0), 3.4);
        float sunSide = smoothstep(-0.35, 0.55, dot(N, normalize(uSunDir)));
        vec3 col = mix(vec3(0.08, 0.22, 0.55), vec3(0.36, 0.74, 1.0), sunSide);
        gl_FragColor = vec4(col, clamp(rim * (0.25 + 0.75 * sunSide), 0.0, 0.85));
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

export interface PhotographicSkyTextures {
  daySkyMap: THREE.Texture;
  sunsetSkyMap: THREE.Texture;
  nightSkyMap: THREE.Texture;
}

export function createSkyDomeMaterial(skyTextures: PhotographicSkyTextures): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCloudCover: { value: 0 },
      uRain: { value: 0 },
      uUrbanGlow: { value: 0.9 },
      uDaySkyMap: { value: skyTextures.daySkyMap },
      uSunsetSkyMap: { value: skyTextures.sunsetSkyMap },
      uNightSkyMap: { value: skyTextures.nightSkyMap },
      uSunDir: { value: new THREE.Vector3(0.4, 0.25, -0.88).normalize() },
      uTime: { value: 0 },
      uSeasonTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCloudCover, uRain, uUrbanGlow;
      uniform sampler2D uCloudNoise;
      uniform sampler2D uDaySkyMap;
      uniform sampler2D uSunsetSkyMap;
      uniform sampler2D uNightSkyMap;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uSeasonTint;
      varying vec3 vDir;

      const float PI = 3.14159265359;

      vec2 dirToEquirect(vec3 dir, float uOffset) {
        float phi = atan(dir.z, dir.x);
        float u = fract(phi / (2.0 * PI) + 0.5 + uOffset);
        float v = clamp(asin(clamp(dir.y, -1.0, 1.0)) / PI + 0.5, 0.002, 0.998);
        return vec2(u, v);
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 sun = normalize(uSunDir);
        float sunElev = sun.y;

        // Smooth solar elevation weights: day, golden twilight, and deep night
        float dayWeight = smoothstep(0.06, 0.34, sunElev);
        float twilightWeight = exp(-pow((sunElev - 0.03) * 5.2, 2.0));
        float nightWeight = 1.0 - smoothstep(-0.18, 0.04, sunElev);

        // Align photographic sky sun azimuth with real 3D directional sun + subtle cloud breeze
        float sunPhi = atan(sun.z, sun.x) / (2.0 * PI) + 0.5;
        float windDrift = uTime * 0.00035;
        vec2 dayUv = dirToEquirect(d, 0.61 - sunPhi + windDrift);
        vec2 sunsetUv = dirToEquirect(d, 0.63 - sunPhi + windDrift * 0.8);

        vec3 dayPhoto = texture2D(uDaySkyMap, dayUv).rgb * uSeasonTint;
        vec3 sunsetPhoto = texture2D(uSunsetSkyMap, sunsetUv).rgb;

        // Physical Rayleigh + Mie golden-hour scatter warmth on real sunset cloud layers
        float cosTheta = max(dot(d, sun), 0.0);
        float mieForward = pow(cosTheta, 5.0);
        float horizonBand = exp(-max(d.y, 0.0) * 5.5);
        vec3 goldenGlow = mix(vec3(0.96, 0.48, 0.24), vec3(1.0, 0.80, 0.44), mieForward);
        vec3 sunsetGraded = sunsetPhoto * mix(vec3(0.88, 0.82, 0.96), vec3(1.22, 0.94, 0.74), horizonBand * 0.65 + mieForward * 0.55)
                          + goldenGlow * (mieForward * 0.32 + horizonBand * 0.14);

        // Physically grounded atmospheric night sky (deep indigo zenith + realistic urban/airglow horizon + Moon + drifting nocturnal clouds)
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenithCol = mix(vec3(0.005, 0.011, 0.028), vec3(0.015, 0.026, 0.058), uUrbanGlow);
        vec3 midNightCol = mix(vec3(0.016, 0.032, 0.070), vec3(0.044, 0.068, 0.132), uUrbanGlow);
        vec3 horDarkCol = vec3(0.034, 0.056, 0.105);
        vec3 horUrbanCol = vec3(0.215, 0.155, 0.138); // warm Parisian/urban horizon skyglow
        vec3 horNightCol = mix(horDarkCol, horUrbanCol, uUrbanGlow);

        vec3 nightSky = mix(midNightCol, zenithCol, smoothstep(0.08, 0.68, h));
        float urbanBand = exp(-h * 6.4);
        nightSky = mix(nightSky, horNightCol, urbanBand * (0.58 + 0.26 * uUrbanGlow));
        // Subtle blue-hour afterglow lingering on the western sunset azimuth early in the evening
        float westFade = smoothstep(-0.28, -0.02, sunElev) * exp(-h * 4.2) * pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sun.x, 0.0, sun.z))), 0.0), 2.0);
        nightSky += vec3(0.14, 0.11, 0.19) * westFade;

        // Realistic Moon disc, soft lunar Maria mottling, and Mie atmospheric moon halo
        vec3 moonDir = normalize(vec3(-sun.x * 0.68 + 0.18, clamp(-sun.y * 0.75 + 0.34, 0.20, 0.68), -sun.z * 0.62 - 0.34));
        float moonDot = max(dot(d, moonDir), 0.0);
        float moonDisc = smoothstep(0.99945, 0.99978, moonDot);
        vec2 moonNoiseUv = (d.xz - moonDir.xz) * 42.0 + vec2(0.37, 0.61);
        float maria = 0.84 + 0.16 * texture2D(uCloudNoise, moonNoiseUv).r;
        float moonHalo = pow(moonDot, 16.0) * 0.14 + pow(moonDot, 140.0) * 0.24;
        float moonVis = smoothstep(-0.04, 0.14, d.y) * (1.0 - uCloudCover * 0.75) * (1.0 - uRain * 0.85);
        nightSky += vec3(0.76, 0.84, 0.98) * moonHalo * moonVis;
        nightSky = mix(nightSky, vec3(0.96, 0.95, 0.91) * maria * 1.18, moonDisc * moonVis);

        // Soft drifting high-altitude nocturnal cirrus clouds catching moonlight & warm city underglow
        if (d.y > 0.015) {
          vec2 ncUv = d.xz / (0.34 + h * 1.25) * 0.042 + vec2(uTime * 0.00028, uTime * 0.00011);
          float c1 = texture2D(uCloudNoise, ncUv).r;
          float c2 = texture2D(uCloudNoise, ncUv * 2.75 + vec2(0.41, -0.23)).r;
          float c3 = texture2D(uCloudNoise, ncUv * 6.4 - vec2(uTime * 0.00018, 0.19)).r;
          float wisp = smoothstep(0.47, 0.80, c1 * 0.56 + c2 * 0.30 + c3 * 0.14) * smoothstep(0.015, 0.20, h) * (1.0 - smoothstep(0.72, 0.98, h) * 0.35);
          vec3 moonLitCloud = mix(vec3(0.06, 0.09, 0.16), vec3(0.28, 0.34, 0.45), pow(moonDot, 3.0) * 0.85 + 0.12);
          vec3 urbanUnderLit = vec3(0.20, 0.14, 0.12) * uUrbanGlow * exp(-h * 3.2);
          nightSky = mix(nightSky, moonLitCloud + urbanUnderLit, wisp * (0.42 + 0.32 * uCloudCover));
        }

        // Whisper-soft Milky Way band ONLY in rural dark-sky biomes high overhead (never a pasted starry wallpaper over cities!)
        float darkSky = clamp(1.0 - uUrbanGlow, 0.0, 1.0);
        if (darkSky > 0.15 && d.y > 0.16) {
          float tilt = 0.86;
          float ct = cos(tilt), st = sin(tilt);
          vec3 gDir = vec3(d.x, d.y * ct - d.z * st, d.y * st + d.z * ct);
          float galBand = exp(-pow(gDir.y * 4.4, 2.0));
          float dust = texture2D(uCloudNoise, gDir.xz * 1.9 + vec2(0.15, 0.62)).r * 0.65
                     + texture2D(uCloudNoise, gDir.xz * 5.2).r * 0.35;
          float mw = galBand * smoothstep(0.28, 0.78, dust) * smoothstep(0.16, 0.48, d.y) * darkSky * (1.0 - uCloudCover * 0.85);
          nightSky += vec3(0.055, 0.068, 0.105) * mw * 0.72;
        }

        // Physically smooth cross-blend across 24h cycle
        float dayOrSunset = clamp(dayWeight + twilightWeight, 0.0, 1.0);
        vec3 litSky = mix(sunsetGraded, dayPhoto, smoothstep(0.05, 0.36, sunElev));
        vec3 sky = mix(nightSky, litSky, max(dayOrSunset, 1.0 - nightWeight));
        sky = mix(sky, sunsetGraded, twilightWeight * 0.78);

        // Clean physical solar disc & subtle Mie corona when sun is above horizon
        if (sunElev > -0.08) {
          float sunDisc = smoothstep(0.9991, 0.9997, dot(d, sun));
          float sunCorona = pow(cosTheta, 48.0) * 0.36 + pow(cosTheta, 10.0) * 0.14 * twilightWeight;
          vec3 sunTint = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.98, 0.92), smoothstep(0.0, 0.35, sunElev));
          sky += sunTint * (sunDisc * 1.8 + sunCorona) * smoothstep(-0.08, 0.05, sunElev);
        }

        if(uCloudCover>0.){
          vec2 stCloud=d.xz/(.42+h)*.032+vec2(windDrift,.17);
          float field=texture2D(uCloudNoise,stCloud).r*.58
            +texture2D(uCloudNoise,stCloud*3.46).r*.28
            +texture2D(uCloudNoise,stCloud*11.2).r*.14;
          vec3 dayCloud=vec3(.666,.713,.751)+field*.214-h*.094 + .082*mieForward;
          vec3 nightCloud=mix(vec3(.045,.065,.11), vec3(.14,.11,.10), uUrbanGlow * exp(-h * 3.0)) + field * 0.045;
          vec3 cloud=mix(nightCloud, dayCloud, max(dayOrSunset, 1.0 - nightWeight));
          sky=mix(sky,cloud,uCloudCover);
        }
        sky=mix(sky,vec3(dot(sky,vec3(.27,.54,.19)))*vec3(.69,.75,.81),uRain);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createAuroraDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (uIntensity <= 0.01 || vDir.y <= 0.04) discard;
        vec3 d = normalize(vDir);
        vec2 p = d.xz / (d.y + 0.24);

        // Two undulating geomagnetic curtain ribbons
        float wave1 = sin(p.x * 2.4 + uTime * 0.45 + noise(p * 1.4 + uTime * 0.12) * 3.2);
        float curtain1 = exp(-pow((p.y - wave1 * 0.42 + 0.35) * 2.6, 2.0));

        float wave2 = cos(p.x * 1.8 - uTime * 0.34 + noise(p * 1.9 - uTime * 0.1) * 2.8);
        float curtain2 = exp(-pow((p.y - wave2 * 0.5 - 0.35) * 2.3, 2.0));

        // Vertical ray striations along magnetic field lines
        float rays = 0.55 + 0.45 * noise(vec2(atan(d.z, d.x) * 26.0 + uTime * 0.35, d.y * 5.0 - uTime * 0.7));
        float altFade = smoothstep(0.05, 0.24, d.y) * (1.0 - smoothstep(0.58, 0.94, d.y));

        float strength = (curtain1 + curtain2 * 0.85) * rays * altFade * uIntensity;

        // 557.7nm oxygen emerald -> 630nm upper crimson -> 427.8nm nitrogen violet lower fringe
        vec3 emerald = vec3(0.14, 0.98, 0.62);
        vec3 violet = vec3(0.66, 0.28, 0.96);
        vec3 crimson = vec3(0.95, 0.22, 0.44);

        vec3 col = mix(violet, emerald, smoothstep(0.12, 0.34, d.y));
        col = mix(col, crimson, smoothstep(0.45, 0.78, d.y) * 0.65);

        gl_FragColor = vec4(col * strength * 1.25, clamp(strength, 0.0, 0.88));
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export function createOceanShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.25, -0.88).normalize() },
      uSkyHorizon: { value: new THREE.Color('#8ecae6') },
      uDeepColor: { value: new THREE.Color('#0a3a5e') },
      uShallowColor: { value: new THREE.Color('#1985a1') },
      uAuroraStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.22 + uTime * 1.35) * 0.14;
        float w2 = cos(wp.z * 0.28 + wp.x * 0.11 + uTime * 1.05) * 0.12;
        float w3 = sin((wp.x - wp.z) * 0.55 + uTime * 2.1) * 0.045;
        float h = w1 + w2 + w3;
        wp.y += h;
        vWaveHeight = h;

        // Analytical surface normal from wave partial derivatives
        float dx = cos(wp.x * 0.22 + uTime * 1.35) * 0.22 * 0.14
                 - sin(wp.z * 0.28 + wp.x * 0.11 + uTime * 1.05) * 0.11 * 0.12
                 + cos((wp.x - wp.z) * 0.55 + uTime * 2.1) * 0.55 * 0.045;
        float dz = -sin(wp.z * 0.28 + wp.x * 0.11 + uTime * 1.05) * 0.28 * 0.12
                 - cos((wp.x - wp.z) * 0.55 + uTime * 2.1) * 0.55 * 0.045;

        vNormal = normalize(vec3(-dx * 2.3, 1.0, -dz * 2.3));
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uAuroraStrength;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Micro ripple normal perturbation
        float r1 = sin(vWorldPos.x * 2.4 + uTime * 2.7) * cos(vWorldPos.z * 2.1 - uTime * 2.1);
        float r2 = cos(vWorldPos.x * 4.3 - uTime * 3.2) * sin(vWorldPos.z * 3.8 + uTime * 2.5);
        vec3 N = normalize(vNormal + vec3(r1 * 0.08 + r2 * 0.04, 0.0, r2 * 0.08 - r1 * 0.04));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float dayAmt = smoothstep(-0.15, 0.28, L.y);
        float twilight = exp(-pow((L.y - 0.03) * 5.0, 2.0));

        vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(vWaveHeight * 1.8 + 0.45, 0.0, 1.0));
        baseWater *= (0.16 + 0.84 * dayAmt);

        vec3 reflCol = uSkyHorizon;
        if (uAuroraStrength > 0.02) {
          float aurWave = 0.5 + 0.5 * sin(vWorldPos.x * 0.08 + uTime * 0.8);
          reflCol += vec3(0.1, 0.85, 0.55) * uAuroraStrength * (0.28 + 0.25 * aurWave);
        }

        vec3 waterCol = mix(baseWater, reflCol, clamp(fresnel * 0.82 + 0.1, 0.0, 0.92));

        // Blazing solar specular glint path on ocean waves (sunrise/sunset gold ribbon!)
        if (L.y > -0.1) {
          vec3 H = normalize(L + V);
          float glintSharp = pow(max(dot(N, H), 0.0), 140.0);
          float glintWide = pow(max(dot(N, H), 0.0), 26.0);
          vec3 sunTint = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.96, 0.84), smoothstep(0.0, 0.35, L.y));
          waterCol += sunTint * (glintSharp * 2.4 + glintWide * (0.32 + 0.45 * twilight));
        }

        // Crest foam
        float foam = smoothstep(0.19, 0.28, vWaveHeight + r1 * 0.03);
        waterCol = mix(waterCol, vec3(0.92, 0.96, 1.0) * (0.25 + 0.75 * dayAmt), foam * 0.45);

        gl_FragColor = vec4(waterCol, 0.93);
      }
    `,
    transparent: true,
  });
}
