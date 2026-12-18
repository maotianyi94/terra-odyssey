import { surfaceTile, skinSurface, skinWrap } from './SurfaceDetail';
import * as T from 'three';
import type { AvatarConfig } from '../types';

export const portraits = ['lin', 'chen', 'arya', 'classic'] as const;
function portraitIndex(key: AvatarConfig['portrait']) {
  return key === 'classic' ? 3 : key === 'arya' ? 4 : key === 'chen' ? 2 : 1;
}

// Individual rigs only request the texture they use. The instanced crowd shares both.
const maps: T.Texture[] = [];
const pending: Array<Promise<void> | undefined> = [];
function loadSheet(index: number) {
  if (!pending[index]) {
    const url = index ? './models/traveler-faces-2.webp' : './models/traveler-faces.webp';
    pending[index] = new Promise<T.Texture>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('Portrait timeout')), 6000);
      new T.TextureLoader().load(
        url,
        (map) => {
          clearTimeout(timer);
          resolve(map);
        },
        undefined,
        (error) => {
          clearTimeout(timer);
          reject(error);
        }
      );
    })
      .then((map) => {
        map.colorSpace = T.SRGBColorSpace;
        map.flipY = false;
        maps[index] = map;
      })
      .catch(() => {
        // Preserve the base material on network failure. The next rig retries.
        pending[index] = undefined;
      });
  }
  return pending[index];
}

export function hasPortrait(config: AvatarConfig) {
  return !!maps[portraitIndex(config.portrait) > 2 ? 1 : 0];
}

export function loadPortraits(config?: AvatarConfig) {
  return config
    ? loadSheet(portraitIndex(config.portrait) > 2 ? 1 : 0)
    : Promise.all([loadSheet(0), loadSheet(1)]);
}

// Inverse Head bone motion at the two idle times in bake-mona-crowd.mjs.
// Express both the eyelids and eyeballs in millimetres relative to the eye line.
function headSpace(female: boolean, bind?: T.Matrix4) {
  const toBind =
    bind ??
    new T.Matrix4().fromArray(
      female
        ? [
            0.9999514, 0.0097527, -0.001464, 0, -0.0098073, 0.9990019, -0.0435746, 0, 0.0010376,
            0.0435868, 0.999049, 0, 0.0133034, 0.0093726, 0.0482513, 1,
          ]
        : [
            0.9999988, 0.0008343, 0.0013289, 0, -0.0007661, 0.9987221, -0.0505308, 0, -0.0013694,
            0.0505297, 0.9987215, 0, 0.0039133, 0.0000428, 0.0511345, 1,
          ]
    );
  const center = new T.Matrix4().makeTranslation(0, female ? -1.741 : -1.674, female ? -0.049 : -0.101);
  return new T.Matrix4().makeScale(1000, 1000, 1000).multiply(center).multiply(toBind);
}

