import{b as j,D as F,d as L,e as S,L as A,M as D,a5 as C,I as E,O as I}from"./three-BEAQYhOV.js";import{f as O,a as R}from"./ShanghaiPark-4pYXyMzN.js";import{h as p}from"./index-mwIW1Ez7.js";function T(){const n=new Uint8Array(65536);let a=127;for(let e=0;e<n.length;e+=4)a=Math.imul(a,1664525)+1013904223>>>0,n[e]=a>>>24,n[e+1]=185+(a&63),n[e+2]=a>>8&255,n[e+3]=255;const t=new F(n,128,128);t.generateMipmaps=!0,t.wrapS=t.wrapT=L,t.magFilter=S,t.minFilter=A,t.needsUpdate=!0;const i=new D({vertexColors:!0,roughnessMap:t,roughness:.76,side:C});return i.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace("#include <roughnessmap_fragment>",`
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
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;")},i}async function _(s,n,a){const t=await O(s+"-"+(n?"lite":"full")+".glb",a);if(!t.ok)throw Error(s+" "+t.status);const i=await t.arrayBuffer();a.throwIfAborted();const{scene:e}=await R.parseAsync(i,"");a.aborted&&(p(e),a.throwIfAborted());const d=T(),f=new Map;e.updateMatrixWorld(!0),e.traverse(r=>{r instanceof j&&(r.material.dispose(),r.material=d,f.set(r.name,r))});function g(r,u){const m=f.get(r);if(!m)throw Error(s+": missing "+r);const l=new E(m.geometry,d,u.length);l.name=r,l.receiveShadow=!0;const o=new I;return u.forEach(([h,b,w,M=0,c=1,y=c,x=c],v)=>{o.position.set(h,b,w),o.rotation.y=M,o.scale.set(c,y,x),o.updateMatrix(),l.setMatrixAt(v,o.matrix.multiply(m.matrixWorld))}),l}return{make:g,release:()=>p(e)}}export{_ as l};
