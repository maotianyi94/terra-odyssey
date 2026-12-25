var k=Object.defineProperty;var M=(i,e,o)=>e in i?k(i,e,{enumerable:!0,configurable:!0,writable:!0,value:o}):i[e]=o;var a=(i,e,o)=>M(i,typeof e!="symbol"?e+"":e,o);import{C as m,V as S,m as x,a as N,b as y,aB as P,ap as C,aM as _,H as F,aN as j,S as L,k as T,aa as d,D as A,R,d as U,e as $,L as B}from"./three-iUMWxve8.js";import{h as E}from"./index-BXHfJ4nl.js";function G(i){return()=>(i=i*16807%2147483647)/2147483647}function I(){const i=G(3101),e=256,o=new Uint8Array(e*e);for(let r=4;r<=e;r*=2){const p=Float32Array.from({length:r*r},i),l=(n,s)=>p[n%r+s%r*r],h=93*Math.pow(4/r,.52);for(let n=0;n<e;n++)for(let s=0;s<e;s++){const v=s*r/e,u=n*r/e,c=Math.floor(v),f=Math.floor(u),w=d.smoothstep(v-c,0,1),D=d.smoothstep(u-f,0,1);o[s+n*e]+=h*d.lerp(d.lerp(l(c,f),l(c+1,f),w),d.lerp(l(c,f+1),l(c+1,f+1),w),D)}}const t=new A(o,e,e,R);return t.wrapS=t.wrapT=U,t.generateMipmaps=!0,t.magFilter=$,t.minFilter=B,t.needsUpdate=!0,t}const b=`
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
 }`;class W{constructor(e,o){a(this,"scene",new L);a(this,"camera",new T(68,1,.06,1450));a(this,"lifetime",new AbortController);a(this,"ready");a(this,"field",I());a(this,"time",{value:0});a(this,"sky");a(this,"palette");a(this,"disposed",!1);a(this,"preload");a(this,"animate",()=>{});this.night=e,this.run=o;const t=new m(e?"#305275":"#ffceb1"),r=new m(e?"#050d26":"#2472a6"),p=new S(e?-.28:.38,e?.32:.22,-1).normalize(),l={field:{value:this.field},clock:this.time,horizon:{value:t},zenith:{value:r},lightDir:{value:p},sea:{value:new m("#208d98")},shine:{value:new m(e?"#a5e3ff":"#ffb552")}};this.palette=l;const h=new x({uniforms:l,vertexShader:b,side:N,depthWrite:!1,fragmentShader:z+`
     void main(){
       vec3 ray=normalize(world-cameraPosition);
       float sun=max(dot(ray,lightDir),0.);
       float h=max(.0,ray.y);
       vec3 col=mix(horizon,zenith,1.-exp(-4.5*h));
       vec2 uv=ray.xz/(.05+h)*vec2(.07,.21);
       float n=texture2D(field,uv+.0008*clock).r+.24*texture2D(field,uv*4.1).r;
       col=mix(col,horizon*1.28,smoothstep(.54,.91,n)*smoothstep(.01,.18,h)*.72);
       col+=shine*(.22*pow(sun,10.)+.5*pow(sun,100.)+2.*pow(sun,1600.)+5.*smoothstep(.99945,.9996,sun));
     `+g});this.sky=new y(new P(1100,32,20),h),this.sky.renderOrder=-5;const n=new x({uniforms:l,vertexShader:b,fragmentShader:z+`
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
     `+g});this.scene.add(this.sky,new y(new C(2500,3e3).rotateX(-Math.PI/2),n)),this.scene.fog=new _(t,e?.017:.00275);const s=new F(e?"#b5dcff":"#ffe0b0",e?2.1:2.45);s.position.set(e?-8:8,6,2),this.scene.add(s,new j(e?"#86b6ed":"#fff5e8",e?"#633d38":"#89a2b9",e?.88:1.65))}rock(e){return e.onBeforeCompile=o=>{o.uniforms.tide=this.time,o.uniforms.stoneNoise={value:this.field},o.vertexShader=`varying vec3 cliff;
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
       `)},e}frame(e){const o=this.camera,t=(this.run.chase?82:65)+(e<.85?14:0);(o.aspect!==e||o.fov!==t)&&(o.aspect=e,o.fov=t,o.updateProjectionMatrix()),this.time.value=this.run.clock,this.animate(),this.sky.position.copy(o.position)}dispose(){var e;(e=this.preload)==null||e.return(void 0),this.preload=void 0,this.lifetime.abort(),this.disposed=!0,this.field.dispose(),E(this.scene),this.scene.clear()}}export{W as T,G as s};
