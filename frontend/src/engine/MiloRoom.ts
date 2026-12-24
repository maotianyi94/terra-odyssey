import * as T from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MiloFile } from './MiloLoad';
import { disposeObjectTree } from './disposeUtils';

// Cycles diffuse irradiance is stored in COLOR_0, independent of the stone UVs.
// Use the scene's specular pass, without adding any lights or reflection cameras.
function finish(mesh: T.Mesh, maps: Set<T.Texture>, full: boolean) {
  const m = mesh.material as T.MeshStandardMaterial;
  if (
    !m.isMeshStandardMaterial ||
    !m.map ||
    !m.roughnessMap ||
    !m.normalMap ||
    !mesh.geometry.attributes.color
  )
    throw Error('Incomplete 345 surface');
  for (const tex of [m.map, m.normalMap, m.roughnessMap]) maps.add(tex);
  // The floor is the only surface viewed at grazing angles in normal play.
  m.map.anisotropy = full ? 4 : m.name === 'Dallage' ? 2 : 1;
  const vault = m.name === 'Calcaire';
  const floor = m.name === 'Dallage';
  m.color.setScalar(floor ? 0.94 : m.name === 'Breche' ? 1.2 : 1.08);
  m.envMapIntensity = floor ? 0.38 : 0.56;
  mesh.receiveShadow = false;

  const micro = full && ['Dallage','Rouge','Breche'].includes(m.name);
  m.customProgramCacheKey = () => 'milo-' + m.name + (micro ? '-detail' : '');
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vHall;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      vHall=(modelMatrix*vec4(transformed,1.)).xyz-vec3(139.,0.,73.);
      #include <project_vertex>
    `,
      );
    // Reuse the existing normal and roughness maps at two physical scales.
    // Fade high frequencies as they approach a pixel. Lite stays single sample.
    if (micro) {
      s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        float closeWeight = 1.-smoothstep(2.,6.,length(vViewPosition));
        vec2 fineUV = vMapUv * ${floor?'13.':'19.'};
        float pits = texture2D(roughnessMap,fineUV).g-.68;
        float tooth = (texture2D(normalMap,fineUV).g-.5);
        roughnessFactor = clamp(roughnessFactor+closeWeight*(pits*.27+tooth*.17),.18,.9);
        diffuseColor.rgb *= 1.+closeWeight*(pits*.09+tooth*.12);
      `);
    }
    const lighting = floor
      ? `
      // Approximate the soft window return in the polished paving.
      vec3 up = inverseTransformDirection(normal,viewMatrix);
      vec3 r = reflect(normalize(vHall+vec3(139.,0.,73.)-cameraPosition),normalize(mix(vec3(0.,1.,0.),up,.26)));
      float reach=(9.4-sign(r.x)*vHall.x)/max(abs(r.x),.001);
      vec3 hit=vHall+reach*r;
      float lit=smoothstep(.6,1.7,hit.y)*(1.-smoothstep(3.6,5.4,hit.y));
      float panel=1.-smoothstep(.22,.48,abs(fract(hit.z/4.7)-.5));
      float base=length(max(abs(vHall.xz)-.62,vec2(0.)));
      vec2 tile = abs(fract(vHall.xz/.962+.5)-.5);
      vec2 width = fwidth(vHall.xz/.962);
      vec2 lip = 1.-smoothstep(vec2(.001),.004+width,tile);
      float worn = smoothstep(.7,1.9,base)*(1.-smoothstep(2.4,3.3,base));
      outgoingLight *= (.68+.32*smoothstep(0.,.29,base))*(1.-.13*max(lip.x,lip.y));
      outgoingLight+=vec3(.074,.094,.13)*lit*panel*smoothstep(.0,.55,base)*(1.-roughnessFactor)*(1.+.25*worn);
    `
      : vault
        ? `
      float cove=smoothstep(3.35,4.3,abs(vHall.x))*exp(-2.8*max(vHall.y-4.3,0.));
      vec2 st=vec2(atan(vHall.y-4.3,vHall.x)*4.,vHall.z);
      st.y+=.65*mod(floor(st.x*1.75),2.);
      vec2 joints=abs(fract(st*vec2(1.75,.76))-.5);
      float grout=1.-smoothstep(.002,.006+fwidth(st.x),min(joints.x,joints.y));
      outgoingLight+=diffuseColor.rgb*vec3(.41,.395,.35);
      outgoingLight*=1.-.06*grout;
      outgoingLight*=mix(vec3(.89,.84,.80),vec3(1.),smoothstep(3.8,7.4,vHall.y));
      outgoingLight+=vec3(1.62,.70,.13)*cove;
    `
        : m.name === 'Frise'
          ? `
      outgoingLight+=diffuseColor.rgb*.46;
    `
          : m.name === 'Breche'
            ? `
      float rim=max(max(abs(vHall.x),abs(vHall.z)),vHall.y-.26);
      float bevel=smoothstep(.614,.62,rim)*(1.-abs(dot(normal,geometryViewDir)));
      outgoingLight+=vec3(.07,.074,.085)*bevel;
      float occlusion = 1. - smoothstep(.02,.35,length(max(abs(vHall.xz)-vec2(.26,.19),vec2(0.))));
      outgoingLight *= (1.-.36*occlusion*smoothstep(.855,.878,vHall.y))*(.52+.48*smoothstep(0.,.24,vHall.y));
    `
            : `
      float reveal = smoothstep(0.,.88,vHall.y)*(1.-.42*smoothstep(3.75,4.28,vHall.y)*(1.-smoothstep(4.28,4.8,vHall.y)));
      outgoingLight+=diffuseColor.rgb*vec3(.38,.41,.5);
      outgoingLight*=.57+.43*reveal;
      float seam=abs(fract(vHall.y/1.075+.5)-.5);
      float joint=abs(fract(vHall.x/1.74)-.5);
      float panelEdge=(1.-smoothstep(.0,.002+fwidth(vHall.x),joint))*step(11.6,vHall.z)*(1.-step(4.3,vHall.y));
      outgoingLight*=(.82+.18*smoothstep(.0,.002+fwidth(vHall.y),seam))*(1.-.18*panelEdge);
      float corner=abs(abs(vHall.x)-4.35);
      outgoingLight*=.85+.15*smoothstep(.0,.44,corner);
    `;
    s.fragmentShader =
      'varying vec3 vHall;\n' +
      s.fragmentShader.replace('#include <opaque_fragment>', lighting + '\n#include <opaque_fragment>');
  };
}

export async function prepare(result: NonNullable<MiloFile>) {
  const { data, tier } = result;
  const scene = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '')).scene;
  const maps = new Set<T.Texture>();
  try {
    scene.traverse((node) => {
      if (node instanceof T.Mesh) finish(node, maps, tier === 'full');
    });
    if (!maps.size) throw Error('Empty 345 mesh');
    for (const t of maps) t.addEventListener('dispose', () => t.image?.close?.());
    scene.position.set(139, 0, 73);
    scene.name = 'Milo atelier';
    // The shell may finish decoding before room construction, or after
    // the user has left. Only the accepted scene transfers to the room.
    let consumed = false;
    return (parent?: T.Group, proxy?: T.Group) => {
      if (consumed) return false;
      consumed = true;
      if (!parent?.visible || !proxy || proxy.parent !== parent) {
        disposeObjectTree(scene);
        return false;
      }
      parent.add(scene);
      parent.remove(proxy);
      disposeObjectTree(proxy);
      return true;
    };
  } catch (error) {
    disposeObjectTree(scene);
    throw error;
  }
}
