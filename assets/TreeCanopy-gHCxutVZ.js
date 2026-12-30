import{l as z}from"./ShanghaiPark-Yi3-sE27.js";import{M as A,a5 as _,b9 as B,ba as k,ao as T,c as D,I as R,ap as I,J as X,V as j,C as q,i as G}from"./three-CZN592pF.js";import"./index-CZ3iCW_r.js";import"./WorldArchitectures-BeQBFUiQ.js";import"./courtPlan-C_Pw0_-G.js";import"./parkGrounds-HL2pUP7Z.js";function V(){const M=document.createElement("canvas");M.width=1024,M.height=1280;const e=M.getContext("2d");e.scale(2,2);let b=437;const f=()=>(b=b*16807%2147483647)/2147483647;for(let u=0;u<5;u++)for(let o=0;o<4;o++){e.save(),e.translate(o*128+64,128*(4-u)),e.beginPath(),e.rect(-60,4,120,120),e.clip();const c=u===2,S=c?7+o:10+o;for(let a=0;a<S;a++){const h=a%2?-1:1,v=(a+.4)/S,p=c?(v-.5)*26:0,x=c?(v-.5)*89+f()*18-9:h*(17+f()*34)*Math.sqrt(v),C=c?12+62*Math.abs(v-.5)+f()*21:9+v*73+f()*13,g=c?119:87+v*25;e.strokeStyle="#51493c",e.lineWidth=c?.72:1.2,e.beginPath(),e.moveTo(p,g);const t=(f()-.5)*(c?26:16);e.quadraticCurveTo((p+x)/2+t,(g+C)/2,x,C),e.stroke();for(let d=0;d<(c?12:9);d++){const n=.12+d*(c?.078:.105);e.save(),e.translate(p+(x-p)*n+2*t*n*(1-n),g+(C-g)*n),e.rotate(Math.atan2(x-p+2*t*(1-2*n),g-C)+(d%2?1:-1)*(.31+f()*(c?.34:1.14)));const r=(c?17:13)*(.58+f()*.78),i=r*[.32,.4,.148,.53,.57][u],m=Math.floor(92+85*n+66*f());if(e.fillStyle="rgb("+m+","+m+","+m+")",e.beginPath(),e.moveTo(0,0),u===3)for(let s=-4;s<=4;s++){const y=r*(s%2?.4:1-.075*Math.abs(s));e.lineTo(y*Math.sin(s*.33),-y*Math.cos(s*.33))}else u===4?(e.bezierCurveTo(-1,-r*.3,-i,-r*.7,-i,-r*.9),e.quadraticCurveTo(0,-1.2*r,i,-.9*r),e.quadraticCurveTo(i*.63,-.68*r,0,0)):(e.bezierCurveTo(-i,-.25*r,-i,-.65*r,0,-r),e.bezierCurveTo(i,-.55*r,i,-.32*r,0,0));e.fill(),e.restore()}}e.restore()}const w=new T(M);return w.anisotropy=2,w}function K(M,e){const b=V(),f=new A({map:b,vertexColors:!0,side:_,alphaTest:.37,roughness:.92});f.customProgramCacheKey=()=>"park-leaf-6",f.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying vec3 crown;
`+t.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec3 branch = mat3(instanceMatrix)*position;
      // Rotate the four baked shoot variants per tree with a stable phase.
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
      float variant = fract(dot(instanceMatrix[3].xz,vec2(.337,.197)));
      crown = vec3(variant, branch.y, branch.x+branch.z*.51);
    `),t.fragmentShader=`uniform vec4 treeSun; varying vec3 crown;
`+t.fragmentShader.replace("#include <map_fragment>",`
        if(vMapUv.x>=0.){
          vec4 shoot=texture2D(map,vMapUv,-.65);
          diffuseColor.a*=shoot.a;
          float exposure=mix(.56,1.08,smoothstep(-2.7,3.6,crown.y));
          diffuseColor.rgb*=mix(vec3(.21,.24,.24),vec3(.32,.27,.16),crown.x)
            * exposure * (.17+shoot.g*1.01);
        } else {
          float ridges=45.*crown.z+sin(5.*crown.z+crown.y)*2.6;
          float furrow=sin(ridges)+.43*sin(3.3*ridges+.86*sin(crown.y*5.));
          diffuseColor.rgb*=mix(.61,1.,smoothstep(.12,1.26,crown.y));
          diffuseColor.rgb*=.69+.22*crown.x+.12*furrow;
        }
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        if(vMapUv.x>=0.){
          // Broad exposure follows the branch, not each planar polygon.
          vec3 leafAxis=normalize(vec3(.36*sin(crown.z*2.),1.,.29*cos(crown.y*2.3)));
          normal=normalize(normal*.28+mat3(viewMatrix)*leafAxis);
          vec3 lightDir=mat3(viewMatrix)*treeSun.xyz;
          float through=pow(max(0.,dot(normalize(-vViewPosition),lightDir)),3.);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.90,1.,.46)*treeSun.w*(.82*through+.13*max(0.,-dot(normal,lightDir)));
        }
      `)};const w=new B({depthPacking:k,map:b,alphaTest:.37,side:_});w.onBeforeCompile=t=>{t.vertexShader=t.vertexShader.replace("#include <uv_vertex>",`
      #include <uv_vertex>
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
    `),t.fragmentShader=t.fragmentShader.replace("#include <map_fragment>","if(vMapUv.x>=0.) diffuseColor.a*=texture2D(map,vMapUv,-.65).a;")};const u=document.createElement("canvas");u.width=5*128,u.height=128;const o=u.getContext("2d"),c=new T(u),S=new D({map:c,transparent:!0,depthWrite:!1,color:1646634});S.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying float contact; uniform vec4 treeSun;
