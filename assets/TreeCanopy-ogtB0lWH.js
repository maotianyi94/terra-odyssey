import{m as _}from"./ShanghaiPark-yUxqJR3x.js";import{av as D,ae as A,bA as k,bB as R,ah as B,an as W,a8 as X,am as j,bi as q,a0 as G,a4 as I,aD as E}from"./three-DsprieJM.js";import"./index-Bx_5IhnE.js";import"./react-vendor-BmrtlWLx.js";import"./WorldArchitectures-BEjsCzPf.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-Dy8CyhVj.js";import"./parkGrounds-BFtshqGU.js";function V(){const M=document.createElement("canvas");M.width=1024,M.height=1280;const t=M.getContext("2d");t.scale(2,2);let y=437;const l=()=>(y=y*16807%2147483647)/2147483647;for(let p=0;p<5;p++)for(let v=0;v<4;v++){t.save(),t.translate(v*128+64,128*(4-p)),t.beginPath(),t.rect(-60,4,120,120),t.clip();const n=p===2,c=n?7+v:10+v;for(let x=0;x<c;x++){const z=x%2?-1:1,a=(x+.4)/c,f=n?(a-.5)*26:0,g=n?(a-.5)*89+l()*18-9:z*(17+l()*34)*Math.sqrt(a),d=n?12+62*Math.abs(a-.5)+l()*21:9+a*73+l()*13,m=n?119:87+a*25;t.strokeStyle="#51493c",t.lineWidth=n?.72:1.2,t.beginPath(),t.moveTo(f,m);const S=(l()-.5)*(n?26:16);t.quadraticCurveTo((f+g)/2+S,(m+d)/2,g,d),t.stroke();for(let C=0;C<(n?12:9);C++){const e=.12+C*(n?.078:.105);t.save(),t.translate(f+(g-f)*e+2*S*e*(1-e),m+(d-m)*e),t.rotate(Math.atan2(g-f+2*S*(1-2*e),m-d)+(C%2?1:-1)*(.31+l()*(n?.34:1.14)));const o=(n?17:13)*(.58+l()*.78),r=o*[.32,.4,.148,.53,.57][p],u=Math.floor(92+85*e+66*l());if(t.fillStyle="rgb("+u+","+u+","+u+")",t.beginPath(),t.moveTo(0,0),p===3)for(let i=-4;i<=4;i++){const w=o*(i%2?.4:1-.075*Math.abs(i));t.lineTo(w*Math.sin(i*.33),-w*Math.cos(i*.33))}else p===4?(t.bezierCurveTo(-1,-o*.3,-r,-o*.7,-r,-o*.9),t.quadraticCurveTo(0,-1.2*o,r,-.9*o),t.quadraticCurveTo(r*.63,-.68*o,0,0)):(t.bezierCurveTo(-r,-.25*o,-r,-.65*o,0,-o),t.bezierCurveTo(r,-.55*o,r,-.32*o,0,0));t.fill(),t.restore()}}t.restore()}const b=new B(M);return b.anisotropy=2,b}function N(M,t,y={value:0}){const l=V(),b=new D({map:l,vertexColors:!0,side:A,alphaTest:.37,roughness:.92}),p=`
    #include <begin_vertex>
    if(uv.x>=0.){
      float phaseWind=dot(instanceMatrix[3].xz,vec2(.24,.093))+position.y*.5;
      transformed.xz+=vec2(.047,.023)*smoothstep(.25,3.5,position.y)*
        (sin(2.*windTime+phaseWind)+.35*sin(5.*windTime+position.x*1.52+phaseWind));
    }`;b.customProgramCacheKey=()=>"park-leaf-7",b.onBeforeCompile=e=>{e.uniforms.treeSun={value:t},e.uniforms.windTime=y,e.vertexShader=`uniform float windTime; varying vec3 crown;
`+e.vertexShader.replace("#include <begin_vertex>",`
      ${p}
      vec3 branch = mat3(instanceMatrix)*position;
      // Rotate the four baked shoot variants per tree with a stable phase.
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
      float variant = fract(dot(instanceMatrix[3].xz,vec2(.337,.197)));
      crown = vec3(variant, branch.y, branch.x+branch.z*.51);
    `),e.fragmentShader=`uniform vec4 treeSun; varying vec3 crown;
`+e.fragmentShader.replace("#include <map_fragment>",`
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
      `)};const v=new k({depthPacking:R,map:l,alphaTest:.37,side:A});v.onBeforeCompile=e=>{e.uniforms.windTime=y,e.vertexShader=`uniform float windTime;
`+e.vertexShader.replace("#include <begin_vertex>",p).replace("#include <uv_vertex>",`
      #include <uv_vertex>
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
    `),e.fragmentShader=e.fragmentShader.replace("#include <map_fragment>","if(vMapUv.x>=0.) diffuseColor.a*=texture2D(map,vMapUv,-.65).a;")};const n=document.createElement("canvas");n.width=5*128,n.height=128;const c=n.getContext("2d"),x=new B(n),z=new W({map:x,transparent:!0,depthWrite:!1,color:1646634});z.onBeforeCompile=e=>{e.uniforms.treeSun={value:t},e.vertexShader=`varying float contact; uniform vec4 treeSun;
`+e.vertexShader.replace("#include <uv_vertex>",`
        #include <uv_vertex>
        contact=instanceColor.b;
        if(contact<.5) vMapUv.x=(vMapUv.x+instanceColor.r)/5.;
      `).replace("#include <project_vertex>",`
        vec4 p=instanceMatrix*vec4(transformed,1.);
        p.xz-=treeSun.xz/max(.38,treeSun.y)*instanceColor.g;
        vec4 mvPosition=modelViewMatrix*p;
        gl_Position=projectionMatrix*mvPosition;
      `),e.fragmentShader=`varying float contact; uniform vec4 treeSun;
`+e.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
      if(contact>.5){
        diffuseColor.a*=.64*pow(max(0.,1.-2.*distance(vMapUv,vec2(.5))),2.);
      }else{
        diffuseColor.a*=texture2D(map,vMapUv,-.65).a*.36*treeSun.w;
      }
    `)};const a=new X(new j(1,1).rotateX(-Math.PI/2),z,_*2);a.instanceColor=new q(new Float32Array(_*6),3),a.count=0,a.name="Canopy shade",a.frustumCulled=!1,M.add(a);const f=new G,g=new I,d=new E,m=new WeakSet;function S(e,o,r){var U;const u=e.material;m.has(u)||(m.add(u),(U=u.roughnessMap)==null||U.dispose(),u.dispose()),e.material=b,e.customDepthMaterial=v;const{position:i,uv:w,color:h}=e.geometry.attributes;if(r===4&&h){for(let s=0;s<i.count;s++)w.getX(s)>=0&&h.setXYZ(s,.62*h.getX(s),.91*h.getY(s),h.getZ(s));h.needsUpdate=!0}c.save(),c.beginPath(),c.rect(r*128+2,2,124,124),c.clip(),c.fillStyle="rgba(255,255,255,.24)";let T=0,P=0;for(let s=0;s<i.count;s+=3)w.getX(s)<0||(f.fromBufferAttribute(i,s).applyMatrix4(o),c.beginPath(),c.arc(128*r+64+f.x*6,64+f.z*6,1.1+s*19%31*.068,0,2*Math.PI),c.fill(),T+=f.y,P++);return c.restore(),x.needsUpdate=!0,T/Math.max(P,1)}function C(e,o,r,u,i,w,h){d.makeRotationY(o).scale(f.set(r*21,1,r*21*h)).setPosition(u,.213,i),a.setMatrixAt(a.count,d),a.setColorAt(a.count++,g.setRGB(e,w,0)),d.makeScale(4*r,1,4*r).setPosition(u,.214,i),a.setMatrixAt(a.count,d),a.setColorAt(a.count++,g.setRGB(0,0,1))}return{prepare:S,place:C,begin(){a.count=0},finish(){a.instanceMatrix.needsUpdate=!0,a.instanceColor&&(a.instanceColor.needsUpdate=!0)},dispose(){v.dispose()}}}export{N as createCanopy};
