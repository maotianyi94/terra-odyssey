import{a9 as C,D as F,a3 as L,c as D,d as S,av as z,ae as A,a8 as _,aJ as j,a0 as U,a2 as W}from"./three-DsprieJM.js";import{l as E,f as R}from"./ShanghaiPark-Da8cPRxm.js";import{h as w}from"./index-C56ViTj9.js";import"./WorldArchitectures-BnXRA60R.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-CMTsEIJP.js";import"./parkGrounds-BFtshqGU.js";import"./react-vendor-BmrtlWLx.js";function T(a=!1,g=!1,s=!1,m=!1){const i=new Uint8Array(65536);let o=127;for(let e=0;e<i.length;e+=4)o=Math.imul(o,1664525)+1013904223>>>0,i[e]=o>>>24,i[e+1]=166+((m?o>>>16:o)&79),i[e+2]=o>>8&255,i[e+3]=255;const r=new F(i,128,128);r.generateMipmaps=!0,r.wrapS=r.wrapT=L,r.magFilter=D,r.minFilter=S,r.needsUpdate=!0;const n=new z({vertexColors:!0,roughnessMap:r,roughness:.76,side:A}),b=n.userData.windowLight={value:0};return n.customProgramCacheKey=()=>["park-finish",a,g,s,m].join("-"),n.onBeforeCompile=e=>{e.uniforms.windowLight=b,e.fragmentShader=`uniform float windowLight;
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
      ${a?`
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
        ${a?`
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
      `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;"),g&&(e.fragmentShader=e.fragmentShader.replace("#include <opaque_fragment>",`
      if(band!=6.)outgoingLight*=vec3(.57,.64,.83);
      // The painted night panorama and backlit miniature share a baked light
      // pass. Daylight specular would otherwise wash out the dark riverbanks.
      ${s?"else outgoingLight = diffuseColor.rgb * 1.53;":""}
      #include <opaque_fragment>
    `))},n}async function P(a,g,s,m="auto"){const u=await E(a+"-"+(g?"lite":"full")+".glb",s,m);if(!u.ok)throw Error(a+" "+u.status);const i=await u.arrayBuffer();s.throwIfAborted();const{scene:o}=await R.parseAsync(i,"");s.aborted&&(w(o),s.throwIfAborted());const r=T(a.startsWith("venue-")||a.startsWith("approach-"),/^venue-(laser|honey|peter)$/.test(a),a==="venue-peter",a==="venue-spring"),n=new Map;o.updateMatrixWorld(!0),o.traverse(e=>{if(!(e instanceof C))return;const l=e.geometry.getAttribute("uv");if(l!=null&&l.normalized&&l.array instanceof Uint16Array&&(r.roughnessMap.repeat.set(32,160),r.roughnessMap.offset.set(-16,0)),e.material.dispose(),e.material=r,a==="venue-tron"&&e.name==="Craft_tron"){const f=e.geometry.getAttribute("position"),t=new U,d=e.matrixWorld.clone().invert();for(let c=0;c<f.count;c++){if(t.fromBufferAttribute(f,c).applyMatrix4(e.matrixWorld),Math.abs(t.x)>.3||t.z<21||t.z>25.3||t.y>=10)continue;const p=1-W.smoothstep(t.y,4.5,10);t.x+=1.52*p,t.z-=.45*p,t.applyMatrix4(d),f.setXYZ(c,t.x,t.y,t.z)}}n.set(e.name,e)});function b(e,l){const f=n.get(e);if(!f)throw Error(a+": missing "+e);const t=new _(f.geometry,r,l.length);t.name=e,t.receiveShadow=!0;const d=new j;return l.forEach(([c,p,v,y=0,h=1,x=h,M=h],k)=>{d.position.set(c,p,v),d.rotation.y=y,d.scale.set(h,x,M),d.updateMatrix(),t.setMatrixAt(k,d.matrix.multiply(f.matrixWorld))}),t}return{make:b,light:r.userData.windowLight,has:e=>n.has(e),release:()=>w(o)}}export{T as finishMaterial,P as loadKit};
