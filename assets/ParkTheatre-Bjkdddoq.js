var k=Object.defineProperty;var M=(a,e,o)=>e in a?k(a,e,{enumerable:!0,configurable:!0,writable:!0,value:o}):a[e]=o;var t=(a,e,o)=>M(a,typeof e!="symbol"?e+"":e,o);import{a4 as h,a0 as S,aU as x,aV as P,a9 as y,aH as _,am as N,a$ as C,b2 as F,b1 as j,a_ as T,b0 as L,a2 as m,D as U,k as $,a3 as A,c as I,d as E}from"./three-DsprieJM.js";import{h as G}from"./index-Bx_5IhnE.js";function R(a){return()=>(a=a*16807%2147483647)/2147483647}function B(){const a=R(3101),e=256,o=new Uint8Array(e*e);for(let i=4;i<=e;i*=2){const v=Float32Array.from({length:i*i},a),n=(s,l)=>v[s%i+l%i*i],c=93*Math.pow(4/i,.52);for(let s=0;s<e;s++)for(let l=0;l<e;l++){const f=l*i/e,u=s*i/e,d=Math.floor(f),p=Math.floor(u),w=m.smoothstep(f-d,0,1),D=m.smoothstep(u-p,0,1);o[l+s*e]+=c*m.lerp(m.lerp(n(d,p),n(d+1,p),w),m.lerp(n(d,p+1),n(d+1,p+1),w),D)}}const r=new U(o,e,e,$);return r.wrapS=r.wrapT=A,r.generateMipmaps=!0,r.magFilter=I,r.minFilter=E,r.needsUpdate=!0,r}const b=`
 varying vec3 world;
 void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}
`,z=`
 varying vec3 world;
 uniform sampler2D field;
 uniform float clock;
 uniform vec3 sea,lightDir, horizon, zenith, shine;
`,g=`
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;class W{constructor(e,o,r=!1){t(this,"scene",new T);t(this,"camera",new L(68,1,.06,1450));t(this,"lifetime",new AbortController);t(this,"ready");t(this,"passenger");t(this,"companion");t(this,"rider");t(this,"field",B());t(this,"time",{value:0});t(this,"sky");t(this,"palette");t(this,"disposed",!1);t(this,"preload");t(this,"animate",()=>{});this.night=e,this.run=o;const i=new h(e?"#305275":"#ffceb1"),v=new h(e?"#050d26":"#2472a6"),n=new S(e?-.28:.38,e?.32:.22,-1).normalize(),c={field:{value:this.field},clock:this.time,horizon:{value:i},zenith:{value:v},lightDir:{value:n},sea:{value:new h("#208d98")},shine:{value:new h(e?"#a5e3ff":"#ffb552")}};this.palette=c;const s=new x({uniforms:c,vertexShader:b,side:P,depthWrite:!1,fragmentShader:z+`
     void main(){
       vec3 ray=normalize(world-cameraPosition);
       float sun=max(dot(ray,lightDir),0.);
       float h=max(.0,ray.y);
       vec3 col=mix(horizon,zenith,1.-exp(-4.5*h));
       vec2 uv=ray.xz/(.05+h)*vec2(.07,.21);
       float n=texture2D(field,uv+.0008*clock).r+.24*texture2D(field,uv*4.1).r;
       col=mix(col,horizon*1.28,smoothstep(.54,.91,n)*smoothstep(.01,.18,h)*.72);
       col+=shine*(.22*pow(sun,10.)+.5*pow(sun,100.)+2.*pow(sun,1600.)+5.*smoothstep(.99945,.9996,sun));
     `+g});this.sky=new y(new _(1100,32,20),s),this.sky.renderOrder=-5;const l=new x({uniforms:c,vertexShader:b,fragmentShader:z+`
     void main(){
       vec2 uv=world.xz*vec2(.066,.18);
       vec3 ray=normalize(world-cameraPosition);
       float a=texture2D(field,uv*.32+vec2(clock*.018,.0)).r;
       float b=texture2D(field,uv*.97+vec2(-clock*.016,a*.22)).r;
       float ripple=a*.74+b*.64-.67;
       vec3 r=reflect(ray,normalize(vec3(ripple*.36,1.,(b-.5)*.61)));
       float d=length(world-cameraPosition);
       float flow=texture2D(field,world.xz*vec2(.52,.23)+vec2(a,clock*.19)).r;
       vec3 col=mix(${e?"vec3(.002,.023,.042)":"sea"},horizon,.35*pow(1.+ray.y,4.));
       col*=.52+b*.76+flow*.27;
       float glitter=pow(max(.0,dot(r,lightDir)),32.)*smoothstep(.5,.71,flow);
       col+=shine*glitter*.95;
       col+=shine*(1.5*pow(max(dot(r,lightDir),0.),96.)+2.*pow(max(dot(r,lightDir),0.),720.));
       ${e?`col*=1.-.75*smoothstep(46.,61.,-world.z)*(1.-smoothstep(105.,125.,-world.z));
       float wake=abs(abs(world.x-cameraPosition.x)-1.28-.07*(world.z-cameraPosition.z)+.32*ripple);
       col+=vec3(.28,.62,.72)*exp(-5.*wake)*smoothstep(.36,.68,flow)*(1.-smoothstep(1.,8.,d));
       float band=abs(abs(world.x+ripple*4.)-6.);
       col+=vec3(.9,.29,.035)*exp(-band)*pow(max(0.,cos(world.z*.244-3.14)),6.)*(.25+b);`:""}
       col=mix(col,horizon,1.-exp(-d*${e?".009":".0018"}));
     `+g});if(r){this.sky.geometry.dispose(),s.dispose(),l.dispose();return}this.scene.add(this.sky,new y(new N(2500,3e3).rotateX(-Math.PI/2),l)),this.scene.fog=new C(i,e?.017:.00275);const f=new F(e?"#b5dcff":"#ffe0b0",e?2.1:2.45);f.position.set(e?-8:8,6,2),this.scene.add(f,new j(e?"#86b6ed":"#fff5e8",e?"#633d38":"#89a2b9",e?.88:1.65))}seatPlayer(e){this.passenger&&(!this.rider&&e.parent&&(this.rider={root:e,parent:e.parent},this.passenger.add(e)),e.visible=this.run.chase,e.position.set(-.338,.467,.49),e.rotation.set(0,Math.PI,0))}rock(e){return e.onBeforeCompile=o=>{o.uniforms.tide=this.time,o.uniforms.stoneNoise={value:this.field},o.vertexShader=`varying vec3 cliff;
`+o.vertexShader.replace("#include <project_vertex>",`
       #include <project_vertex>
       vec4 local=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         local=instanceMatrix*local;
       #endif
       cliff=(modelMatrix*local).xyz;`),o.fragmentShader=`varying vec3 cliff; uniform sampler2D stoneNoise;uniform float tide;
`+o.fragmentShader.replace("#include <color_fragment>",`
       #include <color_fragment>
       vec2 slab=vec2(cliff.x+cliff.z*.84,cliff.y+.28*cliff.z);
       float vein=texture2D(stoneNoise,slab*vec2(.053,.036)).r;
       float stratum=texture2D(stoneNoise,slab*vec2(.031,.14)+vein*.28).r;
       float fine=texture2D(stoneNoise,slab*.41).r;
       diffuseColor.rgb*=.36+.57*vein+.55*stratum+.26*fine;
       ${this.night?`float submersion=smoothstep(52.,68.,-cliff.z)*(1.-smoothstep(102.,119.,-cliff.z));
       float ray=texture2D(stoneNoise,slab*.083+vec2(tide*.023,vein*.26)).r;
       totalEmissiveRadiance+=submersion*vec3(.022,.42,.46)*pow(max(0.,1.-abs(ray-.54)*6.),4.);`:""}
       diffuseColor.rgb*=.73+.27*smoothstep(.0,2.8,cliff.y);
       `)},e}frame(e){const o=this.camera,r=(this.run.chase?82:65)+(e<.85?14:0);(o.aspect!==e||o.fov!==r)&&(o.aspect=e,o.fov=r,o.updateProjectionMatrix()),this.time.value=this.run.clock,this.animate(),this.sky.position.copy(o.position)}dispose(){var e;this.rider&&(this.rider.parent.add(this.rider.root),this.rider.root.visible=!0,this.rider=void 0),(e=this.preload)==null||e.return(void 0),this.preload=void 0,this.lifetime.abort(),this.disposed=!0,this.field.dispose(),G(this.scene),this.scene.clear()}}export{W as T,R as s};
