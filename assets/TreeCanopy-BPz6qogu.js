import{M as z,a5 as U,b6 as T,b7 as k,ao as _,c as B,I as D,ap as A,V as R,C as j,i as q}from"./three-Z06pF1vf.js";function G(){const g=document.createElement("canvas");g.width=512,g.height=640;const e=g.getContext("2d");let M=437;const i=()=>(M=M*16807%2147483647)/2147483647;for(let s=0;s<5;s++)for(let l=0;l<4;l++){e.save(),e.translate(l*128+64,128*(4-s)),e.beginPath(),e.rect(-60,4,120,120),e.clip();const r=s===2,w=r?7+l:10+l;for(let h=0;h<w;h++){const o=h%2?-1:1,c=(h+.4)/w,d=r?(c-.5)*26:0,f=r?(c-.5)*89+i()*18-9:o*(17+i()*34)*Math.sqrt(c),m=r?9+63*Math.abs(c-.5)+i()*35:9+c*73+i()*13,x=r?119:87+c*25;e.strokeStyle="#51493c",e.lineWidth=1.2,e.beginPath(),e.moveTo(d,x);const C=(i()-.5)*(r?36:16);e.quadraticCurveTo((d+f)/2+C,(x+m)/2,f,m),e.stroke();for(let t=0;t<(r?12:9);t++){const u=.12+t*(r?.078:.105);e.save(),e.translate(d+(f-d)*u+2*C*u*(1-u),x+(m-x)*u),e.rotate(Math.atan2(f-d+2*C*(1-2*u),x-m)+(t%2?1:-1)*(.31+i()*(r?.34:1.14)));const a=(r?20:13)*(.58+i()*.78),n=a*[.32,.4,.148,.53,.57][s],p=Math.floor(92+85*u+66*i());if(e.fillStyle="rgb("+p+","+p+","+p+")",e.beginPath(),e.moveTo(0,0),s===3)for(let v=-4;v<=4;v++){const b=a*(v%2?.4:1-.075*Math.abs(v));e.lineTo(b*Math.sin(v*.33),-b*Math.cos(v*.33))}else s===4?(e.bezierCurveTo(-1,-a*.3,-n,-a*.7,-n,-a*.9),e.quadraticCurveTo(0,-1.2*a,n,-.9*a),e.quadraticCurveTo(n*.63,-.68*a,0,0)):(e.bezierCurveTo(-n,-.25*a,-n,-.65*a,0,-a),e.bezierCurveTo(n,-.55*a,n,-.32*a,0,0));e.fill(),e.restore()}}e.restore()}return new _(g)}function V(g,e){const M=G(),i=new z({map:M,vertexColors:!0,side:U,alphaTest:.37,roughness:.92});i.customProgramCacheKey=()=>"park-leaf-5",i.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying vec3 crown;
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
          float furrow=sin(45.*crown.z+sin(5.*crown.z+crown.y)*2.6);
          diffuseColor.rgb*=.69+.22*crown.x+.12*furrow;
        }
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        if(vMapUv.x>=0.){
          normal=normalize(normal*.82+viewMatrix[1].xyz);
          vec3 lightDir=mat3(viewMatrix)*treeSun.xyz;
          float through=pow(max(0.,dot(normalize(-vViewPosition),lightDir)),3.);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(.85,1.,.42)*treeSun.w*through*.55;
        }
      `)};const s=new T({depthPacking:k,map:M,alphaTest:.37,side:U});s.onBeforeCompile=t=>{t.vertexShader=t.vertexShader.replace("#include <uv_vertex>",`
      #include <uv_vertex>
      float phase=floor(fract(dot(instanceMatrix[3].xz,vec2(.121,.73)))*4.);
      if(uv.x>=0.) vMapUv.x=fract(vMapUv.x+.25*phase);
    `),t.fragmentShader=t.fragmentShader.replace("#include <map_fragment>","if(vMapUv.x>=0.) diffuseColor.a*=texture2D(map,vMapUv).a;")};const l=document.createElement("canvas");l.width=5*128,l.height=128;const r=l.getContext("2d"),w=new _(l),h=new B({map:w,transparent:!0,depthWrite:!1,color:1646634});h.onBeforeCompile=t=>{t.uniforms.treeSun={value:e},t.vertexShader=`varying float contact; uniform vec4 treeSun;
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
    `)};const o=new D(new A(1,1).rotateX(-Math.PI/2),h,64);o.count=0,o.name="Canopy shade",o.frustumCulled=!1,g.add(o);const c=new R,d=new j,f=new q,m=new WeakSet;function x(t,u,a){var P;const n=t.material;m.has(n)||(m.add(n),(P=n.roughnessMap)==null||P.dispose(),n.dispose()),t.material=i,t.customDepthMaterial=s;const{position:p,uv:v}=t.geometry.attributes;r.save(),r.beginPath(),r.rect(a*128+2,2,124,124),r.clip(),r.fillStyle="rgba(255,255,255,.24)";let b=0,y=0;for(let S=0;S<p.count;S+=3)v.getX(S)<0||(c.fromBufferAttribute(p,S).applyMatrix4(u),r.beginPath(),r.arc(128*a+64+c.x*6,64+c.z*6,1.1+S*19%31*.068,0,2*Math.PI),r.fill(),b+=c.y,y++);return r.restore(),w.needsUpdate=!0,b/Math.max(y,1)}function C(t,u,a,n,p,v){f.makeRotationY(u).scale(c.set(a*21,1,a*21)).setPosition(n,.213,p),o.setMatrixAt(o.count,f),o.setColorAt(o.count++,d.setRGB(t,v,0)),f.makeScale(4*a,1,4*a).setPosition(n,.214,p),o.setMatrixAt(o.count,f),o.setColorAt(o.count++,d.setRGB(0,0,1))}return{prepare:x,place:C,begin(){o.count=0},finish(){o.instanceMatrix.needsUpdate=!0,o.instanceColor&&(o.instanceColor.needsUpdate=!0)},dispose(){s.dispose()}}}export{V as createCanopy};
