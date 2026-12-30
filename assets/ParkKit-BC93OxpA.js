import{b as A,D as p,d as h,e as v,L as y,M as w,a5 as x,I as _,O as L}from"./three-CZN592pF.js";import{i as E,f as R}from"./ShanghaiPark-DRP4Z9sp.js";import{h as b}from"./index-CNHiQ__O.js";import"./WorldArchitectures-BAk6E6-A.js";function z(){const i=new Uint8Array(65536);let a=127;for(let e=0;e<i.length;e+=4)a=Math.imul(a,1664525)+1013904223>>>0,i[e]=a>>>24,i[e+1]=185+(a&63),i[e+2]=a>>8&255,i[e+3]=255;const r=new p(i,128,128);r.generateMipmaps=!0,r.wrapS=r.wrapT=h,r.magFilter=v,r.minFilter=y,r.needsUpdate=!0;const s=new w({vertexColors:!0,roughnessMap:r,roughness:.76,side:x});return s.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace("#include <roughnessmap_fragment>",`
      vec2 st = vRoughnessMapUv;
      float band=floor(st.y/16.);
      vec3 grain=texture2D(roughnessMap,st*.78).rgb;
      float roughnessFactor=grain.g*(band==2.? .31 : band==3.? .22 : band==4.? .62 : .91);
      vec2 masonry=st*vec2(1.45,3.8);
      masonry.x+=mod(floor(masonry.y),2.)*.5;
      vec2 joint=abs(fract(masonry)-.5);
      float grout=1.-smoothstep(.463,.499,max(joint.x,joint.y));
      float wood=.87+.095*sin(112.*st.y+sin(st.x*3.)+grain.r*2.);
      diffuseColor.rgb*=(.965+.07*grain.r)*(band==4.?wood:band==5.?.74+.26*grout:1.);
      if(band==6.)totalEmissiveRadiance+=diffuseColor.rgb*1.65;
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;")},s}function T(o){const i=o,a=128,r=new Uint8Array(a*a*4);let s=127;for(let t=0;t<r.length;t+=4)s=Math.imul(s,1664525)+1013904223>>>0,r[t]=s>>>24,r[t+1]=166+((i?s>>>16:s)&79),r[t+2]=s>>8&255,r[t+3]=255;const e=new p(r,a,a);e.generateMipmaps=!0,e.wrapS=e.wrapT=h,e.magFilter=v,e.minFilter=y,e.needsUpdate=!0;const f=new w({vertexColors:!0,roughnessMap:e,roughness:.76,side:x});return f.customProgramCacheKey=()=>o?"park-finish-venue-v3":"park-finish",f.onBeforeCompile=t=>{t.fragmentShader=t.fragmentShader.replace("#include <roughnessmap_fragment>",`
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
      ${o?`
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
      if(band==3.)diffuseColor.rgb*=.6+.4*smoothstep(.24,.73,fract(st.y/16.))+.12*smudge;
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
        ${o?`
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
      `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;")},f}async function W(o,i,a){const r=await E(o+"-"+(i?"lite":"full")+".glb",a);if(!r.ok)throw Error(o+" "+r.status);const s=await r.arrayBuffer();a.throwIfAborted();const{scene:e}=await R.parseAsync(s,"");a.aborted&&(b(e),a.throwIfAborted());const f=o==="venue-spring"||o==="coach-spring",t=f?T(o==="venue-spring"):z(),g=new Map;e.updateMatrixWorld(!0),e.traverse(n=>{if(!(n instanceof A))return;const l=n.geometry.getAttribute("uv");f&&(l!=null&&l.normalized)&&l.array instanceof Uint16Array&&(t.roughnessMap.repeat.set(32,160),t.roughnessMap.offset.set(-16,0)),n.material.dispose(),n.material=t,g.set(n.name,n)});function M(n,l){const m=g.get(n);if(!m)throw Error(o+": missing "+n);const c=new _(m.geometry,t,l.length);c.name=n,c.receiveShadow=!0;const d=new L;return l.forEach(([C,k,F,j=0,u=1,D=u,S=u],U)=>{d.position.set(C,k,F),d.rotation.y=j,d.scale.set(u,D,S),d.updateMatrix(),c.setMatrixAt(U,d.matrix.multiply(m.matrixWorld))}),c}return{make:M,has:n=>g.has(n),release:()=>b(e)}}export{z as finishMaterial,W as loadKit};