// The portrait coordinates are anchored at the pupils, nostrils, lip seam and chin.
// At the temples transition back to the wraparound scalp and ears.
function samplePortrait(female: boolean, eye: boolean, crowd: boolean) {
  return `
    if (vPortrait.w > 0.5) {
      vec3 mm = vPortrait.xyz;
      float second = step(2.5, vPortrait.w);
      float alt = step(1.5, vPortrait.w - 2.0 * second);
      float x = mm.x;
      float y = -mm.y;
      float lateral = abs(x);
      float jaw = smoothstep(43.0,110.0,y);
      float front = smoothstep(-48.0,${female ? '4.0' : '-17.0'},mm.z);
      float opacity = (1.0-smoothstep(54.0-11.0*jaw,73.0-12.0*jaw,lateral))
        * (1.0-smoothstep(${female ? '40.0,68.0' : '43.0,66.0'}, -y))
        * (1.0-smoothstep(${female ? '98.0,115.0' : '103.0,124.0'}, y))
        * front;
      float width = ${female ? '2.115' : '2.135'} + 0.15*smoothstep(8.0,42.0,y);
      float height = ${
        female
          ? `
        272.0 - alt*5.5 + (y-1.6)*2.48 - max(0.0,y-40.0)*0.18;
      float center = 324.0-alt*2.0 + 2.0*jaw;`
          : `
        253.0 + (y-1.0)*2.355 - max(0.0,y-45.0)*0.12 - max(0.0,y-67.0)*0.30;
      float center = 332.0-alt*4.0 + 2.0*jaw;`
      }
      ${
        female
          ? `
        height = mix(height, 265.0-4.0*alt + (y-1.5)*(2.78-0.09*alt) - 0.33*max(0.0,y-63.0), second);
        center = mix(center,319.5,second);`
          : `
        height = mix(height,245.0 + (y-1.0)*(2.74-0.07*alt) - 0.26*max(0.0,y-67.0), second);
        center = mix(center,322.0,second);`
      }
      width = mix(width,2.54+0.08*jaw,second);
      vec2 pixel = vec2(center + x * width, height);
      pixel.x = clamp(pixel.x, center-145.0-15.0*second+38.0*jaw,center+145.0+15.0*second-38.0*jaw);
      // Ease into the extremities instead of stretching a single row across the chin.
      float hairline = 119.0+second*alt*0.021*pow(max(0.0,lateral-16.0),2.0);
      pixel.y = max(hairline, pixel.y - 0.47 * max(0.0,pixel.y-461.0-31.0*second));
      pixel.y = min(pixel.y,502.0+32.0*second-0.012*pow(max(0.0,lateral-8.0),2.0));
      vec2 tile = vec2(alt, ${female ? '0.0' : '1.0'});
      vec2 sampleUV = (pixel/627.0 + tile)*0.5;
      vec3 complexion = ${crowd ? 'second > 0.5 ? texture2D(otherAtlas, sampleUV).rgb :' : ''} texture2D(portraitAtlas, sampleUV).rgb;
      vec3 tint = ${crowd ? 'vColor.rgb' : 'portraitTint'};
      // Keep the whites and catchlights neutral at every skin tone.
      float eyes = (1.0-smoothstep(10.0,16.0,abs(lateral-32.0))) * (1.0-smoothstep(3.0,7.5,abs(y-1.0)));
      complexion *= mix(tint,vec3(1.0),eyes*0.85);
      ${
        !female && !eye
          ? `
        // Neutralise the original ginger beard and pink scalp outside the frontal patch.
        float sideburn = smoothstep(37.0,69.0,lateral) * smoothstep(4.0,40.0,y)
          * smoothstep(-90.0,-48.0,mm.z) * (1.0-smoothstep(80.0,132.0,y));
        vec3 cheek = vec3(0.57,0.35,0.26)*tint;
        diffuseColor.rgb = mix(diffuseColor.rgb,cheek*0.65,sideburn*shaved*0.88);
        totalEmissiveRadiance = mix(totalEmissiveRadiance,cheek*0.21,sideburn*shaved*0.88);
        float hairMask = smoothstep(68.0,94.0,y + 0.80*lateral) * smoothstep(45.0,60.0,y+0.37*lateral);
        hairMask *= smoothstep(22.0,33.0,lateral + max(0.0,y-69.0)*1.7);
        opacity *= 1.0-hairMask*(1.0-shaved)*0.93;
      `
          : ''
      }
      ${
        !eye
          ? `
        float exposed = smoothstep(-95.0,-68.0,mm.z+y*0.41) * smoothstep(-90.0,-45.0,y);
        vec3 warmth = mix(vec3(1.0),${female ? 'vec3(1.0,0.955,0.935)' : 'vec3(0.85,0.755,0.68)'},exposed);
        float shadow = smoothstep(97.0,136.0,y) * (1.0-smoothstep(134.0,205.0,y));
        warmth *= mix(vec3(1.0),mix(vec3(1.1,1.15,1.16),vec3(0.82,0.70,0.62),alt),second*exposed);
        warmth *= 1.0-0.34*shadow;
        totalEmissiveRadiance *= warmth;
        diffuseColor.rgb *= warmth;
      `
          : ''
      }
      totalEmissiveRadiance = mix(totalEmissiveRadiance,complexion*(0.12+eyes*0.28), opacity);
      diffuseColor.rgb = mix(diffuseColor.rgb,complexion*(0.806-0.276*eyes),opacity);
    }`;
}

