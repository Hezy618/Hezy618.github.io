import * as T from './vendor/three.module.min.js';

import {loadPackedTile} from './packed-tile.js';

function getScan(name){
  return {
    albedo:loadPackedTile(`noctis-${name}.webp`,{color:true,neutral:[138,138,138,128]}),
    response:loadPackedTile(`noctis-${name}-orm.webp`,{neutral:[255,179,0,255]}),
  };
}

const surfaceCoordinates=`
  vec4 point=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
  #endif
  cityPoint=cityBasis*((modelMatrix*point).xyz-cityOrigin);
`;

const grain=`
  float hashStone(vec2 p){return fract(sin(dot(p,vec2(41.37,27.91)))*13758.41);}
  float stoneNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashStone(i),hashStone(i+vec2(1,0)),f.x),
      mix(hashStone(i+vec2(0,1)),hashStone(i+1.),f.x),f.y);
  }
  vec3 reliefNormal(vec3 n,float height,vec3 view){
    vec3 dx=dFdx(-view),dy=dFdy(-view);
    vec3 a=cross(dy,n),b=cross(n,dx);
    float d=dot(dx,a);
    if(abs(d)<1e-8)return n;
    return normalize(abs(d)*n-sign(d)*(dFdx(height)*a+dFdy(height)*b));
  }
`;

export function makeStreetMaterials(origin,city) {
  const basis=new T.Matrix3();
  if(city)basis.set(city.east.x,city.east.y,city.east.z,
    city.up.x,city.up.y,city.up.z,city.south.x,city.south.y,city.south.z);
  const scans=Object.fromEntries(['concrete','shutter','enamel','plaster','plate','tile'].map(name=>[name,getScan(name)]));
  function finish(name,{color,roughness,metalness,scale,relief,wetness=0}){
    const surface=new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.69});
    surface.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{
        cityOrigin:{value:origin},cityBasis:{value:basis},cityScan:scans[name].albedo.sampler,cityResponse:scans[name].response.sampler,
        tileScale:{value:scale},wallRelief:{value:relief},filmStrength:{value:wetness},
      });
      shader.vertexShader='varying vec3 cityPoint; uniform vec3 cityOrigin; uniform mat3 cityBasis;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>${surfaceCoordinates}`);
      shader.fragmentShader='varying vec3 cityPoint; uniform sampler2D cityScan,cityResponse; uniform float tileScale,wallRelief,filmStrength;\n'+grain+
        shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 tangent=normalize(cross(dFdx(cityPoint),dFdy(cityPoint)));
          vec3 blend=pow(abs(tangent),vec3(5.));blend/=max(.001,dot(blend,vec3(1.)));
          vec4 scan=texture2D(cityScan,cityPoint.zy*tileScale)*blend.x+
            texture2D(cityScan,cityPoint.xz*tileScale)*blend.y+
            texture2D(cityScan,cityPoint.xy*tileScale)*blend.z;
          vec3 response=texture2D(cityResponse,cityPoint.zy*tileScale).rgb*blend.x+
            texture2D(cityResponse,cityPoint.xz*tileScale).rgb*blend.y+
            texture2D(cityResponse,cityPoint.xy*tileScale).rgb*blend.z;
          float stain=stoneNoise(vec2(cityPoint.x+cityPoint.z,cityPoint.y)*vec2(1.9,.36));
          float splash=1.-smoothstep(.12,1.26,cityPoint.y+stain*.42);
          float film=filmStrength*smoothstep(.39,.66,stain)*smoothstep(.31,.83,abs(tangent.y));
          float detail=1.-smoothstep(36.,118.,length(vViewPosition));
          diffuseColor.rgb*=mix(vec3(.88),vec3(.46)+scan.rgb*1.8,detail)*(.82+stain*.29)*(1.-.31*splash-.20*film)*mix(.72,1.,response.r);
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(mix(roughnessFactor,response.g,.68)+stain*.12-film*.34,.15,1.);
        `).replace('#include <metalnessmap_fragment>',`
          #include <metalnessmap_fragment>
          metalnessFactor=clamp(metalnessFactor*.28+response.b*.78,0.,.96);
        `).replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          normal=reliefNormal(normal,scan.a*wallRelief*(1.-smoothstep(10.,37.,length(vViewPosition))),vViewPosition);
        `);
    };
    return surface;
  }

  const concrete=finish('concrete',{color:0x797477,roughness:.84,metalness:0,scale:.55,relief:.019});
  const iron=finish('shutter',{color:0x626671,roughness:.70,metalness:.24,scale:.69,relief:.012});
  const cladding=finish('concrete',{color:0x394550,roughness:.83,metalness:.08,scale:.36,relief:.016});
  const enamel=finish('enamel',{color:0x86a0a1,roughness:.51,metalness:.32,scale:.47,relief:.014});
  const plaster=finish('plaster',{color:0xd1b59a,roughness:.89,metalness:0,scale:.36,relief:.015});
  const plate=finish('plate',{color:0x949caa,roughness:.64,metalness:.42,scale:.58,relief:.015,wetness:.72});
  const tile=finish('tile',{color:0xc0b4a5,roughness:.85,metalness:0,scale:.43,relief:.014,wetness:.57});
  function towerSurfaces(){
    return {
      metal:finish('enamel',{color:0xa1aeb1,roughness:.58,metalness:.57,scale:.66,relief:.006,wetness:.22}),
      trim:finish('plate',{color:0x84929e,roughness:.39,metalness:.81,scale:.88,relief:.008,wetness:.32}),
      recess:finish('shutter',{color:0x4e555e,roughness:.81,metalness:.40,scale:.73,relief:.010}),
      concrete:finish('concrete',{color:0x9d9186,roughness:.88,metalness:.03,scale:.61,relief:.020}),
    };
  }
  return {concrete,iron,cladding,enamel,plaster,plate,tile,towerSurfaces,dispose(){
    for(const {albedo,response} of Object.values(scans)){albedo.dispose();response.dispose();}
  }};
}

