import{b as M,D as C,d as F,e as L,L as D,M as S,a5 as j,I as _,O as A}from"./three-DxqclwE4.js";import{k as E,e as U}from"./ShanghaiPark-CO6-fdyB.js";import{h as b}from"./index-BO1JKF3t.js";import"./WorldArchitectures-GZaWmX1U.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-BfjZkDaz.js";import"./parkGrounds-TGCSqPqm.js";function z(t=!1,d=!1,n=!1,s=!1){const o=new Uint8Array(65536);let r=127;for(let e=0;e<o.length;e+=4)r=Math.imul(r,1664525)+1013904223>>>0,o[e]=r>>>24,o[e+1]=166+((s?r>>>16:r)&79),o[e+2]=r>>8&255,o[e+3]=255;const i=new C(o,128,128);i.generateMipmaps=!0,i.wrapS=i.wrapT=F,i.magFilter=L,i.minFilter=D,i.needsUpdate=!0;const l=new S({vertexColors:!0,roughnessMap:i,roughness:.76,side:j}),a=l.userData.windowLight={value:0};return l.customProgramCacheKey=()=>["park-finish",t,d,n,s].join("-"),l.onBeforeCompile=e=>{e.uniforms.windowLight=a,e.fragmentShader=`uniform float windowLight;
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
      ${t?`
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
        ${t?`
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
      `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;"),d&&(e.fragmentShader=e.fragmentShader.replace("#include <opaque_fragment>",`
      if(band!=6.)outgoingLight*=vec3(.57,.64,.83);
      // The painted night panorama and backlit miniature share a baked light
      // pass. Daylight specular would otherwise wash out the dark riverbanks.
      ${n?"else outgoingLight = diffuseColor.rgb * 1.53;":""}
      #include <opaque_fragment>
    `))},l}async function B(t,d,n){const s=await E(t+"-"+(d?"lite":"full")+".glb",n);if(!s.ok)throw Error(t+" "+s.status);const u=await s.arrayBuffer();n.throwIfAborted();const{scene:o}=await U.parseAsync(u,"");n.aborted&&(b(o),n.throwIfAborted());const r=z(t.startsWith("venue-"),/^venue-(laser|honey|peter)$/.test(t),t==="venue-peter",t==="venue-spring"),i=new Map;o.updateMatrixWorld(!0),o.traverse(a=>{if(!(a instanceof M))return;const e=a.geometry.getAttribute("uv");e!=null&&e.normalized&&e.array instanceof Uint16Array&&(r.roughnessMap.repeat.set(32,160),r.roughnessMap.offset.set(-16,0)),a.material.dispose(),a.material=r,i.set(a.name,a)});function l(a,e){const m=i.get(a);if(!m)throw Error(t+": missing "+a);const g=new _(m.geometry,r,e.length);g.name=a,g.receiveShadow=!0;const f=new A;return e.forEach(([p,h,w,v=0,c=1,y=c,x=c],k)=>{f.position.set(p,h,w),f.rotation.y=v,f.scale.set(c,y,x),f.updateMatrix(),g.setMatrixAt(k,f.matrix.multiply(m.matrixWorld))}),g}return{make:l,light:r.userData.windowLight,has:a=>i.has(a),release:()=>b(o)}}export{z as finishMaterial,B as loadKit};
