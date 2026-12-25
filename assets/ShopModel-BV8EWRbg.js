import{b as c,am as g,V as d}from"./three-CIuG7Qp0.js";import{v as u,x as v,g as l}from"./index-Bodri7NU.js";async function x(h){const i=(await new u().setMeshoptDecoder(v).parseAsync(h,"")).scene,n={value:0},p=new Set,s=new Set,m=[];try{if(i.updateMatrixWorld(!0),i.traverse(t=>{if(!(t instanceof c))return;const e=t.material;if(!e.isMeshStandardMaterial||!t.geometry.attributes.color)throw Error("Invalid shop material");if(t.name.includes("-wares_")&&m.push({mesh:t,bounds:new g().setFromObject(t)}),!s.has(e)){s.add(e);for(const o of[e.map,e.normalMap,e.roughnessMap,e.emissiveMap])!o||p.has(o)||(p.add(o),o.addEventListener("dispose",()=>{var a,f;return(f=(a=o.image)==null?void 0:a.close)==null?void 0:f.call(a)}),e.name==="Stone"&&(o.repeat.setScalar(128),o.anisotropy=2));["Finish","Metal"].includes(e.name)&&(e.onBeforeCompile=o=>{o.uniforms.uShopNight=n,o.vertexShader=`varying vec3 vShop;
`+o.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
            vShop = vec3((uv.x-.5)*32.,(modelMatrix*vec4(transformed,1.)).y,(uv.y-.5)*16.);
          `),o.fragmentShader=`varying vec3 vShop; uniform float uShopNight;
`+o.fragmentShader.replace("#include <opaque_fragment>",`
            float depth=smoothstep(.12,1.75,vShop.z);
            float spread=max(.31,1.14-.18*vShop.y);
            float spot=exp(-pow(abs(vShop.x/spread),2.));
            float foot=smoothstep(.15,.84,vShop.y);
            float falloff=.27+.48*foot+.18*spot;
            float light=max(0.,1.-abs(vShop.y-1.64)*.39);
            outgoingLight*=mix(.95,falloff*.63,depth);
            outgoingLight+=diffuseColor.rgb*vec3(1.,.72,.45)*light*(.45+uShopNight*1.48)*
              (.32+spot)*smoothstep(.13,.53,vShop.z);
            float band=abs(fract((vShop.y-.79)/.73)-.5);
            outgoingLight*=1.-.47*smoothstep(.28,.5,band)*smoothstep(1.9,2.3,vShop.z);
            #include <opaque_fragment>
          `)}),e.name==="Glass"&&(e.depthWrite=!1,e.onBeforeCompile=o=>{o.uniforms.uShopNight=n,o.fragmentShader=`uniform float uShopNight;
`+o.fragmentShader.replace("#include <opaque_fragment>",`
            vec3 R = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float rim = pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),4.);
            float sky = smoothstep(.04,.37,R.y);
            outgoingLight = mix(outgoingLight*.45,vec3(.52,.66,.80),sky*.63);
            // Broad, soft vertical highlights. Avoid a repeating reflected-window grid.
            float angle=dot(R.xz,vec2(.92,.39));
            float streak=smoothstep(.62,1.,sin(17.*angle+.7*sin(39.*angle)));
            float skyLine=smoothstep(.075,.33,R.y+.094*streak);
            vec3 reflected=mix(vec3(.105,.128,.145),vec3(.75,.86,.98),skyLine);
            outgoingLight=mix(outgoingLight*.31,reflected,(1.-uShopNight)*.68);
            diffuseColor.a=.155+.46*rim+.12*sky+.057*streak;
            #include <opaque_fragment>
          `)})}}),p.size<4||s.size<6||!m.every(t=>!t.bounds.isEmpty()))throw Error("Empty shop model");i.name="Paris storefronts";const r=new d;return{root:i,update(t,e,o){r.set(t-i.position.x,1.7,e-i.position.z);for(const a of m)a.mesh.visible=a.bounds.distanceToPoint(r)<(o?9:21)},light(t){n.value=t;for(const e of s)e.name==="Light"&&(e.emissiveIntensity=.76+t*1.2),e.name==="Letters"&&(e.emissiveIntensity=.4+t*2),e.name==="Glass"&&e.emissive.setRGB(.025,.04,.06).multiplyScalar(1-t)},dispose(){i.removeFromParent(),l(i)}}}catch(r){throw l(i),r}}export{x as decodeShop};
