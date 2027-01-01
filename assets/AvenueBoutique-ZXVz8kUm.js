import{a4 as H,aD as K,a0 as te,D as he,a3 as ge,c as ve,d as be,av as pe,a8 as J,a5 as me,a6 as ye,a9 as ee,by as le,bx as xe,au as ce,am as we,aU as Me,ah as ke,S as Pe,al as fe}from"./three-DsprieJM.js";import{f as Ce}from"./ShanghaiPark-Da8cPRxm.js";import"./index-C56ViTj9.js";import"./react-vendor-BmrtlWLx.js";import"./WorldArchitectures-BnXRA60R.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-CMTsEIJP.js";import"./parkGrounds-BFtshqGU.js";function Te(){const C=new Uint8Array(65536),S=new Float32Array(128*128);let B=31704;const i=()=>((B=Math.imul(B,1664525)+1013904223)>>>0)/4294967296,A=(m,d)=>(m&127)+128*(d&127);for(let m=0;m<5200;m++){const d=i()*128,E=i()*128,v=5+i()*12,u=i()*.5-.25,b=i()-.43;for(let a=0;a<v;a++){const l=d+u*a,p=Math.sin(Math.PI*a/v)*b;S[A(l,E+a)]+=p*(1-l%1),S[A(l+1,E+a)]+=p*(l%1)}}const g=m=>Math.max(0,Math.min(255,Math.round(128+140*m)));for(let m=0;m<128;m++)for(let d=0;d<128;d++){const E=A(d,m);C[4*E]=g(S[A(d-1,m)]-S[A(d+1,m)]),C[4*E+1]=g(2*(S[A(d,m-1)]-S[A(d,m+1)])),C[4*E+2]=g(S[E]-.15),C[4*E+3]=Math.floor(256*i())}const T=new he(C,128,128);return T.wrapS=T.wrapT=ge,T.magFilter=ve,T.minFilter=be,T.generateMipmaps=!0,T.needsUpdate=!0,T}function de(r,C,S){const B=new pe({map:r,vertexColors:!0});return B.name=S?"Plush · loft":"Plush · brushed",B.customProgramCacheKey=()=>"plush-v1",B.onBeforeCompile=i=>{i.uniforms.pattern={value:C},i.uniforms.layers={value:S};const A=`varying vec3 panel, dye, axisY, localN;
    flat varying float loft, kind;
`;i.vertexShader=A+`uniform mat4 pattern; uniform float layers;
`+i.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      panel=(pattern*vec4(position,1.)).xyz;
      localN=normal;
      kind=floor(uv.x*100.+.5);
      if(uv.y>.12)kind=60.;
      dye=pow(color.rgb,vec3(2.2))*(kind==45.?instanceColor:vec3(1.));
      dye*=clamp(.83+.24*normal.y,.61,.98);
      axisY=normalize((modelViewMatrix*instanceMatrix[1]).xyz);
      loft=layers>0.?float(gl_InstanceID)/max(layers,1.):0.;
      if(loft>0.){
        float pile=kind==13.?.0068:kind==10.?.005:kind==15.?.0044:kind==17.?.0024:.0035;
        float press=length(vec2(abs(panel.x)-.06,panel.y-.258));
        if(panel.z>.063){
          pile*=smoothstep(.014,.036,press);
          pile*=.38+.62*smoothstep(.047,.09,length(vec2(panel.x,panel.y-.22)));
        }
        if(kind==17.&&panel.y<.09&&panel.z>.109)pile*=.32;
        if(kind>=10.&&kind<=15.)pile*=.35+.65*smoothstep(.19,.232,panel.y);
        pile*=.88+.12*sin(panel.x*183.+panel.y*106.);
        transformed+=loft*pile*(normal+vec3(.11*sin(panel.y*85.),-.24,.05))/pattern[0].x;
      }
    `).replace("#include <project_vertex>",`
      #include <project_vertex>
      // The matching near instance owns this slot. Reject before rasterisation.
      if(instanceColor.r<0. || (loft>0. && kind>20.))gl_Position=vec4(2.,2.,2.,1.);
    `),i.fragmentShader=A+i.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
      bool glass=kind==30., fur=kind<=23., woven=kind==45.||kind==48.||kind==50.;
      float dist=length(vViewPosition);
      float detail=1.-smoothstep(2.4,4.,dist);
      vec3 base=dye;
      vec2 slope=vec2(0.);
      if(dist<4.1){
        vec3 p=panel;
        float tuft=kind==13.?9.:kind==10.?11.:kind==15.?13.:16.;
        p.x+=.0025*sin(74.*p.y+31.*p.x)+.004*sin(36.*p.z+44.*p.y);
        p.z+=.003*sin(p.x*52.+p.y*67.);
        vec3 a=abs(localN); a*=a; a*=a; a/=max(dot(a,vec3(1.)),.001);
        vec4 nap=texture2D(map,p.xy*tuft)*a.z+texture2D(map,p.zy*tuft)*a.x+texture2D(map,p.xz*tuft)*a.y;
        if(loft>0. && nap.a<.23+.40*loft)discard;
        if(fur){
          float comb=texture2D(map,p.xy*3.7+p.z*1.82).b-.5;
          slope=(nap.rg-.5)*vec2(.92,.43)*detail;
          base*=1.+detail*((nap.b-.5)*.68+.23*comb+.105*loft);
          if(kind<=15.){
            float seam=abs(panel.x+.0014*sin(32.*p.y));
            float crown=smoothstep(.27,.31,p.y)+step(p.z,0.)*(1.-smoothstep(.27,.31,p.y));
            float stitch=smoothstep(-.1,.4,sin(1060.*(p.y-.78*p.z)));
            base*=1.+detail*crown*(-.42*(1.-smoothstep(.0004,.0029,seam))+.31*stitch*(1.-smoothstep(.0004,.0012,abs(seam-.0026))));
          }
        }else if(woven||kind==35.||kind==38.){
          float yarn=sin(1540.*(p.x+p.z)+sin(1080.*p.y))*sin(980.*p.y);
          float hem=abs(abs(panel.x)-.049-.023*cos(20.*p.y));
          float thread=kind==45. && p.z>.035 && p.y<.15 ? (1.-smoothstep(.0006,.0018,hem))*smoothstep(-.4,.2,sin(p.y*967.)):0.;
          base*=1.+detail*(.12*yarn+.32*(nap.b-.5)+.44*thread);
          slope=vec2(yarn,nap.g-.5)*detail*.16;
        }
      }else if(loft>0.)discard;
      diffuseColor.rgb=base;
    `).replace("#include <roughnessmap_fragment>",`
      float roughnessFactor=glass?.19:kind==60.?.32:fur?.92:woven?.8:.68;
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=kind==60.?.61:0.;").replace("#include <normal_fragment_maps>",`
      vec3 across=cross(axisY,normal);
      normal=normalize(normal+slope.x*across+slope.y*cross(normal,across));
    `).replace("#include <emissivemap_fragment>",`
      vec3 V=normalize(vViewPosition);
      float edge=1.-saturate(dot(normal,V));
      if(glass){
        vec3 ray=reflect(-V,normal);
        float glint=smoothstep(.947,.989,dot(ray,normalize(vec3(-.45,.53,.83))));
        float pane=smoothstep(.5,1.,ray.y);
        totalEmissiveRadiance+=vec3(1.4,1.31,1.24)*glint+vec3(.10,.12,.16)*pane+.03*edge;
      }else{
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.095,.075,.046);
        // Broad cloth sheen, modulated by the local pile and flattened seams.
        if(fur||woven)totalEmissiveRadiance+=(.38*sqrt(diffuseColor.rgb)+.067)*edge*edge*(fur?1.:.34);
      }
    `)},B}function Ae(r){const C=new me,S=r.index,B=[],i=new Map,A=[],g=[],T=[],m=[],d=r.attributes,E=d.position.count;for(let u=0;u<E;u++){for(const[b,a]of[["position",A],["normal",g],["color",T]]){const l=d[b];a.push(l.getX(u),l.getY(u),l.getZ(u))}m.push(d.uv.getX(u),d.uv.getY(u))}function v(u,b){const a=Math.min(u,b)*E+Math.max(u,b),l=i.get(a);if(l!==void 0)return l;const p=A.length/3;i.set(a,p);for(let c=0;c<2;c++)m.push(.5*(m[u*2+c]+m[b*2+c]));u*=3,b*=3;let k=0,P=0,f=0;for(let c=0;c<3;c++){const w=A[b+c]-A[u+c];k+=w*g[u+c],P+=w*g[b+c],f+=(g[u+c]+g[b+c])**2}const h=1/Math.sqrt(Math.max(f,1e-8));for(let c=0;c<3;c++){const w=g[u+c],I=g[b+c];A.push(.5*(A[u+c]+A[b+c])+(f>2?.105*(P*I-k*w):0)),g.push((w+I)*h),T.push(.5*(T[u+c]+T[b+c]))}return p}for(let u=0;u<S.count;u+=3){const b=S.getX(u),a=S.getX(u+1),l=S.getX(u+2),p=v(b,a),k=v(a,l),P=v(l,b);B.push(b,p,P,p,a,k,P,k,l,p,k,P)}C.setIndex(B);for(const[u,b]of[["position",A],["normal",g],["color",T],["uv",m]])C.setAttribute(u,new ye(b,u==="uv"?2:3));return C}function Se(r,C){const S=Te(),B=C?2:3,i=de(S,r,0),A=de(S,r,B),g=new Map,T=new Map,m=new H(-1,-1,-1);let d=[];function E(v,u){for(const b of v.slots){const{mesh:a,index:l,color:p,matrix:k}=b;if(a.setColorAt(l,u?m:p),a.instanceColor.needsUpdate=!0,!u){b.near.removeFromParent(),b.near.dispose(),b.near=void 0;continue}let P=T.get(a.geometry);P||(P=Ae(a.geometry),T.set(a.geometry,P));const f=b.near=new J(P,A,B+1);f.name=a.name+" · loft";for(let h=0;h<=B;h++)f.setMatrixAt(h,k),f.setColorAt(h,p);f.computeBoundingSphere(),f.boundingSphere.radius+=.025,a.parent.add(f)}}return{material(v){return["Pip","Clover","Marmalade","Coat","RailCap"].includes(v)?i:void 0},register(v,u,b){const a=new Map,l=r.clone().invert(),p=new K;for(const k of u)if(!(k.material!==i||k.name==="RailCap"))for(let P=0;P<k.count;P++){const f=new K,h=new H;k.getMatrixAt(P,f),k.getColorAt(P,h),p.multiplyMatrices(f,l);const c=new te(0,.224,.042).applyMatrix4(p);c.z+=b;const w=c.toArray().join("/"),I=a.get(w)??{center:c,radius:p.getMaxScaleOnAxis()*.143,slots:[],score:0};I.slots.push({mesh:k,index:P,matrix:f,color:h}),a.set(w,I)}if(a.size){const k=g.get(v)??[];k.push(...a.values()),g.set(v,k)}},move(v,u){const b=[];for(const[l,p]of g)if(l.visible)for(const k of p){const P=k.center,f=Math.hypot(P.x-v,P.y-1.56,P.z-u)-k.radius,h=d.includes(k);f<(h?1.66:1.5)&&(k.score=f-1.6*k.radius-(h?.085:0),b.push(k))}const a=b.sort((l,p)=>l.score-p.score).slice(0,C?1:2);for(const l of d)a.includes(l)||E(l,!1);for(const l of a)d.includes(l)||E(l,!0);d=a},drop(v){const u=g.get(v);u&&(d=d.filter(b=>u.includes(b)?(E(b,!1),!1):!0),g.delete(v))},dispose(){for(const v of d)E(v,!1);d=[],g.clear();for(const v of T.values())v.dispose();T.clear(),i.dispose(),A.dispose(),S.dispose()}}}const ue={sweets:["#da9988","#933e48","Bonbon","Gateau"],bakery:["#93562f","#432737","Pastry","Gateau"],photo:["#542e23","#244440","Camera","Album"],rail:["#682c21","#213d40","Pip","Clover"],gift:["#763c24","#541e2b","Clover","Marmalade"],toy:["#297074","#7f2827","Marmalade","Pip"],books:["#3d503d","#522932","Album","Record"]},X=["#943539","#227679","#e7a45c","#893650","#455673","#bc663d","#689779","#583746"];function ze(r,C){const S=document.createElement("canvas"),B=C?.5:1;S.width=2048*B,S.height=2048*B;const i=S.getContext("2d");i.scale(B,B);for(let g=0;g<32;g++){const T=r[g-6],m=T?ue[T.stock][1]:["#362622","#f8debd","#194156","#213e3a","#9d392e","#f5dbb2"][g];i.save(),i.translate(g%4*512,Math.floor(g/4)*256),i.fillStyle=m??["#2f5267","#a36948","#773237","#324f41","#833b3a","#303849"][g-26],i.fillRect(0,0,512,256),i.strokeStyle=g===1?"#782637":"#edc887";for(const d of[8,16])i.lineWidth=d===8?4:1.5,i.strokeRect(d,d,512-d*2,256-d*2);if(g===2||g===4||g===5||g>=26){i.fillStyle="#f9c67d",i.beginPath(),i.arc(g%2?151:318,97,56,0,Math.PI*2),i.fill();for(let d=0;d<3;d++){i.fillStyle=["#709498","#3a6c71","#152f41"][d],i.beginPath(),i.moveTo(19,230);for(let E=19;E<=493;E+=6)i.lineTo(E,120+d*37-32*Math.sin(E*.018+d+g)-12*Math.cos(E*.036));i.lineTo(493,236),i.lineTo(19,236),i.fill()}}if(g>=26){i.fillStyle="#112232";for(let d=0;d<13;d++){const E=23+49*Math.abs(Math.cos(g*d));i.fillRect(53+d*31,207-E,24,E)}i.fillStyle="#fff1ca",i.font="26px Georgia",i.fillText(["THEATRE","EXPOSITION","RAILWAY","HARBOUR","AVENUE","STUDIO"][g-26],51,65),i.restore();continue}if((T==null?void 0:T.stock)==="photo"){i.fillStyle="#fce4b2",i.fillRect(11,11,490,234),i.fillStyle="#49201d",i.textAlign="center",i.font="bold 60px serif",i.fillText(T.name,256,122),i.font="bold 33px Georgia",i.fillText(T.caption,256,190),i.restore();continue}i.textAlign="center",i.fillStyle=g===1?"#913742":"#ffdfa2",i.font="bold 24px Georgia,serif",i.fillText("✦     S H A N G H A I     ✦",256,65),i.font=(g===1?"italic ":"")+"bold 66px Georgia,serif",i.fillText((T==null?void 0:T.caption)??["ATELIER","Bonbons","VOYAGE","1 • 9 • 1 • 6","STEREO","AVENUE"][g],256,g===2?216:153,440),g!==2&&(i.font="italic 29px Georgia,serif",i.fillText((T==null?void 0:T.name)??"—    Avenue M    —",256,207)),i.restore()}const A=new ke(S);return A.colorSpace=Pe,A.flipY=!1,A}function Re(r){const C=new pe({map:r,vertexColors:!0,roughness:.6});return C.onBeforeCompile=S=>{const B=`varying vec3 vStockPos, vPigment, vTint;
`;S.vertexShader=B+S.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vStockPos=(instanceMatrix*vec4(position,1.)).xyz;
      vPigment=color.rgb*clamp(.946+.095*normal.y,.76,1.); vTint=instanceColor;
    `),S.fragmentShader=B+S.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
        float surface=floor(vMapUv.y*16.);
        vec2 label=clamp(vec2(vMapUv.x,1.-(fract(vMapUv.y*16.)-.04)/.92),.0,1.);
        vec3 pigment=pow(vPigment,vec3(2.2));
        if(surface==1. || surface==5.)pigment*=vTint.r>3.?vec3(.87,.43,.33):vTint;
        if(vTint.r>1. && vTint.r<3. && surface==5.)pigment=vec3(.132,.045,.023);
        vec3 p=vStockPos;
        float grain=sin(dot(p,vec3(8.,296.,14.))+3.*sin(11.*p.x+13.*p.z)+sin(p.y*109.));
        float fibre=sin(571.*p.y+3.*grain);
        if(surface==4. || surface==5.)pigment*=.97+.066*grain+.032*fibre;
        if(surface==7.)pigment*=.49+.22*sin(p.y*10.833-2.3)+.045*sin(p.z*91.+p.x*81.);
        if(surface==15.){
          // Block-printed paper with a repeated sprig between the pinstripes.
          float x=(p.z+p.x)*3.22;
          float a=abs(fract(x)-.5);
          vec2 sprig=vec2(a,abs(fract(p.y*4.6+floor(x)*.5)-.5));
          float leaf=1.-smoothstep(.105,.14,length(sprig*vec2(1.5,.53)));
          pigment=mix(vec3(.90,.637,.527),vec3(.35,.489,.36),step(.312,a));
          pigment=mix(pigment,vec3(.324,.058,.04),max(leaf,step(.9,cos(22.*a))));
          if(vTint.b>vTint.r) pigment=vec3(.126,.194,.18)*(.78+.16*grain+.27*step(.943,a*2.));
        }else if(surface==14.){
          vec2 tile=vec2(abs(p.x)-21.91,p.z);
          vec2 grid=vec2(tile.x+tile.y,tile.x-tile.y)*1.69;
          float key=mod(floor(grid.x)+floor(grid.y),2.);
          vec2 seam=abs(fract(grid)-.5);
          float line=smoothstep(.473,.492,max(seam.x,seam.y));
          float edge=abs(tile.x);
          pigment=mix(vec3(.39,.228,.13),vTint*.55+vec3(.11,.064,.03),key)*(.93-line*.32+.041*grain);
          if(vTint.g>1.){
            vec2 terracotta=tile*1.77;
            vec2 joint=abs(fract(terracotta)-.5);
            float boss=1.-smoothstep(.072,.087,1.-joint.x-joint.y);
            float grout=smoothstep(.48,.498,max(joint.x,joint.y));
            pigment=mix(vec3(.332,.115,.064),vec3(.141,.070,.041),grout);
            pigment=mix(pigment,vec3(.59,.382,.182),boss)*(.8+.036*grain+.07*cos(floor(terracotta.x)*11.+floor(terracotta.y)*7.));
          }else if(vTint.r>1.){
            vec2 planks=vec2(tile.x*.57+floor(tile.y*6.)*.447,tile.y*6.);
            float gap=smoothstep(.471,.502,max(abs(fract(planks.x)-.5),abs(fract(planks.y)-.5)));
            pigment=vec3(.316,.112,.052)*(.87+.088*sin(floor(planks.y)*74.)+.047*sin(planks.y*62.+sin(planks.x*5.))-.32*gap);
          }else if(vTint.b>1.){
            vec2 motif=abs(fract(grid*2.1)-.5);float diamond=motif.x+motif.y;
            pigment=mix(vec3(.066,.046,.036),vec3(.374,.199,.105),smoothstep(.71,.83,diamond));
            if(abs(tile.y)>1.7)pigment=vec3(.123,.063,.033);
          }else if(edge>1.15)pigment=mix(vTint*.61,vec3(.61,.318,.094),step(.5,cos(edge*76.)));
        }else if(surface>=8.){
          float cell=surface==13.?6.+floor((vTint.r-2.)*32.+.5):surface-8.;
          if(surface==10. && vTint.g>.06)cell=26.+mod(floor(vTint.r*51.),6.);
          vec2 st=vec2(mod(cell,4.),floor(cell/4.))+.008+.984*label;
          pigment=texture2D(map,st/vec2(4.,8.)).rgb;
        }
        float lightPool=.69+.25*smoothstep(.18,1.3,p.y)+.1*cos(p.z*2.47);
        float weave=sin(p.y*677.+sin(688.*(p.z+p.x)));
        if(surface==1.)pigment*=.936+.042*weave;
        if(surface==0.)pigment*=.8+.032*grain;
        float falloff=.69+.25*smoothstep(.13,.95,p.y)+.1*sin(.8+abs(p.x)*1.54);
        diffuseColor.rgb=pigment*lightPool*falloff;
      `).replace("#include <metalnessmap_fragment>",`
        float metalnessFactor=surface==2.?.64:.035;
      `).replace("#include <roughnessmap_fragment>",`
        float roughnessFactor=surface==2.?.29:surface==3.?.15:surface==1.?.46:.66;
        roughnessFactor=roughnessFactor+.055*grain;
      `).replace("#include <emissivemap_fragment>",`
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.21,.148,.09);
        // Warm display lighting is local to the goods, independent of street exposure.
        float cabinet=1.-smoothstep(.45,.96,abs(abs(p.x)-15.96));
        float scallop=pow(.5+.5*cos(p.z*5.8),2.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.65,.39,.165)*cabinet*(.48+.49*scallop);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.084,.026)*smoothstep(18.,24.,abs(p.x));
        if(surface==6.)totalEmissiveRadiance+=vec3(2.,1.39,.75);
        if(surface==2.||surface==3.||surface==1.){
          vec3 ray=reflect(-normalize(vViewPosition),normal);
          float windowLight=smoothstep(.65,.97,abs(ray.x))*smoothstep(-.2,.3,ray.y);
          if(surface==3.) {
            vec2 lens=ray.xy;
            if(vTint.r>3.){
              // A frosted, silvered mirror. Approximate the entrance across
              // the room by intersecting the reflected ray with its plane.
              vec3 dir=inverseTransformDirection(ray,viewMatrix);
              vec2 hit=p.zy+dir.zy*(9.6/max(.3,-dir.x));
              float rim=min(1.58-abs(hit.x),min(hit.y,3.52-hit.y));
              float panes=smoothstep(.025,.132,abs(sin(hit.x*2.18)));
              vec3 glimpse=mix(vec3(.24,.103,.065),vec3(.39,.225,.129),smoothstep(1.12,1.5,hit.y));
              glimpse+=vec3(.48,.53,.5)*smoothstep(-.25,.18,rim)*(.39+.61*panes);
              glimpse+=vec3(.14,.08,.047)*sin(hit.y*2.+hit.x);
              totalEmissiveRadiance=mix(glimpse,vec3(.28,.164,.104),.16);
            }else{
            totalEmissiveRadiance+=vec3(.05,.194,.298)*smoothstep(-.45,.81,lens.y)+vec3(.24,.11,.19)*pow(abs(lens.x),3.);}
          }
          totalEmissiveRadiance+=vec3(.87,.75,.56)*(.075+windowLight)*(surface==1.?.105:.47);
        }
      `)},C}function Ee(r,C,S,B,i,A,g,T){const{width:m,side:d,z:E,stock:v}=r,u=g==="window",b=new fe;b.name=(u?"Showcase · ":"Avenue · ")+r.caption,b.position.z=E;const a=-d*Math.PI/2,[l,p,k,P]=ue[v],f=r.plush??(r.hall==="ice"?"Waffle":k),h=r.plush?f==="Pip"?"Clover":f==="Clover"?"Marmalade":"Pip":r.hall==="ice"?"Bonbon":P,c=d===1&&r.i===8,w=v==="photo",I=r.hall==="arcade"&&(r.i===5||r.i===9||r.i===8),D=[],W=new Map;b.userData.shelves=W;const V=(o,t,s,M,e,n)=>{D.push(new K().makeRotationY(n).multiply(new K().makeRotationX(-Math.PI/2)).scale(new te(M,e,1)).setPosition(d*o,t+.004,s))};function L(o){const t=new Map,s=new fe;s.name=o+" · "+d+"/"+r.i,b.add(s);function M(n,y,x,R,G,U=1,q=a,N=U,j=U){const Z=new K().makeRotationY(q).scale(new te(U,N,j)).setPosition(d*y,x,R);(n==="Clover"||n==="Pip"||n==="Marmalade")&&M("Coat",y,x,R,G,U,q,N,j),v==="rail"&&n==="Pip"&&M("RailCap",y,x,R,G,U,q,N,j),Z.multiply(S.get(n).matrixWorld);const re=t.get(n)??[];re.push([Z,new H(G)]),t.set(n,re)}function e(){const n=[];for(const[y,x]of t){const R=new J(S.get(y).geometry,i.material(y)??B,x.length);R.name=y,x.forEach(([G,U],q)=>{R.setMatrixAt(q,G),R.setColorAt(q,U)}),R.computeBoundingSphere(),s.add(R),R.material!==B&&n.push(R)}n.length&&i.register(b,n,E)}return{add:M,done:e}}const F=m-1.68,O=m>=12?5:3,z=F/O;function oe(o){if(r.hall==="arcade")o.add("Border",21.66,.207,0,new H(0,2,0),m-.44,a,1,9.89);else if(c||w){const t=c?new H(2,0,0):new H(0,0,2);o.add("Border",21.66,.207,0,t,m-.44,a,1,9.89)}else o.add("Border",21.91,.207,0,p,m-2.15,a,1,2.8)}function ae(o,t,s){o.add("Gondola",20.22,0,t,l);for(const M of[-1,1])for(const e of[-1,1])o.add("Finial",20.22+M*.765,0,t+e*.823,l);for(const M of[-1,1])for(let e=s?2:0;e<3;e++){const n=.47+e*.495;for(const y of[-1,0,1]){const x=e===2||e===1&&!y,R=x?f:h,G=e===2?(y===0?1.53:1.24)*(R==="Clover"?.77:1):1.04,U=20.22+M*(e===2?.323:.445),q=t+y*.478,N=-M*a-.085*y*d*M;o.add(R,U,n,q,x?r.coat:X[C%5+e],G,N),s||V(U,n,q,G*.437,G*.392,N)}}}function ne(o){for(const t of[-1,1])o.add("Paper",25.604,2,t*(z*.5+.26),l,.33,a,3.57,1),o.add("Rosette",25.457,3.076,t*(z*.5+.21),new H(2+C/32,0,0),.176,a,.274,.53);o.add("Paper",25.61,2,0,l,z+.29,a,3.58,1),o.add("Hearth",25.38,.316,0,l,1.146,a,1,1),o.add("LookingGlass",25.43,1.972,0,new H(4,0,0),1.186,a,1,1)}function ie(o){o.add("Studio",26.341,1.32,0,new H(2+C/32,0,0),z/2.4,a,1,1)}if(g==="aisle"){b.name="Connecting aisle · "+r.caption;const o=L("Through door");for(const t of[-1,1]){const s=t*m*.255;if(t<0&&r.hall==="arcade"){ae(o,s,!0);continue}o.add("Table",20.22,0,s,l),o.add(f,20.76,1.063,s,r.coat??X[(C+4+t)%8],r.plush?1.58:1.12,-a),I?o.add(f,19.57,1.337,s,r.coat,1.29):o.add(h,19.6,1.063,s,X[(C+2+t)%8],1.16,a)}if(oe(o),c||w)for(const t of[-1,1])o.add("Lustre",23.6,3.06,t*m*.246,p,.681,a,.82,.681);else o.add("Lustre",23.28,2.878,0,p,.96,a,1,1);c?ne(o):w?ie(o):o.add(v==="sweets"||v==="bakery"?"Rosette":"Cartouche",26.345,1.32,0,new H(2+C/32,0,0),z/2.4,a,1.01,1);for(const t of[-1,1]){const s=(F-z)/2;if(c){o.add("Ogee",24.91,3.129,t*z,l,z/2.4,a,1.042,1),o.add("Library",25.554,.319,t*z,"#f7cda4",z/2.4,a,1.47,1.209);for(let M=0;M<3;M++)for(let e=-1;e<=1;e++)o.add(M===2?"Parcel":"Bonbon",25.215,.319+(M*.58+.059)*1.47,t*z+e*z*.27,X[3+e+M],1.06);continue}w&&o.add("Balustrade",20.22,.2,t*(m*.255-.743),l,1.08,0,1.19,1),I&&t>0&&o.add("Portmanteau",19.57,1.063,t*m*.255,"#713924",1.06),o.add("Library",26.36,1.32,t*(z+s)*.5,l,s/2.4,a,1,1);for(let M=-1;M<=1;M++)for(let e=0;e<3;e++)o.add(r.plush?e===1?f:h:"Album",26.085,1.38+.58*e,t*(z+s)*.5+M*s*.277,X[(e+C+4+M)%8],1)}return o.done(),b}const Q=L(u?"Window":"Goods"),$=new Map;function se(o,t,s,M){if(r.plush){const n="Shelf "+o+" · "+d+"/"+r.i,y=W.get(n)??{near:1/0,far:-1/0,left:1/0,right:-1/0},x=.38*M;y.near=Math.min(y.near,t-x),y.far=Math.max(y.far,t+x),y.left=Math.min(y.left,s-x),y.right=Math.max(y.right,s+x),W.set(n,y)}if(!r.plush)return Q;let e=$.get(o);return e||(e=L("Shelf "+o),$.set(o,e)),e}const _=L(u?"Valance":"Joinery");function Y(o,t,s,M,e,n,y=a){const x=Math.floor(e+C*5+88)%X.length,R=r.plush&&(o===f||o===h),G=Math.abs(Math.floor(e+C+2*s))%5,U=R?(o===f?[r.coat,r.coat,"#dfac72",r.coat,"#e58d91"]:["#9699cf","#e19462","#efbc8f","#e19462","#95bdb0"])[G]:v==="photo"&&o==="Camera"?["#2b2528","#8b5633","#1b3738"][x%3]:X[x];R&&(n*=.93+.07*Math.cos(1.77*e+M),y+=.19*Math.sin(M*4+e+C)),r.plush?V(t,s,M,n*.455,n*.366,y):(s<1.18||u||t>26)&&V(t,s,M,n*.55,n*(o==="Album"?.22:.45),y),(t>26?se(10+Math.round(M/z),t,M,n):Math.abs(M)>m*.5-1&&!u?se(Math.sign(M)*(t<22?1:2),t,M,n):Q).add(o,t,s,M,U,n,y+Math.sin(e*4.91)*.102)}for(const o of[-1,1]){if(u){const e=m/3,n=o*e,y=v==="sweets"||v==="bakery"?[.56,1.38,2.24]:[.62,1.81];_.add("Trim",15.59,2.75,n,l,(e-.34)/2.34,a,.94,1),y.forEach((x,R)=>{for(const G of[-1.5,-.5,.5,1.5]){const U=Math.abs(G)<1?1.2:.91;if(r.plush){const N=Math.abs(G)<1==(o>0?R===0:R===1),j=(e-.51)*.236,Z=Math.min(N?1.87:1.34,j/(N?.36:.445),R?1.78:1.94);Y(!N&&R===0&&G*o>1?"Parcel":N?f:h,15.96+.069*Math.cos(G*3.6+o+R*2),x+.055,n+G*j,R*5+o+G+.5,Z,a-d*G*.19+.13*Math.sin(R+G));continue}const q=G*o<0?R%2?f:h:R===0&&e>3.5?"Parcel":R%2?h:f;Y(q,15.96+.071*Math.sin(G*3),x+.055,n+G*(e-.51)*.236,R*5+G+.5+3*o,U*(1+.09*Math.cos(R+G+o)),a-.16*G)}});continue}const t=o*m*.255;if(V(20.22,.197,t,2.59,3.8,a),o<0&&r.hall==="arcade"){const e=L("Plush rack");ae(e,t,!1),e.done()}else{if(I||_.add("Ticket",19.262,1.063,t,p,1.02),_.add("Table",20.22,0,t,l),_.add("Counter",19.134,.26,t,l,1.07,a,.675,1),I){const e=L("Travel");e.add("Portmanteau",19.57,1.063,t,"#713924",1.06),V(19.57,1.063,t,1.57,.92,a);for(const n of[-1,1])e.add(o===n?f:h,19.597,1.337,t+n*.241,o===n?r.coat:X[4+o+n],1.21,a+n*.114);e.done()}if(w){const e=L("Queue"+(o>0?" Right":""));for(const n of[-1,1])e.add("Balustrade",20.22,.2,t+n*.743,l,1.08,0,1.19,1);o<0&&e.add("Balustrade",19.036,.2,t,l,.717,a,1.19,1),e.done()}if(r.plush){for(const e of[-1,1]){if(I&&e<0)continue;const n=e<0?a:-a,y=20.22+e*.61;Y(f,y,1.063,t,4+o,1.87,n);for(const x of[-1,1])Y(h,y-e*.055,1.063,t+x*.485,5+o,1.12,n+d*x*e*.22)}for(const e of[-1,1])Y(h,20.22,1.063,t+e*.41,7+o,1.28,e>0?0:Math.PI)}else{const e=[f,h,o>0?f:"Parcel",h];for(const[n,y]of e.entries()){const x=n<2;Y(y,x?19.55:20.79,1.063,t+(n%2-.5)*.616,n+o*7,x?1.19:1.07,x?a:-a)}c&&o<0?_.add("Till",20.2,1.063,t,l,1.04,0):Y(v==="sweets"?"Waffle":f,20.2,1.063,t,7+o,1.35,o>0?Math.PI:0)}}const s=o<0?0:Math.PI;_.add("Library",18.44,.27,o*(m/2-.277),l,1.054,s,1.48,1.24),(c||w)&&(_.add("Paper",25.04,2.013,o*(m/2-.223),c?l:"#425c6c",2.65,s,3.58,1),c&&_.add("Ogee",18.44,3.096,o*(m/2-.912),l,1.08,s,1.028,1));const M=!r.plush&&(v==="photo"||v==="books");if(M)for(let e=0;e<4;e++){const n=24.42+e%2*1.097;_.add("Frame",n,1.34+Math.floor(e/2)*1.15,o*(m/2-.254),X[(C+e)%6],.909,s,1.047,1)}else _.add("Library",25.05,.27,o*(m/2-.277),l,1.01,s,1.48,1.14);for(let e=0;e<3;e++)for(let n=-1;n<=1;n++){const y=e*3+n+8+o;Y(r.plush?e===1?f:h:n===0==(e===1)?f:h,18.44+n*.63,.357+e*.858,o*(m/2-.595),y,r.plush?1.46:1.13,s),!M&&(!T||e!==0)&&Y(r.plush?e===1?h:f:n===0?"Parcel":"Album",25.05+n*.61,.357+e*.858,o*(m/2-.56),y+2,r.plush?1.38:1,s)}}if(!u){oe(_);for(let t=0;t<O;t++){const s=(t-(O-1)/2)*z;if(c||_.add("Counter",24.85,.204,s,l,(m-1.41)/O,a,1.03,1),c){if(t===(O-1)/2){const e=L("Hearth");ne(e),e.done()}else{const e=L(t===2?"Ogee":"Ogee Left");e.add("Ogee",24.91,3.129,s,l,z/2.4,a,1.042,1),e.add("Library",25.554,.319,s,"#f7cda4",z/2.4,a,1.47,1.209);for(const n of[-1,1])e.add("Trim",25.144,3.004,s+n*z*.239,"#ecd599",z/4.89,a,.423,.562);e.done();for(let n=0;n<3;n++){const y=.319+(n*.58+.059)*1.47;for(let x=-2;x<=2;x++){const R=n===2?x===0?"Bonbon":"Parcel":n===0?x%2?"Gateau":"Bonbon":x%2?"Waffle":"Bonbon";Y(R,25.215,y,s+x*z*.17,9+n*2+x+t,1.1+.062*Math.cos(x*2.31))}}}continue}if(w&&t!==(O-1)/2&&_.add("Frame",26.069,3.335,s,"#482f29",.947,a,.584,1),w&&t===(O-1)/2){const e=L("Studio");ie(e);for(const n of[-1,1]){for(const y of[0,1]){const x=n*z*.239;e.add("Frame",26.138,1.766+y*.656,x,X[3+n+y],.697,a,.586,1)}e.add("Till",25.139,1.32,n*.878,l,1.23)}e.done();continue}if(t===(O-1)/2){_.add(v==="sweets"||v==="bakery"?"Rosette":"Cartouche",26.345,1.32,s,new H(2+C/32,0,0),z/2.4,a,1.01,1);continue}_.add("Library",26.36,1.32,s,l,z/2.4,a,1,1),r.plush&&_.add("Trim",26.016,3.123,s,t%2?p:l,z/2.36,a,.56,.71);const M=Math.max(3,Math.floor((z-.3)/.56));for(let e=0;e<3;e++)for(let n=0;n<M;n++){const y=n+e*M+t*7;let x=(y+e)%3===1?f:h;r.plush?x=Math.abs(n-(M-1)*.5)<1!==((e+t+C)%2===0)?f:h:v==="books"&&e===0&&(x=n%3?"Album":"Parcel"),v==="sweets"&&e===2&&(x=n%2?"Parcel":"Bonbon"),v==="sweets"&&e===1&&(x=n%3?f:"Gateau"),v==="sweets"&&e===0&&(x=n%2?"Gateau":f),v==="bakery"&&e===2&&(x="Parcel"),v==="photo"&&(x=e===1?n%2?"Camera":"Album":(n+e/2)%2?"Record":"Album"),Y(x,26.085+(r.plush?.044*Math.cos(y*2.21):0),1.38+e*.58,s+((n+.5)/M-.5)*z*.86,y,r.plush?1.21:.92+.09*Math.sin(y*7))}}if(!c&&!w&&_.add("Till",25.219,1.32,1.33,p),!c&&!w)for(let t=-1;t<=1;t++)Y(r.plush?t===0?f:h:v==="sweets"?"Bonbon":t===0?"Parcel":"Case",25.325,1.32,(I?-1.06:-2.02)+t*.524,9+t,r.plush&&t===0?1.47:1.027);if(v==="sweets"&&!c)for(let t=0;t<O;t++)_.add("Trim",25.821,3.105,(t-(O-1)/2)*z,l,z/2.333,a,1,1);const o=L("Lamps");if(I){const t=Math.min(3.47,(m-1.42)/3);for(const s of[-1,1])_.add("Portmanteau",25.206,1.32,s*t,"#6b3934",1.19,a+s*.13),_.add("Frame",25.155,1.895,s*t,X[2+s],.603,a+s*.13,.602,1),_.add("Ogee",24.77,3.24,s*t,"#5c3225",t/2.4,a,.712,.87),o.add("Lustre",22.987,3.116,s*t,l,.62,a,.755,.72);_.add("Ogee",24.77,3.24,0,"#57301b",t/2.4,a,.712,.87)}if(c||w)for(const t of[-1,1])o.add("Lustre",23.6,3.06,t*m*.246,p,.681,a,.82,.681);for(const t of c||w?[19.07]:[18.94,23.28])o.add("Lustre",t,2.878,0,p,v==="photo"?.8:1.02,a,1,1);if(c)for(const t of[-1,1])o.add("Ceiling",21.81,3.803,t*m*.24,"#ecc695",m/5.16,a,1,3.94);else for(let t=0;t<4;t++)for(let s=0;s<4;s++)o.add("Ceiling",18.012+t*2.442,3.813,(s-1.5)*m/4,p,m/10,a,1,.979);o.done()}if(D.length){const o=new J(A.geometry,A.material,D.length);D.forEach((t,s)=>o.setMatrixAt(s,t)),o.renderOrder=1,b.add(o)}return $.forEach(o=>o.done()),Q.done(),_.done(),b}async function De(r,C,S,B){const{scene:i}=await Ce.parseAsync(S,""),A=new Map;i.updateMatrixWorld(!0),i.traverse(p=>{if(p instanceof ee){p.material.dispose();const k=p.userData.ranges,P=p.geometry;if(!Array.isArray(k)||!P.index)throw Error("Missing boutique part ranges");let f=0,h=0;for(const[c,w,I]of k){if(!Number.isInteger(w)||w<1||!Number.isInteger(I)||I<3||I%3||A.has(c)||f+w>P.attributes.position.count||h+I>P.index.count)throw Error("Invalid boutique part "+c);const D=new me;for(const[L,F]of Object.entries(P.attributes)){if(F instanceof le){const O=F.data.stride,z=new xe(F.array.subarray(f*O,(f+w)*O),O);D.setAttribute(L,new le(z,F.itemSize,F.offset,F.normalized));continue}D.setAttribute(L,new ce(F.array.subarray(f*F.itemSize,(f+w)*F.itemSize),F.itemSize,F.normalized))}const W=P.index.array.slice(h,h+I);for(let L=0;L<I;L++)if(W[L]-=f,W[L]>=w)throw Error("Invalid boutique index "+c);D.setIndex(new ce(W,1));const V=new ee(D,p.material);V.matrixWorld.copy(p.matrixWorld),A.set(c,V),f+=w,h+=I}if(f!==P.attributes.position.count||h!==P.index.count)throw Error("Incomplete boutique stream");P.dispose()}});const g=()=>A.forEach(p=>p.geometry.dispose());for(const p of["Frame","Parcel","Cartouche","Ticket","Border","Pastry","Waffle","Coat","Finial","Gondola","RailCap","Pip","Clover","Camera","Bonbon","Gateau","Marmalade","Album","Case","Record","Library","Till","Table","Rosette","Trim","Ceiling","Lustre","Counter","Ogee","Hearth","LookingGlass","Balustrade","Paper","Portmanteau","Studio"])if(!A.has(p))throw g(),Error("Missing boutique mesh "+p);const T=ze(C,B),m=Re(T),d=Se(A.get("Coat").matrixWorld,B),E=new ee(new we,new Me({transparent:!0,depthWrite:!1,vertexShader:`varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 point;
      void main(){gl_FragColor=vec4(.083,.038,.021,.365*(1.-smoothstep(.08,.97,dot(point,point))));}`})),v=["window","room","aisle"],u=new Map;function b(p,k){d.drop(p),r.remove(p),p.traverse(P=>{P instanceof J&&P.dispose()}),u.delete(k)}let a=1/0,l=1/0;return{frame(p,k){for(const[P,f]of u){if(!f.visible||P%3!==1)continue;const h=C[Math.floor(P/3)];if(!h.plush)continue;const c=p*h.side,w=k-h.z,I=h.width/6+.19;for(const D of f.children){const W=f.userData.shelves.get(D.name);if(!W)continue;if(c>=15||c<0||Math.abs(w)>h.width*.5){D.visible=!0;continue}const V=(16.22-c)/(W.near-c),L=(16.22-c)/(W.far-c),F=w+Math.min((W.left-w)*V,(W.left-w)*L),O=w+Math.max((W.right-w)*V,(W.right-w)*L);D.visible=F<=I&&O>=-I}}},move(p,k){var f;if((p-a)**2+(k-l)**2<.09)return;a=p,l=k;const P=Math.abs(p)>17?(f=C.find(h=>h.side*p>0&&Math.abs(k-h.z)<=h.width*.5))==null?void 0:f.hall:void 0;C.forEach((h,c)=>{const w=p*h.side,I=Math.abs(k-h.z)-h.width/2,D=w>=7&&w<28&&I<(w>17?1.6:-1.1);for(const[W,V]of v.entries()){const L=c*3+W,F=u.get(L),O=V==="window"?w>=4&&w<17.6&&I<4.35:V==="room"?D:!D&&w>17&&P===h.hall&&I<10;if(F)w<0||I>15?b(F,L):F.visible=O;else if(O){const z=Ee(h,c,A,m,d,E,V,B);u.set(L,z),r.add(z)}}}),d.move(p,k)},dispose(){u.forEach(b),d.dispose(),g(),m.dispose(),E.geometry.dispose(),E.material.dispose(),T.dispose()}}}export{De as makeBoutique};
