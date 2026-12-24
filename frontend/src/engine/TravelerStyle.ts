import { cardColor, hairReflection, surfaceTile } from './SurfaceDetail';
import * as T from 'three';
import type { AvatarConfig, FaceShape, HairCut, TopStyle } from '../types';

// Cheek width, jaw width, chin length and projection. All lengths are in metres.
const shapes: Record<FaceShape, number[]> = {
  natural: [0, 0, 0, 0],
  round: [0.025, 0.055, -0.004, -0.001],
  angular: [0.008, 0.078, 0.001, 0.0015],
  heart: [0.016, -0.047, 0.002, -0.001],
  long: [-0.022, -0.026, 0.005, 0.0015],
};
export const faceShapes = Object.keys(shapes) as FaceShape[];
// Keep 0..3 indices intact for MonaCrowd.ts instanced gallery shader
export const cuts: HairCut[] = ['original', 'short', 'swept', 'wavy'];
export const tops: TopStyle[] = ['plain', 'stripe', 'varsity', 'vest'];
// Expanded 3D Wardrobe options (10 Female + 10 Male photorealistic 3D hairstyles)
export const femaleCuts: HairCut[] = [
  'pixie',
  'short',
  'lob',
  'hush',
  'sleek',
  'original',
  'wavy',
  'swept',
  'ponytail',
  'chignon',
];
export const maleCuts: HairCut[] = [
  'crop',
  'ivy',
  'original',
  'curtain',
  'wavy',
  'short',
  'swept',
  'wolf',
  'broflow',
  'bun',
];
export const wardrobeTops: TopStyle[] = ['plain', 'trench', 'turtleneck', 'stripe', 'varsity', 'vest'];

export function styleValues(face?: FaceShape, cut?: HairCut, top?: TopStyle) {
  return {
    face: face && faceShapes.includes(face) ? shapes[face] : shapes.natural,
    cut: Math.max(0, cuts.indexOf(cut ?? 'original')),
    top: Math.max(0, tops.indexOf(top ?? 'plain')),
  };
}

