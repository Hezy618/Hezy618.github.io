import * as T from './vendor/three.module.min.js';
import {seeded} from './mesh.js';

export function makeFlightEffects(scene,ship,mobile,reduced){
  const plume=new T.CylinderGeometry(.12,.54,3.35,18,1,true).translate(0,-1.62,0);
  const jetMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{clock:{value:0},power:{value:0},air:{value:0}},
    vertexShader:`varying vec2 pipe;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
      pipe=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`varying vec2 pipe;uniform float clock,power,air;
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
      float vent=pow(max(0.,pipe.y),1.85);
      float ripple=.76+.24*sin(pipe.y*54.+clock*26.+sin(pipe.x*13.));
      vec3 tint=mix(vec3(.12,.41,1.),vec3(.36,.88,1.),pipe.y);
      float intensity=vent*ripple*power*.60*(.77+air*.21);
      gl_FragColor=vec4(tint,intensity);
    }`,
  });
  const driveMat=jetMat.clone();
  const jets=[],driveJets=[];
  for(const side of [-1,1]){
    const drive=new T.Mesh(plume,driveMat);
    drive.position.set(side*2.21,1.46,4.10);drive.rotation.x=-Math.PI/2;
    ship.add(drive);driveJets.push(drive);
  }
  for(const side of [-1,1]){
    for(const z of [-1.22,2.12]){
      const jet=new T.Mesh(plume,jetMat);jet.position.set(side*2.09,.73,z);ship.add(jet);
      jets.push(jet);
    }
  }
  const streakShape=[];
  const streakSeed=[];
  const heatRandom=seeded(1950);
  for(let i=0;i<40;i++){
    const a=heatRandom()*Math.PI*2,r=.80+heatRandom()*.38,phase=heatRandom();
    const x=Math.cos(a)*r,y=Math.sin(a)*r*.37,z=-3.8+heatRandom()*.9;
    streakShape.push(x,y,z,x,y,z+.44+heatRandom()*.86);
    streakSeed.push(phase,phase);
  }
  const streaks=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(streakShape,3))
    .setAttribute('phase',new T.Float32BufferAttribute(streakSeed,1));
  const plasma=new T.LineSegments(streaks,new T.ShaderMaterial({
    uniforms:{clock:{value:0},heat:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;attribute float phase;varying float glow;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        float age=fract(clock*2.5+phase);
        vec3 p=position;
        p.xy*=1.+age*1.33;p.y+=1.22;p.z+=age*8.1;
        glow=smoothstep(0.,.12,age)*(1.-smoothstep(.50,1.,age));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform float heat;varying float glow;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(1.,.45+.25*glow,.20,heat*glow*.77);
      }`,
  }));
  plasma.frustumCulled=false;plasma.visible=false;ship.add(plasma);
  const rand=seeded(4080),points=[],seeds=[],n=mobile?52:124;
  for(let i=0;i<n;i++){
    points.push(0,0,0);seeds.push(rand(),rand(),rand());
  }
  const sand=new T.BufferGeometry();
  sand.setAttribute('position',new T.Float32BufferAttribute(points,3));
  sand.setAttribute('drift',new T.Float32BufferAttribute(seeds,3));
  const dust=new T.Points(sand,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},strength:{value:0},dye:{value:new T.Color()},pixels:{value:1}},
    vertexShader:`uniform float clock,strength,pixels;attribute vec3 drift;varying float opacity;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        float age=fract(clock*(.78+drift.z*.45)+drift.y);
        float angle=drift.x*6.283+age*.8;
        float r=2.5+age*(3.4+drift.z*10.)*strength;
        vec3 p=vec3(cos(angle)*r,.21+min(1.3,age*(.35+1.4*drift.z))*strength,sin(angle)*r);
        vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((200.+205.*age)*pixels/max(1.,-v.z),1.,70.);
        opacity=sin(3.14159*age)*strength*(.08+drift.y*.10);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform vec3 dye;varying float opacity;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float radius=length((gl_PointCoord-.5)*2.);
        float edge=1.-smoothstep(.03,.98,radius);
        gl_FragColor=vec4(dye,edge*edge*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dust.frustumCulled=false;dust.visible=false;scene.add(dust);
  const light=new T.PointLight(0x82c5ff,0,12,2);scene.add(light);
  const grounded=new T.Quaternion(),tint=new T.Color(), mist=new T.Color(0x93a4b5),horizon=new T.Vector3(0,1,0);
  let wash=0;
  return {
    update(time,dt,body,flight,flying,gear,ground,pixels){
      const power=flying?flight.thrust:0;
      const near=1-T.MathUtils.smoothstep(flight.altitude,2,16);
      const lift=T.MathUtils.clamp(near+Number(flight.phase==='climb')*.52,0,1);
      const downward=power*lift;
      const burst=flying?Math.max(downward,flight.impact*.88):0;
      wash=T.MathUtils.damp(wash,burst,reduced?7:3.1,dt);
      jetMat.uniforms.clock.value=reduced?0:time;
      jetMat.uniforms.power.value=downward;
      const drive=power*(1-lift)*(.64+.36*(flight.phase==='space'));
      driveMat.uniforms.clock.value=jetMat.uniforms.clock.value;
      driveMat.uniforms.power.value=drive;
      driveMat.uniforms.air.value=flight.density;
      for(const jet of driveJets){
        jet.visible=drive>.042;
        jet.scale.set(.91,1+drive*1.9,.91);
      }
      jetMat.uniforms.air.value=flight.density;
      for(const jet of jets){
        jet.visible=downward>.035;
        jet.scale.set(1+(1-gear)*.31,.26+power*.72+(1-near)*.16,1+(1-gear)*.31);
      }
      plasma.visible=flying&&!reduced&&flight.heat>.022;
      if(plasma.visible){
        plasma.material.uniforms.clock.value=time;
        plasma.material.uniforms.heat.value=Math.min(1,flight.heat*2.5);
      }
      const haze=body.id==='noctis'?.45:.96;
      dust.visible=!reduced&&wash>.029;
      light.visible=power>.05&&!mobile;
      if(light.visible){
        light.position.copy(flight.position).addScaledVector(flight.up,.27);
        light.intensity=downward*33;
      }
      if(dust.visible){
        grounded.setFromUnitVectors(horizon,flight.up);dust.quaternion.copy(grounded);
        dust.position.copy(ground());
        const u=dust.material.uniforms;
        u.clock.value=time;u.pixels.value=pixels;u.strength.value=Math.min(1,wash*haze);
        u.dye.value.copy(tint.set(body.dust)).lerp(mist,body.id==='noctis'?.62:.18);
      }
    },
  };
}
