import {specimenGeometry} from './botany.js';
import * as T from './vendor/three.module.min.js';
import { habitat } from './catalog.js?v=4';
import { localSite, surfaceAt, tangentBasis } from './terrain.js?v=13';
import { seeded } from './mesh.js';
import { frame } from './flight.js?v=11';
import { faunaAsset, poseFauna } from './fauna.js?v=3';

const axis=new T.Vector3(0,1,0);
const cellSize=78;

function plantMaterial(body,wind){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,metalness:.035});
  material.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind;
    shader.uniforms.exposure={value:.024+body.pressure*.078};
    shader.vertexShader='uniform float breeze,exposure; varying vec3 specimenSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      specimenSite=position;
      vec3 anchor=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      float travel=sin(breeze*1.72+dot(anchor,vec3(.071,.025,.053)));
      transformed.xz+=vec2(travel,cos(breeze*1.09+anchor.z*.045))*exposure*position.y*position.y;`);
    shader.fragmentShader='varying vec3 specimenSite;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float detail=1.-smoothstep(2.,14.,length(vViewPosition));
        vec2 fibres=vec2(dot(specimenSite,vec3(141.,17.,93.)),specimenSite.y*57.);
        float ridge=sin(fibres.x+2.*sin(fibres.y)+sin(specimenSite.z*39.));
        float fleck=sin(dot(specimenSite,vec3(71.,84.,61.)))*sin(dot(specimenSite,vec3(111.,-39.,81.)));
        diffuseColor.rgb*=1.+detail*(.095*ridge+.08*fleck);
        if(!gl_FrontFacing)diffuseColor.rgb*=vec3(1.06,1.055,.93);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.65+.10*ridge*detail+.11*(1.-smoothstep(.1,.7,specimenSite.y)),.4,.92);`);
  };
  return material;
}

function cellCandidates(world,position) {
  const local=position.clone().sub(world.position), grid=local.clone().divideScalar(cellSize).round(), nearby=[];
  for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)for(let z=-2;z<=2;z++){
    const cx=grid.x+x, cy=grid.y+y, cz=grid.z+z;
    const center=new T.Vector3(cx,cy,cz).multiplyScalar(cellSize);
    const d=center.length();
    if(Math.abs(d-world.radius)>132)continue;
    const here=surfaceAt(world,center.clone().normalize());
    const distance=here.distanceToSquared(position);
    if(distance>162**2)continue;
    nearby.push({id:`${cx},${cy},${cz}`,center,distance,seed:(cx*73856093^cy*19349663^cz*83492791^world.seed)>>>0});
  }
  const start=surfaceAt(world,axis).distanceToSquared(position);
  if(start<166**2)nearby.push({id:'shelf',distance:start*.4,seed:world.seed*107});
  return nearby.sort((a,b)=>a.distance-b.distance);
}