const contour = `
  // Keep the eyelids, mouth opening, ear line and neck seam anchored.
  vec3 q = p - eyeLine;
  float lower = -q.y;
  float jaw = smoothstep(0.014,0.084,lower) * (1.0-smoothstep(0.095,0.148,lower));
  float cheek = smoothstep(-0.034,0.032,lower) * (1.0-smoothstep(0.032,0.11,lower));
  float front = smoothstep(-0.108, -0.032, q.z);
  p.x += q.x * (face.x * cheek + face.y * jaw) * smoothstep(0.018,0.055,abs(q.x)) * front;
  p.y -= face.z * smoothstep(0.054,0.116,lower) * (1.0-smoothstep(0.13,0.18,lower)) * front;
  p.z += face.w * (jaw + 0.7*cheek*(1.0-smoothstep(0.008,0.022,abs(q.x)))) * front;
`;
const crop = `
  vec3 qHair = p - eyeLine;
  float strand = smoothstep(0.0,0.11,-qHair.y);
  p.x -= qHair.x * (0.09*strand + 0.045*smoothstep(0.025,0.09,qHair.y));
  float side = clamp(qHair.x/0.085,-1.0,1.0);
  hairLimit = 1.0;
  if (cut > 0.5 && cut < 1.5) {
    // Chin-length bob. Draw the ends back from the shoulders.
    hairLimit = qHair.y + 0.137 + 0.011 * side - 0.004 * sin(qHair.z * 115.0);
    p.x -= strand * (qHair.x - side * 0.101) * 0.68;
    p.z -= strand * (qHair.z + 0.08) * 0.26;
  } else if (cut > 1.5 && cut < 2.5) {
    float left = 1.0-smoothstep(-0.06,0.06,qHair.x);
    hairLimit = qHair.y + 0.267 - 0.115*left - 0.008*sin(qHair.z * 95.0);
    p.z -= strand * left * 0.028;
    p.x += 0.020 * smoothstep(0.028,0.13,qHair.y);
  } else if (cut > 2.5) {
    p.x += side * (0.005 * sin(50.0*qHair.y) + 0.001) * strand;
    p.y += max(0.0,-qHair.y-0.03)*0.35;
    p.z += 0.007 * sin(48.0*qHair.y) * strand;
  }
`;
const crown = `
  // On this model the scalp, hair and beard are part of the same textured head.
  float crown = smoothstep(0.069,0.129,q.y);
  if (cut > 0.5 && cut < 1.5) {
    p.y -= 0.018 * crown;
    p.x -= 0.085 * q.x * smoothstep(0.022,0.096,q.y);
  } else if (cut > 1.5 && cut < 2.5) {
    p.x += 0.014 * crown;
    p.y += crown * (0.010 - q.x * 0.1);
    p.z += crown * 0.019;
  } else if (cut > 2.5) {
    float volume = smoothstep(0.038,0.113,q.y);
    float lock = sin(142.0*q.x)*cos(132.0*q.z);
    p.x += 0.14*q.x*volume;
    p.y += volume * (0.014 + 0.004*lock);
    p.z += volume * (0.01 + 0.005*lock);
  }
`;
const dyeHair = `
  vec3 hairDye = hairTint;
  float lightness = dot(diffuseColor.rgb, vec3(0.30,0.59,0.11));
  vec3 dyed = (hairDye + 0.005) * (0.24 + 1.42*sqrt(lightness));
`;
const dyeScalp = `
  float wrappedU = fract(vMapUv.x);
  float edge = abs(wrappedU-0.5);
  float temple = smoothstep(0.165,0.27,edge);
  float brow = 1.0-smoothstep(0.14,0.23,vMapUv.y);
  // Follow the beard on the male head UV island, excluding the lips and nose.
  float jawTop = 0.57 - 0.21 * smoothstep(0.06,0.20,edge);
  float beard = smoothstep(jawTop-0.03,jawTop+0.025,vMapUv.y) *
    (1.0-smoothstep(0.645,0.724,vMapUv.y)) * (1.0-smoothstep(0.19,0.233,edge));
  float pigment = 1.0-smoothstep(0.15,0.46,lightness);
  float backHead = smoothstep(0.28,0.38,edge) * (1.0-smoothstep(0.47,0.63,vMapUv.y));
  float backPigment = 1.0-smoothstep(0.26,0.62,lightness);
  float scalp = max(brow, temple*(1.0-smoothstep(0.47,0.67,vMapUv.y)));
  float roots = min(1.0, max(pigment*scalp*1.18, backPigment*backHead*1.22));
  float sweep = wrappedU + 0.09*sin(8.5*vMapUv.y+wrappedU*4.7) + 0.003*sin(vMapUv.y*93.0+wrappedU*32.0);
  float fuzz = texture2D(surfaceDetail,vec2(sweep*6.0,vMapUv.y)).a;
  float tufts = texture2D(surfaceDetail,vec2(sweep*1.45,vMapUv.y)).a;
  vec3 lockDye = (hairTint + 0.005) * (0.43 + 2.3*sqrt(lightness)) * (0.36+0.91*fuzz+0.46*tufts);
  diffuseColor.rgb = mix(diffuseColor.rgb, dyed, pigment * beard * 0.86);
  diffuseColor.rgb = mix(diffuseColor.rgb,lockDye,roots*0.94);
  vec3 stubble = vec3(0.57,0.363,0.256) * diffuse.rgb * (0.75 + min(0.30,lightness));
  diffuseColor.rgb = mix(diffuseColor.rgb,stubble,shaved * beard * pigment * 0.91);
`;

