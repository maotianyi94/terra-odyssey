import{aj as g,ak as c,a9 as d,ad as v,a0 as u}from"./three-DsprieJM.js";import{h as m}from"./index-C56ViTj9.js";import"./react-vendor-BmrtlWLx.js";async function b(f){const i=(await new g().setMeshoptDecoder(c).parseAsync(f,"")).scene,n={value:0},l=new Set,r=new Set,p=[];try{if(i.updateMatrixWorld(!0),i.traverse(t=>{if(!(t instanceof d))return;const e=t.material;if(!e.isMeshStandardMaterial||!t.geometry.attributes.color)throw Error("Invalid shop material");if(t.name.includes("-wares_")&&p.push({mesh:t,bounds:new v().setFromObject(t)}),!r.has(e)){r.add(e);for(const o of[e.map,e.normalMap,e.roughnessMap,e.emissiveMap])!o||l.has(o)||(l.add(o),o.addEventListener("dispose",()=>{var a,h;return(h=(a=o.image)==null?void 0:a.close)==null?void 0:h.call(a)}),e.name==="Stone"&&(o.repeat.setScalar(128),o.anisotropy=2));if(e.name==="Stone"&&(e.onBeforeCompile=o=>{o.vertexShader=`varying float vHeight;
`+o.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
vHeight=(modelMatrix*vec4(transformed,1.)).y;`),o.fragmentShader=`varying float vHeight;
`+o.fragmentShader.replace("#include <opaque_fragment>",`outgoingLight*=.42+.58*smoothstep(.15,1.7,vHeight);
#include <opaque_fragment>`)}),["Finish","Metal"].includes(e.name)){const o=e.name==="Metal";e.customProgramCacheKey=()=>o?"shop-brass":"shop-varnish",e.onBeforeCompile=a=>{a.uniforms.uShopNight=n,a.vertexShader=`varying vec3 vShop;
`+a.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
            vShop = vec3((uv.x-.5)*32.,(modelMatrix*vec4(transformed,1.)).y,(uv.y-.5)*16.);
          `),a.fragmentShader=`varying vec3 vShop; uniform float uShopNight;
`+a.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
              float u = vShop.x + 0.24*vShop.z;
              float grain = sin(152.*u + 2.4*sin(14.*u+vShop.y*1.3));
              grain *= 1.-smoothstep(.003,.02,fwidth(u));
              roughnessFactor = clamp(roughnessFactor + .083*grain,.16,.83);
              ${o?"":"diffuseColor.rgb *= 1.+.068*grain*smoothstep(.35,1.8,vShop.z);"}
              `).replace("#include <opaque_fragment>",`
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
            ${o?`
            vec3 dir = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float edge = smoothstep(.45,1.,abs(dir.x*.53+dir.z*.848));
            outgoingLight += diffuseColor.rgb*(.09+.25*edge+.45*smoothstep(.85,1.,dir.y));
            `:`
            float pool = exp(-5.*pow(abs(abs(vShop.x)-.72),2.));
            outgoingLight += diffuseColor.rgb*vec3(1.,.65,.34)*pool*light*.37*depth;
            `}
            #include <opaque_fragment>
          `)}}e.name==="Glass"&&(e.depthWrite=!1,e.onBeforeCompile=o=>{o.uniforms.uShopNight=n,o.fragmentShader=`uniform float uShopNight;
`+o.fragmentShader.replace("#include <opaque_fragment>",`
            vec3 R = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
            float rim = pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),4.);
            float sky = smoothstep(.04,.37,R.y);
            outgoingLight = mix(outgoingLight*.45,vec3(.52,.66,.80),sky*.63);
            // Broad vertical highlights on the glazing.
            float angle=dot(R.xz,vec2(.92,.39));
            float streak=smoothstep(.62,1.,sin(17.*angle+.7*sin(39.*angle)));
            float skyLine=smoothstep(.075,.33,R.y+.094*streak);
            vec3 reflected=mix(vec3(.105,.128,.145),vec3(.75,.86,.98),skyLine);
            outgoingLight=mix(outgoingLight*.31,reflected,(1.-uShopNight)*.68);
            // Reflected facade across the road, projected from the viewing ray.
            // Fade fine lines at a distance to keep the panes stable in motion.
            vec2 grid=vec2(angle*10.,R.y*8.);
            vec2 cell=abs(fract(grid)-.5);
            float mask=1.-smoothstep(.07,.26,max(fwidth(grid.x),fwidth(grid.y)));
            float pane=(1.-smoothstep(.16,.22,cell.x))*(1.-smoothstep(.24,.31,cell.y));
            float line=(1.-smoothstep(.018,.055,cell.y));
            float street=.52*mask*smoothstep(-.15,.04,R.y)*(1.-skyLine);
            outgoingLight+=street*(vec3(.19,.155,.12)*(1.-pane)+vec3(.22,.16,.097)*line+
              vec3(.51,.26,.1)*pane*uShopNight);
            diffuseColor.a=.118+.47*rim+.13*sky+.068*streak+.087*street;
            #include <opaque_fragment>
          `)})}}),l.size<4||r.size<6||!p.every(t=>!t.bounds.isEmpty()))throw Error("Empty shop model");i.name="Paris storefronts";const s=new u;return{root:i,update(t,e,o){s.set(t-i.position.x,1.7,e-i.position.z);for(const a of p)a.mesh.visible=a.bounds.distanceToPoint(s)<(o?9:21)},light(t){n.value=t;for(const e of r)e.name==="Light"&&(e.emissiveIntensity=.76+t*1.2),e.name==="Letters"&&e.emissive.setRGB(.38+t*1.75,.29+t*1.34,.19+t*.78),e.name==="Glass"&&e.emissive.setRGB(.025,.04,.06).multiplyScalar(1-t)},dispose(){i.removeFromParent(),m(i)}}}catch(s){throw m(i),s}}export{b as decodeShop};