`+t.vertexShader.replace("#include <uv_vertex>",`
        #include <uv_vertex>
        contact=instanceColor.b;
        if(contact<.5) vMapUv.x=(vMapUv.x+instanceColor.r)/5.;
      `).replace("#include <project_vertex>",`
        vec4 p=instanceMatrix*vec4(transformed,1.);
        p.xz-=treeSun.xz/max(.38,treeSun.y)*instanceColor.g;
        vec4 mvPosition=modelViewMatrix*p;
        gl_Position=projectionMatrix*mvPosition;
      `),t.fragmentShader=`varying float contact; uniform vec4 treeSun;
`+t.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
      if(contact>.5){
        diffuseColor.a*=.64*pow(max(0.,1.-2.*distance(vMapUv,vec2(.5))),2.);
      }else{
        diffuseColor.a*=texture2D(map,vMapUv,-.65).a*.36*treeSun.w;
      }
    `)};const a=new R(new I(1,1).rotateX(-Math.PI/2),S,z*2);a.instanceColor=new X(new Float32Array(z*6),3),a.count=0,a.name="Canopy shade",a.frustumCulled=!1,M.add(a);const h=new j,v=new q,p=new G,x=new WeakSet;function C(t,d,n){var U;const r=t.material;x.has(r)||(x.add(r),(U=r.roughnessMap)==null||U.dispose(),r.dispose()),t.material=f,t.customDepthMaterial=w;const{position:i,uv:m,color:s}=t.geometry.attributes;if(n===4&&s){for(let l=0;l<i.count;l++)m.getX(l)>=0&&s.setXYZ(l,.62*s.getX(l),.91*s.getY(l),s.getZ(l));s.needsUpdate=!0}o.save(),o.beginPath(),o.rect(n*128+2,2,124,124),o.clip(),o.fillStyle="rgba(255,255,255,.24)";let y=0,P=0;for(let l=0;l<i.count;l+=3)m.getX(l)<0||(h.fromBufferAttribute(i,l).applyMatrix4(d),o.beginPath(),o.arc(128*n+64+h.x*6,64+h.z*6,1.1+l*19%31*.068,0,2*Math.PI),o.fill(),y+=h.y,P++);return o.restore(),c.needsUpdate=!0,y/Math.max(P,1)}function g(t,d,n,r,i,m,s){p.makeRotationY(d).scale(h.set(n*21,1,n*21*s)).setPosition(r,.213,i),a.setMatrixAt(a.count,p),a.setColorAt(a.count++,v.setRGB(t,m,0)),p.makeScale(4*n,1,4*n).setPosition(r,.214,i),a.setMatrixAt(a.count,p),a.setColorAt(a.count++,v.setRGB(0,0,1))}return{prepare:C,place:g,begin(){a.count=0},finish(){a.instanceMatrix.needsUpdate=!0,a.instanceColor&&(a.instanceColor.needsUpdate=!0)},dispose(){w.dispose()}}}export{K as createCanopy};