export function applyPortrait(
  mat: T.MeshStandardMaterial,
  female: boolean,
  eye: boolean,
  config?: AvatarConfig,
  bind?: T.Matrix4,
  tint?: T.Color
) {
  const sheet = config && portraitIndex(config.portrait) > 2 ? 1 : 0;
  const texture = maps[sheet];
  if (!texture || (!config && !maps[1])) return;
  const old = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  const space = headSpace(female, bind);

  mat.customProgramCacheKey = () => key + '-portrait-' + [female, eye, !!config].join('-');
  mat.onBeforeCompile = (shader, renderer) => {
    old.call(mat, shader, renderer);
    shader.uniforms.portraitAtlas = { value: texture };
    if (!eye) {
      shader.uniforms.surfaceDetail = { value: surfaceTile() };
      shader.fragmentShader =
        (female ? 'uniform sampler2D surfaceDetail;\n' : '') +
        shader.fragmentShader
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + skinSurface)
          .replace('#include <opaque_fragment>', skinWrap + '\n#include <opaque_fragment>');
    }
    if (!config) shader.uniforms.otherAtlas = { value: maps[1] };
    shader.uniforms.toHead = { value: space };
    shader.uniforms.fromHead = { value: space.clone().invert() };
    if (config) {
      shader.uniforms.portraitId = { value: portraitIndex(config.portrait) };
      shader.uniforms.portraitTint = { value: tint };
    }
    shader.vertexShader =
      `
      uniform mat4 toHead, fromHead;
      ${config ? 'uniform' : 'attribute'} float portraitId;
      varying vec4 vPortrait;
    ` +
      shader.vertexShader.replace(
        '#include <morphtarget_vertex>',
        `
      vec3 point = (toHead * vec4(position,1.0)).xyz;
      vPortrait = vec4(point,portraitId);
      if (portraitId > 0.5) {
        float lateral = abs(point.x);
        float low = -point.y;
        float midface = smoothstep(-45.0,-5.0,point.z) * (1.0-smoothstep(54.0,83.0,lateral));
        float nasal = (1.0-smoothstep(4.0,22.0,lateral)) * smoothstep(-36.0,4.0,low) * (1.0-smoothstep(36.0,57.0,low));
        float jaw = smoothstep(38.0,93.0,low)*(1.0-smoothstep(98.0,133.0,low));
        float age = step(1.5,portraitId) - step(2.5,portraitId) + step(3.5,portraitId);
        vec3 shift = vec3(point.x * jaw * ${female ? 'mix(-0.028,-0.054,age)' : 'mix(0.012,0.055,age)'},0.0,
                          -nasal * ${female ? 'mix(5.5,3.5,age)' : 'mix(12.5,11.0,age)'} + 2.0*smoothstep(14.0,40.0,lateral));
        ${
          !female
            ? `
          // Ease the deep brow and projection of the lower face into the cheek plane.
          float lip = smoothstep(32.0,54.0,low)*(1.0-smoothstep(83.0,125.0,low));
          float brow = smoothstep(-60.0,-20.0,low)*(1.0-smoothstep(-18.0,5.0,low));
          shift.z -= (1.0-smoothstep(8.0,54.0,lateral))*(5.0*lip + 4.5*brow);
          shift.z += 3.0 * nasal * step(2.5,portraitId);
          shift.y += nasal * 2.0;
          shift.z -= 1.4 * smoothstep(12.0,28.0,low) * (1.0-smoothstep(42.0,55.0,low));
        `
            : ''
        }
        transformed += (fromHead * vec4(shift * midface,0.0)).xyz;
      }
      #include <morphtarget_vertex>
    `
      );
    shader.fragmentShader =
      `
      uniform sampler2D portraitAtlas;
      ${config ? '' : 'uniform sampler2D otherAtlas;'}
      ${config ? 'uniform vec3 portraitTint;' : ''}
      varying vec4 vPortrait;
    ` +
      shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        samplePortrait(female, eye, !config) + '\n#include <alphamap_fragment>'
      );
  };
}
