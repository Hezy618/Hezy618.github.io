import * as T from './vendor/three.module.min.js';
import { createSuit } from './suit.js?v=6';
import { seeded } from './mesh.js';
import { blueprints, materials, recipes, costLabel, habitat, airDensity } from './catalog.js?v=4';
import { createSystem, localSite, nearestPlanet, surfaceAt, surfaceRadius, tangentBasis } from './terrain.js?v=13';
import { alignSurface, boulders, makeDeposit, makeRuin, makeShip, makeStructure, paintSet } from './models.js?v=7';
import { makeCockpit } from './cockpit.js?v=3';
import { frame, key, makeFlight, flightLabels } from './flight.js?v=11';
import {capital,cityArrival,cityBounds,cityById,cityPadAt,cityPosition,closestCityPoint,noctisCities,projectCity,streetRoute} from './noctis-atlas.js?v=4';
import {districtChart,siteSurvey,worldChart} from './planet-map.js?v=4';
import {makeFlightEffects} from './flight-effects.js';
import { createReflections } from './lighting.js?v=4';
import { contracts, station, stationRegion, stationFixtures } from './orbital.js?v=2';

import {createExplorer} from './explorer.js?v=4';
import {equipment,createEquipmentWheel,createGearModel} from './equipment.js?v=1';
import {createOutpost} from './outposts.js?v=1';
import {fieldSentinel,emitters,traceField,boltTrace} from './field-combat.js?v=1';

const $ = id=>document.getElementById(id);
const game=$('app'), viewport=$('viewport');
const mobile=matchMedia('(pointer: coarse)').matches;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const eye=new T.PerspectiveCamera(61,1,.09,95000);
const keys=new Set(), scene=new T.Scene();
const upVector=new T.Vector3(0,1,0), rightAxis=new T.Vector3(1,0,0), bankAxis=new T.Vector3(0,0,1);
const q=new T.Quaternion(), pilot=new T.Quaternion();
const player=new T.Vector3(), heading=new T.Vector3(0,0,-1);
const relative=new T.Vector3(), projected=new T.Vector3(), sight=new T.Vector3();
const shadowPosition=new T.Vector3();
const scanRadius=145;
let renderer, system, paint, suit, cockpit, vehicle, flight, world, ecology, engine, footBuffer;
let reflections, lightingMode;
let ecologyRequested=false, surveyors, surveyorsRequested=false;
let settlement,settlementPending=false, noctis, noctisPending=false;
const noctisFog=new T.FogExp2(0x222b3b,.0046);
const warmSun=new T.Color(0xffe5c0), stormSun=new T.Color(0xb8cbff);
const localTown=body=>body?.id==='noctis'?noctis:body?.id==='veil'?settlement:null;
const outposts=new Map();
let explorer,wheel,sentinel,flightEffects, nextShot=0,recoil=0,triggerHeld=false,hitUntil=0;
const mounts=new Map(), actorHeading=new T.Vector3(), cameraCheck=new T.Vector3(), focus=new T.Vector3();
let cameraDistance=3.9, characterShadowAt=0;
const thirdPerson=()=>onFoot()?data?.footView==='third':
  (mode==='seat'||mode==='flight')&&data?.shipView==='third';
let veilSky, veilFlora, veilSkyRequested=false, veilFloraRequested=false;
let port, portRequested=false, dockAnimation=null, conversation=null;
const stationHeading=new T.Vector3(0,0,-1);
const flatStation=new T.Vector3();
const stationModes=new Set(['docking','berth','station','undocking']);
const onFoot=()=>mode==='eva'||mode==='station';
let mode='intro', dialog=null, drag=null, started=false;
let pitch=0, jump=0, jumpSpeed=0, stride=0, time=0, energy=100, footDistance=0, landedImpact=0, stepPhase=0, aimSway=0;
const moveSpeed=new T.Vector3(), walk=new T.Vector3(), reverseView=new T.Quaternion();
const startStep=new T.Vector3(), surfaceUp=new T.Vector3();
const layerMotion={pitch:0,vertical:0,landed:0,strafe:0,air:false,turn:0};
let chosen=null, chosenCity=capital, mapLayer='system', mapPreview=false, placing=null, ghost=null, scanUntil=0, noticeUntil=0, hintKey='', hudAt=0, refreshAt=0, saveAt=0;
let loadedSector='', visualsFrozen=false, sceneTimer=0, clock=0, context, soundOn=false, dirtyShadow=true;
let data, previousPosition, renderHold=0, introFrame=0;
let pixelRatio=1, maxRatio=1, averageFrame=0, sampleCount=0, tuneAt=0, cameraBank=0;
let flightPitch=0, vibration=0;
const shownPilot=new T.Quaternion();
const cockpitControls={forward:0,side:0,lift:0};
const cockpitTelemetry={speed:0,altitude:0,vertical:0,fuel:100,landed:true,cruise:false,braking:false};
const objects=new Map(), scenic=[], markerNodes=[], effects=[], offscreen=[0,0];
const storageKey='wild-meridian-save-1';
const veilTerrainRevision=2;
const noctisTerrainRevision=2;
let recoverNoctisPlayer=false;

