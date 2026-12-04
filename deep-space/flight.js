import * as T from './vendor/three.module.min.js';
import {nearestPlanet, surfaceRadius, tangentBasis} from './terrain.js?v=13';
import {airDensity} from './catalog.js?v=4';

const ease=(dt,rate)=>1-Math.exp(-dt*rate);
const smooth=T.MathUtils.smoothstep;
const axes=new T.Matrix4();
const upAxis=new T.Vector3(0,1,0);
const noseAxis=new T.Vector3(0,0,-1);
const feet=[[-2.65,-1.7],[2.65,-1.7],[-2.65,2.63],[2.65,2.63]];
export const flightLabels={
  parked:'已停泊', ignition:'引擎预热', liftoff:'垂直起飞', climb:'脱离引力井', space:'深空航行',
  capture:'行星捕获', deorbit:'离轨下降', entry:'大气再入', approach:'近地进场', flare:'着陆缓冲',
  settle:'起落架承重', landed:'已着陆', brake:'制动中', blocked:'寻找平地并减速',
};

export function approachPoint(body){
  return body.approach?.clone()||body.position.clone().add(new T.Vector3(0,body.radius+315,0));
}

export function frame(forward,up){
  const nose=forward.clone().normalize();
  const right=nose.clone().cross(up).normalize();
  if(right.lengthSq()<.01)right.copy(tangentBasis(nose).right);
  const sky=right.clone().cross(nose).normalize();
  return new T.Quaternion().setFromRotationMatrix(axes.makeBasis(right,sky,nose.negate()));
}

function field(planets,position,out,sample){
  out.set(0,0,0);
  for(const body of planets){
    sample.subVectors(body.position,position);
    const r=Math.max(body.radius,sample.length());
    const relative=r/body.radius;
    const strength=body.gravity/(relative*relative)*(1-smooth(relative,1.43,2.34));
    out.addScaledVector(sample,strength/r);
  }
  return out;
}

function floorAt(body,radial,heading,position,denied){
  const right=new T.Vector3().crossVectors(heading,radial).normalize();
  if(right.lengthSq()<.01)right.copy(tangentBasis(radial).right);
  const forward=new T.Vector3().crossVectors(radial,right);
  const foot=new T.Vector3(), center=surfaceRadius(body,radial);
  let high=center,low=center;
  for(const [x,z] of feet){
    foot.copy(radial).multiplyScalar(body.radius).addScaledVector(right,x).addScaledVector(forward,z).normalize();
    const height=surfaceRadius(body,foot);
    high=Math.max(high,height);low=Math.min(low,height);
  }
  const pad=denied(body,position,true);
  return {radius:Math.max(high,pad?.radius||0),safe:Boolean(pad)||high-low<1.50};
}

function releaseAltitude(body){
  return Math.max(1480,body.radius*.62);
}