export function towerGlazing(finish,{color,emissive,emissiveIntensity}){
  const glass=finish({color,emissive,emissiveIntensity,metalness:.28,roughness:.19,
    envMapIntensity:.94,clearcoat:.68,clearcoatRoughness:.18},T.MeshPhysicalMaterial);
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 glassPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 panePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        panePoint=instanceMatrix*panePoint;
      #endif
      glassPoint=panePoint.xyz;
    `);
    shader.fragmentShader='varying vec3 glassPoint;\n'+grain+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 paneUV=vec2(glassPoint.x*.87+glassPoint.z*.71,glassPoint.y);
        float nearPane=1.-smoothstep(14.,58.,length(vViewPosition));
        float drizzle=smoothstep(.43,.76,stoneNoise(paneUV*vec2(15.,.61)));
        float haze=nearPane*(.28*drizzle+.34*stoneNoise(paneUV*vec2(1.7,.39)));
        diffuseColor.rgb*=1.-haze*.13;
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=haze*.22;
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float shade=.5+.5*sin(glassPoint.y*34.);
        totalEmissiveRadiance*=1.-shade*.16*nearPane;
      `);
  };
  return glass;
}

export function streetReflection(root,reflection) {
  const mirror=new T.PerspectiveCamera();
  const target=new T.WebGLRenderTarget(384,216,{type:T.HalfFloatType,depthBuffer:true});
  const cameraForward=new T.Vector3(),cameraUp=new T.Vector3(),look=new T.Vector3();
  const clippingPlane=new T.Plane(new T.Vector3(0,1,0),-root.position.y);
  const cameraLast=new T.Vector3(Infinity,Infinity,Infinity),headingLast=new T.Vector3();
  let last=-Infinity;
  reflection.map.value=target.texture;
  return {
    render(renderer,scene,camera,time){
      const altitude=camera.position.y-root.position.y;
      const x=camera.position.x-root.position.x,z=camera.position.z-root.position.z;
      if(altitude<.10||altitude>16||Math.abs(x)>37||z>23||z<-200){
        reflection.strength.value=0;last=-Infinity;return;
      }
      camera.getWorldDirection(cameraForward);
      const movement=camera.position.distanceToSquared(cameraLast),turn=cameraForward.dot(headingLast);
      const interval=movement<.13**2&&turn>.9998?.24:.088;
      if(time>=last&&time-last<interval&&movement<4**2&&turn>.94)return;
      last=time;cameraLast.copy(camera.position);headingLast.copy(cameraForward);
      mirror.copy(camera,false);
      mirror.position.y=2*root.position.y-camera.position.y;
      cameraUp.set(0,1,0).applyQuaternion(camera.quaternion);
      mirror.up.set(-cameraUp.x,cameraUp.y,-cameraUp.z);
      look.copy(mirror.position).add(cameraForward.setY(-cameraForward.y));
      mirror.lookAt(look);mirror.updateMatrixWorld();
      reflection.projection.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      const previous=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
      // The surface itself and the planetary terrain would occlude a camera below the road.
      const hidden=scene.children.filter(n=>n.visible&&n!==root&&!n.isLight);
      for(const n of hidden)n.visible=false;
      const update=renderer.shadowMap.autoUpdate,needsUpdate=renderer.shadowMap.needsUpdate;
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      renderer.clippingPlanes=[clippingPlane];
      try{
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene,mirror);
      }finally{
        renderer.setRenderTarget(previous);renderer.clippingPlanes=planes;
        renderer.shadowMap.autoUpdate=update;renderer.shadowMap.needsUpdate=needsUpdate;
        for(const n of hidden)n.visible=true;
      }
      reflection.strength.value=.76;
    },
    dispose(){
      reflection.strength.value=0;reflection.map.value=reflection.fallback;target.dispose();
    },
  };
}