// Apply the same contours before skeletal skinning or to an already posed instance.
// Quantized visitor meshes store integer positions, so convert through the bind transform.
export function styleHead(
  mat: T.MeshStandardMaterial,
  female: boolean,
  hair: boolean,
  config?: AvatarConfig,
  bind?: T.Matrix4
) {
  const value = styleValues(config?.faceShape, config?.hairCut);
  const eye = config
    ? female
      ? [0, 1.741, 0.049]
      : [0, 1.674, 0.101]
    : female
      ? [0.004, 1.73, 0.076]
      : [-0.002, 1.67, 0.135];
  const tint = new T.Color(config?.hairColor ?? '#493326');
  const dye = (!female && !!mat.map) || hair;
  const wisps = hair && mat.name.includes('hair_1');
  mat.side = T.DoubleSide;
  if (hair) {
    mat.color.setScalar(1);
    mat.metalness = 0;
    mat.roughness = 0.69;
    mat.transparent = wisps;
    mat.depthWrite = !wisps;
    mat.forceSinglePass = true;
    mat.alphaTest = 0;
  }
  mat.customProgramCacheKey = () => 'profile-' + [female, hair, !!config, !!dye, wisps].join('-');
  mat.onBeforeCompile = (shader) => {
    if (config) {
      shader.uniforms.stubbleAmount = { value: config.facialHair === 'full' ? 0 : 1 };
      shader.uniforms.face = { value: new T.Vector4(...value.face) };
      shader.uniforms.style = {
        value: new T.Vector4(
          tint.r,
          tint.g,
          tint.b,
          !female && (config.hairStyle === 'beret' || config.hairStyle === 'explorerHat')
            ? 1
            : value.cut
        ),
      };
      if (hair) shader.uniforms.tuck = { value: config.hairStyle === 'beret' || config.hairStyle === 'explorerHat' ? 1 : 0 };
      shader.uniforms.bindSpace = { value: bind };
      shader.uniforms.fromBind = { value: bind!.clone().invert() };
    }
    shader.uniforms.eyeLine = { value: new T.Vector3(...eye) };
    const input = config ? 'uniform' : 'attribute';
    shader.vertexShader =
      `
      ${input} vec4 face;
      ${input} vec4 style;
      uniform vec3 eyeLine;
      varying vec3 hairTint;
      ${female ? '' : input + ' float stubbleAmount; varying float shaved;'}
      ${hair ? 'varying float hairLimit;' : ''}
      ${config ? 'uniform mat4 bindSpace, fromBind;' : ''}
      ${hair && config ? 'uniform float tuck;' : ''}
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 p = ${config ? '(bindSpace * vec4(position,1.0)).xyz' : 'position'};
      ${female ? '' : 'shaved=stubbleAmount;'}
      float cut = style.w;
      hairTint = style.xyz;
      ${hair ? crop : contour + (female ? '' : crown)}
      ${hair && config ? 'p.y -= tuck * 0.022 * smoothstep(0.038, 0.109, qHair.y);' : ''}
      transformed = ${config ? '(fromBind * vec4(p,1.0)).xyz' : 'p'};
    `
      );
    shader.fragmentShader =
      'varying vec3 hairTint;\n' +
      (dye ? 'uniform sampler2D surfaceDetail;\n' : '') +
      (hair ? 'varying float hairLimit;\n' : '') +
      (female ? '' : 'varying float shaved;\n') +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      ${dye ? dyeHair + (hair ? cardColor(wisps) : dyeScalp) : ''}
      `
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      ${
        hair
          ? 'diffuseColor.rgb = dyed; totalEmissiveRadiance += dyed * 0.10;'
          : 'totalEmissiveRadiance += diffuseColor.rgb * 0.22; diffuseColor.rgb *= 0.62;'
      }`
        );
    if (dye) shader.uniforms.surfaceDetail = { value: surfaceTile() };
    if (hair) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        hairReflection + '\n#include <opaque_fragment>'
      );
    }
  };
}

