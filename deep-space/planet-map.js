import * as T from './vendor/three.module.min.js';
import {relief,tangentBasis} from './terrain.js?v=13';
import {cityById,cityPosition,noctisCities,noctisRoutes,projectCity,streetRoute} from './noctis-atlas.js?v=4';

const size=[860,416];
const maps=new WeakMap();
const normal=new T.Vector3();
const px=(lon)=>T.MathUtils.mapLinear(lon,-Math.PI,Math.PI,32,size[0]-32);
const py=(lat)=>T.MathUtils.mapLinear(lat,-Math.PI/2,Math.PI/2,size[1]-30,26);
const vector=(phi,lambda)=>normal.set(Math.cos(phi)*Math.sin(lambda),Math.sin(phi),Math.cos(phi)*Math.cos(lambda));

function geo(direction){
  return [px(Math.abs(direction.y)>.9994?0:Math.atan2(direction.x,direction.z)),py(Math.asin(T.MathUtils.clamp(direction.y,-1,1)))];
}
function canvas(label){
  const node=document.createElement('canvas');
  [node.width,node.height]=size;
  node.className='planet-chart';node.setAttribute('role','img');node.setAttribute('aria-label',label);
  return node;
}
function trace(ctx,points,project,seam=false){
  ctx.beginPath();let before;
  for(const item of points){
    const [x,y]=project(item);
    if(!before||seam&&Math.abs(before-x)>size[0]/2)ctx.moveTo(x,y);
    else ctx.lineTo(x,y);
    before=x;
  }
  ctx.stroke();
}
function label(ctx,name,x,y,color,kind,side=x>size[0]-125?-1:1,offset=0){
  ctx.font='600 15px system-ui';ctx.textAlign=side<0?'right':'left';
  ctx.textBaseline='middle';
  const tx=x+side*12;
  if(offset){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,y+offset);
    ctx.strokeStyle=color+'77';ctx.lineWidth=1;ctx.stroke();
  }
  ctx.strokeStyle='#081315';ctx.lineWidth=4;ctx.strokeText(name,tx,y+offset);
  ctx.fillStyle=color;ctx.fillText(name,tx,y+offset);
  ctx.beginPath();
  if(kind==='ship'){
    ctx.rect(x-4,y-4,8,8);
  }else{
    ctx.arc(x,y,kind==='player'?5.5:4.7,0,Math.PI*2);
  }
  ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.0;
  if(kind==='player'){ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.stroke();}
}
function basePlanet(body){
  if(maps.has(body))return maps.get(body);
  const sheet=canvas(''),ctx=sheet.getContext('2d');
  ctx.fillStyle='#0c181c';ctx.fillRect(0,0,...size);
  const colors=new T.Color(body.dust);
  const nx=174,ny=86;
  const width=(size[0]-64)/nx,height=(size[1]-56)/ny;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const lon=(x+.5)*2*Math.PI/nx-Math.PI,lat=Math.PI/2-(y+.5)*Math.PI/ny;
    const dir=vector(lat,lon),h=relief(body,dir);
    const slope=h-relief(body,vector(lat+.008,lon+.012));
    const v=T.MathUtils.clamp(.30+(h+32)*.004+slope*.033,.14,.76);
    ctx.fillStyle=`rgb(${Math.round(12+colors.r*v*158)} ${Math.round(23+colors.g*v*158)} ${Math.round(31+colors.b*v*167)})`;
    ctx.fillRect(32+x*width,26+y*height,width+.35,height+.35);
  }
  ctx.strokeStyle='#a3d4cc28';ctx.lineWidth=1;ctx.fillStyle='#a7c4c5';
  ctx.font='11px monospace';ctx.textAlign='center';
  for(let lon=-180;lon<=180;lon+=30){
    const x=px(T.MathUtils.degToRad(lon));
    trace(ctx,[[x,26],[x,size[1]-30]],a=>a);
    if(lon%60===0)ctx.fillText(`${Math.abs(lon)}°${lon<0?'W':lon>0?'E':''}`,x,size[1]-11);
  }
  for(let lat=-90;lat<=90;lat+=30){
    const y=py(T.MathUtils.degToRad(lat));
    trace(ctx,[[32,y],[size[0]-32,y]],a=>a);
    if(lat!==0)ctx.fillText(`${Math.abs(lat)}°`,16,y+4);
  }
  maps.set(body,sheet);return sheet;
}
function arc(a,b){
  const angle=a.angleTo(b),sin=Math.sin(angle);
  if(angle<1e-4||Math.abs(sin)<1e-6)return [a,b];
  return Array.from({length:73},(_,i)=>{
    const t=i/72;
    return a.clone().multiplyScalar(Math.sin((1-t)*angle)/sin).addScaledVector(b,Math.sin(t*angle)/sin).normalize();
  });
}
function route(ctx,a,b,color,width){
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.setLineDash([5,4]);
  trace(ctx,arc(a,b),geo,true);ctx.setLineDash([]);
}
export function worldChart(body,{position,ship,selected,sites,current=true}){
  const node=canvas(`${body.name}行星地图。显示地形、当前位置、泊位和已知航线。`),ctx=node.getContext('2d');
  ctx.drawImage(basePlanet(body),0,0);
  const radial=position.clone().sub(body.position).normalize();
  if(body.id==='noctis'){
    for(const [a,b] of noctisRoutes){
      route(ctx,cityById(a).up,cityById(b).up,'#9ddbd680',1.65);
    }
    if(selected){
      const from=radial, to=selected.up;
      if(from.angleTo(to)>.018)route(ctx,from,to,selected.color,2.9);
    }
    for(const city of noctisCities){
      const [x,y]=geo(city.up);
      label(ctx,`${city.name} · ${city.berth}`,x,y+10,city.color,'place');
    }
  }else{
    for(const site of sites){
      const direction=site.position.clone().sub(body.position).normalize();
      const [x,y]=geo(direction);
      label(ctx,site.name,x,y+10,site.color,'place');
    }
  }
  if(ship&&ship.distanceTo(body.position)<body.radius+42){
    label(ctx,'飞船',...geo(ship.clone().sub(body.position).normalize()),'#ffca92','ship');
  }
  if(current){
    const [x,y]=geo(radial);
    label(ctx,'当前位置',x,radial.y>.9994?y+29:y,'#f3fff5','player');
  }
  return node;
}
function surveyContours(ctx,body,city,bounds,project){
  const [left,right,far,near]=bounds;
  const origin=cityPosition(body,city);
  const steps=64,meters=(right-left)/steps,depth=(near-far)/steps;
  for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){
    const x=left+i*meters,z=far+j*depth;
    const offset=origin.clone().sub(body.position).addScaledVector(city.east,x).addScaledVector(city.south,z);
    const h=relief(body,offset.normalize()),b=.12+.14*T.MathUtils.smoothstep(h,-9,45);
    const [u,v]=project([x,z]),[u2,v2]=project([x+meters,z+depth]);
    ctx.fillStyle=`rgba(75,133,128,${b})`;ctx.fillRect(u,v,u2-u+.4,v2-v+.4);
  }
}

