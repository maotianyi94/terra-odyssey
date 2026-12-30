import{i as _}from"./ShanghaiPark-DSF_WMOe.js";import{M as k,a5 as z,b8 as B,b9 as D,ao as T,c as A,I as R,ap as I,J as X,V as j,C as q,i as G}from"./three-eewiGw_6.js";import"./index-DfHcguX8.js";import"./WorldArchitectures-DsyhRK0b.js";function V(){const w=document.createElement("canvas");w.width=512,w.height=640;const e=w.getContext("2d");let C=437;const s=()=>(C=C*16807%2147483647)/2147483647;for(let l=0;l<5;l++)for(let v=0;v<4;v++){e.save(),e.translate(v*128+64,128*(4-l)),e.beginPath(),e.rect(-60,4,120,120),e.clip();const r=l===2,b=r?7+v:10+v;for(let x=0;x<b;x++){const o=x%2?-1:1,c=(x+.4)/b,h=r?(c-.5)*26:0,m=r?(c-.5)*89+s()*18-9:o*(17+s()*34)*Math.sqrt(c),g=r?9+63*Math.abs(c-.5)+s()*35:9+c*73+s()*13,M=r?119:87+c*25;e.strokeStyle="#51493c",e.lineWidth=1.2,e.beginPath(),e.moveTo(h,M);const S=(s()-.5)*(r?36:16);e.quadraticCurveTo((h+m)/2+S,(M+g)/2,m,g),e.stroke();for(let t=0;t<(r?12:9);t++){const p=.12+t*(r?.078:.105);e.save(),e.translate(h+(m-h)*p+2*S*p*(1-p),M+(g-M)*p),e.rotate(Math.atan2(m-h+2*S*(1-2*p),M-g)+(t%2?1:-1)*(.31+s()*(r?.34:1.14)));const a=(r?20:13)*(.58+s()*.78),n=a*[.32,.4,.148,.53,.57][l],d=Math.floor(92+85*p+66*s());if(e.fillStyle="rgb("+d+","+d+","+d+")",e.beginPath(),e.moveTo(0,0),l===3)for(let u=-4;u<=4;u++){const f=a*(u%2?.4:1-.075*Math.abs(u));e.lineTo(f*Math.sin(u*.33),-f*Math.cos(u*.33))}else l===4?(e.bezierCurveTo(-1,-a*.3,-n,-a*.7,-n,-a*.9),e.quadraticCurveTo(0,-1.2*a,n,-.9*a),e.quadraticCurveTo(n*.63,-.68*a,0,0)):(e.bezierCurveTo(-n,-.25*a,-n,-.65*a,0,-a),e.bezierCurveTo(n,-.55*a,n,-.32*a,0,0));e.fill(),e.restore()}}e.restore()}return new T(w)}function F(w,e){const C=V(),s=new k({map:C,vertexColors:!0,side:z,alphaTest:.37,roughness:.92});s.customProgramCacheKey=()=>"park-leaf-5",s.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying vec3 crown;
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
          vec4 shoot=texture2D(map,vMapUv);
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
          normal=normalize(normal*.82+viewMatrix[1].xyz);
          vec3 lightDir=mat3(viewMatrix)*treeSun.xyz;
          float through=pow(max(0.,dot(normalize(-vViewPosition),lightDir)),3.);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.90,1.,.46)*treeSun.w*(.82*through+.13*max(0.,-dot(normal,lightDir)));
        }
      `)};const l=new B({depthPacking:D,map:C,alphaTest:.37,side:z});l.onBeforeCompile=t=>{t.vertexShader=t.vertexShader.replace("#include <uv_vertex>",`
      #include <uv_vertex>
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
    `),t.fragmentShader=t.fragmentShader.replace("#include <map_fragment>","if(vMapUv.x>=0.) diffuseColor.a*=texture2D(map,vMapUv).a;")};const v=document.createElement("canvas");v.width=5*128,v.height=128;const r=v.getContext("2d"),b=new T(v),x=new A({map:b,transparent:!0,depthWrite:!1,color:1646634});x.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying float contact; uniform vec4 treeSun;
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
        diffuseColor.a*=texture2D(map,vMapUv).a*.36*treeSun.w;
      }
    `)};const o=new R(new I(1,1).rotateX(-Math.PI/2),x,_*2);o.instanceColor=new X(new Float32Array(_*6),3),o.count=0,o.name="Canopy shade",o.frustumCulled=!1,w.add(o);const c=new j,h=new q,m=new G,g=new WeakSet;function M(t,p,a){var U;const n=t.material;g.has(n)||(g.add(n),(U=n.roughnessMap)==null||U.dispose(),n.dispose()),t.material=s,t.customDepthMaterial=l;const{position:d,uv:u,color:f}=t.geometry.attributes;if(a===4&&f){for(let i=0;i<d.count;i++)u.getX(i)>=0&&f.setXYZ(i,.62*f.getX(i),.91*f.getY(i),f.getZ(i));f.needsUpdate=!0}r.save(),r.beginPath(),r.rect(a*128+2,2,124,124),r.clip(),r.fillStyle="rgba(255,255,255,.24)";let y=0,P=0;for(let i=0;i<d.count;i+=3)u.getX(i)<0||(c.fromBufferAttribute(d,i).applyMatrix4(p),r.beginPath(),r.arc(128*a+64+c.x*6,64+c.z*6,1.1+i*19%31*.068,0,2*Math.PI),r.fill(),y+=c.y,P++);return r.restore(),b.needsUpdate=!0,y/Math.max(P,1)}function S(t,p,a,n,d,u,f){m.makeRotationY(p).scale(c.set(a*21,1,a*21*f)).setPosition(n,.213,d),o.setMatrixAt(o.count,m),o.setColorAt(o.count++,h.setRGB(t,u,0)),m.makeScale(4*a,1,4*a).setPosition(n,.214,d),o.setMatrixAt(o.count,m),o.setColorAt(o.count++,h.setRGB(0,0,1))}return{prepare:M,place:S,begin(){o.count=0},finish(){o.instanceMatrix.needsUpdate=!0,o.instanceColor&&(o.instanceColor.needsUpdate=!0)},dispose(){l.dispose()}}}export{F as createCanopy};
