import * as T from './vendor/three.module.min.js';
import {loadPackedTile} from './packed-tile.js';

// First- and third-person rigs share the same decoded scan maps.
let shared,users=0;
export function acquireEvaSurfaces(){
  if(!shared){
    const neutral=[128,128,218,255];
    shared={
      weave:loadPackedTile('eva-weave.webp',{neutral}),
      grip:loadPackedTile('eva-grip.webp',{neutral}),
    };
  }
  users++;
  let released=false;
  return {...shared,release(){
    if(released)return;
    released=true;
    if(--users===0){
      shared.weave.dispose();shared.grip.dispose();shared=null;
    }
  }};
}

export function textile(scan,color,{repeat,relief,sheen=0}){
  const material=new T.MeshPhysicalMaterial({
    color,roughness:.84,sheen,sheenColor:new T.Color(0xdbceae),sheenRoughness:.85,envMapIntensity:.54,
  });
  material.onBeforeCompile=shader=>{
    shader.uniforms.fabric=scan.sampler;
    shader.uniforms.repeatFabric={value:repeat};
    shader.uniforms.normalStrength={value:relief};
    shader.vertexShader='varying vec2 fabricUV; uniform float repeatFabric;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfabricUV=uv*repeatFabric;');
    shader.fragmentShader='varying vec2 fabricUV; uniform sampler2D fabric; uniform float normalStrength;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 thread=texture2D(fabric,fabricUV);
        float distanceFade=1.-smoothstep(1.9,5.4,length(vViewPosition));
        diffuseColor.rgb*=mix(.89,.65+.45*thread.a,.45+.55*distanceFade);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.43+thread.b*.53,.55,.98);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dpdx=dFdx(-vViewPosition), dpdy=dFdy(-vViewPosition);
        vec2 dtdx=dFdx(fabricUV), dtdy=dFdy(fabricUV);
        vec3 t=cross(dpdy,normal)*dtdx.x+cross(normal,dpdx)*dtdy.x;
        vec3 b=cross(dpdy,normal)*dtdx.y+cross(normal,dpdx)*dtdy.y;
        float basisLength=max(dot(t,t),dot(b,b));
        vec2 threadsNormal=(thread.rg*2.-1.)*normalStrength*distanceFade;
        if(basisLength>1e-14)normal=normalize(normal+(t*threadsNormal.x+b*threadsNormal.y)*inversesqrt(basisLength));
      `);
  };
  return material;
}

export function enamel(color,roughness=.44,metalness=.14){
  const material=new T.MeshPhysicalMaterial({
    color,roughness,metalness,clearcoat:.36,clearcoatRoughness:.29,envMapIntensity:.84,
  });
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 shellPoint;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nshellPoint=position;');
    shader.fragmentShader=`varying vec3 shellPoint;
      float scuffHash(vec3 p){return fract(sin(dot(p,vec3(53.72,16.12,71.39)))*2953.196);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=shellPoint;
      float surfaceGrain=scuffHash(floor(p*522.));
      float direction=sin(dot(p,vec3(29.,3.7,48.)));
      float seam=sin(p.y*82.+p.z*14.+sin(p.x*39.));
      float closed=(1.-smoothstep(.12,.64,abs(seam)))*smoothstep(.69,.98,direction);
      float tiny=1.-smoothstep(1.4,4.2,length(vViewPosition));
      float wear=(.46*closed+.14*surfaceGrain)*tiny;
      diffuseColor.rgb*=1.-wear*.19;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+wear*.29,.12,.93);
    `);
  };
  return material;
}

export function coatedVisor(){
  const material=new T.MeshPhysicalMaterial({
    color:0xb6c8ca,vertexColors:true,metalness:.67,roughness:.135,
    clearcoat:1,clearcoatRoughness:.075,envMapIntensity:1.58,
  });
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 lensUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nlensUV=uv;');
    shader.fragmentShader='varying vec2 lensUV;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float grazing=pow(clamp(abs(lensUV.x-.5)*2.,0.,1.),5.);
        float coat=(.5+.5*sin(lensUV.x*6.+lensUV.y*2.7))*grazing;
        vec3 dielectric=mix(vec3(.92,1.07,1.16),vec3(1.24,1.02,.76),coat);
        diffuseColor.rgb*=dielectric;
        float thin=abs(sin((lensUV.x*.6+lensUV.y)*239.+sin(lensUV.x*16.)));
        float scratches=(1.-smoothstep(.017,.085,thin))*smoothstep(.49,.95,sin(lensUV.x*66.+lensUV.y*13.));
        float nearLens=1.-smoothstep(1.5,3.8,length(vViewPosition));
        diffuseColor.rgb+=vec3(.011,.013,.016)*scratches*nearLens*(.20+grazing);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=scratches*.15*nearLens;
      `);
  };
  return material;
}