export function districtChart(body,city,{position,ship,waypoint,sites=[],footprints=[]}){
  const node=canvas(`${city.name}街区地图。步行街道、泊位和地标。`),ctx=node.getContext('2d');
  ctx.fillStyle='#0d1a1f';ctx.fillRect(0,0,...size);
  const [left,right,far,near]=city.extent;
  const bounds=[left-18,right+18,far-15,city.access?city.access.at(-1)[1]+13:near+17];
  const scale=Math.min((size[0]-58)/(bounds[1]-bounds[0]),(size[1]-50)/(bounds[3]-bounds[2]));
  const midX=(left+right)/2,midZ=(bounds[2]+bounds[3])/2;
  const project=([x,z])=>[size[0]/2+(x-midX)*scale,size[1]/2+(z-midZ)*scale];
  const occupied=[];
  function placeLabel(name,point,color,kind,preferred=point[0]<0?-1:1){
    const [x,y]=project(point);
    ctx.font='600 15px system-ui';
    const width=ctx.measureText(name).width;
    for(const offset of [0,-16,16,-32,32]){
      for(const side of [preferred,-preferred]){
        const origin=x+side*12,left=side<0?origin-width:origin;
        const box=[left-3,y+offset-8,left+width+3,y+offset+8];
        if(box[0]<8||box[2]>size[0]-8||box[1]<5||box[3]>size[1]-5||
          occupied.some(([a,b,c,d])=>a<box[2]&&c>box[0]&&b<box[3]&&d>box[1]))continue;
        occupied.push(box);label(ctx,name,x,y,color,kind,side,offset);return;
      }
    }
    label(ctx,name,x,y,color,kind,preferred);
  }
  surveyContours(ctx,body,city,bounds,project);
  ctx.strokeStyle='#a5d6ce30';ctx.lineWidth=1.0;
  for(let x=Math.ceil(bounds[0]/20)*20;x<bounds[1];x+=20)trace(ctx,[[x,bounds[2]],[x,bounds[3]]],project);
  for(let z=Math.ceil(bounds[2]/20)*20;z<bounds[3];z+=20)trace(ctx,[[bounds[0],z],[bounds[1],z]],project);
  for(const [x,z,w,d,height,bottom=0] of footprints){
    if(height<2)continue;
    const [u,v]=project([x-w,z-d]);
    ctx.fillStyle=height>26?'#3e5f67':'#2c4951';
    if(bottom<2.5)ctx.fillRect(u,v,2*w*scale,2*d*scale);
    if(bottom<2.5){ctx.strokeStyle='#88bab857';ctx.lineWidth=.9;ctx.strokeRect(u,v,2*w*scale,2*d*scale);}
  }
  for(const [index,path] of city.roads.entries()){
    ctx.strokeStyle='#132329';ctx.lineWidth=scale*(index===0?9:5);
    ctx.lineJoin='round';ctx.lineCap='round';trace(ctx,path,project);
    ctx.strokeStyle=index===0?city.color:'#6a9e9b';ctx.lineWidth=index===0?2.7:1.45;
    trace(ctx,path,project);
  }
  if(city.access){
    ctx.strokeStyle='#142a2c';ctx.lineWidth=6*scale;trace(ctx,city.access,project);
    ctx.strokeStyle='#a7b9a2';ctx.lineWidth=1.35;ctx.setLineDash([4,3]);trace(ctx,city.access,project);
    ctx.setLineDash([]);
    placeLabel('接驳道',city.access.at(-2),'#bfcfb9','place');
  }
  const coordinates=point=>{const local=projectCity(city,point.clone().sub(body.position));return [local.x,local.z];};
  const here=coordinates(position);
  const entry=city.landmarks.find(([id])=>id===waypoint);
  if(entry){
    const [, ,x,z]=entry;
    ctx.strokeStyle='#f7d594';ctx.lineWidth=3.1;ctx.setLineDash([5,4]);
    trace(ctx,streetRoute(city,here,[x,z]),project);ctx.setLineDash([]);
  }
  if(!city.pad){
    ctx.strokeStyle='#94dbd466';ctx.lineWidth=1.6;ctx.setLineDash([5,4]);
    for(const site of sites){
      const loc=coordinates(site.position);
      if(Math.abs(loc[0])<=140&&Math.abs(loc[1])<=140)trace(ctx,[here,loc],project);
    }
    ctx.setLineDash([]);
  }
  if(city.pad)placeLabel(`${city.berth} 泊位`,city.pad,'#ffca92','ship');
  if(entry)placeLabel(entry[1],entry.slice(2),'#ffe7ab','place');
  for(const [id,name,x,z] of city.landmarks)if(id!==waypoint)placeLabel(name,[x,z],city.color,'place');
  function add(point,name,color,kind){
    const [x,z]=coordinates(point);
    if(x>=bounds[0]&&x<=bounds[1]&&z>=bounds[2]&&z<=bounds[3])placeLabel(name,[x,z],color,kind);
  }
  for(const s of sites)add(s.position,s.name,s.color,'place');
  if(ship){
    const [x,z]=coordinates(ship);
    if(!city.pad||Math.hypot(x-city.pad[0],z-city.pad[1])>city.pad[2]){
      add(ship,'飞船','#ffcda0','ship');
    }
  }
  add(position,'当前位置','#f1fff9','player');
  ctx.strokeStyle='#acc7c5';ctx.lineWidth=1.4;
  trace(ctx,[[30,size[1]-30],[30+50*scale,size[1]-30]],a=>a);
  ctx.fillStyle='#c3e1db';ctx.font='13px monospace';ctx.textAlign='left';
  ctx.fillText('50 m',30,size[1]-37);
  return node;
}

export function siteSurvey(body,position,sites){
  const up=position.clone().sub(body.position).normalize(),basis=tangentBasis(up);
  const layout={up,east:basis.right,south:basis.forward.negate(),name:body.name,
    elevation:0,extent:[-120,120,-125,125],color:body.accent,roads:[],landmarks:[]};
  return districtChart(body,layout,{position,ship:null,sites});
}