export function makeFlight(planets,position,heading,fuel=100){
  const target=new T.Vector3(),gravity=new T.Vector3(),sample=new T.Vector3();
  const local=new T.Vector3(),lateral=new T.Vector3(),travel=new T.Vector3(),course=new T.Vector3();
  const right=upAxis.clone(),cameraUp=upAxis.clone(),forward=noseAxis.clone();
  const orientation=new T.Quaternion(), steering=new T.Quaternion();
  let launch=null,contact=null,nav=null;
  function telemetry(flight,body,denied){
    local.subVectors(position,body.position);
    let radius=local.length();
    flight.world=body;flight.up.copy(local).normalize();
    let ground=surfaceRadius(body,flight.up);
    if(radius-ground<18&&denied)ground=floorAt(body,flight.up,flight.heading,position,denied).radius;
    flight.altitude=Math.max(0,radius-ground);
    flight.density=airDensity(body,flight.altitude);
    flight.speed=flight.velocity.length();
    flight.vertical=flight.velocity.dot(flight.up);
    flight.gravity=field(planets,position,gravity,sample).length();
  }
  function steer(view,direction,up,dt){
    course.copy(direction).normalize();
    if(course.lengthSq()<.01)return;
    orientation.copy(frame(course,up));
    view.slerp(orientation,ease(dt,1.75));
  }
  function guide(flight,view,route,dt,radial,clearance,arrival){
    if(!nav||nav.route!==route||nav.arrival!==arrival?.id){
      const start=flight.world;
      const depart=route!==start&&clearance<releaseAltitude(start);
      const toBody=position.clone().sub(route.position).normalize();
      nav={route,start,arrival:arrival?.id,stage:depart?'climb':'space',
        gateway:route.radius?route.position.clone().addScaledVector(toBody,route.radius+releaseAltitude(route)):null,
        approach:arrival?.approach||approachPoint(route)};
      if(route===start)nav.stage='capture';
    }
    const maxSpeed=flight.fuel>0?2580:1430;
    if(nav.stage==='climb'){
      if(radial&&position.distanceTo(nav.start.position)<nav.start.radius+releaseAltitude(nav.start)){
        const rise=155+76*smooth(clearance,18,700);
        target.copy(radial).multiplyScalar(rise);
        course.copy(flight.heading).addScaledVector(radial,.56);
        steer(view,course,radial,dt);
        return 'climb';
      }
      nav.stage='space';
    }
    if(nav.stage==='space'){
      const goal=nav.gateway||nav.approach;
      course.subVectors(goal,position);
      const remain=course.length();
      const arrival=nav.gateway?28:19;
      if(remain<arrival&&flight.speed<(nav.gateway?72:26)){
        if(!nav.gateway){
          flight.auto=false;nav=null;target.set(0,0,0);flight.velocity.multiplyScalar(.19);
          return 'approach';
        }
        nav.stage='capture';
      }else{
        const speed=Math.min(maxSpeed,Math.max(14,Math.min(remain*.85,Math.sqrt(2*430*remain))));
        target.copy(course).normalize().multiplyScalar(speed);
        steer(view,course,cameraUp,dt);
        return 'space';
      }
    }
    const radialToPad=travel.copy(nav.approach).sub(route.position).normalize();
    const shell=route.radius+releaseAltitude(route);
    const r=position.distanceTo(route.position);
    if(nav.stage==='capture'){
      const alignment=radial.dot(radialToPad);
      lateral.copy(radialToPad).addScaledVector(radial,-alignment);
      if(lateral.lengthSq()<1e-6&&alignment<0)lateral.copy(tangentBasis(radial).forward);
      const arc=Math.acos(T.MathUtils.clamp(alignment,-1,1))*shell;
      if(arc<24&&Math.abs(r-shell)<40&&flight.speed<74){
        nav.stage='entry';
      }else{
        target.copy(lateral).normalize().multiplyScalar(Math.min(581,arc*.89));
        target.addScaledVector(radial,T.MathUtils.clamp((shell-r)*1.07,-148,231));
        steer(view,lateral.lengthSq()>.001?lateral:flight.heading,radial,dt);
        return 'capture';
      }
    }
    course.subVectors(nav.approach,position);
    const distance=course.length(),room=r-nav.approach.distanceTo(route.position);
    const holdRadius=route.id==='noctis'?2.5:11;
    if(distance<holdRadius&&flight.speed<17){
      flight.auto=false;nav=null;flight.velocity.multiplyScalar(.10);flight.hold=true;
      target.set(0,0,0);
      return 'approach';
    }
    lateral.copy(course).addScaledVector(radial,-course.dot(radial));
    target.copy(lateral).multiplyScalar(.91).clampLength(0,Math.max(13,room*.42));
    const sinkLimit=T.MathUtils.lerp(47,244,smooth(clearance,410,1050));
    target.addScaledVector(radial,T.MathUtils.clamp(-room*1.03,-sinkLimit,25));
    lateral.copy(tangentBasis(radial).forward).addScaledVector(radial,-T.MathUtils.lerp(.43,.90,smooth(clearance,550,1700)));
    steer(view,lateral,radial,dt);
    return flight.density>.0017?'entry':'deorbit';
  }

  return {
    position,heading,fuel,velocity:new T.Vector3(),up:upAxis.clone(),
    landingWorld:null,world:null,altitude:0,vertical:0,speed:0,density:0,gravity:0,
    auto:false,hold:false,status:flightLabels.parked,phase:'parked',spool:0,gear:1,heat:0,thrust:0,load:0,impact:0,
    ignite(body){
      this.auto=false;this.hold=false;this.velocity.set(0,0,0);
      contact=nav=null;launch={body,age:0};
      this.up.copy(position).sub(body.position).normalize();
      this.spool=0;this.phase='ignition';this.status=flightLabels.ignition;this.gear=1;
    },
    reset(){
      contact=nav=launch=null;this.auto=this.hold=false;
      this.phase='parked';this.status=flightLabels.parked;
      this.spool=this.heat=this.thrust=this.load=this.impact=0;this.gear=1;
    },
    step(dt,keys,view,route,denied,arrival){
      const body=nearestPlanet(planets,position);
      telemetry(this,body,denied);
      const radial=this.up,clearance=this.altitude;
      const drive=key(keys,'KeyW','KeyS'),side=key(keys,'KeyD','KeyA'),lift=key(keys,'KeyR','KeyC');
      const brake=keys.has('Space'),boosted=keys.has('ShiftLeft')||keys.has('ShiftRight');
      if(brake){this.auto=false;this.hold=clearance<660;}
      if(drive||side||lift)this.hold=false;
      if(!this.auto)nav=null;
      const near=clearance<720,density=this.density;
      const assistBlend=1-smooth(clearance,520,866);
      cameraUp.copy(upAxis).applyQuaternion(view);
      forward.copy(noseAxis).applyQuaternion(view);
      right.set(1,0,0).applyQuaternion(view);
      if(assistBlend>0){
        lateral.copy(forward).addScaledVector(radial,-forward.dot(radial)).normalize();
        if(lateral.lengthSq()<.01)lateral.copy(tangentBasis(radial).forward);
        forward.lerp(lateral,assistBlend).normalize();
        lateral.crossVectors(forward,radial).normalize();
        right.lerp(lateral,assistBlend).normalize();
      }
      this.heading.lerp(forward,ease(dt,5)).normalize();
      let phase=near?'approach':'space';
      this.impact*=Math.exp(-dt*5);
      if(contact){
        phase='settle';
        contact.age+=dt;
        this.load=Math.sin(Math.min(1,contact.age/.63)*Math.PI)*.82;
        this.thrust=T.MathUtils.damp(this.thrust,0,5.6,dt);
        this.spool=T.MathUtils.damp(this.spool,0,4.1,dt);
        if(contact.age>=.64){
          this.load=0;this.landingWorld=contact.body;contact=null;
          this.status=flightLabels.landed;this.phase='landed';return 'landed';
        }
        this.status=flightLabels.settle;this.phase=phase;return 'flying';
      }
      const throttle=this.fuel>0?1:.55;
      const slowdown=lift<0?T.MathUtils.lerp(.165,1,smooth(clearance,3,28)):1;
      const lateralRate=T.MathUtils.lerp(boosted?2900:415,(boosted?164:47)*slowdown,assistBlend);
      const descentLimit=T.MathUtils.lerp(.82,7.0,smooth(clearance,.44,18));
      const lowRate=lift<0?T.MathUtils.lerp(descentLimit,boosted?105:42,smooth(clearance,18,31)):boosted?105:42;
      const verticalRate=T.MathUtils.lerp(boosted?370:120,lowRate,assistBlend);
      target.set(0,0,0).addScaledVector(forward,drive*lateralRate*throttle)
        .addScaledVector(right,side*lateralRate*throttle)
        .addScaledVector(lateral.copy(cameraUp).lerp(radial,assistBlend).normalize(),lift*verticalRate*throttle);
      const assisted=this.auto&&route;
      const idleHold=this.hold||(near&&clearance<20&&!lift&&this.velocity.length()<7);
      if(launch){
        launch.age+=dt;
        if(launch.age>=.98&&(clearance>9.0||launch.age>2.95))launch=null;
        else if(brake&&clearance<.32){
          this.landingWorld=launch.body;launch=null;this.velocity.set(0,0,0);
          this.phase='parked';this.status=flightLabels.parked;this.spool=0;this.thrust=0;return 'landed';
        }
      }
      if(launch&&launch.age<.94){
        this.phase='ignition';this.status=flightLabels.ignition;
        this.spool=smooth(launch.age,0,.94);this.thrust=this.spool*.30;this.gear=1;
        return 'flying';
      }else if(launch){
        phase='liftoff';target.copy(radial).multiplyScalar(T.MathUtils.lerp(1.8,14,smooth(launch.age,.94,2.42)));
      }else if(assisted){
        phase=guide(this,view,route,dt,radial,clearance,arrival);
      }else if(brake)phase='brake';
      else if(clearance>750&&density>.018&&this.vertical<-28)phase='entry';
      else if(clearance<27&&lift<0)phase='flare';
      if(!launch&&clearance<28&&lift>0)phase='liftoff';
      const moving=target.lengthSq()>.4;
      if(brake){
        this.velocity.multiplyScalar(Math.exp(-dt*5.5));
      }else if(assisted||launch){
        const response=launch?2.12:phase==='space'?1.55:2.85;
        this.velocity.lerp(target,ease(dt,response));
      }else{
        const response=lift<0&&clearance<22?5.7:3.05;
        this.velocity.lerp(target,ease(dt,response*assistBlend));
        if(moving&&assistBlend<1){
          const limit=boosted?3440:Math.max(690,this.velocity.length());
          this.velocity.addScaledVector(target,dt*(boosted?1.12:.79)*(1-assistBlend)).clampLength(0,limit);
        }
      }
      // Powered guidance compensates part of gravity. Manual coasting leaves the full pull.
      const manualCompensation=lift<0&&clearance<14?.89:lift!==0?.52*assistBlend:0;
      const compensation=launch||this.hold||idleHold||brake&&near?1:assisted?.90:manualCompensation;
      this.velocity.addScaledVector(gravity,dt*(1-compensation));
      const drag=density*(assisted||launch?.0014:T.MathUtils.lerp(.0024,.0014,assistBlend))*this.velocity.length();
      this.velocity.multiplyScalar(1/(1+drag*dt));
      this.spool=T.MathUtils.damp(this.spool,assisted||moving||brake?1:.53,5,dt);
      this.thrust=T.MathUtils.damp(this.thrust,moving?Math.min(1,.28+target.length()/155+Math.abs(lift)*.3):idleHold?.22:.07,4.6,dt);
      this.gear=T.MathUtils.damp(this.gear,clearance<12||clearance<38&&lift<0?1:0,3.4,dt);
      const pressure=Math.max(0,-this.velocity.dot(radial));
      const heating=smooth(pressure,33,185)*smooth(density,.00075,.075)*(1-smooth(density,.39,.72));
      this.heat=T.MathUtils.damp(this.heat,heating,phase==='entry'?3:5,dt);
      this.load=T.MathUtils.damp(this.load,0,6,dt);
      this.fuel=Math.max(0,this.fuel-dt*((moving||brake&&this.speed>2)?(assisted?.44:boosted?.35:.145):0));

      const steps=Math.min(20,Math.max(1,Math.ceil(this.velocity.length()*dt/15)));
      let blocked=false;
      for(let i=0;i<steps;i++){
        position.addScaledVector(this.velocity,dt/steps);
        const here=nearestPlanet(planets,position);
        local.subVectors(position,here.position);
        const r=local.length(),groundUp=sample.copy(local).normalize();
        if(r>surfaceRadius(here,groundUp)+12)continue;
        const floor=floorAt(here,groundUp,this.heading,position,denied);
        if(r>floor.radius+.10)continue;
        const vertical=this.velocity.dot(groundUp);
        if(vertical>=0){
          if(r<floor.radius+.071)position.copy(here.position).addScaledVector(groundUp,floor.radius+.08);
          continue;
        }
        const drift=lateral.copy(this.velocity).addScaledVector(groundUp,-vertical).length();
        if(lift<0&&drift<3.5&&vertical>-5&&floor.safe&&!denied(here,position,false)){
          position.copy(here.position).addScaledVector(groundUp,floor.radius+.08);
          this.velocity.set(0,0,0);this.auto=false;this.hold=true;this.gear=1;
          this.impact=T.MathUtils.clamp(-vertical*.43,.18,.72);
          contact={body:here,age:0};
          phase='settle';break;
        }
        position.copy(here.position).addScaledVector(groundUp,floor.radius+.63);
        if(vertical<0)this.velocity.addScaledVector(groundUp,-vertical);
        blocked=lift<0;
      }
      telemetry(this,nearestPlanet(planets,position),denied);
      this.landingWorld=null;this.phase=blocked?'blocked':phase;this.status=flightLabels[this.phase];
      return blocked?'blocked':'flying';
    },
  };
}

export function key(keys,a,b){return Number(keys.has(a))-Number(keys.has(b));}