export function createEcology(scene,{mobile,reduced,blocked,alive=()=>true}) {
  const root=new T.Group();root.name='Streamed surface ecology';scene.add(root);
  let active=null, assets=null, animationTime=0, pending=[], queryAt=0, motionAt=0, elapsed=0;
  const cells=new Map();
  const wind={value:0}, matrix=new T.Object3D();
  const approach=new T.Vector3(), previous=new T.Vector3(), footprint=new T.Vector3();
  const targets=[];
  function releasePatch(patch){
    root.remove(patch.group);
    for(const plants of patch.instances)plants.dispose();
    for(const animal of patch.animals)animal.rig.release();
  }
  function reset(){
    for(const patch of cells.values())releasePatch(patch);
    cells.clear();targets.length=0;pending=[];queryAt=motionAt=0;elapsed=0;
    if(assets){for(const g of [...assets.shapes,...assets.distantPlants])g.dispose();assets.material.dispose();assets.fauna.dispose();assets=null;}
    active=null;
  }
  function chooseWorld(body) {
    if(body===active)return;
    reset();
    active=body;
    assets={shapes:[specimenGeometry(body,0),specimenGeometry(body,1)],distantPlants:[specimenGeometry(body,0,true),specimenGeometry(body,1,true)],material:plantMaterial(body,wind),fauna:faunaAsset(body.id)};
  }
  function makeAnimal(group,body,id,site,rand) {
    const d=site.clone().sub(body.position).normalize();
    const {forward}=tangentBasis(d);
    const rig=assets.fauna.create();
    const scale=.78+rand()*.28;
    rig.root.scale.setScalar(scale);
    rig.root.position.copy(site);
    rig.root.quaternion.copy(frame(forward,d));
    group.add(rig.root);
    const phase=rand();
    return {rig,d,dir:forward,origin:d.clone(),phase,temper:phase,forage:0,speed:0,scale,id,
      pos:rig.root.position,type:'fauna',kind:'wildlife',name:habitat[body.id].animal,world:body.id};
  }
  function build(body,cell,observer) {
    const rand=seeded(cell.seed), group=new T.Group(), points=[[],[]], samples=[], animals=[];
    const shelf=cell.id==='shelf', total=shelf?(mobile?28:46):(mobile?13:24);
    for(let i=0;i<total;i++){
      let d;
      if(shelf){
        const angle=rand()*Math.PI*2, radius=19+rand()**1.43*61;
        d=localSite(body,axis,Math.sin(angle)*radius,Math.cos(angle)*radius);
      }else{
        d=cell.center.clone().add(new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(cellSize*.94)).normalize();
      }
      const ground=surfaceAt(body,d,.007);
      if((!shelf&&ground.clone().sub(body.position).distanceToSquared(cell.center)>cellSize**2*.65)||blocked(ground,body))continue;
      const scale=.61+rand()**2*1.57;
      points[i%2].push({d,ground,scale,angle:rand()*Math.PI*2});
      if(samples.length<(shelf?3:1)){
        samples.push({id:`${body.id}:${cell.id}:flora:${i}`,kind:'wildlife',type:'flora',
          pos:ground,name:habitat[body.id].plant,world:body.id});
      }
    }
    const instances=[];
    points.forEach((entries,index)=>{
      if(!entries.length)return;
      const batch=new T.InstancedMesh(assets.shapes[index],assets.material,entries.length);
      batch.receiveShadow=true;
      entries.forEach(({d,ground,scale,angle},i)=>{
        matrix.position.copy(ground);
        matrix.quaternion.setFromUnitVectors(axis,d);matrix.rotateY(angle);
        matrix.scale.setScalar(scale);matrix.updateMatrix();batch.setMatrixAt(i,matrix.matrix);
      });
      batch.userData.variant=index;
      batch.computeBoundingSphere();
      group.add(batch);instances.push(batch);
    });
    if(shelf||rand()>.61){
      const count=shelf?(mobile?1:2):1;
      for(let i=0;i<count;i++){
        const site=surfaceAt(body,shelf?localSite(body,axis,-12+i*27,28+i*19):cell.center.clone().normalize());
        if(site.distanceToSquared(observer)<36||blocked(site,body))continue;
        const id=`${body.id}:${cell.id}:fauna:${i}`;
        if(alive(id))animals.push(makeAnimal(group,body,id,site,rand));
      }
    }
    root.add(group);
    cells.set(cell.id,{group,instances,animals,samples});
  }
  function animate(animal,body,position,playerSpeed,dt) {
    const {rig,d,dir,origin}=animal;
    const distance=animal.pos.distanceTo(position);
    const frozen=body.id==='rime', browser=body.id==='veil';
    const flightDistance=frozen?3.5:browser?9:5, watchDistance=frozen?15:browser?24:17;
    const startled=animal.frightUntil>animationTime || distance<flightDistance || (distance<flightDistance*2.1&&playerSpeed>6);
    const alert=distance<watchDistance&&!startled;
    const rhythm=animationTime/(frozen?4.7:browser?3.2:2.8)+animal.temper*25;
    const feeding=!alert&&!startled&&Math.sin(rhythm)>.40;
    animal.forage=T.MathUtils.damp(animal.forage,feeding?1:0,2.8,dt);
    const {profile}=rig;
    const gait=startled?profile.flee:alert||feeding?0:profile.walk*(.86+.14*Math.sin(animationTime*.72+animal.phase));
    animal.speed=T.MathUtils.damp(animal.speed,gait,5,dt);
    let forward;
    if(startled)forward=animal.pos.clone().sub(position);
    else if(origin.distanceTo(d)*body.radius>28)forward=origin.clone().sub(d);
    else forward=dir.clone().applyAxisAngle(d,Math.sin(animationTime*.57+animal.phase)*dt*.62);
    forward.addScaledVector(d,-forward.dot(d)).normalize();
    dir.lerp(forward,1-Math.exp(-dt*5)).normalize();
    const next=d.clone().multiplyScalar(body.radius).addScaledVector(dir,animal.speed*dt).normalize();
    const goal=surfaceAt(body,next);
    previous.copy(animal.pos);
    if(!blocked(goal,body)){
      d.copy(next);animal.pos.copy(goal);
    }else dir.applyAxisAngle(d,dt*2.7);
    dir.addScaledVector(d,-dir.dot(d)).normalize();
    rig.root.quaternion.copy(frame(dir,d));
    const traveled=animal.pos.distanceTo(previous);
    animal.phase=(animal.phase+traveled/(animal.scale*profile.stride))%1;
    approach.copy(position).sub(animal.pos);
    approach.addScaledVector(d,-approach.dot(d)).normalize();
    const angle=Math.atan2(forward.crossVectors(dir,approach).dot(d),dir.dot(approach));
    const ground=(x,z)=>{
      footprint.set(x,0,z).multiplyScalar(animal.scale).applyQuaternion(rig.root.quaternion)
        .add(animal.pos).sub(body.position).normalize();
      return surfaceAt(body,footprint).sub(animal.pos).dot(d)/animal.scale;
    };
    poseFauna(rig,animal.phase,traveled/Math.max(dt,.001),animationTime,alert,T.MathUtils.clamp(angle,-.82,.82),ground,reduced,animal.forage);
  }
  return {
    targets,reset,
    get activeWorld(){return active;},
    invalidate(body,position){
      if(active!==body)return;
      for(const [id,patch] of cells){
        if(patch.samples.some(item=>item.pos.distanceToSquared(position)<85**2)||
           patch.animals.some(item=>item.pos.distanceToSquared(position)<36**2)){
          releasePatch(patch);cells.delete(id);
        }
      }
      targets.length=0;
      queryAt=0;
    },
    update(body,position,altitude,playerSpeed,dt,now) {
      if(altitude>74||altitude>48&&active!==body){if(active)reset();return;}
      chooseWorld(body);
      animationTime=now;wind.value=reduced?0:now;
      if(now>=queryAt){
        const selected=cellCandidates(body,position).slice(0,mobile?6:9);
        const ids=new Set(selected.map(cell=>cell.id));
        for(const [id,patch] of cells)if(!ids.has(id)){
          releasePatch(patch);cells.delete(id);
        }
        pending=selected.filter(cell=>!cells.has(cell.id));
        queryAt=now+.38;
      }
      if(pending.length)build(body,pending.shift(),position);
      elapsed+=dt;
      if(now>=motionAt){
        targets.length=0;
        for(const patch of cells.values()){
          for(const batch of patch.instances){
            const sphere=batch.boundingSphere;
            const near=sphere.center.distanceToSquared(position)<((mobile?16:28)+sphere.radius)**2;
            batch.geometry=(near?assets.shapes:assets.distantPlants)[batch.userData.variant];
          }
          for(const animal of patch.animals){
            if(!animal.rig.root.visible)continue;
            const distanceSq=animal.pos.distanceToSquared(position);
            animal.rig.detail(distanceSq<(mobile?20:34)**2);
            if(distanceSq<102**2)animate(animal,body,position,playerSpeed,elapsed);
            targets.push(animal);
          }
          targets.push(...patch.samples);
        }
        motionAt=now+1/(mobile?18:24);elapsed=0;
      }
    },
  };
}