const cloth = `
  float y = clothPosition.y;
  float x = abs(clothPosition.x);
  float seam = max(fwidth(y),0.001);
  float accent = 0.0;
  if (pattern > 0.5 && pattern < 1.5) {
    float stripe = abs(fract((y-1.07)*11.0)-0.5);
    accent = (1.0-smoothstep(0.12,0.14+seam*8.0,stripe))*smoothstep(1.00,1.05,y);
  } else if (pattern > 1.5 && pattern < 2.5) {
    accent = max(smoothstep(1.35,1.36,y), 1.0-smoothstep(0.013,0.013+seam,abs(y-1.29)));
  } else if (pattern > 2.5) {
    float collarBand = smoothstep(1.425, 1.448, y) * (1.0 - smoothstep(0.085, 0.105, x));
    accent = max(collarBand, smoothstep(0.176, 0.194, x));
  }
  vec3 fabric = mix(baseDye,trim,accent*upper);
  float weave = dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));
  diffuseColor.rgb = fabric*(0.65+min(weave,0.5)*0.65);
  totalEmissiveRadiance += diffuseColor.rgb*0.14;
`;

export function dress(mat: T.MeshStandardMaterial, config: AvatarConfig, bind: T.Matrix4) {
  const combined = mat.name.includes('avaturn_look');
  const top = combined || mat.name.includes('outfit_top');
  const shoe = mat.name.includes('shoes');
  const pants = new T.Color(config.trouserColor ?? '#303c52');
  const main = new T.Color(shoe ? (config.shoeColor ?? '#e7e1d4') : config.primaryColor);
  mat.metalness = 0;
  mat.roughness = 0.79;
  mat.color.setScalar(1);
  mat.customProgramCacheKey = () => 'tailor-' + mat.name;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      bindSpace: { value: bind },
      fromBind: { value: bind.clone().invert() },
      fit: { value: config.trouserFit === 'wide' ? 1 : config.trouserFit === 'taper' ? -0.46 : 0 },
      mainDye: { value: main },
      pantsDye: { value: pants },
      trim: { value: new T.Color(config.accentColor) },
      pattern: { value: top ? styleValues(undefined, undefined, config.topStyle).top : 0 },
    });
    shader.vertexShader =
      'varying vec3 clothPosition; uniform mat4 bindSpace, fromBind; uniform float fit;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      clothPosition=(bindSpace*vec4(position,1.0)).xyz;
      ${
        combined || (!top && !shoe)
          ? `
      vec3 leg=clothPosition;
      float width=fit*(1.0-smoothstep(0.15,0.75,leg.y));
      leg.x += width*(leg.x-sign(leg.x)*${combined ? '0.092' : '0.145'})*0.34;
      leg.z += width*leg.z*0.29;
      transformed=(fromBind*vec4(leg,1.0)).xyz;`
          : ''
      }
    `
      );
    shader.fragmentShader =
      'varying vec3 clothPosition; uniform vec3 mainDye,pantsDye,trim; uniform float pattern;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 baseDye = ${combined ? 'mix(pantsDye,mainDye,smoothstep(0.974,0.983,clothPosition.y))' : top || shoe ? 'mainDye' : 'pantsDye'};
      float upper = ${combined ? 'smoothstep(0.974,0.983,clothPosition.y)' : '1.0'};
      ${cloth}
    `
      );
  };
}

export function dressAudience(mat: T.MeshStandardMaterial, combined: boolean) {
  mat.side = T.DoubleSide;
  mat.customProgramCacheKey = () => 'audience-cloth-' + combined;
  mat.onBeforeCompile = (shader) => {
    const vary = 'varying vec3 clothPosition, trim; varying float pattern;\n';
    shader.vertexShader =
      vary +
      'attribute vec4 style;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      clothPosition=position; trim=style.xyz; pattern=style.w;
    `
      );
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec3 baseDye=vColor.rgb;
      float upper=${combined ? 'smoothstep(0.91,1.01,clothPosition.y)' : '1.0'};
      ${cloth}
    `
      );
  };
}
