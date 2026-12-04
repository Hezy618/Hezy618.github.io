import * as T from './vendor/three.module.min.js';
import { bevel, mesh } from './mesh.js';

export const equipment={
  unarmed:{name:'空手',color:'#dbe9ce'},
  pulse:{name:'脉冲激光',color:'#8fe9e2'},
  ion:{name:'离子枪',color:'#ffc88d'},
};

// Geometry is in metres, with the palm at the origin and the optical axis along -Z.
function buildInstrument(id){
  const root=new T.Group();
  const pulse=id==='pulse';
  const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const alloy=finish(0x738785,.78,.36);
  const ceramic=finish(pulse?0xc6d3ca:0xdb9661,.40,.37);
  const frame=finish(0x233536,.59,.48),grip=finish(0x273038,.14,.81);
  const copper=finish(0xac7955,.73,.34);
  const light=new T.MeshStandardMaterial({color:equipment[id].color,emissive:equipment[id].color,emissiveIntensity:1.6,roughness:.22});
  const box=(m,x,y,z,w,h,d,r=.006)=>mesh(root,bevel(w,h,d,Math.min(r,w/4,h/4,d/4)),m,x,y,z);
  const ring=(m,r1,r2,length,x,y,z)=>{
    const part=mesh(root,new T.CylinderGeometry(r1,r2,length,16),m,x,y,z);
    part.rotation.x=-Math.PI/2;
  };
  const shell=(m,points,width,x=0)=>{
    const shape=new T.Shape(points.map(([ahead,y])=>new T.Vector2(ahead,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:1});
    geo.translate(0,0,-width/2);
    const part=mesh(root,geo,m,x,0,0);part.rotation.y=Math.PI/2;
  };
  shell(grip,[[-.048,-.070],[-.028,.078],[.026,.073],[.022,.039],[-.004,-.078]],.049);
  for(let i=0;i<5;i++)box(frame,0,-.050+i*.019,.017-i*.003,.062,.007,.045);
  const y=pulse?.093:.117;
  const tip=pulse?.325:.475;
  shell(frame,[[-.076,.060],[-.078,.116],[-.047,.150],[.095,.151],[.156,.117],[.14,.058],[.037,.044]],.091);
  for(const side of [-1,1]){
    shell(ceramic,[[-.063,.089],[-.051,.131],[.026,.151],[.116,.139],[.085,.103],[.022,.091]],.010,side*.05);
    for(let i=0;i<3;i++)box(alloy,side*.057,.115,.029-i*.013,.005,.014,.004);
  }
  if(pulse){
    ring(alloy,.039,.047,.116,0,y,-.187);
    for(const side of [-1,1]){
      shell(ceramic,[[.119,.12],[.164,.14],[.281,.122],[.301,.098],[.218,.103],[.146,.105]],.020,side*.041);
      box(light,side*.033,.064,-.17,.008,.008,.09);
    }
    ring(frame,.038,.047,.051,0,y,-.276);
    ring(alloy,.036,.039,.021,0,y,-.308);
  }else{
    shell(ceramic,[[-.204,.042],[-.203,.124],[-.168,.143],[-.047,.121],[-.063,.100],[-.161,.104],[-.177,.043]],.080);
    ring(alloy,.044,.050,.291,0,y,-.257);
    for(let i=0;i<6;i++)ring(i===1||i===4?light:copper,.056,.056,.010,0,y,-.157-i*.033);
    for(const side of [-1,1]){
      shell(frame,[[.121,.151],[.159,.180],[.362,.163],[.408,.136],[.361,.142],[.159,.151]],.025,side*.041);
      shell(ceramic,[[.128,.080],[.202,.059],[.342,.070],[.388,.099],[.358,.091],[.211,.083]],.028,side*.046);
    }
    ring(frame,.061,.075,.055,0,y,-.421);
    ring(alloy,.055,.059,.020,0,y,-.461);
  }
  ring(frame,pulse?.031:.044,pulse?.031:.044,.009,0,y,-tip);
  ring(light,pulse?.016:.022,pulse?.016:.022,.003,0,y,-tip-.006);
  box(frame,0,.153,-.007,.059,.014,.046);
  box(light,0,.162,-.009,.040,.003,.028);
  // Batch the rigid parts by finish. Each hand-held model uses only six draw calls.
  root.updateMatrixWorld(true);
  const batches=new Map();
  for(const part of root.children){
    let geo=part.geometry;
    if(geo.index){const raw=geo;geo=raw.toNonIndexed();raw.dispose();}
    geo.applyMatrix4(part.matrix);
    if(!batches.has(part.material))batches.set(part.material,{position:[],normal:[]});
    const out=batches.get(part.material);
    for(const key of ['position','normal'])for(const value of geo.attributes[key].array)out[key].push(value);
    geo.dispose();
  }
  root.clear();
  for(const [material,attrs] of batches){
    const geometry=new T.BufferGeometry();
    for(const [name,values] of Object.entries(attrs))geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
    geometry.computeBoundingSphere();
    const part=new T.Mesh(geometry,material);part.castShadow=true;root.add(part);
  }
  root.userData.tip=[0,y,-tip-.009];
  return root;
}
const models=new Map();
export function createGearModel(id){
  if(!equipment[id]||id==='unarmed')return new T.Group();
  if(!models.has(id))models.set(id,buildInstrument(id));
  const model=models.get(id).clone();
  const muzzle=new T.Object3D();
  muzzle.position.fromArray(model.userData.tip);model.add(muzzle);model.userData.muzzle=muzzle;
  model.name=equipment[id].name;
  return model;
}

const slots=['unarmed','pulse','ion'];
const icons={
  unarmed:'<path d="M20 23v-9q0-3 3-3t3 3v6-10q0-3 3-3t3 3v9-7q0-3 3-3t3 3v8-5q0-3 3-3t3 3v10l-6 8H24l-8-8-4-8q1-3 4-2z"/><path d="M24 29h14m-17-7 5 3 10-2"/>',
  pulse:'<path d="m6 14 6-5h22l5 3 14 1 4 3-2 4-22 1-5 3h-6l-4 8H10l5-12-9-1z"/><path d="m11 13 4-2h15l-5 5H10m26 1h16m-33 6-4 7m2-11h5"/>',
  ion:'<path d="m2 14 7-4 9 2 3-3h12l5 2 15 1 5 3-1 6H37l-5 3h-8l-3 6h-7l4-9-8-3-6 5H2z"/><path d="m6 16 6-2 6 2m9 1 7-3m5 0v4m4-4v4m4-4v4m6-4v5"/>',
};
function icon(id){return '<svg aria-hidden="true" viewBox="0 0 60 38" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+icons[id]+'</svg>';}
const sectorAngles=[180,300,60];
function point(angle,r){
  const a=angle*Math.PI/180;
  return [160+Math.sin(a)*r,160-Math.cos(a)*r].join(' ');
}
function wedge(a){
  return 'M '+point(a-59,151)+' A 151 151 0 0 1 '+point(a+59,151)+' L '+point(a+59,74)+' A 74 74 0 0 0 '+point(a-59,74)+' Z';
}
export function createEquipmentWheel(parent,{onChoose,onCancel}={}){
  const panel=document.createElement('section');
  panel.className='equipment-wheel';panel.hidden=true;panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','随身装备');
  panel.innerHTML='<div class="equipment-disc"><svg class="equipment-sectors" viewBox="0 0 320 320" aria-hidden="true">'+sectorAngles.map(a=>'<path d="'+wedge(a)+'"/>').join('')+'</svg>'+
    slots.map((key,i)=>'<button type="button" data-slot="'+i+'" aria-label="'+equipment[key].name+'">'+icon(key)+'</button>').join('')+
    '<div class="equipment-core" aria-live="polite"><small>随身装备</small><b></b><span></span></div></div><div class="equipment-hint"></div>';
  parent.append(panel);
  const paths=[...panel.querySelectorAll('path')].slice(0,3),buttons=[...panel.querySelectorAll('button')];
  const disc=panel.querySelector('.equipment-disc'),hint=panel.querySelector('.equipment-hint');
  const controller=new AbortController(),opts={signal:controller.signal,capture:true};
  let selected=0,charge=100,dx=0,dy=0,previousFocus;
  function choose(i){
    selected=i;
    const key=slots[i];
    panel.style.setProperty('--gear-accent',equipment[key].color);
    buttons.forEach((b,k)=>{b.classList.toggle('chosen',k===i);b.setAttribute('aria-pressed',String(k===i));paths[k].classList.toggle('chosen',k===i);});
    panel.querySelector('.equipment-core b').textContent=equipment[key].name;
    panel.querySelector('.equipment-core span').textContent=key==='unarmed'?'自由探索':'电量 '+Math.round(charge)+'%';
  }
  function close(commit=true){
    if(panel.hidden)return;
    panel.hidden=true;
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    if(commit)onChoose?.(slots[selected]);else onCancel?.();
  }
  function direction(x,y){
    if(Math.hypot(x,y)<16)return;
    const a=(Math.atan2(x,-y)*180/Math.PI+360)%360;
    choose(a<120?2:a<240?0:1);
  }
  function move(e){
    if(panel.hidden)return;
    if(document.pointerLockElement){
      dx+=e.movementX;dy+=e.movementY;
      const dist=Math.hypot(dx,dy);
      if(dist>95){dx*=95/dist;dy*=95/dist;}
      direction(dx,dy);
    }else{
      const r=disc.getBoundingClientRect();direction(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
    }
  }
  document.addEventListener('pointermove',move,opts);
  panel.addEventListener('click',e=>{
    if(document.pointerLockElement){close(true);return;}
    const b=e.target.closest('button[data-slot]');
    if(b){choose(Number(b.dataset.slot));close(true);}
    else if(!disc.contains(e.target)||e.target.closest('.equipment-core'))close(false);
    else{move(e);close(true);}
  },opts);
  window.addEventListener('keydown',e=>{
    if(panel.hidden)return;
    if(e.code==='Tab'){e.preventDefault();return;}
    const direct={ArrowLeft:1,ArrowRight:2,ArrowDown:0,Digit1:0,Digit2:1,Digit3:2};
    if(e.code in direct)choose(direct[e.code]);
    else if(e.code==='ArrowUp')choose(selected===2?1:2);
    else if(e.code==='Escape')close(false);
    else if(e.code==='Enter')close(true);
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },opts);
  window.addEventListener('blur',e=>{if(e.target===window)close(false);},opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close(false);},opts);
  return {
    open(id='unarmed',available=100){
      if(!panel.hidden)return;
      charge=Number.isFinite(available)?available:100;dx=dy=0;previousFocus=document.activeElement;
      panel.hidden=false;
      hint.textContent=matchMedia('(pointer: coarse)').matches?'轻触装备切换 · 轻触中心取消':'指向装备，松开 Tab 切换 · Esc 取消';
      choose(Math.max(0,slots.indexOf(id)));buttons[selected].focus({preventScroll:true});
    },
    close,get active(){return !panel.hidden;},
    dispose(){close(false);controller.abort();panel.remove();}
  };
}
