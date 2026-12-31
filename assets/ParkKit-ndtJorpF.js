import{b as k,D as C,d as F,e as L,L as D,M as S,a5 as z,I as A,O as _,V as j,aa as U}from"./three-CtQSuhJI.js";import{l as E,f as W}from"./ShanghaiPark-EmQ4pugI.js";import{h}from"./index-Cv9_W1nn.js";import"./WorldArchitectures-BTjxmVRH.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-BB7xBFq5.js";import"./parkGrounds-TGCSqPqm.js";function R(r=!1,m=!1,s=!1,d=!1){const n=new Uint8Array(65536);let o=127;for(let e=0;e<n.length;e+=4)o=Math.imul(o,1664525)+1013904223>>>0,n[e]=o>>>24,n[e+1]=166+((d?o>>>16:o)&79),n[e+2]=o>>8&255,n[e+3]=255;const i=new C(n,128,128);i.generateMipmaps=!0,i.wrapS=i.wrapT=F,i.magFilter=L,i.minFilter=D,i.needsUpdate=!0;const g=new S({vertexColors:!0,roughnessMap:i,roughness:.76,side:z}),t=g.userData.windowLight={value:0};return g.customProgramCacheKey=()=>["park-finish",r,m,s,d].join("-"),g.onBeforeCompile=e=>{e.uniforms.windowLight=t,e.fragmentShader=`uniform float windowLight;
`+e.fragmentShader,e.fragmentShader=e.fragmentShader.replace("#include <roughnessmap_fragment>",`
      vec2 st = vRoughnessMapUv;
      float band=floor(st.y/16.);
      vec3 grain=texture2D(roughnessMap,st*.78).rgb;
      vec3 fleck=texture2D(roughnessMap,st*.113).rgb;
      float roughnessFactor=grain.g*(band==2.? .46 : band==3.? .44 : band==4.? .68 : band==7.? .45 : .94);
      roughnessFactor+=.057*(fleck.b-.5);
      vec2 masonry=st*vec2(1.45,3.8);
      masonry.x+=mod(floor(masonry.y),2.)*.5;
      vec2 joint=abs(fract(masonry)-.5);
      float grout=1.-smoothstep(.463,.499,max(joint.x,joint.y));
      float wave=st.y+.019*sin(st.x*3.)+.013*fleck.b;
      float wood=.82+.092*sin(112.*wave+grain.r*2.)+.12*(fleck.r-.5);
      if(band==5.)diffuseColor.rgb*=.8+.21*fleck.r+.085*grain.b;
      if(band==7.)diffuseColor.rgb*=.95+.07*fleck.b-.085*smoothstep(.942,1.,sin(27.*wave+3.*fleck.r));
      if(band==8.)diffuseColor.rgb*=.81+.33*fleck.b;
      if(band==2.||band==3.)diffuseColor.rgb*=.93+.098*fleck.g;
      diffuseColor.rgb*=(.965+.07*grain.r)*(band==4.?wood:band==5.?.74+.26*grout:1.);
      ${r?`
      // Filter subpixel mortar and wood pores. Use existing mipmapped grain for streaks.
      vec2 footprint=fwidth(st);
      float detail=1.-smoothstep(.015,.091,max(footprint.x,footprint.y));
      // Fade the unfiltered base pattern to its average at grazing angles.
      if(band==5.)diffuseColor.rgb*=mix(.956/(.74+.26*grout),1.,detail);
      if(band==4.)diffuseColor.rgb*=mix(.82/wood,1.,detail);
      float smudge=texture2D(roughnessMap,st*vec2(.09,.023)).r-.5;
      if(band==0.){
        float layer=st.y+.076*sin(st.x*3.1)+.064*fleck.r+.017*grain.r;
        float strata=.68+.15*fleck.b+.13*grain.b+.12*sin(9.*layer);
        diffuseColor.rgb*=strata*(1.-detail*.34*smoothstep(.83,1.,sin(24.*layer)));
        roughnessFactor=clamp(.61+.28*fleck.r,.45,.93);
      }
      if(band==4.){
        diffuseColor.rgb*=.96+.21*smudge+.075*detail*sin(wave*240.+fleck.r);
        roughnessFactor+=.14*smudge-.095*detail;
      }
      if(band==5.){
        float block=textureLod(roughnessMap,(floor(masonry)+.5)/128.,0.).r;
        diffuseColor.rgb*=mix(1.,.87+.22*block+.13*smudge,detail);
      }
      if(band==3.){
        diffuseColor.rgb*=.6+.4*smoothstep(.24,.73,fract(st.y/16.))+.12*smudge;
        float pools=.62+.32*cos(st.x*2.38+sin(st.y*.9))+.06*fleck.r;
        totalEmissiveRadiance+=windowLight*pools*vec3(.86,.4,.119);
      }
      if(band==1.)diffuseColor.rgb*=.955+.19*smudge+.13*(fleck.r-.5);
      if(band==9.){
        float seam=1.-smoothstep(.006,.023,abs(fract(st.x*.54)-.5));
        diffuseColor.rgb*=1.-.21*detail*seam;
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.045,.11,.17);
      }
      `:""}
      if(band==6.)totalEmissiveRadiance+=diffuseColor.rgb*.85;
    `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        float micro = band==4. || band==5. ? .062 : band==6. ? 0. : .017;
        normal=normalize(normal+micro*(vec3(grain.rb,fleck.b)-.5));
        ${r?`
        // Filter the joint relief in screen space, reusing the metric UV grain.
        float height=band==0.?fleck.r+.28*grain.r:band==5.?grout+.18*grain.b:band==4.?.63*wood:.064*grain.r;
        vec2 slope=vec2(dFdx(height),dFdy(height));
        normal=normalize(normal-vec3(slope*.32*detail,0.));
        if(band==3.){
          vec3 eye=normalize(vViewPosition);
          vec3 dir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
          float edge=1.-clamp(dot(eye,normal),0.,1.);
          vec3 reflection=mix(vec3(.053,.038,.027),vec3(.26,.37,.48),smoothstep(-.13,.31,dir.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,reflection,.12+.43*edge*edge);
        }
        `:""}
      `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;"),m&&(e.fragmentShader=e.fragmentShader.replace("#include <opaque_fragment>",`
      if(band!=6.)outgoingLight*=vec3(.57,.64,.83);
      // The painted night panorama and backlit miniature share a baked light
      // pass. Daylight specular would otherwise wash out the dark riverbanks.
      ${s?"else outgoingLight = diffuseColor.rgb * 1.53;":""}
      #include <opaque_fragment>
    `))},g}async function K(r,m,s){const d=await E(r+"-"+(m?"lite":"full")+".glb",s);if(!d.ok)throw Error(r+" "+d.status);const b=await d.arrayBuffer();s.throwIfAborted();const{scene:n}=await W.parseAsync(b,"");s.aborted&&(h(n),s.throwIfAborted());const o=R(r.startsWith("venue-"),/^venue-(laser|honey|peter)$/.test(r),r==="venue-peter",r==="venue-spring"),i=new Map;n.updateMatrixWorld(!0),n.traverse(t=>{if(!(t instanceof k))return;const e=t.geometry.getAttribute("uv");if(e!=null&&e.normalized&&e.array instanceof Uint16Array&&(o.roughnessMap.repeat.set(32,160),o.roughnessMap.offset.set(-16,0)),t.material.dispose(),t.material=o,r==="venue-tron"&&t.name==="Craft_tron"){const l=t.geometry.getAttribute("position"),a=new j,f=t.matrixWorld.clone().invert();for(let c=0;c<l.count;c++){if(a.fromBufferAttribute(l,c).applyMatrix4(t.matrixWorld),Math.abs(a.x)>.3||a.z<21||a.z>25.3||a.y>=10)continue;const u=1-U.smoothstep(a.y,4.5,10);a.x+=1.52*u,a.z-=.45*u,a.applyMatrix4(f),l.setXYZ(c,a.x,a.y,a.z)}}i.set(t.name,t)});function g(t,e){const l=i.get(t);if(!l)throw Error(r+": missing "+t);const a=new A(l.geometry,o,e.length);a.name=t,a.receiveShadow=!0;const f=new _;return e.forEach(([c,u,w,v=0,p=1,y=p,x=p],M)=>{f.position.set(c,u,w),f.rotation.y=v,f.scale.set(p,y,x),f.updateMatrix(),a.setMatrixAt(M,f.matrix.multiply(l.matrixWorld))}),a}return{make:g,light:o.userData.windowLight,has:t=>i.has(t),release:()=>h(n)}}export{R as finishMaterial,K as loadKit};
