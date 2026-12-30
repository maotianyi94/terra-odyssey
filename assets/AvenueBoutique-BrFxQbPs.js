import{C as N,i as K,V as te,D as ue,d as he,e as ve,L as ge,M as de,I as J,f as pe,F as ye,b as ee,ah as re,X as be,u as le,ap as xe,m as we,ao as Me,s as ke,a9 as ce}from"./three-DxqclwE4.js";import{e as Pe}from"./ShanghaiPark-Dhb0t1CW.js";import"./index-C4-KxPw1.js";import"./WorldArchitectures-DEt2XW7N.js";import"./courtPlan-C_Pw0_-G.js";import"./ParkPlan-B9NfqrCa.js";import"./parkGrounds-TGCSqPqm.js";function Ce(){const S=new Uint8Array(65536),z=new Float32Array(128*128);let B=31704;const i=()=>((B=Math.imul(B,1664525)+1013904223)>>>0)/4294967296,P=(f,r)=>(f&127)+128*(r&127);for(let f=0;f<5200;f++){const r=i()*128,R=i()*128,v=5+i()*12,p=i()*.5-.25,g=i()-.43;for(let a=0;a<v;a++){const s=r+p*a,m=Math.sin(Math.PI*a/v)*g;z[P(s,R+a)]+=m*(1-s%1),z[P(s+1,R+a)]+=m*(s%1)}}const h=f=>Math.max(0,Math.min(255,Math.round(128+140*f)));for(let f=0;f<128;f++)for(let r=0;r<128;r++){const R=P(r,f);S[4*R]=h(z[P(r-1,f)]-z[P(r+1,f)]),S[4*R+1]=h(2*(z[P(r,f-1)]-z[P(r,f+1)])),S[4*R+2]=h(z[R]-.15),S[4*R+3]=Math.floor(256*i())}const w=new ue(S,128,128);return w.wrapS=w.wrapT=he,w.magFilter=ve,w.minFilter=ge,w.generateMipmaps=!0,w.needsUpdate=!0,w}function fe(c,S,z){const B=new de({map:c,vertexColors:!0});return B.name=z?"Plush · loft":"Plush · brushed",B.customProgramCacheKey=()=>"plush-v1",B.onBeforeCompile=i=>{i.uniforms.pattern={value:S},i.uniforms.layers={value:z};const P=`varying vec3 panel, dye, axisY, localN;
    flat varying float loft, kind;
`;i.vertexShader=P+`uniform mat4 pattern; uniform float layers;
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
    `),i.fragmentShader=P+i.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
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
    `)},B}function Te(c){const S=new pe,z=c.index,B=[],i=new Map,P=[],h=[],w=[],f=[],r=c.attributes,R=r.position.count;for(let p=0;p<R;p++){for(const[g,a]of[["position",P],["normal",h],["color",w]]){const s=r[g];a.push(s.getX(p),s.getY(p),s.getZ(p))}f.push(r.uv.getX(p),r.uv.getY(p))}function v(p,g){const a=Math.min(p,g)*R+Math.max(p,g),s=i.get(a);if(s!==void 0)return s;const m=P.length/3;i.set(a,m);for(let u=0;u<2;u++)f.push(.5*(f[p*2+u]+f[g*2+u]));p*=3,g*=3;let x=0,M=0,d=0;for(let u=0;u<3;u++){const k=P[g+u]-P[p+u];x+=k*h[p+u],M+=k*h[g+u],d+=(h[p+u]+h[g+u])**2}const y=1/Math.sqrt(Math.max(d,1e-8));for(let u=0;u<3;u++){const k=h[p+u],E=h[g+u];P.push(.5*(P[p+u]+P[g+u])+(d>2?.105*(M*E-x*k):0)),h.push((k+E)*y),w.push(.5*(w[p+u]+w[g+u]))}return m}for(let p=0;p<z.count;p+=3){const g=z.getX(p),a=z.getX(p+1),s=z.getX(p+2),m=v(g,a),x=v(a,s),M=v(s,g);B.push(g,m,M,m,a,x,M,x,s,m,x,M)}S.setIndex(B);for(const[p,g]of[["position",P],["normal",h],["color",w],["uv",f]])S.setAttribute(p,new ye(g,p==="uv"?2:3));return S}function Ae(c,S){const z=Ce(),B=S?2:3,i=fe(z,c,0),P=fe(z,c,B),h=new Map,w=new Map,f=new N(-1,-1,-1);let r=[];function R(v,p){for(const g of v.slots){const{mesh:a,index:s,color:m,matrix:x}=g;if(a.setColorAt(s,p?f:m),a.instanceColor.needsUpdate=!0,!p){g.near.removeFromParent(),g.near.dispose(),g.near=void 0;continue}let M=w.get(a.geometry);M||(M=Te(a.geometry),w.set(a.geometry,M));const d=g.near=new J(M,P,B+1);d.name=a.name+" · loft";for(let y=0;y<=B;y++)d.setMatrixAt(y,x),d.setColorAt(y,m);d.computeBoundingSphere(),d.boundingSphere.radius+=.025,a.parent.add(d)}}return{material(v){return["Pip","Clover","Marmalade","Coat","RailCap"].includes(v)?i:void 0},register(v,p,g){const a=new Map,s=c.clone().invert(),m=new K;for(const x of p)if(!(x.material!==i||x.name==="RailCap"))for(let M=0;M<x.count;M++){const d=new K,y=new N;x.getMatrixAt(M,d),x.getColorAt(M,y),m.multiplyMatrices(d,s);const u=new te(0,.224,.042).applyMatrix4(m);u.z+=g;const k=u.toArray().join("/"),E=a.get(k)??{center:u,radius:m.getMaxScaleOnAxis()*.143,slots:[],score:0};E.slots.push({mesh:x,index:M,matrix:d,color:y}),a.set(k,E)}if(a.size){const x=h.get(v)??[];x.push(...a.values()),h.set(v,x)}},move(v,p){const g=[];for(const[s,m]of h)if(s.visible)for(const x of m){const M=x.center,d=Math.hypot(M.x-v,M.y-1.56,M.z-p)-x.radius,y=r.includes(x);d<(y?1.66:1.5)&&(x.score=d-1.6*x.radius-(y?.085:0),g.push(x))}const a=g.sort((s,m)=>s.score-m.score).slice(0,S?1:2);for(const s of r)a.includes(s)||R(s,!1);for(const s of a)r.includes(s)||R(s,!0);r=a},drop(v){const p=h.get(v);p&&(r=r.filter(g=>p.includes(g)?(R(g,!1),!1):!0),h.delete(v))},dispose(){for(const v of r)R(v,!1);r=[],h.clear();for(const v of w.values())v.dispose();w.clear(),i.dispose(),P.dispose(),z.dispose()}}}const me={sweets:["#da9988","#933e48","Bonbon","Gateau"],bakery:["#93562f","#432737","Pastry","Gateau"],photo:["#542e23","#244440","Camera","Album"],rail:["#682c21","#213d40","Pip","Clover"],gift:["#763c24","#541e2b","Clover","Marmalade"],toy:["#297074","#7f2827","Marmalade","Pip"],books:["#3d503d","#522932","Album","Record"]},q=["#943539","#227679","#e7a45c","#893650","#455673","#bc663d","#689779","#583746"];function Se(c,S){const z=document.createElement("canvas"),B=S?.5:1;z.width=2048*B,z.height=2048*B;const i=z.getContext("2d");i.scale(B,B);for(let h=0;h<32;h++){const w=c[h-6],f=w?me[w.stock][1]:["#362622","#f8debd","#194156","#213e3a","#9d392e","#f5dbb2"][h];i.save(),i.translate(h%4*512,Math.floor(h/4)*256),i.fillStyle=f??["#2f5267","#a36948","#773237","#324f41","#833b3a","#303849"][h-26],i.fillRect(0,0,512,256),i.strokeStyle=h===1?"#782637":"#edc887";for(const r of[8,16])i.lineWidth=r===8?4:1.5,i.strokeRect(r,r,512-r*2,256-r*2);if(h===2||h===4||h===5||h>=26){i.fillStyle="#f9c67d",i.beginPath(),i.arc(h%2?151:318,97,56,0,Math.PI*2),i.fill();for(let r=0;r<3;r++){i.fillStyle=["#709498","#3a6c71","#152f41"][r],i.beginPath(),i.moveTo(19,230);for(let R=19;R<=493;R+=6)i.lineTo(R,120+r*37-32*Math.sin(R*.018+r+h)-12*Math.cos(R*.036));i.lineTo(493,236),i.lineTo(19,236),i.fill()}}if(h>=26){i.fillStyle="#112232";for(let r=0;r<13;r++){const R=23+49*Math.abs(Math.cos(h*r));i.fillRect(53+r*31,207-R,24,R)}i.fillStyle="#fff1ca",i.font="26px Georgia",i.fillText(["THEATRE","EXPOSITION","RAILWAY","HARBOUR","AVENUE","STUDIO"][h-26],51,65),i.restore();continue}if((w==null?void 0:w.stock)==="photo"){i.fillStyle="#fce4b2",i.fillRect(11,11,490,234),i.fillStyle="#49201d",i.textAlign="center",i.font="bold 60px serif",i.fillText(w.name,256,122),i.font="bold 33px Georgia",i.fillText(w.caption,256,190),i.restore();continue}i.textAlign="center",i.fillStyle=h===1?"#913742":"#ffdfa2",i.font="bold 24px Georgia,serif",i.fillText("✦     S H A N G H A I     ✦",256,65),i.font=(h===1?"italic ":"")+"bold 66px Georgia,serif",i.fillText((w==null?void 0:w.caption)??["ATELIER","Bonbons","VOYAGE","1 • 9 • 1 • 6","STEREO","AVENUE"][h],256,h===2?216:153,440),h!==2&&(i.font="italic 29px Georgia,serif",i.fillText((w==null?void 0:w.name)??"—    Avenue M    —",256,207)),i.restore()}const P=new Me(z);return P.colorSpace=ke,P.flipY=!1,P}function ze(c){const S=new de({map:c,vertexColors:!0,roughness:.6});return S.onBeforeCompile=z=>{const B=`varying vec3 vStockPos, vPigment, vTint;
`;z.vertexShader=B+z.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vStockPos=(instanceMatrix*vec4(position,1.)).xyz;
      vPigment=color.rgb*clamp(.946+.095*normal.y,.76,1.); vTint=instanceColor;
    `),z.fragmentShader=B+z.fragmentShader.replace("#include <color_fragment>","").replace("#include <map_fragment>",`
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
      `)},S}function Re(c,S,z,B,i,P,h,w){const{width:f,side:r,z:R,stock:v}=c,p=h==="window",g=new ce;g.name=(p?"Showcase · ":"Avenue · ")+c.caption,g.position.z=R;const a=-r*Math.PI/2,[s,m,x,M]=me[v],d=c.plush??(c.hall==="ice"?"Waffle":x),y=c.plush?d==="Pip"?"Clover":d==="Clover"?"Marmalade":"Pip":c.hall==="ice"?"Bonbon":M,u=r===1&&c.i===8,k=v==="photo",E=c.hall==="arcade"&&(c.i===5||c.i===9||c.i===8),V=[],U=(o,e,l,C,t,n)=>{V.push(new K().makeRotationY(n).multiply(new K().makeRotationX(-Math.PI/2)).scale(new te(C,t,1)).setPosition(r*o,e+.004,l))};function _(o){const e=new Map,l=new ce;l.name=o+" · "+r+"/"+c.i,g.add(l);function C(n,A,b,L,G,D=1,Y=a,X=D,H=D){const Z=new K().makeRotationY(Y).scale(new te(D,X,H)).setPosition(r*A,b,L);(n==="Clover"||n==="Pip"||n==="Marmalade")&&C("Coat",A,b,L,G,D,Y,X,H),v==="rail"&&n==="Pip"&&C("RailCap",A,b,L,G,D,Y,X,H),Z.multiply(z.get(n).matrixWorld);const se=e.get(n)??[];se.push([Z,new N(G)]),e.set(n,se)}function t(){const n=[];for(const[A,b]of e){const L=new J(z.get(A).geometry,i.material(A)??B,b.length);L.name=A,b.forEach(([G,D],Y)=>{L.setMatrixAt(Y,G),L.setColorAt(Y,D)}),L.computeBoundingSphere(),l.add(L),L.material!==B&&n.push(L)}n.length&&i.register(g,n,R)}return{add:C,done:t}}const O=f-1.68,I=f>=12?5:3,T=O/I;function j(o){if(c.hall==="arcade")o.add("Border",21.66,.207,0,new N(0,2,0),f-.44,a,1,9.89);else if(u||k){const e=u?new N(2,0,0):new N(0,0,2);o.add("Border",21.66,.207,0,e,f-.44,a,1,9.89)}else o.add("Border",21.91,.207,0,m,f-2.15,a,1,2.8)}function oe(o,e,l){o.add("Gondola",20.22,0,e,s);for(const C of[-1,1])for(const t of[-1,1])o.add("Finial",20.22+C*.765,0,e+t*.823,s);for(const C of[-1,1])for(let t=l?2:0;t<3;t++){const n=.47+t*.495;for(const A of[-1,0,1]){const b=t===2||t===1&&!A,L=b?d:y,G=t===2?(A===0?1.53:1.24)*(L==="Clover"?.77:1):1.04,D=20.22+C*(t===2?.323:.445),Y=e+A*.478,X=-C*a-.085*A*r*C;o.add(L,D,n,Y,b?c.coat:q[S%5+t],G,X),l||U(D,n,Y,G*.437,G*.392,X)}}}function ae(o){for(const e of[-1,1])o.add("Paper",25.604,2,e*(T*.5+.26),s,.33,a,3.57,1),o.add("Rosette",25.457,3.076,e*(T*.5+.21),new N(2+S/32,0,0),.176,a,.274,.53);o.add("Paper",25.61,2,0,s,T+.29,a,3.58,1),o.add("Hearth",25.38,.316,0,s,1.146,a,1,1),o.add("LookingGlass",25.43,1.972,0,new N(4,0,0),1.186,a,1,1)}function ne(o){o.add("Studio",26.341,1.32,0,new N(2+S/32,0,0),T/2.4,a,1,1)}if(h==="aisle"){g.name="Connecting aisle · "+c.caption;const o=_("Through door");for(const e of[-1,1]){const l=e*f*.255;if(e<0&&c.hall==="arcade"){oe(o,l,!0);continue}o.add("Table",20.22,0,l,s),o.add(d,20.76,1.063,l,c.coat??q[(S+4+e)%8],c.plush?1.58:1.12,-a),E?o.add(d,19.57,1.337,l,c.coat,1.29):o.add(y,19.6,1.063,l,q[(S+2+e)%8],1.16,a)}if(j(o),u||k)for(const e of[-1,1])o.add("Lustre",23.6,3.06,e*f*.246,m,.681,a,.82,.681);else o.add("Lustre",23.28,2.878,0,m,.96,a,1,1);u?ae(o):k?ne(o):o.add(v==="sweets"||v==="bakery"?"Rosette":"Cartouche",26.345,1.32,0,new N(2+S/32,0,0),T/2.4,a,1.01,1);for(const e of[-1,1]){const l=(O-T)/2;if(u){o.add("Ogee",24.91,3.129,e*T,s,T/2.4,a,1.042,1),o.add("Library",25.554,.319,e*T,"#f7cda4",T/2.4,a,1.47,1.209);for(let C=0;C<3;C++)for(let t=-1;t<=1;t++)o.add(C===2?"Parcel":"Bonbon",25.215,.319+(C*.58+.059)*1.47,e*T+t*T*.27,q[3+t+C],1.06);continue}k&&o.add("Balustrade",20.22,.2,e*(f*.255-.743),s,1.08,0,1.19,1),E&&e>0&&o.add("Portmanteau",19.57,1.063,e*f*.255,"#713924",1.06),o.add("Library",26.36,1.32,e*(T+l)*.5,s,l/2.4,a,1,1);for(let C=-1;C<=1;C++)for(let t=0;t<3;t++)o.add(c.plush?t===1?d:y:"Album",26.085,1.38+.58*t,e*(T+l)*.5+C*l*.277,q[(t+S+4+C)%8],1)}return o.done(),g}const Q=_(p?"Window":"Goods"),$=new Map;function ie(o){if(!c.plush)return Q;let e=$.get(o);return e||(e=_("Shelf "+o),$.set(o,e)),e}const F=_(p?"Valance":"Joinery");function W(o,e,l,C,t,n,A=a){const b=(t+S*5+88)%q.length,L=c.plush&&o===d?c.coat:v==="photo"&&o==="Camera"?["#2b2528","#8b5633","#1b3738"][b%3]:q[b];c.plush?U(e,l,C,n*.455,n*.366,A):(l<1.18||p||e>26)&&U(e,l,C,n*.55,n*(o==="Album"?.22:.45),A),(e>26?ie(10+Math.round(C/T)):Math.abs(C)>f*.5-1&&!p?ie(Math.sign(C)*(e<22?1:2)):Q).add(o,e,l,C,L,n,A+Math.sin(t*4.91)*.102)}for(const o of[-1,1]){if(p){const t=f/3,n=o*t,A=v==="sweets"||v==="bakery"?[.56,1.38,2.24]:[.62,1.81];F.add("Trim",15.59,2.75,n,s,(t-.34)/2.34,a,.94,1),A.forEach((b,L)=>{for(const G of[-1.5,-.5,.5,1.5]){const D=Math.abs(G)<1?1.2:.91;if(c.plush){const X=Math.abs(G)<1==(L===0),H=(t-.51)*.236,Z=Math.min(X?1.87:1.34,H/(X?.36:.445),L?1.78:1.94);W(X?d:y,15.94,b+.055,n+G*H,L*5+o+G+.5,Z,a-r*G*.11);continue}const Y=G*o<0?L%2?d:y:L===0&&t>3.5?"Parcel":L%2?y:d;W(Y,15.94,b+.055,n+G*(t-.51)*.236,L*5+G+.5+3*o,D)}});continue}const e=o*f*.255;if(U(20.22,.197,e,2.59,3.8,a),o<0&&c.hall==="arcade"){const t=_("Plush rack");oe(t,e,!1),t.done()}else{if(E||F.add("Ticket",19.262,1.063,e,m,1.02),F.add("Table",20.22,0,e,s),F.add("Counter",19.134,.26,e,s,1.07,a,.675,1),E){const t=_("Travel");t.add("Portmanteau",19.57,1.063,e,"#713924",1.06),U(19.57,1.063,e,1.57,.92,a);for(const n of[-1,1])t.add(o===n?d:y,19.597,1.337,e+n*.241,o===n?c.coat:q[4+o+n],1.21,a+n*.114);t.done()}if(k){const t=_("Queue"+(o>0?" Right":""));for(const n of[-1,1])t.add("Balustrade",20.22,.2,e+n*.743,s,1.08,0,1.19,1);o<0&&t.add("Balustrade",19.036,.2,e,s,.717,a,1.19,1),t.done()}if(c.plush){for(const t of[-1,1]){if(E&&t<0)continue;const n=t<0?a:-a,A=20.22+t*.61;W(d,A,1.063,e,4+o,1.87,n);for(const b of[-1,1])W(y,A-t*.055,1.063,e+b*.485,5+o,1.12,n+r*b*t*.22)}for(const t of[-1,1])W(y,20.22,1.063,e+t*.41,7+o,1.28,t>0?0:Math.PI)}else{const t=[d,y,o>0?d:"Parcel",y];for(const[n,A]of t.entries()){const b=n<2;W(A,b?19.55:20.79,1.063,e+(n%2-.5)*.616,n+o*7,b?1.19:1.07,b?a:-a)}u&&o<0?F.add("Till",20.2,1.063,e,s,1.04,0):W(v==="sweets"?"Waffle":d,20.2,1.063,e,7+o,1.35,o>0?Math.PI:0)}}const l=o<0?0:Math.PI;F.add("Library",18.44,.27,o*(f/2-.277),s,1.054,l,1.48,1.24),(u||k)&&(F.add("Paper",25.04,2.013,o*(f/2-.223),u?s:"#425c6c",2.65,l,3.58,1),u&&F.add("Ogee",18.44,3.096,o*(f/2-.912),s,1.08,l,1.028,1));const C=!c.plush&&(v==="photo"||v==="books");if(C)for(let t=0;t<4;t++){const n=24.42+t%2*1.097;F.add("Frame",n,1.34+Math.floor(t/2)*1.15,o*(f/2-.254),q[(S+t)%6],.909,l,1.047,1)}else F.add("Library",25.05,.27,o*(f/2-.277),s,1.01,l,1.48,1.14);for(let t=0;t<3;t++)for(let n=-1;n<=1;n++){const A=t*3+n+8+o;W(c.plush?t===1?d:y:n===0==(t===1)?d:y,18.44+n*.63,.357+t*.858,o*(f/2-.595),A,c.plush?1.46:1.13,l),!C&&(!w||t!==0)&&W(c.plush?t===1?y:d:n===0?"Parcel":"Album",25.05+n*.61,.357+t*.858,o*(f/2-.56),A+2,c.plush?1.38:1,l)}}if(!p){j(F);for(let e=0;e<I;e++){const l=(e-(I-1)/2)*T;if(u||F.add("Counter",24.85,.204,l,s,(f-1.41)/I,a,1.03,1),u){if(e===(I-1)/2){const t=_("Hearth");ae(t),t.done()}else{const t=_(e===2?"Ogee":"Ogee Left");t.add("Ogee",24.91,3.129,l,s,T/2.4,a,1.042,1),t.add("Library",25.554,.319,l,"#f7cda4",T/2.4,a,1.47,1.209);for(const n of[-1,1])t.add("Trim",25.144,3.004,l+n*T*.239,"#ecd599",T/4.89,a,.423,.562);t.done();for(let n=0;n<3;n++){const A=.319+(n*.58+.059)*1.47;for(let b=-2;b<=2;b++){const L=n===2?b===0?"Bonbon":"Parcel":n===0?b%2?"Gateau":"Bonbon":b%2?"Waffle":"Bonbon";W(L,25.215,A,l+b*T*.17,9+n*2+b+e,1.1+.062*Math.cos(b*2.31))}}}continue}if(k&&e!==(I-1)/2&&F.add("Frame",26.069,3.335,l,"#482f29",.947,a,.584,1),k&&e===(I-1)/2){const t=_("Studio");ne(t);for(const n of[-1,1]){for(const A of[0,1]){const b=n*T*.239;t.add("Frame",26.138,1.766+A*.656,b,q[3+n+A],.697,a,.586,1)}t.add("Till",25.139,1.32,n*.878,s,1.23)}t.done();continue}if(e===(I-1)/2){F.add(v==="sweets"||v==="bakery"?"Rosette":"Cartouche",26.345,1.32,l,new N(2+S/32,0,0),T/2.4,a,1.01,1);continue}F.add("Library",26.36,1.32,l,s,T/2.4,a,1,1);const C=Math.max(3,Math.floor((T-.3)/.56));for(let t=0;t<3;t++)for(let n=0;n<C;n++){const A=n+t*C+e*7;let b=(A+t)%3===1?d:y;c.plush?b=t===1||t===2&&e%2?d:y:v==="books"&&t===0&&(b=n%3?"Album":"Parcel"),v==="sweets"&&t===2&&(b=n%2?"Parcel":"Bonbon"),v==="sweets"&&t===1&&(b=n%3?d:"Gateau"),v==="sweets"&&t===0&&(b=n%2?"Gateau":d),v==="bakery"&&t===2&&(b="Parcel"),v==="photo"&&(b=t===1?n%2?"Camera":"Album":(n+t/2)%2?"Record":"Album"),W(b,26.085,1.38+t*.58,l+((n+.5)/C-.5)*T*.86,A,c.plush?1.21:.92+.09*Math.sin(A*7))}}if(!u&&!k&&F.add("Till",25.219,1.32,1.33,m),!u&&!k)for(let e=-1;e<=1;e++)W(c.plush?e===0?d:y:v==="sweets"?"Bonbon":e===0?"Parcel":"Case",25.325,1.32,(E?-1.06:-2.02)+e*.524,9+e,c.plush&&e===0?1.47:1.027);if(v==="sweets"&&!u)for(let e=0;e<I;e++)F.add("Trim",25.821,3.105,(e-(I-1)/2)*T,s,T/2.333,a,1,1);const o=_("Lamps");if(E){const e=Math.min(3.47,(f-1.42)/3);for(const l of[-1,1])F.add("Portmanteau",25.206,1.32,l*e,"#6b3934",1.19,a+l*.13),F.add("Frame",25.155,1.895,l*e,q[2+l],.603,a+l*.13,.602,1),F.add("Ogee",24.77,3.24,l*e,"#5c3225",e/2.4,a,.712,.87),o.add("Lustre",22.987,3.116,l*e,s,.62,a,.755,.72);F.add("Ogee",24.77,3.24,0,"#57301b",e/2.4,a,.712,.87)}if(u||k)for(const e of[-1,1])o.add("Lustre",23.6,3.06,e*f*.246,m,.681,a,.82,.681);for(const e of u||k?[19.07]:[18.94,23.28])o.add("Lustre",e,2.878,0,m,v==="photo"?.8:1.02,a,1,1);if(u)for(const e of[-1,1])o.add("Ceiling",21.81,3.803,e*f*.24,"#ecc695",f/5.16,a,1,3.94);else for(let e=0;e<4;e++)for(let l=0;l<4;l++)o.add("Ceiling",18.012+e*2.442,3.813,(l-1.5)*f/4,m,f/10,a,1,.979);o.done()}if(V.length){const o=new J(P.geometry,P.material,V.length);V.forEach((e,l)=>o.setMatrixAt(l,e)),o.renderOrder=1,g.add(o)}return $.forEach(o=>o.done()),Q.done(),F.done(),g}async function Oe(c,S,z,B){const{scene:i}=await Pe.parseAsync(z,""),P=new Map;i.updateMatrixWorld(!0),i.traverse(m=>{if(m instanceof ee){m.material.dispose();const x=m.userData.ranges,M=m.geometry;if(!Array.isArray(x)||!M.index)throw Error("Missing boutique part ranges");let d=0,y=0;for(const[u,k,E]of x){if(!Number.isInteger(k)||k<1||!Number.isInteger(E)||E<3||E%3||P.has(u)||d+k>M.attributes.position.count||y+E>M.index.count)throw Error("Invalid boutique part "+u);const V=new pe;for(const[O,I]of Object.entries(M.attributes)){if(I instanceof re){const T=I.data.stride,j=new be(I.array.subarray(d*T,(d+k)*T),T);V.setAttribute(O,new re(j,I.itemSize,I.offset,I.normalized));continue}V.setAttribute(O,new le(I.array.subarray(d*I.itemSize,(d+k)*I.itemSize),I.itemSize,I.normalized))}const U=M.index.array.slice(y,y+E);for(let O=0;O<E;O++)if(U[O]-=d,U[O]>=k)throw Error("Invalid boutique index "+u);V.setIndex(new le(U,1));const _=new ee(V,m.material);_.matrixWorld.copy(m.matrixWorld),P.set(u,_),d+=k,y+=E}if(d!==M.attributes.position.count||y!==M.index.count)throw Error("Incomplete boutique stream");M.dispose()}});const h=()=>P.forEach(m=>m.geometry.dispose());for(const m of["Frame","Parcel","Cartouche","Ticket","Border","Pastry","Waffle","Coat","Finial","Gondola","RailCap","Pip","Clover","Camera","Bonbon","Gateau","Marmalade","Album","Case","Record","Library","Till","Table","Rosette","Trim","Ceiling","Lustre","Counter","Ogee","Hearth","LookingGlass","Balustrade","Paper","Portmanteau","Studio"])if(!P.has(m))throw h(),Error("Missing boutique mesh "+m);const w=Se(S,B),f=ze(w),r=Ae(P.get("Coat").matrixWorld,B),R=new ee(new xe,new we({transparent:!0,depthWrite:!1,vertexShader:`varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 point;
      void main(){gl_FragColor=vec4(.083,.038,.021,.365*(1.-smoothstep(.08,.97,dot(point,point))));}`})),v=["window","room","aisle"],p=new Map;function g(m,x){r.drop(m),c.remove(m),m.traverse(M=>{M instanceof J&&M.dispose()}),p.delete(x)}let a=1/0,s=1/0;return{move(m,x){var d;if((m-a)**2+(x-s)**2<.09)return;a=m,s=x;const M=Math.abs(m)>17?(d=S.find(y=>y.side*m>0&&Math.abs(x-y.z)<=y.width*.5))==null?void 0:d.hall:void 0;S.forEach((y,u)=>{const k=m*y.side,E=Math.abs(x-y.z)-y.width/2,V=k>=7&&k<28&&E<(k>17?1.6:-1.1);for(const[U,_]of v.entries()){const O=u*3+U,I=p.get(O),T=_==="window"?k>=4&&k<17.6&&E<4.35:_==="room"?V:!V&&k>17&&M===y.hall&&E<10;if(I)k<0||E>15?g(I,O):I.visible=T;else if(T){const j=Re(y,u,P,f,r,R,_,B);p.set(O,j),c.add(j)}}}),r.move(m,x)},dispose(){p.forEach(g),r.dispose(),h(),f.dispose(),R.geometry.dispose(),R.material.dispose(),w.dispose()}}}export{Oe as makeBoutique};