function initialData() {
  return {equipped:'unarmed',charge:100,healthLog:{},footView:'first',shipView:'first',cargo:{iron:4,silica:3,crystal:0,alloy:0,fuel:2}, built:[], mined:[], discovered:[], specimens:[], credits:120, haul:null, payouts:0, docked:false, landed:['ember'], visited:['ember'], made:0};
}
function readSave() {
  try {
    const parsed=JSON.parse(localStorage.getItem(storageKey));
    if(!parsed || parsed.version!==1 || !parsed.data || !Array.isArray(parsed.ship)||!Array.isArray(parsed.player))return null;
    return parsed;
  } catch {return null;}
}
function save() {
  if(!started)return;
  const surfaceCheckpoint=mode==='flight'&&['ignition','settle'].includes(flight.phase);
  try {localStorage.setItem(storageKey,JSON.stringify({
    version:1,veilTerrainRevision,noctisTerrainRevision,data,player:player.toArray(),ship:(dockAnimation?station.approach:flight.position).toArray(),shipHeading:flight.heading.toArray(),
    playerHeading:heading.toArray(),world:world.id,fuel:flight.fuel,energy,mode:dockAnimation?'flight':surfaceCheckpoint?'seat':mode,
    view:pilot.toArray(),shipWorld:surfaceCheckpoint?world.id:flight.landingWorld?.id, chosen:chosen?.id,
    shipVelocity:!dockAnimation&&mode==='flight'&&!surfaceCheckpoint?flight.velocity.toArray():undefined,
    shipHold:mode==='flight'&&flight.hold,
    chosenCity:chosenCity.id,
  }));} catch { /* The expedition remains playable with storage disabled. */ }
}
const count = id=>data.cargo[id]||0;
const canAfford = cost=>Object.entries(cost).every(([id,n])=>count(id)>=n);
function exchange(cost, result={}) {
  if(!canAfford(cost))return false;
  for(const [id,n] of Object.entries(cost))data.cargo[id]-=n;
  for(const [id,n] of Object.entries(result))data.cargo[id]=count(id)+n;
  return true;
}
function set(id,value){const node=$(id);if(node.textContent!==value)node.textContent=value;}
function announce(message,duration=4.4){
  set('notice',message);noticeUntil=time+duration;
}
function blip(kind) {
  if(!soundOn||!context||context.state!=='running')return;
  const osc=context.createOscillator(), gain=context.createGain(), t=context.currentTime;
  const low=kind==='mine'?78:kind==='flight'?91:354, high=kind==='mine'?47:kind==='flight'?154:591;
  osc.type=kind==='mine'?'triangle':'sine';osc.frequency.setValueAtTime(low,t);
  osc.frequency.exponentialRampToValueAtTime(high,t+.24);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.14,t+.03);
  gain.gain.exponentialRampToValueAtTime(.001,t+.32);
  osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(t+.34);
  osc.onended=()=>{osc.disconnect();gain.disconnect();};
}
function placeOnSurface(model, body, radial, offset=0){
  alignSurface(model,body,radial,offset);
  scene.add(model);
  return model.position;
}
function addObject(object){
  if(objects.has(object.id))return objects.get(object.id);
  objects.set(object.id,object);return object;
}
function registerStructure(entry) {
  const body=system.planets.find(p=>p.id===entry.world);
  const blueprint=blueprints.find(b=>b.id===entry.type);
  if(!body||!blueprint)return;
  const model=makeStructure(entry.type,paint);
  const radial=new T.Vector3(...entry.dir);
  placeOnSurface(model,body,radial);
  model.rotateY(entry.angle||0);
  return addObject({...entry,kind:'structure',name:blueprint.name,model,pos:model.position,radius:blueprint.radius});
}
function addDeposit(body, id, dir, type, amount, fixed=false) {
  if(data.mined.includes(id)||objects.has(id))return;
  if(!fixed&&reservedFootprint(body,surfaceAt(body,dir)))return;
  const model=makeDeposit(paint,type,1.05+(amount%3)*.19);
  placeOnSurface(model,body,dir,.07);
  addObject({id,world:body.id,kind:'deposit',type,amount,name:materials[type].name,model,pos:model.position,fixed});
}
function populatePlanets() {
  const deposits=[[-8,10,'iron',7],[4,17,'silica',7],[-3,28,'crystal',6],[-21,19,'iron',6],[23,20,'silica',6],[33,37,'crystal',5],[-13,58,'iron',7]];
  for(const p of system.planets){
    for(const [i,[x,z,type,amount]] of deposits.entries())if(p.id!=='noctis')addDeposit(p,`${p.id}-starter-${i}`,localSite(p,upVector,x,z),type,amount,true);
    const ruin=makeRuin(paint,p);
    placeOnSurface(ruin,p,p.id==='noctis'?localSite(p,upVector,157,-27):localSite(p,upVector,37,77));
    addObject({id:`${p.id}-archive`,kind:'archive',world:p.id,name:'古代记录站',model:ruin,pos:ruin.position});

  }
  data.built.forEach(registerStructure);
}
function removeDeposit(object){
  scene.remove(object.model);objects.delete(object.id);
  object.model.traverse(item=>{if(item.isMesh)item.geometry.dispose();});
}
function updateDeposits() {
  if(mode!=='eva'||(world.id==='veil'||world.id==='noctis')&&!localTown(world))return;
  const local=player.clone().sub(world.position);
  const size=51, grid=local.clone().divideScalar(size).round();
  const sector=`${world.id}:${grid.toArray().join(',')}`;
  if(sector===loadedSector)return;
  loadedSector=sector;
  for(const object of objects.values())if(object.kind==='deposit'&&!object.fixed&&
    (object.world!==world.id||object.pos.distanceTo(player)>265))removeDeposit(object);
  if(Math.hypot(local.x,local.z)<72&&local.y>0)return;
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++){
    const x=grid.x+a,y=grid.y+b,z=grid.z+c;
    const cell=new T.Vector3(x,y,z).multiplyScalar(size);
    const id=`${world.id}:${x},${y},${z}`;
    const rand=seeded((x*73856093^y*19349663^z*83492791^world.seed)>>>0);
    const direction=cell.clone().add(new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(size*.76)).normalize();
    const site=direction.clone().multiplyScalar(surfaceRadius(world,direction));
    if(site.distanceToSquared(cell)>size*size*.56 || site.distanceToSquared(local)>175**2)continue;
    const type=['iron','silica','crystal'][Math.floor(rand()*3)];
    addDeposit(world,id,direction,type,4+Math.floor(rand()*5));
  }
}
function setMode(next) {
  if(wheel?.active)wheel.close(false);
  triggerHeld=false;
  mode=next;game.dataset.mode=next;
  if(next!=='flight'){cameraBank=0;flightPitch=0;vibration=0;}
  $('flight-stage').hidden=next!=='flight';
  if(next!=='flight')game.style.removeProperty('--entry-heat');
  if(next!=='flight')silenceCabin();
  if(onFoot()&&!suit)suit=createSuit(reduced);
  if(!onFoot()&&next!=='intro'&&!cockpit)cockpit=makeCockpit(paint);
  if(onFoot()){
    actorHeading.copy(heading);
    applyEquipment();
  }
  if(!onFoot()&&explorer)explorer.root.visible=false;
  if(!onFoot())game.classList.remove('terrain-arrival');
  $('gear-button').hidden=!onFoot();$('view-button').hidden=!(onFoot()||next==='seat'||next==='flight');
  updateViewLabel();
  moveSpeed.set(0,0,0);footDistance=0;
  sizeOverlays();
  $('attitude').hidden=next!=='flight';
  $('docking-hud').hidden=next!=='docking'&&next!=='undocking';
  set('touch-use',{flight:'靠泊',station:'交谈',seat:'离舱',berth:'离舱'}[next]||'交互');
  $('intro').hidden=next!=='intro';$('hud').hidden=next==='intro';
  for(const button of document.querySelectorAll('.lift'))button.hidden=next!=='flight';
  $('build').hidden=next!=='eva';
  clearMarkers();keys.clear();dirtyShadow=true;hudAt=0;
}
function begin(atCity=false) {
  if(!system||started)return;
  const snapshot=readSave();
  data={...initialData(),...snapshot?.data};
  if(!Object.hasOwn(equipment,data.equipped))data.equipped='unarmed';
  data.charge=Number.isFinite(data.charge)?T.MathUtils.clamp(data.charge,0,100):100;
  const cityStart=!snapshot&&(atCity===true?'veil':atCity==='noctis'?'noctis':null);
  const home=system.planets.find(p=>p.id===(cityStart||'ember'));
  world=system.planets.find(p=>p.id===snapshot?.world)||home;
  if(cityStart){data.cityArrival=true;data.landed=[home.id];data.visited=[home.id];data.footView='third';}
  const pos=snapshot?new T.Vector3(...snapshot.ship):surfaceAt(home,localSite(home,upVector,cityStart==='noctis'?0:8,cityStart==='noctis'?-16:cityStart?62:15),.06);
  flight=makeFlight(system.planets,pos,new T.Vector3(...(snapshot?.shipHeading||[0,0,-1])),snapshot?.fuel??100);
  if(snapshot?.mode==='flight'&&snapshot.shipVelocity?.length===3&&snapshot.shipVelocity.every(Number.isFinite))flight.velocity.fromArray(snapshot.shipVelocity);
  if(snapshot?.mode==='flight')flight.hold=snapshot.shipHold===true;
  flight.landingWorld=system.planets.find(p=>p.id===snapshot?.shipWorld)||(snapshot?.mode==='flight'?null:home);
  if(snapshot)player.fromArray(snapshot.player);else player.copy(surfaceAt(home,localSite(home,upVector,0,cityStart==='noctis'?10:cityStart?75:-4)));
  heading.fromArray(snapshot?.playerHeading||[0,0,-1]);
  if(snapshot?.view)pilot.fromArray(snapshot.view);else pilot.copy(frame(heading,upVector));
  shownPilot.copy(pilot);
  energy=snapshot?.energy??100;
  chosen=snapshot?.chosen===station.id?station:system.planets.find(p=>p.id===snapshot?.chosen)||null;
  chosenCity=cityById(snapshot?.chosenCity)||capital;
  started=true;cancelAnimationFrame(introFrame);introFrame=0;populatePlanets();
  const restored=snapshot?.mode;
  if(snapshot&&snapshot.veilTerrainRevision!==veilTerrainRevision){
    if(restored==='eva'&&world.id==='veil')player.copy(surfaceAt(world,currentUp()));
    if(flight.landingWorld?.id==='veil'){
      const body=flight.landingWorld;
      flight.position.copy(surfaceAt(body,flight.position.clone().sub(body.position).normalize(),.08));
    }
  }
  if(snapshot&&snapshot.noctisTerrainRevision!==noctisTerrainRevision){
    if(restored==='eva'&&world.id==='noctis'){
      player.copy(surfaceAt(world,currentUp()));recoverNoctisPlayer=true;
    }
    if(restored!=='flight'&&flight.landingWorld?.id==='noctis'){
      const body=flight.landingWorld,radial=flight.position.clone().sub(body.position).normalize();
      const pad=cityPadAt(body,flight.position);
      if(pad)flight.position.copy(body.position).addScaledVector(radial,pad.radius+.08);
      else flight.position.copy(surfaceAt(body,radial,.08));
    }
  }
  if((restored==='eva'||!snapshot||!restored)&&!stationModes.has(restored))game.classList.add('terrain-arrival');
  if(restored==='station'||restored==='berth'){
    flight.position.copy(station.berth);flight.heading.copy(stationHeading);
    flight.landingWorld=null;flight.up.copy(upVector);
    if(restored==='station'&&!stationRegion(flatStation.copy(player).sub(station.position))){
      player.copy(station.berth).add(new T.Vector3(0,0,5.2));
    }
    loadPort();
  }
  setMode(['flight','seat','station','berth'].includes(restored)?restored:'eva');
  refreshWindow();
  if(cityStart)pitch=.10;
  capture();
  announce(snapshot?'远征记录已恢复。':cityStart==='noctis'?'沿青色灯带前往潮汐市集。':cityStart?'岚栖城市廊就在前方。':'按 Q 扫描附近矿藏，按 B 打开基地蓝图。');
  resumeLoop();
}
function currentUp(position=player) { if(stationModes.has(mode))return upVector.clone();return position.clone().sub(world.position).normalize(); }
function viewOnSurface(localUp) {
  heading.addScaledVector(localUp,-heading.dot(localUp)).normalize();
  if(heading.lengthSq()<.001)heading.copy(tangentBasis(localUp).forward);
  eye.quaternion.copy(frame(heading,localUp)).multiply(q.setFromAxisAngle(rightAxis,pitch));
}
function updateViewLabel(){
  const third=thirdPerson();
  game.dataset.view=third?'third':'first';
  $('view-button').setAttribute('aria-pressed',String(!!third));
  $('view-button').title=third?'切换到第一人称 (V)':'切换到第三人称 (V)';
}
function switchView(){
  if(!onFoot()&&mode!=='seat'&&mode!=='flight')return;
  const field=onFoot()?'footView':'shipView';
  data[field]=thirdPerson()?'first':'third';
  cameraDistance=3.9;dirtyShadow=true;updateViewLabel();applyEquipment();surfacePosition();save();
}
function applyEquipment(){
  if(!onFoot())return;
  if(thirdPerson()&&!explorer){explorer=createExplorer(reduced);scene.add(explorer.root);}
  if(explorer)explorer.root.visible=thirdPerson();
  for(const [kind,pair] of mounts)for(const model of pair)model.visible=kind===data.equipped;
  if(data.equipped!=='unarmed'){
    let pair=mounts.get(data.equipped);
    if(!pair){pair=[];mounts.set(data.equipped,pair);}
    if(!pair[0]){pair[0]=createGearModel(data.equipped);suit.hand.add(pair[0]);}
    if(explorer&&!pair[1]){pair[1]=createGearModel(data.equipped);explorer.hand.add(pair[1]);}
  }
  $('touch-fire').hidden=data.equipped==='unarmed';
  $('weapon-readout').hidden=data.equipped==='unarmed';
}
function openWheel(){
  if(!onFoot()||dialog||placing||wheel.active)return;
  keys.clear();drag=null;triggerHeld=false;
  wheel.open(data.equipped,Math.floor(data.charge));pauseLoop();
}
function finishWheel(id){
  if(id&&Object.hasOwn(equipment,id)){data.equipped=id;applyEquipment();save();}
  keys.clear();hudAt=0;
  if(!document.hidden)resumeLoop();
}
function stepExplorer(dt){
  recoil=T.MathUtils.damp(recoil,0,12,dt);
  layerMotion.armed=data.equipped!=='unarmed';layerMotion.recoil=recoil;
  if(!explorer||!thirdPerson()||!onFoot())return;
  const up=currentUp();
  const forward=layerMotion.armed?heading:stride>.2?walk.clone().normalize():actorHeading;
  actorHeading.lerp(forward,1-Math.exp(-dt*11)).addScaledVector(up,-actorHeading.dot(up));
  if(actorHeading.lengthSq()<.001)actorHeading.copy(heading);
  actorHeading.normalize();
  explorer.root.position.copy(player).addScaledVector(up,jump);
  explorer.root.quaternion.copy(frame(actorHeading,up));
  if(!mobile&&time>=characterShadowAt&&(stride>.2||jump>0||recoil>.1)){
    dirtyShadow=true;characterShadowAt=time+(pixelRatio<.9?.22:.14);
  }
  explorer.update(dt,{...layerMotion,speed:stride,strafe:key(keys,'KeyD','KeyA')});
}
function followOnFoot(up){
  const dir=eye.getWorldDirection(new T.Vector3()),right=heading.clone().cross(up).normalize();
  focus.copy(player).addScaledVector(up,1.46+jump);
  const offset=dir.multiplyScalar(-3.65).addScaledVector(right,.61).addScaledVector(up,.41);
  const length=offset.length();offset.divideScalar(length);
  let max=length;
  for(let step=.25;step<=length+.24;step+=.25){
    cameraCheck.copy(focus).addScaledVector(offset,Math.min(step,length));
    let blocked;
    if(mode==='station'){
      const p=cameraCheck.clone().sub(station.position);
      blocked=p.y<.18||p.y>5.1||stationBlocked(p);
    }else{
      const radial=cameraCheck.clone().sub(world.position),distance=radial.length();
      blocked=distance-surfaceRadius(world,radial.normalize())<.21||outposts.get(world.id)?.blocks(cameraCheck,.2)||
        (localTown(world)?.blocks(cameraCheck,.2)||world.id==='veil'&&veilFlora?.blocks(cameraCheck))||
        (flight.landingWorld===world&&cameraCheck.distanceTo(flight.position)<2.4);
    }
    if(blocked){max=Math.max(.2,step-.29);break;}
  }
  cameraDistance=Math.min(max,cameraDistance+.12);
  eye.position.copy(focus).addScaledVector(offset,cameraDistance);
  if(explorer)explorer.root.visible=cameraDistance>.75;
}
function surfacePosition() {
  if(onFoot()) {
    const sway=reduced?0:Math.cos(stepPhase*2)*.031*T.MathUtils.smoothstep(stride,0,7)*(jump>0?0:1)-landedImpact*.012;
    const up=currentUp();
    eye.position.copy(player).addScaledVector(up,1.72+jump+sway);viewOnSurface(up);
    if(thirdPerson())followOnFoot(up);
  }
  else if(mode==='seat'||mode==='berth') {
    const up=currentUp(flight.position);
    eye.position.copy(flight.position).addScaledVector(up,2.39).addScaledVector(flight.heading,1.5);
    eye.quaternion.copy(frame(flight.heading,up));
  } else {
    eye.position.copy(flight.position).addScaledVector(flight.up,2.39-(mode==='flight'?flight.load*.125:0)+vibration)
      .addScaledVector(flight.heading,1.5);
    eye.quaternion.copy(mode==='flight'?shownPilot:pilot).multiply(q.setFromAxisAngle(bankAxis,cameraBank))
      .multiply(q.setFromAxisAngle(rightAxis,flightPitch));
  }
  if(!onFoot()&&thirdPerson()){
    eye.getWorldDirection(sight);
    const sky=upVector.clone().applyQuaternion(eye.quaternion);
    const right=rightAxis.clone().applyQuaternion(eye.quaternion);
    eye.position.copy(flight.position).addScaledVector(sight,-13).addScaledVector(sky,4.1).addScaledVector(right,1.8);
    const body=flight.landingWorld||world,local=eye.position.clone().sub(body.position);
    const dist=local.length(),min=surfaceRadius(body,local.normalize())+.8;
    if(dist<min)eye.position.copy(body.position).addScaledVector(local,min);
    eye.up.copy(sky);eye.lookAt(flight.position.clone().addScaledVector(flight.heading,4));
  }
}
function surfaceAudio(strength){
  if(!soundOn||context?.state!=='running')return;
  if(!footBuffer){
    footBuffer=context.createBuffer(1,Math.ceil(context.sampleRate*.13),context.sampleRate);
    const noise=footBuffer.getChannelData(0);
    const random=seeded(27);
    for(let i=0;i<noise.length;i++)noise[i]=(random()*2-1)*(1-i/noise.length)**2;
  }
  const node=context.createBufferSource(), filter=context.createBiquadFilter(), level=context.createGain();
  node.buffer=footBuffer;
  node.playbackRate.value=1.15-strength*.30;
  filter.type='lowpass';filter.frequency.value=mode==='station'?1380:395+170*world.pressure;
  level.gain.value=.04+strength*.066;
  node.connect(filter).connect(level).connect(context.destination);
  node.start();
  node.onended=()=>{node.disconnect();filter.disconnect();level.disconnect();};
}
function cabinAudio(){
  if(!soundOn||context?.state!=='running'||mode!=='flight')return;
  if(!engine){
    const tone=context.createOscillator(), trim=context.createBiquadFilter(), gain=context.createGain();
    tone.type='triangle';trim.type='lowpass';trim.frequency.value=160;gain.gain.value=0;
    tone.connect(trim).connect(gain).connect(context.destination);tone.start();
    engine={tone,gain,trim,updateAt:0};
  }
  const drive=flight.thrust;
  const t=context.currentTime;
  if(t<engine.updateAt)return;
  engine.updateAt=t+.071;
  engine.tone.frequency.setTargetAtTime(22+flight.spool*19+drive*36+flight.heat*13,t,.10);
  engine.trim.frequency.setTargetAtTime(105+drive*93+flight.heat*160,t,.12);
  engine.gain.gain.setTargetAtTime(flight.spool*.018+drive*.039,t,.14);
}
function silenceCabin(){
  if(!engine)return;
  const {tone,trim,gain}=engine;engine=null;
  tone.onended=()=>{tone.disconnect();trim.disconnect();gain.disconnect();};
  gain.gain.setTargetAtTime(0,context.currentTime,.075);
  tone.stop(context.currentTime+.35);
}
function tickSurveyors(dt){
  if(stationModes.has(mode))return;
  const altitude=mode==='flight'?flight.altitude:0;
  const position=mode==='eva'?player:flight.position;
  if(altitude<55&&surveyors?.activeWorld!==world&&!world.readyAround(position))return;
  if(!surveyorsRequested&&altitude<48){
    surveyorsRequested=true;
    import('./personnel.js?v=4').then(({createSurveyors})=>{
      surveyors=createSurveyors(scene,surfaceAt,localSite,tangentBasis,bioBlocked);
    }).catch(error=>console.error(error));
  }
  surveyors?.update(world,position,altitude,time,dt);
}
function updateEcology(dt){
  if(!habitat[world.id]){if(ecology?.activeWorld)ecology.reset();return;}
  if(world.id==='veil'&&!settlement)return;
  const airborne=mode==='flight', altitude=airborne?flight.altitude:0;
  const anchor=mode==='eva'?player:flight.position;
  if(altitude<74&&ecology?.activeWorld!==world&&!world.readyAround(anchor))return;
  if(!ecologyRequested&&altitude<48){
    ecologyRequested=true;
    import('./ecology.js?v=7').then(({createEcology})=>{
      ecology=createEcology(scene,{mobile,reduced,blocked:bioBlocked,alive:id=>data.healthLog[id]!==0});
    }).catch(error=>console.error(error));
  }
  ecology?.update(world,anchor,altitude,mode==='eva'?stride:0,dt,time);
}
function bioBlocked(p,body) {
  if(outposts.get(body.id)?.occupies(p)||localTown(body)?.occupies(p))return true;
  if(flight?.landingWorld===body&&p.distanceToSquared(flight.position)<34)return true;
  for(const item of objects.values())
    if(item.world===body.id&&p.distanceToSquared(item.pos)<(item.kind==='structure'?item.radius+1:2.4)**2)return true;
  return false;
}
function updateVeil(frameDelta) {
  const live=world.id==='veil'&&!stationModes.has(mode);
  const altitude=live?eye.position.distanceTo(world.position)-world.radius:Infinity;
  if(live&&altitude<1800&&!settlement&&!settlementPending){
    settlementPending=true;const body=world;
    import('./settlement.js?v=2').then(({createSettlement})=>{
      settlement=createSettlement(scene,body,{mobile,reduced});dirtyShadow=true;
    }).catch(console.error).finally(()=>{settlementPending=false;});
  }
  settlement?.update(onFoot()?player:flight.position,live,time,frameDelta);
  if(altitude<12000&&!veilSkyRequested){
    veilSkyRequested=true;
    const body=world;
    import('./veil-sky.js?v=3').then(({createVeilSky})=>{
      veilSky=createVeilSky(scene,body,system.sun);
    }).catch(console.error);
  }
  if(altitude<380&&settlement&&!veilFloraRequested){
    veilFloraRequested=true;
    const body=world;
    import('./veil-flora.js?v=5').then(({createVeilFlora})=>{
      veilFlora=createVeilFlora(scene,body,{mobile,reduced,blocked:bioBlocked});
      dirtyShadow=true;
    }).catch(console.error);
  }
  if(veilFlora){
    const anchor=onFoot()?player:flight.position;
    const ready=live&&(altitude>51||world.readyAround(anchor));
    veilFlora.update(anchor,altitude,time,ready);
  }
}
function updateEVA(dt) {
  const up=surfaceUp.copy(player).sub(world.position).normalize();
  viewOnSurface(up);
  const right=heading.clone().cross(up).normalize();
  const strafe=key(keys,'KeyD','KeyA');
  const speed=energy>0 ? keys.has('ShiftLeft')||keys.has('ShiftRight')?8.8:5.15 : 2.55;
  walk.set(0,0,0).addScaledVector(heading,key(keys,'KeyW','KeyS')).addScaledVector(right,strafe).clampLength(0,1).multiplyScalar(speed);
  moveSpeed.addScaledVector(up,-moveSpeed.dot(up)).lerp(walk,1-Math.exp(-dt*(jump>0?2.7:walk.lengthSq()>0?9.2:14.2)));
  startStep.copy(player);
  if(moveSpeed.lengthSq()>.001){
    const radial=player.clone().addScaledVector(moveSpeed,dt).sub(world.position).normalize();
    const next=surfaceAt(world,radial);
    let blocked=outposts.get(world.id)?.blocks(next)||(localTown(world)?.blocks(next)||world.id==='veil'&&veilFlora?.blocks(next));
    for(const o of objects.values())if(o.kind==='structure'&&o.type!=='pad'&&o.world===world.id&&o.pos.distanceToSquared(next)<(o.radius*.69)**2){
      blocked=true;break;
    }
    if(!blocked&&next.distanceTo(flight.position)>2.1)player.copy(next);
    else moveSpeed.multiplyScalar(.35);
  }
  const meters=startStep.distanceTo(player);
  stride=meters/Math.max(.001,dt);stepPhase+=meters*1.73;
  energy=Math.max(0,energy-meters*.0085);
  let impact=0;
  if(jump>0||jumpSpeed>0){
    jumpSpeed-=world.gravity*dt;jump+=jumpSpeed*dt;
    if(jump<0){impact=-jumpSpeed;jump=jumpSpeed=0;surfaceAudio(.66);}
  } else if(meters>.001){
    footDistance+=meters;
    if(footDistance>(speed>7?2.24:1.75)){footDistance=0;surfaceAudio(speed>7?.46:.19);}
  }
  aimSway=T.MathUtils.damp(aimSway,0,10,dt);landedImpact=T.MathUtils.damp(landedImpact,impact,10,dt);
  Object.assign(layerMotion,{pitch,vertical:jumpSpeed,landed:impact,strafe,air:jump>0,turn:aimSway});
  suit.update(dt,stride,layerMotion);
  suit.light(system.sun,reverseView.copy(eye.quaternion).invert(),T.MathUtils.smoothstep(up.dot(system.sun),-.09,.39));
  if(player.distanceTo(flight.position)<8)energy=Math.min(100,energy+dt*9);
  updateDeposits();
}
function loadPort(){
  if(portRequested)return;
  portRequested=true;
  import('./station.js?v=6').then(({createPort})=>{
    port=createPort(scene,mobile);
  }).catch(error=>{portRequested=false;console.error(error);});
}
function stationTarget(){
  if(mode!=='station'||!port)return null;
  const local=flatStation.copy(player).sub(station.position);
  eye.getWorldDirection(sight);
  let target=null,best=-Infinity;
  for(const person of port.people){
    relative.copy(person.pos).sub(local).addScaledVector(upVector,-.29);
    const distance=relative.length();
    if(distance>4.5)continue;
    const angle=relative.dot(sight)/Math.max(.5,distance);
    if(angle<.32&&distance>1.8)continue;
    const score=angle*2-distance*.18;
    if(score>best){best=score;target=person;}
  }
  return target;
}
function stationBlocked(pos){
  if(!stationRegion(pos,.26))return true;
  const ship=relative.copy(flight.position).sub(station.position);
  if(Math.abs(pos.x-ship.x)<2.12&&Math.abs(pos.z-ship.z)<3.51)return true;
  return stationFixtures.some(([x,z,halfWidth,halfDepth])=>
    Math.abs(pos.x-x)<halfWidth+.13&&Math.abs(pos.z-z)<halfDepth+.13);
}
function walkStation(dt){
  const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?7.5:4.45;
  heading.y=0;heading.normalize();
  const right=relative.crossVectors(heading,upVector).normalize();
  const sidestep=key(keys,'KeyD','KeyA');
  walk.set(0,0,0).addScaledVector(heading,key(keys,'KeyW','KeyS'))
    .addScaledVector(right,sidestep).clampLength(0,1).multiplyScalar(speed);
  moveSpeed.lerp(walk,1-Math.exp(-dt*(walk.lengthSq()>0?9:16)));
  startStep.copy(player);
  const local=flatStation.copy(player).sub(station.position);
  const x=local.x,z=local.z;
  local.x=x+moveSpeed.x*dt;
  if(stationBlocked(local))local.x=x;
  local.z=z+moveSpeed.z*dt;
  if(stationBlocked(local))local.z=z;
  player.set(station.position.x+local.x,station.position.y,station.position.z+local.z);
  const moved=startStep.distanceTo(player);
  stride=moved/Math.max(.001,dt);stepPhase+=moved*1.73;footDistance+=moved;
  if(footDistance>1.81){footDistance=0;surfaceAudio(.23);}
  Object.assign(layerMotion,{pitch,vertical:0,landed:0,strafe:sidestep,air:false,turn:aimSway});
  suit.update(dt,stride,layerMotion);
  suit.light(new T.Vector3(-.43,.85,.38),reverseView.copy(eye.quaternion).invert(),.56);
  aimSway=T.MathUtils.damp(aimSway,0,10,dt);
}
function atApproach(){
  if(mode!=='flight')return false;
  const p=flatStation.copy(flight.position).sub(station.position);
  return p.z>=91&&p.z<255&&Math.abs(p.x)<29&&Math.abs(p.y-5)<24&&flight.speed<=23;
}
function startDock(){
  if(mode!=='flight')return;
  if(!atApproach()){
    if(flight.position.distanceTo(station.approach)<360)announce('请对准 04 号进场线，减速至 23 m/s 以下。');
    return;
  }
  loadPort();
  if(!port){announce('航站灯标同步中，请稍候。');return;}
  flight.auto=false;flight.velocity.set(0,0,0);
  dockAnimation={elapsed:0,start:flight.position.clone(),view:pilot.clone(),out:false};
  setMode('docking');announce('弧港调度已接管。正在驶入 04 号泊位。',4.8);
}
function undock(){
  dockAnimation={elapsed:0,start:flight.position.clone(),view:pilot.clone(),out:true};
  setMode('undocking');announce('泊位锁解除，沿出港灯带离站。',4.8);
}
function dockMotion(dt){
  const transition=dockAnimation;
  if(!transition)return;
  transition.elapsed+=dt;
  const phase=Math.min(1,transition.elapsed/4.15);
  const t=phase*phase*(3-2*phase);
  $('docking-progress').value=phase;
  set('docking-label',transition.out?'04 号泊位 · 出港':'04 号泊位 · 进场');
  const settle=station.berth, exit=station.approach;
  const end=transition.out?exit:settle;
  flight.position.lerpVectors(transition.start,end,t);
  const target=transition.out?stationHeading.clone().negate():stationHeading;
  pilot.copy(transition.view).slerp(frame(target,upVector),Math.min(1,phase*1.9));
  flight.heading.copy(target);flight.up.copy(upVector);flight.speed=0;
  if(phase===1){
    dockAnimation=null;
    if(transition.out){
      flight.reset();flight.velocity.set(0,0,18);flight.landingWorld=null;shownPilot.copy(pilot);
      setMode('flight');save();announce('已离开交通管制区。');
    }else{
      data.docked=true;flight.landingWorld=null;setMode('berth');save();announce('对接完成。E 离舱，F 离站。');
    }
  }
}
function talk(person){
  conversation=person;
  person.pauseUntil=time+3;
  open(person.id==='trader'?'market':person.id==='contract'?'contracts':'comms');
}
function currentHaul(){
  return contracts.find(item=>item.id===data.haul?.id);
}
function checkManifest(person){
  const job=currentHaul();
  if(!job||job.body!==world.id||data.haul.checked)return false;
  if(!canAfford(job.cost)){announce(`货舱还缺 ${costLabel(job.cost)}。`);return false;}
  data.haul.checked=true;save();
  announce(`${person.name} 已核验货单。返回弧港交付。`);return true;
}
function landingCheck(body, location, pads) {
  const cityPad=body.id==='noctis'?cityPadAt(body,location):null;
  const local=[...objects.values()].filter(item=>item.world===body.id&&item.kind==='structure');
  if(pads){
    if(cityPad)return cityPad;
    const marker=local.find(item=>item.type==='pad'&&item.pos.clone().sub(body.position).normalize()
      .distanceTo(location.clone().sub(body.position).normalize())*body.radius<3.7);
    return marker?{radius:marker.pos.distanceTo(body.position)+.43}:null;
  }
  const radial=location.clone().sub(body.position).normalize();
  const ground=surfaceAt(body,radial);
  if(outposts.get(body.id)?.blocks(ground,4.2)||localTown(body)?.blocks(ground,4.2)||body.id==='noctis'&&cityBounds(body,ground)&&!cityPad)return true;
  return local.some(item=>item.type!=='pad'&&item.pos.clone().sub(body.position).normalize().distanceTo(radial)*body.radius<item.radius+3);
}
let lastArrival=null;
function arrivalForChoice(){
  if(chosen?.id!=='noctis')return null;
  if(lastArrival?.id!==chosenCity.id)lastArrival=cityArrival(chosen,chosenCity);
  return lastArrival;
}
function updateFlight(dt) {
  const wasCruising=flight.auto, previous=startStep.copy(flight.position),phaseBefore=flight.phase;
  const result=flight.step(dt,keys,pilot,chosen,landingCheck,arrivalForChoice());
  if(flight.world.id==='noctis'&&noctis?.blocks(flight.position,3.25)){
    flight.position.copy(previous);
    flight.velocity.set(0,0,0);flight.speed=0;
    if(time>noticeUntil)announce('建筑过近。抬升后沿地图标记前往指定泊位。');
  }
  if(flight.position.distanceToSquared(station.position)<8600**2)loadPort();
  const inPort=flatStation.copy(flight.position).sub(station.position);
  if(Math.abs(inPort.x)<69&&Math.abs(inPort.y)<47&&inPort.z>-87&&inPort.z<91){
    flight.position.copy(previous);
    flight.velocity.set(0,0,0);flight.speed=0;flight.auto=false;
    if(time>noticeUntil)announce('航站防撞联锁已制动。请从 04 号进场线靠泊。');
  }
  if(wasCruising&&!flight.auto&&flight.phase==='approach'&&chosen===station){
    pilot.copy(frame(stationHeading,upVector));
    flight.heading.copy(stationHeading);flight.up.copy(upVector);
    announce('抵达弧港进场线。按 E 请求靠泊。');
  } else if(wasCruising&&!flight.auto&&flight.phase==='approach'){
    announce(chosen?.id==='noctis'?`已抵达${chosenCity.name} ${chosenCity.berth} 泊位上空。按 C 垂直下降。`:'已进入勘察区上空。按 C 下降，自选地点着陆。');
  }
  const next=flight.world;
  if(next!==world){world=next;dirtyShadow=true;loadedSector='';}
  if(!data.visited.includes(world.id)&&flight.altitude<700){data.visited.push(world.id);save();}
  if(phaseBefore!=='settle'&&flight.phase==='settle'){
    surfaceAudio(.86);
    announce('接地。起落架正在承重。',1.3);
  }
  if(flight.phase==='settle'||flight.phase==='flare'){
    const tangent=flight.heading.clone().addScaledVector(flight.up,-flight.heading.dot(flight.up)).normalize();
    if(tangent.lengthSq()>.01)pilot.slerp(frame(tangent,flight.up),1-Math.exp(-dt*(flight.phase==='settle'?5.1:1.7)));
  }
  shownPilot.slerp(pilot,1-Math.exp(-dt*(reduced?12:8.7)));
  if(result==='landed'){
    world=flight.landingWorld;
    if(flight.phase==='parked')announce('起飞已中止。F 重新预热，E 离舱。');
    else if(!data.landed.includes(world.id)){data.landed.push(world.id);announce(`已登记 ${world.name} 的首次着陆。`);}
    else announce('起落架触地。可离舱或再起飞。');
    setMode('seat');blip('flight');save();
  }
}
function look(dx,dy) {
  if(dialog||mode==='intro'||mode==='seat'||(stationModes.has(mode)&&mode!=='station'))return;
  if(onFoot()){
    aimSway=T.MathUtils.clamp(aimSway+dx*.012,-1,1);
    heading.applyAxisAngle(currentUp(),-dx*.0025);
    pitch=T.MathUtils.clamp(pitch-dy*.0025,-1.31,1.31);
  } else {
    const localUp=flight.altitude<660?flight.up:upVector.clone().applyQuaternion(pilot);
    pilot.premultiply(q.setFromAxisAngle(localUp,-dx*.0024));
    const right=rightAxis.clone().applyQuaternion(pilot);
    pilot.premultiply(q.setFromAxisAngle(right,-dy*.0024)).normalize();
  }
}
function capture(){
  const canvas=renderer.domElement;canvas.focus({preventScroll:true});
  if(!mobile && canvas.requestPointerLock)try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
}
function scanEffect() {
  const pulse=new T.Mesh(new T.RingGeometry(.965,1,92),new T.MeshBasicMaterial({
    color:0xd4f8a4,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide,
    toneMapped:false,blending:T.AdditiveBlending,
  }));
  const up=currentUp();
  pulse.position.copy(player).addScaledVector(up,.33);
  pulse.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),up);
  scene.add(pulse);effects.push({mesh:pulse,start:time,duration:1.2,pulse:true});
}
function miningEffect(point,color) {
  const random=seeded(Math.floor(time*1000)), verts=[], velocities=[];
  const up=currentUp(point), {right,forward}=tangentBasis(up);
  for(let n=0;n<38;n++){
    verts.push(0,0,0);
    velocities.push(up.clone().multiplyScalar(1.3+random()*3)
      .addScaledVector(right,(random()-.5)*4.3).addScaledVector(forward,(random()-.5)*4.3));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  const sparks=new T.Points(geometry,new T.PointsMaterial({size:.075,color,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false}));
  sparks.position.copy(point).addScaledVector(up,.62);scene.add(sparks);
  effects.push({mesh:sparks,velocities,up,start:time,duration:.74});
}
function stepCombat(dt){
  if(!sentinel&&mode==='eva'){sentinel=fieldSentinel();scene.add(sentinel.root);}
  sentinel?.update(world,mode==='eva'&&player.distanceToSquared(world.position.clone().addScaledVector(upVector,world.radius))<170**2,time,
    data.healthLog[world.id+'-sentinel']??100);
  if(time>nextShot+1)data.charge=Math.min(100,data.charge+dt*12);
  if(triggerHeld)fire();
  if(time>=hitUntil)delete game.dataset.hit;
}
function fire(){
  const id=data.equipped,profile=emitters[id];
  if(!onFoot()||!profile||dialog||wheel.active||placing||time<nextShot)return;
  if(data.charge<profile.cost){triggerHeld=false;announce('电容正在回充。',1);return;}
  data.charge-=profile.cost;nextShot=time+profile.delay;recoil=1;
  const third=thirdPerson(),gun=mounts.get(id)?.[third?1:0];
  scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
  const ignore=new Set([explorer?.root,ghost]);
  const aim=eye.getWorldDirection(new T.Vector3());
  const seen=traceField(scene,eye.position,aim,profile.range+5,ignore);
  const end=seen?seen.point.clone():eye.position.clone().addScaledVector(aim,profile.range);
  const muzzle=gun.userData.muzzle.getWorldPosition(new T.Vector3());
  if(!third){
    // Project the overlay barrel through its own lens before mapping it into the world.
    const depth=-muzzle.z;
    muzzle.project(suit.camera);muzzle.z=.5;muzzle.unproject(eye);
    muzzle.sub(eye.position).normalize().multiplyScalar(depth).add(eye.position);
  }
  const path=end.clone().sub(muzzle);
  const limit=Math.min(profile.range,path.length()+.15);
  const hit=traceField(scene,muzzle,path.normalize(),limit,ignore);
  end.copy(hit?.point||muzzle.clone().addScaledVector(path,limit));
  const bolt=boltTrace(muzzle,end,id);
  scene.add(bolt.mesh);effects.push({...bolt,start:time,duration:id==='ion'?.19:.11});
  blip('mine');
  if(hit){
    const fauna=ecology?.targets.find(a=>a.rig?.animal===hit.object);
    let node=hit.object;
    while(node&&node!==sentinel?.root)node=node.parent;
    const target=fauna?.id||(node&&world.id+'-sentinel');
    if(target){
      const remaining=Math.max(0,(data.healthLog[target]??100)-profile.damage);
      data.healthLog[target]=remaining;hitUntil=time+.32;game.dataset.hit='yes';
      if(fauna){fauna.frightUntil=time+4;if(!remaining)fauna.rig.root.visible=false;}
      else if(!remaining){sentinel.root.visible=false;data.cargo.alloy=count('alloy')+1;}
      const name=fauna?.name||'巡检机';
      announce(remaining?name+' · 耐久 '+remaining+'%':fauna?name+' 已倒下':'巡检机已停机 · 回收合金 ×1',1.5);
    }
    if(hit.distance>1&&hit.distance<70)miningEffect(hit.point,profile.color);
  }
  hudAt=0;save();
}
function updateEffects(){
  for(let index=effects.length-1;index>=0;index--){
    const effect=effects[index], age=time-effect.start,fraction=age/effect.duration;
    if(fraction>=1){
      scene.remove(effect.mesh);
      if(effect.release)effect.release();else {effect.mesh.geometry.dispose();effect.mesh.material.dispose();}
      effects.splice(index,1);continue;
    }
    if(effect.release){for(const layer of effect.mesh.children)layer.material.opacity*=1-fraction;continue;}
    effect.mesh.material.opacity=(1-fraction)*.72;
    if(effect.pulse)effect.mesh.scale.setScalar(1+fraction*77);
    else{
      const buffer=effect.mesh.geometry.attributes.position;
      for(const [i,velocity] of effect.velocities.entries()){
        relative.copy(velocity).multiplyScalar(age).addScaledVector(effect.up,-age*age*2.7);
        buffer.setXYZ(i,relative.x,relative.y,relative.z);
      }
      buffer.needsUpdate=true;
    }
  }
}
function scan() {
  if(mode==='intro')return;
  scanUntil=time+17;
  blip('scan');
  if(mode==='eva'){suit.gesture('scan');scanEffect();announce('扫描完成。矿藏、人员、记录站和生物已标注。',2.5);}
  else announce('航线数据已标注。可在星图选择目的地。',2.5);
}
function foundTarget() {
  if(mode!=='eva')return null;
  eye.getWorldDirection(sight);
  const record=outposts.get(world.id);
  if(record&&record.pos.distanceToSquared(player)<3.9**2)return record;
  const resident=localTown(world)?.nearestResident(player);
  if(resident)return {...resident,kind:'resident'};
  let best=null,score=-Infinity;
  const candidates=[...objects.values(),...(surveyors?.targets||[]),...(time<scanUntil?(ecology?.targets||[]):[])];
  for(const item of candidates){
    if(item.world!==world.id || item.kind==='wildlife'&&data.specimens.includes(`${item.world}:${item.type}`))continue;
    relative.copy(item.pos).addScaledVector(currentUp(item.pos),item.kind==='archive'?1.8:item.kind==='wildlife'?.7:1).sub(focus.copy(player).addScaledVector(currentUp(),1.65));
    const d=relative.length();
    const threshold=item.kind==='surveyor'?5.4:item.kind==='wildlife'?15:item.kind==='structure'?item.radius+3.6:item.kind==='archive'?8:7;
    if(d>threshold)continue;
    const alignment=relative.dot(sight)/Math.max(1,d);
    if(alignment<.43&&d>3)continue;
    const weight=alignment*2.2-d*.13-(item.kind==='wildlife'?.48:0);
    if(weight>score){best=item;score=weight;}
  }
  return best;
}
function use() {
  if(dialog||wheel.active)return;
  if(mode==='flight'){startDock();return;}
  if(mode==='seat'){leaveShip();return;}
  if(mode==='berth'){
    player.copy(station.berth).add(new T.Vector3(4.4,0,5.2));player.y=station.position.y;
    heading.copy(stationHeading);
    pitch=jump=jumpSpeed=0;setMode('station');suit.reset();save();
    announce('欢迎抵达弧港。沿地板导光条前往交易大厅。');return;
  }
  if(mode==='station'){const person=stationTarget();if(person)talk(person);return;}
  if(mode!=='eva')return;
  if(placing){construct();return;}
  const selected=foundTarget();
  if(!selected)return;
  if(selected.kind==='field-log'){data.fieldLogs??=[];if(!data.fieldLogs.includes(selected.id))data.fieldLogs.push(selected.id);save();talk(selected);return;}
  if(selected.kind==='resident'){data.cityArrival=false;save();talk(selected);return;}
  if(selected.kind==='surveyor'){
    if(!checkManifest(selected))talk(selected);
  } else if(selected.kind==='wildlife'){
    const id=`${selected.world}:${selected.type}`;
    if(!data.specimens.includes(id)){
      data.specimens.push(id);suit.gesture('observe');blip('scan');
      announce(`已录入图鉴 · ${selected.name}`);save();
    }
  } else if(selected.kind==='deposit'){
    data.cargo[selected.type]=count(selected.type)+selected.amount;
    data.mined.push(selected.id);
    announce(`已采集 ${selected.name} ×${selected.amount}`);
    suit.gesture();blip('mine');miningEffect(selected.pos,materials[selected.type].color);removeDeposit(selected);dirtyShadow=true;save();
  } else if(selected.kind==='archive'){
    if(!data.discovered.includes(selected.id)){
      data.discovered.push(selected.id);data.cargo.crystal=count('crystal')+5;energy=Math.min(100,energy+22);
      announce(`已解译 ${world.name} 的记录，获得辉晶 ×5。`);
      blip('scan');save();
    } else announce('这座记录站已经录入航行档案。');
  } else if(selected.type==='bench')open('cargo');
  else if(selected.type==='hab'){
    if(powered(selected)){energy=100;announce('宇航服能源已补满。');save();}
    else announce('居住舱需要附近的太阳能阵列。');
  } else if(selected.type==='core')open('build');
  else announce(selected.type==='solar'?'太阳能阵列供电中。':'着陆平台已标记，可以在这里降落。');
}
function leaveShip() {
  world=flight.landingWorld||world;
  const up=currentUp(flight.position);
  const city=world.id==='noctis'?cityPadAt(world,flight.position)?.city:null;
  const exit=flight.position.clone();
  if(city)exit.addScaledVector(city.east,5.1).addScaledVector(city.south,-1.65);
  else exit.addScaledVector(flight.heading,-4.8);
  player.copy(surfaceAt(world,exit.sub(world.position).normalize()));
  if(city)heading.copy(cityPosition(world,city,0,-26)).sub(player);
  else heading.copy(flight.heading).negate();
  heading.addScaledVector(up,-heading.dot(up)).normalize();
  pitch=jump=jumpSpeed=0;setMode('eva');suit.reset();save();announce('已离舱。');
}
function board() {
  if(dialog)return;
  if(mode==='station'&&distShip()<8.1){
    setMode('berth');announce('已返回远征船。');
  } else if(mode==='berth'){undock();
  } else if(mode==='eva' && distShip()<7.1 && !placing) {
    setMode('seat');announce('舱门锁定。F 起飞，E 离舱。');
  } else if(mode==='seat') {
    pilot.copy(frame(flight.heading,currentUp(flight.position)));
    shownPilot.copy(pilot);
    flight.ignite(flight.landingWorld||world);
    setMode('flight');blip('flight');announce('引擎预热。空格可中止起飞。');
  } else if(mode==='flight'){
    if(!chosen){open('map');return;}
    toggleCruise();
  }
  save();
}
function distShip(){return flight.position.distanceTo(player);}
function toggleCruise(){
  if(flight.phase==='settle')return;
  flight.auto=!flight.auto;flight.hold=false;
  if(flight.auto&&chosen){if(chosen===station)loadPort();announce(`巡航前往 ${chosen.id==='noctis'?chosenCity.name:chosen.name}。F 或空格退出巡航。`);}
  else announce('手动驾驶。');
}
function baseNear(location) {
  return [...objects.values()].find(o=>o.kind==='structure'&&o.type==='core'&&o.world===world.id&&location.distanceTo(o.pos)<70);
}
function powered(structure) {
  return [...objects.values()].some(o=>o.kind==='structure'&&o.world===structure.world&&o.type==='solar'&&o.pos.distanceTo(structure.pos)<70);
}
function poweredWorkshop() {
  if(mode!=='eva')return false;
  const item=[...objects.values()].find(o=>o.type==='bench'&&o.world===world.id&&o.pos.distanceTo(player)<11);
  return item&&powered(item);
}
function previewPosition() {
  const destination=player.clone().addScaledVector(heading,placing.radius+4.8).sub(world.position).normalize();
  const root=surfaceAt(world,destination);
  const {right,forward}=tangentBasis(destination);
  for(const [x,z] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
    const radial=localSite(world,destination,x*placing.radius*.68,z*placing.radius*.68);
    if(Math.abs(surfaceRadius(world,radial)-surfaceRadius(world,destination))>1.55)
      return {root,destination,error:'坡度过大'};
  }
  if(reservedFootprint(world,root,placing.radius))return {root,destination,error:'此处已有公共设施'};
  if(placing.id!=='core'&&!baseNear(root))return {root,destination,error:'需要在基地信标 70 米内'};
  if(root.distanceTo(flight.position)<placing.radius+4.2)return {root,destination,error:'距离飞船太近'};
  for(const item of objects.values())if(item.kind==='structure'&&item.world===world.id&&item.pos.distanceTo(root)<item.radius+placing.radius+.8)
    return {root,destination,error:'与已有建筑重叠'};
  return {root,destination,error:canAfford(placing.cost)?'':'材料不足'};
}
const ghostMaterial=new T.MeshBasicMaterial({color:0xb8ea98,transparent:true,opacity:.43,depthWrite:false});
function selectBlueprint(blueprint){
  cancelBuild();
  placing=blueprint;ghost=makeStructure(blueprint.id,paint);
  ghost.traverse(o=>{if(o.isMesh){o.material=ghostMaterial;o.castShadow=false;o.receiveShadow=false;}});
  scene.add(ghost);$('touch-place').hidden=false;
  close();
  announce(`${blueprint.name}预览。移动来选择位置，E 放置，Esc 取消。`);
}
function cancelBuild(){
  if(ghost){scene.remove(ghost);ghost.traverse(o=>{if(o.isMesh)o.geometry.dispose();});ghost=null;}
  placing=null;$('touch-place').hidden=true;
}
function structureAngle(up,root){
  const local=player.clone().sub(root).applyQuaternion(q.setFromUnitVectors(upVector,up).invert());
  return Math.atan2(local.x,local.z);
}
function construct() {
  if(!placing)return;
  const {destination,error,root}=previewPosition();
  if(error){announce(error);return;}
  const id=`build-${data.built.length}`;
  if(!exchange(placing.cost))return;
  const entry={id,type:placing.id,world:world.id,dir:destination.toArray(),angle:structureAngle(destination,root)};
  data.built.push(entry);registerStructure(entry);
  ecology?.invalidate(world,root);suit.gesture('build');
  announce(`已建成 ${placing.name}。`);cancelBuild();dirtyShadow=true;blip('scan');save();
}
function setPrompt(message){
  if(message===hintKey)return;
  hintKey=message;$('prompt').hidden=!message;
  const key=message.match(/^([BCEFJQRV]|空格)(?= )/);
  if(!key){set('prompt',message);return;}
  const cap=document.createElement('kbd');cap.textContent=key[0];
  $('prompt').replaceChildren(cap,message.slice(key[0].length));
}
function objective() {
  if(data.cityArrival&&world.id==='noctis'){
    const city=closestCityPoint(world,player);
    return [`拜访${city.name}`,city===capital?'沿青色灯带进入潮汐市集，靠近居民后按 E 交谈。':
      `从 ${city.berth} 泊位沿主路进城，按 M 查看街区图。`];
  }
  if(data.cityArrival)return ['拜访岚栖城','沿石街入城，靠近绫翅族居民后按 E 交谈。'];
  const built=id=>data.built.some(b=>b.type===id);
  const job=currentHaul();
  if(job)return [job.name,data.haul.checked?'回弧港找苏娅结算。':'前往合同星球，找一位地表勘察员核验货单。'];
  if(stationModes.has(mode))return ['弧港航运服务','找到物资柜台或合同调度，观景廊在大厅后方。'];
  if(!built('core'))return ['建立第一座基地','Q 扫描，B 建造。登船后也可按 M 前往弧港。'];
  if(!built('solar'))return ['为基地供电','在信标附近放置太阳能阵列。'];
  if(!built('bench'))return ['建造制造工坊','工坊靠近阵列即可供电。'];
  if(data.made<1)return ['加工第一份材料','在工坊旁按 E，合成燃料或冶炼合金。'];
  if(data.landed.length<2)return ['前往另一颗星球','登船起飞，M 打开星图，巡航后降落。'];
  if(data.discovered.length<system.planets.length)return ['解译星系记录站',`已解译 ${data.discovered.length} / ${system.planets.length}。星球标记可引导落在记录站附近。`];
  return ['远征日志已完成','继续建造、航行，或回到自己的基地补给。'];
}
function clearMarkers(){for(const node of markerNodes)if(node)node.hidden=true;}
function marker(i,label,location,color) {
  if(!markerNodes[i]){
    const node=document.createElement('div');node.className='marker';$('markers').append(node);markerNodes[i]=node;
  }
  const item=markerNodes[i], view=relative.copy(location).applyMatrix4(eye.matrixWorldInverse);
  projected.copy(location).project(eye);
  let x=(projected.x+1)*.5*viewport.clientWidth,y=(1-projected.y)*.5*viewport.clientHeight;
  let arrow='';
  if(view.z>0||!Number.isFinite(x)||x<61||x>viewport.clientWidth-61){
    const left=view.x<0, side=left?0:1, slot=offscreen[side]++;
    if(slot>=(mobile?2:3))return;
    const inset=Math.max(65,label.replace(/[^\x00-\x7f]/g,'MM').length*4.1+12);
    x=left?inset:viewport.clientWidth-inset;
    y=viewport.clientHeight*.52+slot*32;arrow=left?'‹ ':'› ';
  }
  item.hidden=false;
  item.style.left=`${x}px`;item.style.top=`${T.MathUtils.clamp(y,viewport.clientHeight*.31,viewport.clientHeight*.74)}px`;
  item.style.color=color;
  if(item.textContent!==arrow+label)item.textContent=arrow+label;
}
function updateHUD() {
  if(time<hudAt)return;
  hudAt=time+.09;
  const inside=stationModes.has(mode);
  const airportMode=mode==='station'?stationRegion(flatStation.copy(player).sub(station.position))?.name
    :mode==='berth'?'04 号泊位':mode==='docking'?'近程对接':'离港通行';
  set('world-name',inside||mode==='flight'&&flight.position.distanceToSquared(station.position)<900**2?station.name:world.name);
  if(mode==='flight'){
    set('flight-phase',flightLabels[flight.phase]);
    set('flight-dynamics',`${(flight.gravity/9.81).toFixed(2)} G  ·  ${flight.vertical>=0?'+':''}${flight.vertical.toFixed(1)} m/s  ·  ${flight.gear>.88?'起落架放下':flight.gear<.12?'起落架收起':'起落架转换'}`);
    const stage=$('flight-stage');if(stage.dataset.phase!==flight.phase)stage.dataset.phase=flight.phase;
  }
  set('mode',inside?airportMode||'航站':mode==='eva'?localRegion()||world.biome:mode==='seat'?'座舱待命':mode==='flight'?(flight.auto?'自动航线':'手动驾驶'):flight.status);
  const [task,detail]=objective();set('objective',task);set('objective-detail',detail);
  set('navigation',onFoot()?`飞船 ${Math.round(distShip())} m`:chosen?`航向 ${chosen.name}`:'M 打开星图');
  const density=mode==='flight'?flight.density:airDensity(world,0);
  const panels=mode==='berth'?`<span>泊位 <b>04</b></span><span>燃料 <b>${Math.round(flight.fuel)}%</b></span><span>对接锁</span>`:mode==='station'?`<span>舱压 <b>101 kPa</b></span><span>信用点 <b>${data.credits}</b></span>`:mode==='eva'?`<span>宇航服 <b>${Math.round(energy)}%</b></span><span>货舱 <b>${Object.values(data.cargo).reduce((a,b)=>a+b,0)}</b></span><span>地表 <b>${world.temperature} °C</b></span>`
    :`<span>燃料 <b>${Math.round(flight.fuel)}%</b></span><span>速度 <b>${Math.round(mode==='flight'?flight.speed:0)} m/s</b></span><span>离地 <b>${Math.round(mode==='flight'?flight.altitude:0)} m</b></span><span class="air-state">${density<.011?'真空':'近地'}</span>`;
  if($('readouts').innerHTML!==panels)$('readouts').innerHTML=panels;
  const equipped=onFoot()&&data.equipped!=='unarmed';
  $('weapon-readout').hidden=!equipped;$('touch-fire').hidden=!equipped;
  if(equipped)set('weapon-readout',equipment[data.equipped].name+'  ·  '+Math.floor(data.charge)+'%');
  const items=[];
  delete game.dataset.target;
  if(mode==='station'){
    const contact=stationTarget(), dockDistance=distShip();
    if(contact){
      game.dataset.target=contact.kind;
      setPrompt(`E 交谈 · ${contact.name} / ${contact.role}`);
    }else setPrompt(dockDistance<8.1?'F 返回远征船':'');
    const z=player.z-station.position.z;
    if(z>9)items.push({name:'贸易与调度',position:station.position.clone().add(new T.Vector3(0,2.1,5)),color:'#a9e8d4'});
    else if(z>-24)items.push({name:'观景廊',position:station.position.clone().add(new T.Vector3(0,2.3,-29)),color:'#a9e8d4'});
    items.push({name:'04 号泊位',position:station.berth.clone().add(new T.Vector3(0,2,0)),color:station.accent});
    const nearby=port?.navigation().filter(person=>person.position.distanceToSquared(player)<17**2)
      .sort((a,b)=>a.position.distanceToSquared(player)-b.position.distanceToSquared(player)).slice(0,2)||[];
    for(const person of nearby)items.push({name:person.name,position:person.position,color:'#d4e9d7'});
  } else if(mode==='eva'){
    const record=outposts.get(world.id);
    if(record&&time<scanUntil)items.push({name:record.name,position:record.pos,color:'#e7d8a5'});
    if(world.id==='noctis'&&noctis){
      const selected=resolveWaypoint();
      if(selected)items.push(selected);
      items.push(...noctis.markers.filter(m=>m.name!==selected?.name&&m.position.distanceToSquared(player)<150**2).slice(0,3));
      if(time<scanUntil){
        const visitor=noctis.nearestResident(player,30);
        if(visitor)items.push({name:visitor.name,position:visitor.pos.clone().addScaledVector(currentUp(visitor.pos),2.2),color:'#e8c8fa'});
      }
    }
    if(world.id==='veil'&&settlement)items.push({name:'岚栖城',position:settlement.position,color:'#97e8dd'});
    if(sentinel?.root.visible&&(data.equipped!=='unarmed'||time<scanUntil))items.push({name:'失控巡检机',position:sentinel.root.position,color:'#ffc08b'});
    items.push({name:'远征船',position:flight.position.clone().addScaledVector(currentUp(flight.position),4.3),color:'#f4b783'});
    const target=foundTarget();
    if(placing){
      const preview=previewPosition();
      alignSurface(ghost,world,preview.destination);
      ghost.rotateY(structureAngle(preview.destination,preview.root));
      ghostMaterial.color.set(preview.error?'#e48b77':'#b8ea98');
      setPrompt(preview.error||`E 放置${placing.name} · Esc 取消`);
    } else if(target){
      game.dataset.target=target.kind;
      const action=target.kind==='deposit'?`E 采集 ${target.name}`:target.kind==='wildlife'?`E 记录 ${target.name}`:['surveyor','resident'].includes(target.kind)?`E 交谈 · ${target.name}`:`E 交互 · ${target.name}`;
      setPrompt(distShip()<7.1?`${action} · F 登船`:action);
    } else setPrompt(distShip()<7.1?'F 登船':'');
    const awaitingManifest=contracts.find(c=>c.id===data.haul?.id)?.body===world.id&&!data.haul?.checked;
    if(time<scanUntil||awaitingManifest){
      const visitors=(surveyors?.targets||[]).filter(o=>o.world===world.id&&o.pos.distanceToSquared(player)<scanRadius**2);
      const person=visitors.sort((a,b)=>a.pos.distanceToSquared(player)-b.pos.distanceToSquared(player))[0];
      if(person)items.push({name:awaitingManifest?'核验货单':person.name,
        position:person.pos.clone().addScaledVector(currentUp(person.pos),1.92),color:'#f1ce95'});
    }
    if(time<scanUntil)for(const item of [...objects.values(),...(ecology?.targets||[])].filter(o=>
      o.world===world.id&&o.pos.distanceTo(player)<scanRadius&&
      (o.kind!=='wildlife'||!data.specimens.includes(`${o.world}:${o.type}`)))
      .sort((a,b)=>a.pos.distanceToSquared(player)-b.pos.distanceToSquared(player)).slice(0,7)){
      items.push({name:item.name,position:item.pos.clone().addScaledVector(currentUp(item.pos),item.kind==='archive'?5:2.5),color:item.kind==='wildlife'?'#b2f4dc':materials[item.type]?.color||'#d7edb3'});
    }
  } else if(mode==='seat')setPrompt('F 起飞 · E 离舱');
  else if(mode==='berth')setPrompt('E 进入机库 · F 离站');
  else if(mode==='docking'||mode==='undocking')setPrompt('');
  else {
    updateAttitude();
    const harborRange=flight.position.distanceTo(station.approach);
    setPrompt(atApproach()?'E 请求靠泊 · 04 号':
      harborRange<360?'对准进场线 · 空格减速':flight.phase==='ignition'?'空格 中止起飞':flight.phase==='settle'?'起落架承重 · 请等待':flight.hold&&flight.altitude>30?'C 垂直进场 · R 复飞':flight.altitude<35?'C 下降 · 空格减速 · 选择平坦着陆点':
      flight.auto?'F 或空格退出巡航':'');
    if(harborRange<450||chosen===station){
      items.push({name:atApproach()?'弧港 · 04 号泊位':'弧港 · 04 号进场线',position:atApproach()?station.berth:station.approach,color:station.accent});
    } else if(flight.altitude>195)items.push({name:station.name,position:station.position,color:station.accent});
    if(flight.altitude>200||time<scanUntil)for(const body of system.planets){
      if(body===world&&flight.altitude<650)continue;
      items.push({name:body.name,position:body.position.clone(),color:body.accent});
    }
    if(chosen&&(flight.altitude<720&&chosen===world)){
      const arrival=arrivalForChoice();
      const site=arrival?{name:arrival.name+' · '+arrival.berth,position:arrival.point,color:arrival.color}:null;
      items.push(site||{name:'勘察区',position:surfaceAt(chosen,upVector,8),color:'#e4e7bd'});
    }
    for(const pad of objects.values())if(pad.type==='pad'&&pad.pos.distanceTo(flight.position)<1400){
      items.push({name:'着陆平台',position:pad.pos.clone(),color:'#f4b783'});
    }
  }
  eye.updateMatrixWorld();
  clearMarkers();offscreen.fill(0);
  for(const [index,item] of items.entries()){
    const distance=item.position.distanceTo(eye.position);
    if(distance>3)marker(index,`${item.name} · ${distance>=1000?(distance/1000).toFixed(1)+' km':Math.round(distance)+' m'}`,item.position,item.color);
  }
  drawRadar(items);
}
function updateAttitude(){
  const forward=eye.getWorldDirection(sight);
  const {right,forward:north}=tangentBasis(flight.up);
  const bearing=(Math.round(-Math.atan2(forward.dot(right),forward.dot(north))*180/Math.PI)+360)%360;
  const pitchDeg=Math.round(Math.asin(T.MathUtils.clamp(forward.dot(flight.up),-1,1))*180/Math.PI);
  const sign=pitchDeg>0?'+':'';
  set('bearing',`${String(bearing).padStart(3,'0')}°  ·  ${sign}${pitchDeg}°`);
  $('flight-ladder-ticks').style.transform=`translateY(${T.MathUtils.clamp(pitchDeg*2.4,-57,57)}px) rotate(${-cameraBank*180/Math.PI}deg)`;
}
function drawRadar(items) {
  const canvas=$('radar'),ctx=canvas.getContext('2d'),center=canvas.width/2;
  const span = mode==='flight' ? Math.max(280,flight.altitude*3) : mode==='station'?48:95;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const radarFill=ctx.createRadialGradient(center,center,0,center,center,center);
  radarFill.addColorStop(0,'#173f3fe8');radarFill.addColorStop(1,'#071b20f3');
  ctx.fillStyle=radarFill;ctx.beginPath();ctx.arc(center,center,center-1,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#a2dacf55';ctx.lineWidth=1;
  for(const r of [.32,.61,.94]){ctx.beginPath();ctx.arc(center,center,center*r,0,Math.PI*2);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(center,8);ctx.lineTo(center,canvas.height-8);ctx.moveTo(8,center);ctx.lineTo(canvas.width-8,center);ctx.stroke();
  const up=onFoot()?currentUp():flight.up, facing=new T.Vector3(0,0,-1).applyQuaternion(eye.quaternion);
  facing.addScaledVector(up,-facing.dot(up)).normalize();
  const right=facing.clone().cross(up).normalize();
  for(const item of items){
    const delta=item.position.clone().sub(eye.position);
    let x=delta.dot(right)*center/span,y=-delta.dot(facing)*center/span;
    const clamp=Math.min(1,center*.83/(Math.hypot(x,y)||1));x*=clamp;y*=clamp;
    ctx.fillStyle=item.color;ctx.fillRect(center+x-3,center+y-3,6,6);
  }
  ctx.fillStyle='#f5f0d3';ctx.beginPath();ctx.moveTo(center,center-7);ctx.lineTo(center+5,center+5);ctx.lineTo(center-5,center+5);ctx.closePath();ctx.fill();
}

function option(title, description, detail, action, label, enabled=true) {
  const node=document.createElement('article');node.className='option';
  const heading=document.createElement('h3');heading.textContent=title;
  const copy=document.createElement('p');copy.textContent=description;
  node.append(heading,copy);
  if(detail){const meta=document.createElement('small');meta.textContent=detail;node.append(meta);}
  if(action){const button=document.createElement('button');button.textContent=label;button.disabled=!enabled;button.addEventListener('click',action);node.append(button);}
  return node;
}
function dialogGrid(parent){
  const wrap=document.createElement('div');wrap.className='option-grid';parent.append(wrap);return wrap;
}
function localRegion(){
  if(world.id!=='noctis')return '';
  const region=closestCityPoint(world,player);
  return cityPosition(world,region).distanceToSquared(player)<480**2?region.territory+' · '+region.name:'夜汐地表';
}
function resolveWaypoint(){
  const waypoint=data.noctisWaypoint;
  if(!waypoint||world.id!=='noctis')return null;
  const city=cityById(waypoint.city),entry=city?.landmarks.find(([id])=>id===waypoint.id);
  if(!entry)return null;
  return {name:entry[1],position:cityPosition(world,city,entry[2],entry[3],2.5),color:'#ffe4a1'};
}
function mapBody(){
  return mapPreview&&mapLayer==='planet'&&chosen?.id==='noctis'&&world.id!=='noctis'?chosen:world;
}
function mapTabs(content){
  const nav=document.createElement('nav');nav.className='map-tabs';nav.setAttribute('aria-label','地图图层');
  const tabs=[['district','附近路线'],['planet','星球全图'],['system','星系图']];
  for(const [id,name] of tabs){
    if(id==='district'&&stationModes.has(mode))continue;
    const button=document.createElement('button');button.type='button';button.textContent=name;
    button.setAttribute('aria-pressed',String(mapLayer===id));
    button.onclick=()=>{mapLayer=id;mapPreview=false;drawPanel();};nav.append(button);
  }
  content.append(nav);
}
function appendCruiseButton(content){
  if(!chosen||mode!=='flight')return;
  const engage=document.createElement('button');engage.className='primary map-link';
  engage.textContent=`巡航前往${chosen.id==='noctis'?chosenCity.name:chosen.name}`;
  engage.onclick=()=>{flight.auto=false;toggleCruise();close();};
  content.append(engage);
}
function knownSites(body){
  const shipSite={name:'远征船',position:flight.position,color:'#ffc68e'};
  const poi=[...objects.values()].filter(o=>o.world===body.id&&(o.kind==='archive'||o.kind==='structure'))
    .map(o=>({name:o.name,position:o.pos,color:o.kind==='archive'?'#afa7f4':'#93cfe2'}));
  if(body===flight.landingWorld)poi.push(shipSite);
  const outpost=outposts.get(body.id);
  if(outpost)poi.push({name:outpost.name,position:outpost.pos,color:'#88ebd7'});
  if(body.id==='veil'&&settlement)poi.push({name:'岚栖城',position:settlement.position,color:'#a4f1dd'});
  return poi;
}
function drawPlanetMap(content){
  const body=mapBody(),position=onFoot()?player:flight.position;
  const sites=knownSites(body);
  const city=body.id==='noctis'?closestCityPoint(body,position):null;
  const local=mapLayer==='district'&&city&&position.distanceToSquared(cityPosition(body,city))<450**2;
  const ship=flight.landingWorld===body||mode==='flight'&&world===body?flight.position:null;
  set('dialog-title',local?city.name+' · 街区图':body.name+' · '+(mapLayer==='district'&&!city?'周边勘察图':'行星地图'));
  set('dialog-kind',local?'DISTRICT MAP':'PLANETARY ATLAS');
  if(local){
    const waypoint=data.noctisWaypoint?.city===city.id?data.noctisWaypoint.id:null;
    content.append(districtChart(body,city,{position,ship,waypoint,footprints:noctis?.region===city?noctis.footprints:[]}));
    const row=document.createElement('div');row.className='map-places';
    for(const [id,name] of city.landmarks){
      const button=document.createElement('button');button.textContent=(id===waypoint?'取消导航 · ':'步行导航 · ')+name;
      button.onclick=()=>{data.noctisWaypoint=id===waypoint?null:{id,city:city.id};save();drawPanel();};row.append(button);
    }
    content.append(row);
  }else if(mapLayer==='district'&&!city){
    content.append(siteSurvey(body,position,sites));
    const legend=document.createElement('p');legend.className='map-legend';legend.textContent='虚线指向已知地点。地表坡度请参考地形底图。';content.append(legend);
  }else{
    const cartographicPosition=world===body?position:cityArrival(body,chosenCity).point;
    content.append(worldChart(body,{position:cartographicPosition,current:world===body,ship,
      selected:chosen===body&&body.id==='noctis'?chosenCity:null,sites}));
  }
  if(body.id==='noctis'){
    const grid=dialogGrid(content);
    for(const choice of noctisCities){
      const selected=chosen===body&&chosenCity===choice;
      const distance=world===body?body.radius*position.clone().sub(body.position).normalize().angleTo(choice.up):null;
      const geoLabel=choice.latitude===90?'北极':`${Math.abs(choice.latitude)}°${choice.latitude>0?'N':'S'}  ${Math.abs(choice.longitude)}°${choice.longitude>0?'E':'W'}`;
      const detail=`${geoLabel} · ${choice.berth}${distance===null?'':` · ${(distance/1000).toFixed(2)} km`}`;
      grid.append(option(choice.territory+' · '+choice.name,choice.description,detail,()=>{
        chosen=body;chosenCity=choice;mapLayer='planet';save();drawPanel();
      },selected?'已选航线':'设为飞行目的地',!selected));
    }
    const legend=document.createElement('p');legend.className='map-legend';
    legend.textContent=local?'实线为步行街道。选择地标后，金色虚线沿街显示路线。':'虚线为城邦航空路线。登船起飞后按 F，抵达泊位上空后按 C 下降。';
    content.append(legend);
  }
  appendCruiseButton(content);
}

function mapDrawing(node) {
  const canvas=document.createElement('canvas');canvas.width=800;canvas.height=170;canvas.className='starmap';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','星系图，标出四颗星球、弧港空间站和远征船');
  node.append(canvas);
  const ctx=canvas.getContext('2d'), bounds={x0:-19900,x1:15800,z0:-21400,z1:17700};
  const sample=(x,z)=>[32+(x-bounds.x0)/(bounds.x1-bounds.x0)*736,20+(z-bounds.z0)/(bounds.z1-bounds.z0)*130];
  ctx.strokeStyle='#90b9b232';ctx.lineWidth=1;
  for(let x=40;x<800;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,170);ctx.stroke();}
  for(let y=15;y<170;y+=26){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(800,y);ctx.stroke();}
  const [x,y]=sample(flight.position.x,flight.position.z);
  ctx.fillStyle='#fdf4d4';ctx.fillRect(T.MathUtils.clamp(x,4,790),T.MathUtils.clamp(y,4,160),7,7);
  for(const p of [...system.planets,station]){
    const [sx,sy]=sample(p.position.x,p.position.z);
    if(chosen===p){
      ctx.setLineDash([6,4]);ctx.strokeStyle=p.accent;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(sx,sy);ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle=p.accent;
    if(p===station)ctx.fillRect(sx-6,sy-6,12,12);
    else{ctx.beginPath();ctx.arc(sx,sy,7+p.radius*.001,0,Math.PI*2);ctx.fill();}
    ctx.font='15px system-ui';ctx.fillText(p.name,sx+18,sy+5);
  }
}
function drawPanel() {
  set('dialog-kind',{build:'CONSTRUCTION',cargo:'CARGO & FABRICATION',map:'SYSTEM CHART',help:'FLIGHT MANUAL',survey:'BIOSPHERE LOG',market:'ARC HARBOR EXCHANGE',contracts:'ARC HARBOR DISPATCH',comms:'LOCAL CHANNEL',pause:'EXPEDITION PAUSED'}[dialog]);
  set('dialog-title',{build:'基地蓝图',cargo:'远征货舱',map:'子午线星系',help:'操控与任务',survey:'生物图鉴',market:'航站交易所',contracts:'运输合同',comms:conversation?.name||'本地频道',pause:'远征暂停'}[dialog]);
  const content=$('dialog-content');content.replaceChildren();
  if(dialog==='build'){
    const grid=dialogGrid(content);
    for(const bp of blueprints)grid.append(option(bp.name,bp.detail,costLabel(bp.cost),()=>selectBlueprint(bp),'放置预览',mode==='eva'));
  } else if(dialog==='cargo'){
    const cargo=document.createElement('ul');cargo.className='inventory';content.append(cargo);
    for(const id of Object.keys(materials)){
      const row=document.createElement('li');row.textContent=`${materials[id].name} ${count(id)}`;cargo.append(row);
    }
    const grid=dialogGrid(content), ready=poweredWorkshop();
    for(const recipe of recipes)grid.append(option(recipe.name,ready?`产出 ${costLabel(recipe.result)}`:'需要靠近已供电的制造工坊。',
      costLabel(recipe.cost),()=>{
        if(poweredWorkshop()&&exchange(recipe.cost,recipe.result)){data.made++;save();drawPanel();blip('scan');}
      },'制造',Boolean(ready&&canAfford(recipe.cost))));
    grid.append(option('为飞船加注燃料','每单元燃料补充 30%。可在座舱内或靠近飞船时使用。',
      `当前 ${Math.round(flight.fuel)}%`,()=>{
        if((mode!=='eva'||distShip()<12)&&flight.fuel<100&&exchange({fuel:1})){flight.fuel=Math.min(100,flight.fuel+30);save();drawPanel();}
      },'加注',count('fuel')>0&&flight.fuel<100&&(mode!=='eva'||distShip()<12)));
  } else if(dialog==='map'){
    mapTabs(content);
    if(mapLayer!=='system'){drawPlanetMap(content);return;}
    mapDrawing(content);
    const grid=dialogGrid(content);
    for(const planet of [...system.planets,station]){
      const distance=Math.max(0,planet.position.distanceTo(flight.position)-planet.radius);
      grid.append(option(planet.name,planet.id==='veil'?'层状矿脊 · 绫翅族聚落「岚栖城」':outposts.has(planet.id)?planet.biome+' · '+outposts.get(planet.id).name:planet.biome,`${(distance/1000).toFixed(1)} km${planet===station?(data.docked?' · 已靠泊':' · 民用泊位'):data.landed.includes(planet.id)?' · 已着陆':''}`,
        ()=>{chosen=planet;if(planet.id==='noctis')chosenCity=capital;save();drawPanel();},chosen===planet?'已选定':'设为目的地',chosen!==planet));
    }
    if(chosen?.id==='noctis'){
      const detail=document.createElement('button');detail.textContent='查看夜汐城邦与航线';
      detail.className='map-link';detail.onclick=()=>{mapLayer='planet';mapPreview=true;drawPanel();};content.append(detail);
    }
    appendCruiseButton(content);
  } else if(dialog==='comms'){
    const talker=conversation;
    const box=document.createElement('div');box.className='person-card';
    const heading=document.createElement('p');heading.className='eyebrow';heading.textContent=talker?.role||'本地人员';
    const line=document.createElement('p');line.textContent=talker?.line||
      (data.haul?.checked?'已收到航运回执。沿你来时的路线离开即可。':'我在给附近的探测器做巡检。接了弧港的单，现在货物到了就可以核验。');
    box.append(heading,line);content.append(box);
  } else if(dialog==='market'){
    const summary=document.createElement('p');summary.className='market-status';
    summary.textContent=`${conversation?.name||'物资柜台'} · ${data.credits} 信用点`;
    content.append(summary);
    const grid=dialogGrid(content);
    grid.append(option('购买燃料','向货舱添加一罐燃料，船上可加注。','55 信用点 / 罐',()=>{
      if(data.credits<55)return;
      data.credits-=55;data.cargo.fuel=count('fuel')+1;save();blip('scan');drawPanel();
    },'购买',data.credits>=55));
    for(const [id,price] of [['iron',21],['silica',24],['crystal',43],['alloy',64]]){
      grid.append(option(`出售${materials[id].name}`,`货舱有 ${count(id)} 件。`,`${price} 信用点 / 件`,()=>{
        if(!exchange({[id]:1}))return;
        data.credits+=price;save();blip('scan');drawPanel();
      },'出售 1 件',count(id)>0));
    }
  } else if(dialog==='contracts'){
    const summary=document.createElement('p');summary.className='market-status';
    summary.textContent=`苏娅 · 结算 ${data.payouts} 单 · ${data.credits} 信用点`;content.append(summary);
    const grid=dialogGrid(content);
    for(const job of contracts){
      const body=system.planets.find(p=>p.id===job.body);
      const active=currentHaul()?.id===job.id;
      const checked=active&&data.haul.checked;
      const title=active?`${job.name} · 执行中`:job.name;
      const instructions=checked?'地表人员已签字，交付并结算。':active?`带上货物，在${body.name}找勘察员核验。`:job.brief;
      grid.append(option(title,instructions,`${costLabel(job.cost)} · ${job.reward} 信用点`,()=>{
        if(!data.haul){data.haul={id:job.id,checked:false};chosen=body;save();blip('scan');drawPanel();}
        else if(checked&&exchange(job.cost)){
          data.credits+=job.reward;data.haul=null;data.payouts++;save();blip('scan');drawPanel();
        }
      },checked?'交付结算':active?'等待地表核验':'接受合同',!data.haul||checked&&canAfford(job.cost)));
    }
    if(data.haul){
      const cancel=document.createElement('button');cancel.textContent='取消当前合同';
      cancel.className='contract-cancel';
      cancel.onclick=()=>{data.haul=null;save();drawPanel();};content.append(cancel);
    }
  } else if(dialog==='survey'){
    const grid=dialogGrid(content);
    for(const body of system.planets.filter(body=>habitat[body.id])){
      const entries=['flora','fauna'].map(type=>data.specimens.includes(`${body.id}:${type}`)
        ?habitat[body.id][type==='flora'?'plant':'animal']
        :type==='flora'?'植物待记录':'动物待记录');
      grid.append(option(body.name,entries.join(' · '),body.biome));
    }
  } else if(dialog==='help') {
    const grid=dialogGrid(content);
    grid.append(option('星球外勤','WASD 移动，鼠标锁定或按住画面拖动观察，Shift 奔跑，空格跳跃。Q 扫描，E 采矿、互动或记录物种，J 打开图鉴。靠近飞船后 F 登船。'));
    grid.append(option('视角与装备','V 切换第一、第三人称。步行时按住 Tab 选择装备，松开确认。鼠标左键发射，停火后电容恢复。扫描或持枪时可寻找失控巡检机。'));
    grid.append(option('驾驶飞船','F 起飞，W/S 推进和反推，A/D 横移，R 上升，C 下降，空格制动，Shift 增推。低速按住 C 在平地着陆，停稳后 E 离舱。'));
    grid.append(option('航线与基地','M 选星球，F 或星图按钮开启巡航，到达后手动下降。B 选择蓝图，E 放置，Esc 取消。I 查看货舱。'));
    grid.append(option('弧港空间站','星图里选弧港并巡航，抵达 04 号进场线后按 E 靠泊。进站后去交易大厅交易、接货运合同，或去观景廊。'));
    grid.append(option('触屏','拖动画面改变视角，长按方向键或升降按钮，点击交互、扫描及飞船按钮。进度保存在当前浏览器。'));
  } else {
    const button=document.createElement('button');button.className='primary';button.textContent='继续探索';
    button.addEventListener('click',close);content.append(button);
  }
}
function open(which) {
  if(wheel?.active)return;
  triggerHeld=false;
  if(!started&&which!=='help')return;
  if(dialog===which){close();return;}
  if(which==='map'){
    mapPreview=false;
    mapLayer=stationModes.has(mode)?'system':onFoot()||mode==='seat'?'district':flight.altitude<850?'planet':'system';
  }
  dialog=which;keys.clear();drag=null;
  $('dialog').hidden=false;drawPanel();$('close').focus();
  if(document.pointerLockElement===renderer?.domElement)document.exitPointerLock();
  pauseLoop();
}
function close() {
  dialog=null;$('dialog').hidden=true;
  if(started)capture();
  resumeLoop();
}
let locked=false;
function bindInput() {
  $('start').onclick=()=>begin();$('start-city').hidden=!!readSave();$('start-city').onclick=()=>begin(true);
  $('start-noctis').hidden=!!readSave();$('start-noctis').onclick=()=>begin('noctis');
  wheel=createEquipmentWheel(game,{onChoose:finishWheel,onCancel:()=>finishWheel(null)});
  $('view-button').onclick=switchView;$('gear-button').onclick=openWheel;
  $('touch-fire').onpointerdown=event=>{event.currentTarget.setPointerCapture(event.pointerId);triggerHeld=true;fire();};
  $('touch-fire').onlostpointercapture=()=>{triggerHeld=false;};
  $('help').onclick=()=>open('help');
  $('pause').onclick=()=>open('pause');
  $('build').onclick=()=>open('build');
  $('cargo').onclick=()=>open('cargo');
  $('map').onclick=()=>open('map');
  $('survey').onclick=()=>open('survey');
  $('close').onclick=close;
  $('touch-use').onclick=use;$('touch-place').onclick=construct;$('touch-board').onclick=board;$('touch-scan').onclick=scan;
  $('audio').onclick=async()=>{
    try{
      if(!soundOn){context??=new AudioContext();await context.resume();}
      soundOn=!soundOn;if(!soundOn)silenceCabin();$('audio').setAttribute('aria-pressed',soundOn);
      set('audio',soundOn?'音效开':'音效关');blip('scan');
    }catch{set('audio','音效不可用');}
  };
  document.addEventListener('keydown',event=>{
    if(game.classList.contains('terrain-arrival')){if(event.code==='Tab')event.preventDefault();return;}
    if(wheel.active){if(event.code==='Tab')event.preventDefault();return;}
    if(event.code==='Tab'&&started&&!dialog&&onFoot()){
      event.preventDefault();if(!event.repeat)openWheel();return;
    }
    if(event.code==='Escape'){
      if(dialog)close();else if(placing)cancelBuild();else if(started)open('pause');
      return;
    }
    if(!started||dialog||event.target instanceof HTMLButtonElement&&event.code==='Space')return;
    if(event.code==='Space'||event.code.startsWith('Arrow'))event.preventDefault();
    keys.add(event.code);
    if(event.repeat)return;
    if(event.code==='Space'&&mode==='eva'&&!jump)jumpSpeed=3.65;
    if(event.code==='KeyE')use();
    if(event.code==='KeyF')board();
    if(event.code==='KeyQ')scan();
    if(event.code==='KeyB'&&mode==='eva')open('build');
    if(event.code==='KeyI')open('cargo');
    if(event.code==='KeyM')open('map');
    if(event.code==='KeyJ')open('survey');
    if(event.code==='KeyV')switchView();
  });
  document.addEventListener('keyup',event=>{
    if(event.code==='Tab'&&wheel.active){event.preventDefault();wheel.close(true);}
    keys.delete(event.code);
  });
  window.addEventListener('pointerup',()=>{triggerHeld=false;});
  window.addEventListener('pointercancel',()=>{triggerHeld=false;});
  window.addEventListener('blur',()=>{keys.clear();triggerHeld=false;});
  const canvas=renderer.domElement;
  document.addEventListener('pointerlockchange',()=>{
    const nowLocked=document.pointerLockElement===canvas;
    if(locked&&!nowLocked&&started&&!wheel.active&&!dialog&&!document.hidden&&!placing)open('pause');
    locked=nowLocked;
  });
  document.addEventListener('mousemove',event=>{if(locked&&!wheel.active)look(event.movementX,event.movementY);});
  canvas.addEventListener('pointerdown',event=>{
    if(!started||dialog||wheel.active)return;
    if(event.button===0&&event.pointerType!=='touch'&&onFoot()&&!placing&&data.equipped!=='unarmed'){
      triggerHeld=true;fire();
    }
    if(locked||drag)return;
    canvas.setPointerCapture(event.pointerId);drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    look((event.clientX-drag.x)*1.55,(event.clientY-drag.y)*1.55);
    drag.x=event.clientX;drag.y=event.clientY;
  });
  canvas.addEventListener('lostpointercapture',event=>{if(drag?.id===event.pointerId)drag=null;});
  for(const button of document.querySelectorAll('[data-key]')){
    button.addEventListener('pointerdown',event=>{
      button.setPointerCapture(event.pointerId);keys.add(button.dataset.key);
      if(button.dataset.key==='Space'&&mode==='eva'&&!jump)jumpSpeed=3.65;
    });
    button.addEventListener('lostpointercapture',()=>keys.delete(button.dataset.key));
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){keys.clear();save();pauseLoop();}else resumeLoop();
  });
  window.addEventListener('pagehide',()=>{save();pauseLoop();});
  window.addEventListener('pageshow',()=>resumeLoop());
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();visualsFrozen=true;save();pauseLoop();});
  canvas.addEventListener('webglcontextrestored',()=>{
    reflections.clear();lightingMode=null;
    visualsFrozen=false;dirtyShadow=true;resize();resumeLoop();
  });
}
function refreshWindow() {
  const anchor=onFoot()?player:flight.position;
  for(const body of system.planets)body.update(anchor,body===world);
  world.loadSurface();
  for(const object of objects.values())object.model.visible=object.world===world.id&&object.pos.distanceTo(anchor)<1250;
  for(const row of scenic)row.mesh.visible=row.world===world.id;
  if(shadowPosition.distanceToSquared(anchor)>14**2)dirtyShadow=true;
}
function updateLighting(){
  const body=world||system.planets[0];
  const clearance=eye.position.distanceTo(body.position)-body.radius;
  const stationInterior=mode==='station'||mode==='berth'||
    stationModes.has(mode)&&eye.position.z<station.position.z+74;
  const kind=stationInterior?'port':clearance>900?'space':body.id==='rime'?'frost':body.id==='noctis'&&noctis?.visible&&clearance<580?'noctis':'surface';
  if(kind==='noctis')noctisFog.density=T.MathUtils.lerp(.0046,.0018,T.MathUtils.smoothstep(clearance,19,360));
  scene.fog=kind==='noctis'?noctisFog:null;
  if(kind!==lightingMode){
    lightingMode=kind;
    scene.environment=reflections.forScene(kind);
    system.light.intensity=kind==='port'?.45:kind==='noctis'?.89:kind==='frost'?2.35:2.85;
    system.fill.intensity=kind==='port'?.56:kind==='space'?.49:.59;
    system.light.color.setHex(kind==='noctis'?0xb8cbff:kind==='frost'?0xf5f5ff:0xffe5c0);
  }
  if(body.id==='noctis'&&!stationInterior&&clearance<1300){
    const shade=noctis?.skyOpacity||0;
    system.light.intensity=T.MathUtils.lerp(2.85,.89,shade);
    system.light.color.copy(warmSun).lerp(stormSun,shade);
  }else if(kind==='surface'||kind==='space'){
    system.light.intensity=2.85;system.light.color.copy(warmSun);
  }
  if(cockpit&&!onFoot())cockpit.illuminate(system.sun,eye.quaternion,kind);
}
function render() {
  updateLighting();
  const exterior=onFoot()||mode==='intro'||thirdPerson();
  vehicle.root.visible=exterior;
  if(started&&exterior){
    const up=mode==='station'?upVector:mode==='flight'?flight.up:flight.position.clone().sub((flight.landingWorld||world).position).normalize();
    vehicle.root.position.copy(flight.position);
    const forward=flight.heading.clone().addScaledVector(up,-flight.heading.dot(up)).normalize();
    if(mode==='flight'){
      vehicle.root.position.addScaledVector(up,-flight.load*.105);
      vehicle.root.quaternion.copy(shownPilot).multiply(q.setFromAxisAngle(bankAxis,cameraBank))
        .multiply(q.setFromAxisAngle(rightAxis,flightPitch));
    }
    else vehicle.root.quaternion.copy(frame(forward.lengthSq()>.01?forward:tangentBasis(up).forward,up));
  }
  vehicle.poseGear(mode==='flight'?flight.gear:1,mode==='flight'?flight.load:0);
  if(dirtyShadow){
    const surface=mode==='flight'?player:eye.position;
    shadowPosition.copy(surface);
    system.light.target.position.copy(shadowPosition);
    system.light.position.copy(shadowPosition).addScaledVector(system.sun,180);
    renderer.shadowMap.needsUpdate=true;dirtyShadow=false;
  }
  const atmosphere=world?.id==='noctis'&&!stationModes.has(mode)?noctis?.skyOpacity||0:
    veilSky?.(eye,time,world?.id==='veil'&&!stationModes.has(mode))||0;
  const {constellations,star,sprite}=system.backdrop;
  constellations.visible=atmosphere<.985;
  constellations.material.opacity=1-atmosphere;
  star.visible=atmosphere<.46;
  sprite.material.opacity=1-atmosphere;
  if(lightingMode==='noctis')noctis?.reflect(renderer,scene,eye,time);
  renderer.render(scene,eye);
  if(mode==='intro'||thirdPerson())return;
  const overlay=exterior?suit:cockpit;
  overlay.scene.environment=scene.environment;
  renderer.autoClear=false;renderer.clearDepth();
  renderer.render(overlay.scene,overlay.camera);
  renderer.autoClear=true;
}
function stepCockpit(dt) {
  if(!cockpit||onFoot())return;
  const flying=mode==='flight';
  cockpitControls.forward=flying?key(keys,'KeyW','KeyS'):0;
  cockpitControls.side=flying?key(keys,'KeyD','KeyA'):0;
  cockpitControls.lift=flying?key(keys,'KeyR','KeyC'):0;
  const takeoff=flying&&flight.phase==='liftoff',settling=flying&&flight.phase==='settle';
  cameraBank=T.MathUtils.damp(cameraBank,reduced?0:-cockpitControls.side*.092,5.8,dt);
  flightPitch=T.MathUtils.damp(flightPitch,reduced?0:takeoff?.033:settling?-.024*flight.load:-cockpitControls.forward*.028,4.7,dt);
  vibration=reduced||!flying?0:Math.sin(time*37)*(.010*flight.spool+.023*flight.heat+.032*flight.impact);
  if(flying)game.style.setProperty('--entry-heat',(flight.heat*(reduced?.37:1)).toFixed(3));
  cockpitTelemetry.speed=flying?flight.speed:0;
  cockpitTelemetry.altitude=flying?flight.altitude:0;
  cockpitTelemetry.vertical=flying?flight.vertical:0;
  cockpitTelemetry.fuel=flight.fuel;cockpitTelemetry.landed=!flying;
  cockpitTelemetry.cruise=flying&&flight.auto;cockpitTelemetry.braking=flying&&keys.has('Space');
  cockpitTelemetry.phase=flying?flight.phase:'parked';cockpitTelemetry.gear=flying?flight.gear:1;
  cockpit.update(dt,time,cockpitControls,cockpitTelemetry);
  cabinAudio();
}
function tuneResolution(ms) {
  if(ms<4||ms>200)return;
  averageFrame=sampleCount?averageFrame*.93+ms*.07:ms;
  sampleCount++;
  if(time<tuneAt||sampleCount<42)return;
  tuneAt=time+1.25;
  const next=averageFrame>29?Math.max(.70,pixelRatio*.87):averageFrame<18?Math.min(maxRatio,pixelRatio+.09):pixelRatio;
  if(Math.abs(next-pixelRatio)>.025){
    pixelRatio=next;renderer.setPixelRatio(pixelRatio);
  }
}
function reservedFootprint(body,point,margin=0){
  return localTown(body)?.occupies(point,margin)||outposts.get(body.id)?.occupies(point,margin);
}
function addScenery(body) {
  if((body.id==='veil'||body.id==='noctis')&&!localTown(body))return;
  if(body.hasPending()||scenic.some(item=>item.world===body.id))return;
  scenic.push({world:body.id,mesh:boulders(scene,paint,body,upVector,(p,r)=>reservedFootprint(body,p,r))});
  dirtyShadow=true;
}
function streamTerrain(body) {
  if(body?.stream())return true;
  return system.planets.some(planet=>planet!==body&&planet.stream(1));
}
function frameTick(now) {
  if(!started||dialog||wheel?.active||document.hidden||visualsFrozen)return;
  const ms=now-clock;const dt=Math.min(ms/1000,.064);clock=now;if(dt<=0)return;
  tuneResolution(ms);
  time+=dt;
  renderHold+=dt;
  look(key(keys,'ArrowRight','ArrowLeft')*dt*640,key(keys,'ArrowDown','ArrowUp')*dt*550);
  if(mode==='eva')updateEVA(dt);
  else if(mode==='station'&&port)walkStation(dt);
  else if(mode==='flight')updateFlight(dt);
  else if(dockAnimation)dockMotion(dt);
  stepCockpit(dt);
  surfacePosition();
  if(onFoot())stepExplorer(dt);
  stepCombat(dt);
  flightEffects.update(time,dt,world,flight,mode==='flight',flight.gear,
    ()=>surfaceAt(world,flight.up,.07),pixelRatio);
  if(time>refreshAt){
    const pos=onFoot()?player:flight.position;
    const movement=previousPosition.distanceTo(pos);
    if(movement>Math.max(9,flight.altitude*.13)||time-sceneTimer>4&&movement>1.5){
      refreshWindow();previousPosition.copy(pos);sceneTimer=time;
    }
    refreshAt=time+.34;
  }
  streamTerrain(world);
  if(game.classList.contains('terrain-arrival')&&world.readyAround(player)){
    game.classList.remove('terrain-arrival');
  }
  if(mode==='eva'||mode==='seat')addScenery(world);
  const anchor=onFoot()?player:flight.position;
  for(const outpost of outposts.values())outpost.update(anchor,world.id===outpost.world&&!stationModes.has(mode));
  updateVeil(dt);
  const activeNoctis=world.id==='noctis'&&!stationModes.has(mode);
  if(activeNoctis&&!noctis&&!noctisPending&&anchor.distanceTo(world.position)-world.radius<1560){
    noctisPending=true;const body=world;
    import('./noctis-states.js?v=5').then(({createNoctisNetwork})=>{
      noctis=createNoctisNetwork(scene,body,{mobile,reduced});dirtyShadow=true;
    }).catch(console.error).finally(()=>{noctisPending=false;});
  }
  if(noctis?.update(anchor,activeNoctis,time))dirtyShadow=true;
  if(recoverNoctisPlayer&&activeNoctis&&noctis?.visible){
    recoverNoctisPlayer=false;
    if(onFoot()&&noctis.blocks(player)){
      const city=noctis.region;
      const {x,z}=projectCity(city,player.clone().sub(world.position));
      const [,street]=streetRoute(city,[x,z],city.pad.slice(0,2));
      const radial=cityPosition(world,city,...street).sub(world.position).normalize();
      player.copy(surfaceAt(world,radial));surfacePosition();dirtyShadow=true;
    }
  }
  if(stationModes.has(mode)){
    ecology?.reset();surveyors?.update(world,flight.position,200,time,dt);
  } else updateEcology(dt);
  port?.update(eye.position,stationModes.has(mode),time,dt);
  tickSurveyors(dt);
  if(time>saveAt){save();saveAt=time+5;}
  if(time>noticeUntil)set('notice','');
  updateEffects();
  updateHUD();
  const interval=1/(mobile?30:45);
  if(renderHold>=interval){renderHold%=interval;render();}
}
function pauseLoop(){
  renderer?.setAnimationLoop(null);
  silenceCabin();
  cancelAnimationFrame(introFrame);introFrame=0;
  if(context?.state==='running'&&document.hidden)context.suspend().catch(()=>{});
}
function resumeLoop(){
  if(!renderer||document.hidden||dialog||wheel?.active||visualsFrozen)return;
  if(soundOn&&context?.state==='suspended')context.resume().catch(()=>{});
  if(!started){scheduleIntro();return;}
  clock=performance.now();averageFrame=0;sampleCount=0;
  renderer.setAnimationLoop(frameTick);
}
function sizeOverlays(){
  if(suit){suit.camera.aspect=eye.aspect;suit.camera.updateProjectionMatrix();}
  cockpit?.resize(eye.aspect);
}
function scheduleIntro(){
  if(introFrame||started||document.hidden||dialog||visualsFrozen)return;
  introFrame=requestAnimationFrame(()=>{
    introFrame=0;
    const home=system.planets[0];
    streamTerrain(home);
    addScenery(home);
    render();
    if(system.planets.some(body=>body.hasPending()))scheduleIntro();
  });
}
function resize(){
  if(!renderer)return;
  const width=viewport.clientWidth,height=Math.max(1,viewport.clientHeight);
  eye.aspect=width/height;eye.fov=width<580?68:61;eye.updateProjectionMatrix();
  sizeOverlays();
  renderer.setSize(width,height,false);
  if(mode==='intro')introView();
  if(!visualsFrozen&&!document.hidden)render();
}
function introView() {
  const home=system.planets[0];
  const narrow=viewport.clientWidth<630;
  eye.position.copy(surfaceAt(home,localSite(home,upVector,narrow?-4:-7,narrow?-11:-5),narrow?3.1:2.65));
  eye.lookAt(surfaceAt(home,localSite(home,upVector,narrow?7:-2,24),narrow?3:2.72));
}
try {
  renderer=new T.WebGLRenderer({antialias:!mobile,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
  maxRatio=Math.min(devicePixelRatio,mobile?1.10:1.35);pixelRatio=maxRatio;
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.shadowMap.enabled=!mobile;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.domElement.tabIndex=-1;
  renderer.domElement.setAttribute('aria-label','星系第一视角');
  viewport.append(renderer.domElement);
  system=createSystem(scene,()=>scheduleIntro());
  for(const body of system.planets){
    if(body.id==='noctis')body.approach=cityArrival(body,capital).approach;
    else if(body.id!=='veil')outposts.set(body.id,createOutpost(scene,body));
  }
  reflections=createReflections(renderer,system.sun);
  paint=paintSet();vehicle=makeShip(paint);scene.add(vehicle.root);
  flightEffects=makeFlightEffects(scene,vehicle.root,mobile,reduced);
  const home=system.planets[0];
  alignSurface(vehicle.root,home,localSite(home,upVector,8,15),.06);
  previousPosition=new T.Vector3();
  introView();
  for(const body of system.planets)body.update(eye.position,body===home);
  resize();bindInput();
  scheduleIntro();home.loadSurface();
  window.addEventListener('resize',resize);
  $('start').disabled=false;set('start',readSave()?'继续远征':'开始远征');
}catch(error){
  console.error(error);set('start','星系载入失败');$('boot').hidden=false;
  set('boot','请重新加载，或使用支持 WebGL 3D 加速的浏览器。');
}
