import { limestoneGLSL } from './PalaceStone';
import * as T from 'three';
import { stone, tile } from './ParisGeometry';

// Positions are expressed in palace metres, so adjacent instances share courses.
export function dressedStone(noise: T.Texture) {
  const mat = stone('#ffffff');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMineral = { value: noise };
    shader.vertexShader =
      'varying vec3 vHall;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vHall = (instanceMatrix * vec4(transformed,1.)).xyz;
        #include <project_vertex>`
      );
    shader.fragmentShader =
      limestoneGLSL +
      'varying vec3 vHall;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float h = vHall.y;
      h -= h<-.2 ? (h< -5.2 ? -10. : -5.) : (h<7.8 ? 0. : (h<18.8 ? 8. : 19.));
      float u = vHall.x+vHall.z;
      float side = abs(fract(u/7.)-.5);
      float wash = 1.-smoothstep(.06,.49,side);
      float light = .46+.51*smoothstep(.0,1.6,h)+(.09+.31*wash)*smoothstep(.7,4.,h);
      light *= 1.-.18*smoothstep(5.6,7.3,h);
      vec2 uv=vec2(u,vHall.y);

      float stone = smoothstep(.27,.50,diffuseColor.g);
      float contrast = vHall.z>124. && vHall.y>8. ? .16 : .8;
      diffuseColor.rgb*=mix(vec3(1.),limestone(uv,h,.14),stone*contrast);
      if(vHall.x>=49. && vHall.x<=89. && vHall.z>63. && vHall.z<86.){
        light *= .74+.23*smoothstep(49.,68.,vHall.x);
        if(vHall.x>50. && vHall.x<66. && vHall.z>71. && vHall.z<79.){
          float age=mineral(vHall.xz*vec2(4.,13.))*.15;
          float edge=smoothstep(.0,.94,4.-abs(vHall.z-75.));
          light=(.49+.29*edge+age)*(1.+.18*smoothstep(51.,65.,vHall.x));
          light*=1.-.28*mortar(vec2(vHall.z*.64,vHall.x*3.),vec2(.005,.016));
        }
      }
      if (vHall.y>8. && abs(vHall.z-93.)<.1 && abs(vHall.x)<7.) {
        vec2 delta = (vHall.xy-vec2(0.,10.2))*vec2(.49,.75);
        light += .82/(1.+dot(delta,delta));
      }
      if (vHall.y<0. && vHall.z>22. && vHall.z<63. && abs(vHall.x)<24.) {
        float ambient=1.-smoothstep(1.5,14.,abs(vHall.z-41.));
        light*=.62+.32*ambient+.16*wash;
      }
      if(vHall.y<0. && max(abs(vHall.x),abs(vHall.z))<29.){
        float opening=max(abs(vHall.x),abs(vHall.z));
        light*=.46+.59*(1.-smoothstep(13.5,23.,opening));
      }
      if(abs(vHall.x-139.)<10. && vHall.z>23. && vHall.z<58. && vHall.y>=0. && vHall.y<7.5){
        float bay=abs(fract((vHall.z-28.)/6.4+.5)-.5);
        light*=.66+.38*smoothstep(130.,148.,vHall.x)+.12*(1.-smoothstep(.05,.44,bay));
      }
      diffuseColor.rgb *= light;`
      );
  };
  return mat;
}

// Project the skylight aperture onto the polished floor along the reflected
// eye ray. The broad penumbra hides aliasing without a second scene pass.
export function polishedFloor(wood: boolean) {
  const mat = stone(wood ? '#ead5bc' : '#dedbd7', wood ? 0.38 : 0.33);
  mat.customProgramCacheKey = () => (wood ? 'oak-floor' : 'stone-floor');
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vFloor;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vFloor = (modelMatrix*vec4(position,1.)).xyz;'
      );
    shader.fragmentShader =
      'varying vec3 vFloor;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray = vFloor-cameraPosition;
      vec2 p = vFloor.xz;
      float rise = max(-ray.y,.5);
      vec2 mirror = p+ray.xz*(${wood ? '10.' : '7.'}/rise);
      float gloss = 0.;
      float ambient = 1.;
      if(vFloor.y>7.9 && vFloor.y<8.1 && p.y>=125. && p.x<98.) {
        vec2 uv = vec2(abs(fract((mirror.x+88.)/15.5)-.5)*15.5,abs(mirror.y-133.));
        gloss = (1.-smoothstep(4.2,7.8,uv.x))*(1.-smoothstep(2.8,5.7,uv.y));
        ambient = .63+.34*smoothstep(0.,2.,8.-abs(p.y-133.))+.13*cos((p.x+80.25)*.40537);
      } else if (abs(p.x)<13. && p.y>=85. && p.y<125.) {
        gloss = (1.-smoothstep(5.,8.,abs(mirror.x)))*(1.-smoothstep(16.,22.,abs(mirror.y-105.)));
        ambient = .56+.43*smoothstep(0.,2.,min(13.-abs(p.x),abs(p.y-93.)+.8));
      } else if(vFloor.y==0. && abs(p.x-139.)<10.) {
        gloss = 1.-smoothstep(2.9,6.7,length(mirror-vec2(139.,73.)));
        ambient = .63+.43*smoothstep(0.,3.,min(10.-abs(p.x-139.),84.5-p.y));
      } else if(vFloor.y>7.9 && p.x>66. && p.x<89. && abs(p.y-75.)<11.) {
        gloss = 1.-smoothstep(.74,1.8,length((mirror-vec2(74.,75.))/vec2(3.74,2.27)));
        vec2 delta=p-vec2(76.,75.);
        vec2 hull=abs(mat2(.896,-.444,.444,.896)*delta)-vec2(2.16,1.18);
        float shade=1.-smoothstep(.0,1.28,length(max(hull,vec2(0.))));
        float wall=1.-smoothstep(.0,1.2,max(abs(p.x-82.),abs(p.y-75.)-4.86));
        ambient=1.-.41*shade-.26*wall;
      }
      if(vFloor.y< -4. && abs(p.x)<20. && p.y>20. && p.y<64.){
        float mouth=1.-smoothstep(2.,8.,abs(mirror.x));
        gloss=mouth*(1.-smoothstep(1.,7.,abs(mirror.y-42.)));
        ambient*=.58+.26*smoothstep(.3,4.,abs(p.y-42.));
      }
      if(vFloor.y< -9.9 && max(abs(p.x),abs(p.y))<29.){
        float sky=1.-smoothstep(10.,20.,max(abs(p.x),abs(p.y)));
        float well=length(p-vec2(-8.75,7.65));
        ambient=(.52+.56*sky)*(.54+.46*smoothstep(1.,2.7,well));
        gloss=.62*(1.-smoothstep(9.,17.,max(abs(mirror.x),abs(mirror.y))));
      }
      if(abs(vFloor.y+5.)<.01 && p.y< -88. && p.x<12.){
        float d=abs(p.y+106.5);
        ambient=.45+.68*smoothstep(0.,10.,18.5-d);
        gloss=.61*(1.-smoothstep(6.,13.,abs(mirror.y+106.5)));
      }
      if(abs(vFloor.y)<.01 && p.y>64. && p.y<85. && p.x<0.){
        float bay=abs(fract((mirror.x+40.)/8.7+.5)-.5)*8.7;
        ambient=.56+.44*smoothstep(0.,4.,10.5-abs(p.y-74.5));
        gloss=(1.-smoothstep(.9,2.1,bay))*smoothstep(6.,11.,abs(mirror.y-74.5));
      }
      // Cast window reflections into the floor, without a second scene render.
      if(abs(vFloor.y-8.)<.01 && abs(p.x-107.)<5.76 && p.y>=78. && p.y<=139.34){
        float t=(112.45-p.x)/max(ray.x,.01);
        float pane=abs(fract((p.y+ray.z*t-78.)*(7./61.34)-.25)-.5)*8.76;
        float blur=.27+.04*t;
        gloss=(1.-smoothstep(1.27,1.9+blur,pane))*(1.-smoothstep(2.,3.25+blur,abs(t*rise-5.3)))*step(.01,ray.x);
        float table=length(max(abs(p-107.)-vec2(1.7,.75),vec2(0.)));
        ambient=(.39+.65*smoothstep(0.,2.4,5.46-abs(p.x-107.)))*(.33+.67*smoothstep(.0,1.1,table));
        // Inlaid oak border and diagonal parquet panels. Filter seams
        // analytically to keep fine lines stable during a walk.
        vec2 board=abs(fract((p-107.)/2.08+.5)-.5)*2.08;
        float d=max(board.x,board.y);
        float aa=max(.001,fwidth(d));
        float edge=1.-smoothstep(.007,.019+aa,abs(d-.955));
        float joint=1.-smoothstep(.0,.011+aa,1.04-d);
        float trim=smoothstep(.93,.94+aa,d);
        float pool=1.-smoothstep(.85,3.7,abs(fract((p.y-78.)*7./61.34-.25)-.5)*8.76);
        ambient*=1.+.27*pool*smoothstep(104.,111.,p.x);
        outgoingLight*=vec3(.42,.30,.23)*(1.+.088*trim-.38*(edge+joint)*(.02/(.02+aa)));
      }
      if(abs(vFloor.y)<.01 && p.y>23. && p.y<85. && abs(p.x-139.)<10.){
        float dx=abs(p.x-139.);
        if(p.y<58.){
          vec2 uv=vec2(p.x+p.y,p.x-p.y)*1.32;
          float red=mix(mod(floor(uv.x)+floor(uv.y),2.),.5,smoothstep(.24,.92,length(fwidth(uv))));
          vec3 tile=mix(vec3(.83,.88,.97),vec3(.42,.135,.099),red);
          float rim=min(9.4-dx,p.y-23.);
          if(rim<3.48) {
            float border=min(abs(rim-3.29),abs(rim-.26));
            float band=abs(fract((dx+1.)/2.)-.5);
            tile=border<.09||band>.46?vec3(.27,.08,.065):vec3(.75,.76,.8);
            if(abs(rim-1.76)+band*2.2<.95)tile=vec3(.22,.2,.19);
          }
          outgoingLight*=tile;
          float radius=length(vec2(min(abs(dx-2.15),abs(dx-5.25)),p.y-25.7));
          ambient*= (.28+.72*smoothstep(.53,1.17,radius))*(.35+.65*smoothstep(.2,4.1,rim));
          gloss=(1.-smoothstep(.6,2.,abs(fract((mirror.y-28.)/6.4+.5)-.5)*6.4))*smoothstep(3.,9.,abs(mirror.x-139.));
        } else {
          vec2 delta=abs(p-vec2(139.,73.));
          float slab=max(delta.x,delta.y);
          outgoingLight*=mix(vec3(.32,.162,.15),vec3(.81,.79,.79),smoothstep(4.2,4.38,slab));
          ambient*=.25+.75*smoothstep(.6,1.5,slab);
          gloss*=.48;
        }
      }
      if(abs(vFloor.y)<.01 && p.y>85. && p.y<106. && abs(p.x-110.)<9.){
        float x=abs(p.x-110.);
        vec2 grid=abs(fract((p-vec2(110.,94.))/2.4)-.5)*2.4;
        vec3 tile=min(grid.x,grid.y)<.14?vec3(.25,.08,.065):vec3(.47,.42,.36);
        if(length(grid)<.48)tile=vec3(.18,.22,.19);
        float foot=max(abs(x-6.),abs(p.y-94.));
        ambient=.24+.75*smoothstep(.01,1.,min(min(foot-.59,102.81-p.y),8.55-x));
        gloss=smoothstep(4.,12.,abs(mirror.x-110.))*(.52+.38*cos((mirror.y-87.9)*1.275));
        outgoingLight*=tile;
      }
      float grazing = 1.-rise/max(length(ray),rise);
      outgoingLight = outgoingLight*ambient + vec3(.77,.85,.98)*gloss*(.026+.126*grazing*grazing);
      #include <opaque_fragment>`
      );
  };
  return mat;
}
export function loadFloor(mat: T.MeshStandardMaterial, wood: boolean) {
  if (mat.map) return;
  mat.map = tile(wood ? 'parquet_diff' : 'marble_diff', wood ? 0.22 : 0.24);
  mat.map.anisotropy = 4;
  mat.needsUpdate = true;
}
