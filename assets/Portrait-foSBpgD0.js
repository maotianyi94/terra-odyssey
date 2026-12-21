import{ab as x,ac as v,ad as y}from"./index-DCOmVxOD.js";import{E as w,p as g,i as c}from"./three-C0vBO13B.js";const j=["lin","chen","arya","classic"];function b(t){return t==="classic"?3:t==="arya"?4:t==="chen"?2:1}const l=[],i=[];function m(t){if(!i[t]){const o=t?"./models/traveler-faces-2.webp":"./models/traveler-faces.webp";i[t]=new Promise((a,r)=>{const n=window.setTimeout(()=>r(new Error("Portrait timeout")),6e3);new w().load(o,s=>{clearTimeout(n),a(s)},void 0,s=>{clearTimeout(n),r(s)})}).then(a=>{a.colorSpace=g,a.flipY=!1,l[t]=a}).catch(()=>{i[t]=void 0})}return i[t]}function _(t){return t?m(b(t.portrait)>2?1:0):Promise.all([m(0),m(1)])}function $(t,o){const a=new c().fromArray(t?[.9999514,.0097527,-.001464,0,-.0098073,.9990019,-.0435746,0,.0010376,.0435868,.999049,0,.0133034,.0093726,.0482513,1]:[.9999988,8343e-7,.0013289,0,-7661e-7,.9987221,-.0505308,0,-.0013694,.0505297,.9987215,0,.0039133,428e-7,.0511345,1]),r=new c().makeTranslation(0,t?-1.741:-1.674,t?-.049:-.101);return new c().makeScale(1e3,1e3,1e3).multiply(r).multiply(a)}function P(t,o,a){return`
    if (vPortrait.w > 0.5) {
      vec3 mm = vPortrait.xyz;
      float second = step(2.5, vPortrait.w);
      float alt = step(1.5, vPortrait.w - 2.0 * second);
      float x = mm.x;
      float y = -mm.y;
      float lateral = abs(x);
      float jaw = smoothstep(43.0,110.0,y);
      float front = smoothstep(-48.0,${t?"4.0":"-17.0"},mm.z);
      float opacity = (1.0-smoothstep(54.0-11.0*jaw,73.0-12.0*jaw,lateral))
        * (1.0-smoothstep(${t?"40.0,68.0":"43.0,66.0"}, -y))
        * (1.0-smoothstep(${t?"98.0,115.0":"103.0,124.0"}, y))
        * front;
      float width = ${t?"2.115":"2.135"} + 0.15*smoothstep(8.0,42.0,y);
      float height = ${t?`
        272.0 - alt*5.5 + (y-1.6)*2.48 - max(0.0,y-40.0)*0.18;
      float center = 324.0-alt*2.0 + 2.0*jaw;`:`
        253.0 + (y-1.0)*2.355 - max(0.0,y-45.0)*0.12 - max(0.0,y-67.0)*0.30;
      float center = 332.0-alt*4.0 + 2.0*jaw;`}
      ${t?`
        height = mix(height, 265.0-4.0*alt + (y-1.5)*(2.78-0.09*alt) - 0.33*max(0.0,y-63.0), second);
        center = mix(center,319.5,second);`:`
        height = mix(height,245.0 + (y-1.0)*(2.74-0.07*alt) - 0.26*max(0.0,y-67.0), second);
        center = mix(center,322.0,second);`}
      width = mix(width,2.54+0.08*jaw,second);
      vec2 pixel = vec2(center + x * width, height);
      pixel.x = clamp(pixel.x, center-145.0-15.0*second+38.0*jaw,center+145.0+15.0*second-38.0*jaw);
      // Ease into the extremities instead of stretching a single row across the chin.
      float hairline = 119.0+second*alt*0.021*pow(max(0.0,lateral-16.0),2.0);
      pixel.y = max(hairline, pixel.y - 0.47 * max(0.0,pixel.y-461.0-31.0*second));
      pixel.y = min(pixel.y,502.0+32.0*second-0.012*pow(max(0.0,lateral-8.0),2.0));
      vec2 tile = vec2(alt, ${t?"0.0":"1.0"});
      vec2 sampleUV = (pixel/627.0 + tile)*0.5;
      vec3 complexion = second > 0.5 ? texture2D(otherAtlas, sampleUV).rgb : texture2D(portraitAtlas, sampleUV).rgb;
      vec3 tint = vColor.rgb;
      // Keep the whites and catchlights neutral at every skin tone.
      float eyes = (1.0-smoothstep(10.0,16.0,abs(lateral-32.0))) * (1.0-smoothstep(3.0,7.5,abs(y-1.0)));
      complexion *= mix(tint,vec3(1.0),eyes*0.85);
      ${t?"":`
        // Neutralise the original ginger beard and pink scalp outside the frontal patch.
        float sideburn = smoothstep(37.0,69.0,lateral) * smoothstep(4.0,40.0,y)
          * smoothstep(-90.0,-48.0,mm.z) * (1.0-smoothstep(80.0,132.0,y));
        vec3 cheek = vec3(0.57,0.35,0.26)*tint;
        diffuseColor.rgb = mix(diffuseColor.rgb,cheek*0.65,sideburn*shaved*0.88);
        totalEmissiveRadiance = mix(totalEmissiveRadiance,cheek*0.21,sideburn*shaved*0.88);
        float hairMask = smoothstep(68.0,94.0,y + 0.80*lateral) * smoothstep(45.0,60.0,y+0.37*lateral);
        hairMask *= smoothstep(22.0,33.0,lateral + max(0.0,y-69.0)*1.7);
        opacity *= 1.0-hairMask*(1.0-shaved)*0.93;
      `}
      ${`
        float exposed = smoothstep(-95.0,-68.0,mm.z+y*0.41) * smoothstep(-90.0,-45.0,y);
        vec3 warmth = mix(vec3(1.0),${t?"vec3(1.0,0.955,0.935)":"vec3(0.85,0.755,0.68)"},exposed);
        float shadow = smoothstep(97.0,136.0,y) * (1.0-smoothstep(134.0,205.0,y));
        warmth *= mix(vec3(1.0),mix(vec3(1.1,1.15,1.16),vec3(0.82,0.70,0.62),alt),second*exposed);
        warmth *= 1.0-0.34*shadow;
        totalEmissiveRadiance *= warmth;
        diffuseColor.rgb *= warmth;
      `}
      totalEmissiveRadiance = mix(totalEmissiveRadiance,complexion*(0.12+eyes*0.28), opacity);
      diffuseColor.rgb = mix(diffuseColor.rgb,complexion*(0.806-0.276*eyes),opacity);
    }`}function z(t,o,a,r,n,s){const p=l[0];if(!p||!l[1])return;const f=t.onBeforeCompile,d=t.customProgramCacheKey(),h=$(o);t.customProgramCacheKey=()=>d+"-portrait-"+[o,a,!1].join("-"),t.onBeforeCompile=(e,u)=>{f.call(t,e,u),e.uniforms.portraitAtlas={value:p},e.uniforms.surfaceDetail={value:x()},e.fragmentShader=(o?`uniform sampler2D surfaceDetail;
`:"")+e.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
`+v).replace("#include <opaque_fragment>",y+`
#include <opaque_fragment>`),e.uniforms.otherAtlas={value:l[1]},e.uniforms.toHead={value:h},e.uniforms.fromHead={value:h.clone().invert()},e.vertexShader=`
      uniform mat4 toHead, fromHead;
      attribute float portraitId;
      varying vec4 vPortrait;
    `+e.vertexShader.replace("#include <morphtarget_vertex>",`
      vec3 point = (toHead * vec4(position,1.0)).xyz;
      vPortrait = vec4(point,portraitId);
      if (portraitId > 0.5) {
        float lateral = abs(point.x);
        float low = -point.y;
        float midface = smoothstep(-22.0,6.0,point.z) * (1.0-smoothstep(54.0,83.0,lateral));
        float nasal = (1.0-smoothstep(4.0,22.0,lateral)) * smoothstep(-36.0,4.0,low) * (1.0-smoothstep(36.0,57.0,low));
        float jaw = smoothstep(38.0,93.0,low)*(1.0-smoothstep(98.0,133.0,low));
        float age = step(1.5,portraitId) - step(2.5,portraitId) + step(3.5,portraitId);
        vec3 shift = vec3(point.x * jaw * ${o?"mix(-0.022,-0.042,age)":"mix(0.010,0.042,age)"},0.0,
                          -nasal * ${o?"mix(2.2,1.4,age)":"mix(3.6,2.8,age)"} + 1.4*smoothstep(14.0,40.0,lateral));
        ${o?"":`
          // Gentle brow and lip relief keeping outer skin strictly outside inner mouth and eyeball planes.
          float lip = smoothstep(32.0,54.0,low)*(1.0-smoothstep(83.0,125.0,low));
          float brow = smoothstep(-60.0,-20.0,low)*(1.0-smoothstep(-18.0,5.0,low));
          shift.z -= (1.0-smoothstep(8.0,54.0,lateral))*(1.6*lip + 2.2*brow);
          shift.z += 1.4 * nasal * step(2.5,portraitId);
          shift.y += nasal * 1.1;
        `}
        transformed += (fromHead * vec4(shift * midface,0.0)).xyz;
      }
      #include <morphtarget_vertex>
    `),e.fragmentShader=`
      uniform sampler2D portraitAtlas;
      uniform sampler2D otherAtlas;
      
      varying vec4 vPortrait;
    `+e.fragmentShader.replace("#include <alphamap_fragment>",P(o)+`
#include <alphamap_fragment>`)}}export{z as a,_ as l,j as p};
