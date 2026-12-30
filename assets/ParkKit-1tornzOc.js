import{b as j,D as F,d as L,e as S,L as A,M as D,a5 as C,I as E,O as I}from"./three-eewiGw_6.js";import{h as O,f as R}from"./ShanghaiPark-BsRLiOLD.js";import{h as p}from"./index-DsQY3yta.js";import"./WorldArchitectures-CB17rBg7.js";function T(){const n=new Uint8Array(65536);let r=127;for(let e=0;e<n.length;e+=4)r=Math.imul(r,1664525)+1013904223>>>0,n[e]=r>>>24,n[e+1]=185+(r&63),n[e+2]=r>>8&255,n[e+3]=255;const t=new F(n,128,128);t.generateMipmaps=!0,t.wrapS=t.wrapT=L,t.magFilter=S,t.minFilter=A,t.needsUpdate=!0;const i=new D({vertexColors:!0,roughnessMap:t,roughness:.76,side:C});return i.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace("#include <roughnessmap_fragment>",`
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
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=band==2.?.59:.035;")},i}async function k(s,n,r){const t=await O(s+"-"+(n?"lite":"full")+".glb",r);if(!t.ok)throw Error(s+" "+t.status);const i=await t.arrayBuffer();r.throwIfAborted();const{scene:e}=await R.parseAsync(i,"");r.aborted&&(p(e),r.throwIfAborted());const f=T(),l=new Map;e.updateMatrixWorld(!0),e.traverse(a=>{a instanceof j&&(a.material.dispose(),a.material=f,l.set(a.name,a))});function g(a,u){const c=l.get(a);if(!c)throw Error(s+": missing "+a);const m=new E(c.geometry,f,u.length);m.name=a,m.receiveShadow=!0;const o=new I;return u.forEach(([h,b,w,M=0,d=1,y=d,x=d],v)=>{o.position.set(h,b,w),o.rotation.y=M,o.scale.set(d,y,x),o.updateMatrix(),m.setMatrixAt(v,o.matrix.multiply(c.matrixWorld))}),m}return{make:g,has:a=>l.has(a),release:()=>p(e)}}export{T as finishMaterial,k as loadKit};
