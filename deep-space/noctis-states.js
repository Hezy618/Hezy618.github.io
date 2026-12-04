import * as T from './vendor/three.module.min.js';
import {cityPosition,cityArrival,cityBounds,cityAccessAt,cityPadAt,closestCityPoint,noctisCities,capital,intersectsStructure,projectCity} from './noctis-atlas.js?v=4';
import {createNoctis,createCityWeather} from './noctis.js?v=9';
import {buildLandmark} from './noctis-landmarks.js';
import {structureBuilder,framedTowers} from './noctis-structures.js?v=3';
import {makeStreetMaterials} from './noctis-materials.js?v=6';
import {buildStreetWorks} from './noctis-verge.js?v=2';
import {makeSilkfolkFamily} from './silkfolk.js';

const poles=[
  ['磁炉调度·砾泊','轨枕后方是装卸区。沿琥珀色标线走就能看到两座主炉。'],
  ['铸工·焰纱','炉口的弧形肋架可以独立更换。下雨时我们从桥下检修。'],
  ['测候员·汐槿','镜岬靠风镜读云层高度。观测塔就在露台后方。'],
  ['园圃师·枝雾','南侧的环架遮住了横风，温室平台现在对访客开放。'],
];

function industrial(b,m,site){
  const {place,beam,chamfer,drum,angle,collar,prism,block,glass,sign,bounds}=b;
  const {concrete,plate:tread,enamel,iron,plaster}=m;
  const warm=b.finish({color:0xffa15a,emissive:0xff6b2b,emissiveIntensity:2.8,roughness:.42});
  const ironGlass=glass(0xf4b775);
  for(const side of [-1,1]){
    const x=side*21.5,z=-131;
    place(chamfer,concrete,x,1.1,z,21,2.2,24);
    place(drum,iron,x,16,z,15,30,15);
    place(angle,enamel,x,35,z,15.2,9.4,15.2);
    place(drum,tread,x,49.5,z,7.25,25,7.25);
    for(const y of [4.75,16.5,25.7,30.1,43.4,57.7]){
      const radius=y>40?8.05:16.4;
      place(collar,enamel,x,y,z,radius,5,radius);
      if(y===16.5||y===30.1)place(collar,warm,x,y+.56,z,radius-.6,2.4,radius-.6);
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6, cx=Math.cos(a),cz=Math.sin(a);
      beam(enamel,[x+cx*10,1.7,z+cz*10],[x+cx*8,29,z+cz*8],.85);
      place(block,ironGlass,x+cx*7.51,12.1,z+cz*7.51,.15,2.65,1.13,-a);
      place(chamfer,tread,x+cx*7.84,9.92,z+cz*7.84,.97,.15,1.39,-a);
    }
    bounds.push([x,z,10.5,11.7,64]);
    place(chamfer,iron,side*14.7,3.5,-29,11,6.9,35);
    for(let door=0;door<6;door++){
      const zz=-42+door*5.0;
      place(chamfer,enamel,side*8.94,2.3,zz,.22,3.9,4.52);
      place(block,ironGlass,side*8.80,2.93,zz,.048,1.22,3.84);
      place(block,tread,side*8.72,3.07,zz,.10,1.57,.112);
      beam(tread,[side*8.50,1.0,zz-2.16],[side*8.50,3.12,zz-2.16],.19);
    }
    place(chamfer,tread,side*7.8,4.25,-29,2.85,.28,34.4);
    bounds.push([side*14.7,-29,5.65,17.7,7.6]);
    sign('铁潮工邦','IRON TIDE · F02',site.color,side*9.35,5.55,-13.4,6.4);
  }
  for(const [i,[x,z,width,depth,height,angle]] of site.parcels.entries()){
    framedTowers(b,{concrete,metal:tread,recess:iron,trim:enamel,lights:[m.dark,ironGlass,m.darkGlass]},
      {x,z,width,depth,height,angle,seed:i*991+2,floor:4.1,bays:4});
  }
  // Elevated conveyors and walkways are carried by open steel trusses.
  for(const z of [-67,-151]){
    place(chamfer,m.dark,0,9.4,z,43,.6,5.8);
    place(chamfer,iron,0,11.0,z,42,.24,5.15);
    for(let x=-18;x<=18;x+=2.25)place(chamfer,enamel,x,9.02,z,1.38,.17,5.40);
    for(const side of [-1,1])place(chamfer,tread,0,9.45,z+side*3.0,43,.44,.34);
    for(const side of [-1,1]){
      const zz=z+side*2.58;
      for(let x=-20;x<20;x+=4){
        beam(enamel,[x,9.7,zz],[x+4,12.8,zz],.34);
        beam(tread,[x,12.8,zz],[x+4,9.7,zz],.25);
        place(block,warm,x+1.8,9.02,zz,.94,.05,.08);
      }
      beam(enamel,[-20,12.8,zz],[20,12.8,zz],.28);
    }
    for(const x of [-9,9]){
      place(chamfer,concrete,x,4.82,z,1.41,9.64,4.1);
      for(const foot of [-1,1]){
        place(chamfer,tread,x,1.02,z+foot*1.94,1.70,2.05,.42);
        place(chamfer,enamel,x,1.08,z+foot*2.21,1.24,.11,.096);
      }
      bounds.push([x,z,.81,2.1,9.80]);
    }
  }
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const x=side*(11.2+(i%2)*6.5),z=-54-i*14.1;
    place(chamfer,iron,x,1.34,z,5.8,2.69,5.6);
    place(chamfer,enamel,x,3.01,z,6.1,.62,5.87);
    place(chamfer,tread,x+side*2.59,2.11,z,.53,3.6,5.97);
    for(let slat=0;slat<6;slat++)place(block,tread,x-side*2.95,1.73,z+(slat-2.5)*.62,.084,1.61,.15);
    place(block,ironGlass,x-side*3.006,2.39,z,.066,.29,3.68);
    for(const edge of [-1,1]){
      beam(iron,[x+edge*2.43,.08,z+2.7],[x+edge*2.43,3.19,z+2.7],.37);
      beam(enamel,[x+edge*2.43,3.19,z+2.7],[x+edge*1.43,4.12,z+2.7],.29);
    }
    if(i===0)sign('换热工段','THERMAL SERVICE',site.color,x,2.53,z+2.94,3.95);
    bounds.push([x,z,3.04,3.0,3.33]);
  }
  sign('双炉广场','TWIN FURNACES',site.color,0,5.45,-119,7.8);
}

function observatories(b,m,site){
  const {place,beam,chamfer,drum,angle,collar,block,glass,finish,sign,bounds}=b;
  const {concrete,plate:tread,enamel,plaster,iron,darkGlass}=m;
  const shell=finish({color:0x4c796e,roughness:.69,metalness:.19});
  const bright=finish({color:0xa8e3c7,emissive:0x60bba8,emissiveIntensity:1.25,roughness:.42});
  const prismGlass=glass(0x82c9bd);
  for(const side of [-1,1]){
    const x=side*22,z=-34;
    place(chamfer,plaster,x,.38,z,25,.76,32);
    place(drum,concrete,x,1.25,z,19,2.3,19);
    place(drum,darkGlass,x,4.55,z,17.9,4.45,17.9);
    place(angle,shell,x,8.8,z,19.4,4.1,19.4);
    for(let index=0;index<16;index++){
      const a=index*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a);
      beam(shell,[x+dx*9.16,2.20,z+dz*9.16],[x+dx*9.11,6.80,z+dz*9.11],.29);
      beam(enamel,[x+dx*9.77,6.87,z+dz*9.77],[x+dx*5.72,11,z+dz*5.72],.22);
      place(block,prismGlass,x+dx*9.00,5.5,z+dz*9.0,.065,1.67,2.23,-a);
    }
    place(collar,bright,x,6.53,z,18.9,1.75,18.9);
    bounds.push([x,z,9.85,9.85,11.2]);
  }
  // Observation houses face the winding promenade, with uneven gaps left for the ridge.
  for(const [i,[x,z,width,depth,h,yaw]] of site.parcels.entries()){
    const diameter=Math.min(width,depth)*.72;
    place(chamfer,plaster,x,.94,z,width,1.88,depth,yaw);
    place(drum,tread,x,h*.5,z,diameter*.52,h,diameter*.53);
    place(drum,concrete,x,h*.28,z,diameter,h*.46,diameter);
    place(drum,prismGlass,x,h*.93,z,diameter*1.15,3.7,diameter*1.15);
    place(angle,concrete,x,h+1.2,z,diameter*1.30,2.8,diameter*1.33,yaw);
    place(collar,bright,x,h*.93+1.6,z,diameter*1.20,1.5,diameter*1.2);
    for(let slice=0;slice<3;slice++){
      const y=(.16+slice*.112)*h,r=diameter*.51;
      place(collar,shell,x,y,z,diameter*1.07,1.35,diameter*1.07);
      for(let face=0;face<10;face++){
        const a=face*Math.PI/5+yaw;
        const xg=x+Math.cos(a)*r,zg=z+Math.sin(a)*r;
        place(block,prismGlass,xg,y-.88,zg,.066,Math.min(1.4,h*.068),diameter*.17,-a);
        place(block,enamel,xg,y-.57,zg,.17,1.53,.14,-a);
      }
    }
    for(let rail=0;rail<3;rail++){
      const a=yaw+rail*2*Math.PI/3,xx=Math.cos(a),zz=Math.sin(a);
      beam(rail===i%3?enamel:shell,[x+xx*diameter*.65,1.25,z+zz*diameter*.65],
        [x+xx*diameter*.40,h*.92,z+zz*diameter*.40],.57);
    }
    const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
    bounds.push([x,z,(width*c+depth*s)*.50,(width*s+depth*c)*.50,h+2.7]);
  }
  for(let i=0;i<19;i++){
    const a=i/18*Math.PI,x=Math.cos(a)*16,z=-75-Math.sin(a)*9;
    if(Math.abs(x)<4.4)continue;
    place(chamfer,plaster,x,.34,z,.96,.68,1.69,a);
    place(chamfer,bright,x,.68,z,.14,.029,1.0,a);
    place(drum,concrete,x+.02,.50,z-2.36,1.4,.85,1.4);
    place(angle,shell,x+.02,1.58,z-2.36,.37,1.55,.37,0,.21*Math.sin(a));
  }
  for(const side of [-1,1]){
    const x=side*12.6,z=-70;
    place(chamfer,m.tile,x,.08,z,12.1,.16,20.8);
    for(let i=0;i<6;i++){
      const yy=3.28+Math.sin(i/5*Math.PI)*1.05,zz=z-8.5+i*3.4;
      beam(shell,[x-4.95,.16,zz],[x-4.38,3.15,zz],.19);
      beam(shell,[x+5.25,.16,zz],[x+4.38,3.15,zz],.19);
      beam(enamel,[x-4.38,3.15,zz],[x,yy+.46,zz],.15);
      beam(enamel,[x,yy+.46,zz],[x+4.38,3.15,zz],.15);
      place(chamfer,plaster,x+side*2.92,.52,zz,2.83,1.02,1.26);
      place(chamfer,shell,x+side*2.92,1.02,zz,2.95,.12,1.27);
      for(let stem=0;stem<7;stem++){
        const xx=x+side*2.12+stem*.27;
        beam(bright,[xx,1.08,zz],[xx+Math.sin(stem)*.37,1.28+(stem%3)*.17,zz+.18],.06);
      }
    }
    for(const ledge of [-1,1])beam(shell,[x+ledge*4.38,3.19,z-8.5],[x+ledge*4.38,3.19,z+8.5],.17);
    sign('风镜廊','WIND GALLERY',site.color,x,2.93,z+9.11,4.95);
  }
  sign('镜岬联邦','MIRROR CAPE · M03',site.color,0,5.18,9,7.9);
  sign('测候广场','WEATHER OBSERVATORY',site.color,0,4.86,-112,7.0);
}

function buildState(root,body,city,mobile,reduced){
  const b=structureBuilder(root),m=makeStreetMaterials(root.position,city);
  const dark=b.finish({color:0x23333a,roughness:.77,metalness:.2});
  const darkGlass=b.glass(0x335463);
  const stripe=b.finish({color:city.color,emissive:city.color,emissiveIntensity:1.2});
  const {place,bounds,block,drum,collar,chamfer}=b;
  const [px,pz,pr]=city.pad;
  place(drum,m.plate,px,.025,pz,pr*1.91,.060,pr*1.91);
  place(collar,stripe,px,.089,pz,pr*1.94,.25,pr*1.94);
  for(let i=0;i<15;i++){
    const z=-7-i*11,side=i%2?1:-1;
    place(chamfer,m.concrete,side*6.7,.31,z,.73,.62,1.37);
    place(chamfer,m.plate,side*6.7,.649,z,.74,.095,1.39);
    place(drum,m.iron,side*5.9,1.91,z,.22,3.82,.22);
    place(chamfer,stripe,side*5.52,3.78,z,.93,.095,.31);
  }
  const materials={...m,dark,darkGlass};
  if(city.id==='irontide')industrial(b,materials,city);else observatories(b,materials,city);
  buildLandmark(b,materials,city);
  buildStreetWorks(b,materials,body,city);
  const mesh=b.append(mobile);
  const family=makeSilkfolkFamily(),people=[];
  const populate=city.id==='irontide'?0:2;
  for(let i=0;i<4;i++){
    const k=populate+i%2,[name,line]=poles[k];
    const rig=family.create(k,[0xc19963,0xd0a684,0x9cadbc,0x81b6a3][k]);
    root.add(rig.root);rig.root.rotation.y=i%2?Math.PI*.05:Math.PI;
    const x=(i%2?1:-1)*(2.6+.3*i),z=-10-i*30;
    people.push({id:city.id+'-'+i,name:i<2?name:name.split('·')[0]+'助手',role:city.territory,line,
      rig,x,z,pos:new T.Vector3(),phase:i*1.73});
  }
  for(const [i,z] of [-17,-73,-117].entries()){
    const light=new T.PointLight(i%2?0xe3e9f9:city.color,i===1?133:98,24,2);
    light.position.set(i%2?4.9:-4.9,4.0,z);root.add(light);
  }
  let previous=-Infinity;
  return {bounds,people,
    update(anchor,t){
      if(t-previous<.052)return;
      const elapsed=Math.min(.085,t-previous);previous=t;
      for(const a of people){
        const view=anchor.distanceToSquared(a.pos);
        const seeing=view<125**2||a.pos.lengthSq()===0;
        a.rig.root.visible=seeing;
        if(!seeing)continue;
        const along=Math.sin(t*.28+a.phase);
        const walking=view>3.8**2;
        if(walking){
          a.rig.root.position.set(a.x,.040,a.z+along*3.6);
          a.rig.root.rotation.y=Math.cos(t*.28+a.phase)>0?Math.PI:0;
        }else{
          const local=projectCity(city,anchor.clone().sub(root.position));
          a.rig.root.rotation.y=Math.atan2(a.x-local.x,a.rig.root.position.z-local.z);
        }
        a.rig.update(t,elapsed,walking?.85:0,!walking,reduced,()=>.024);
        root.localToWorld(a.pos.copy(a.rig.root.position));
      }
    },
    dispose(){
      mesh.dispose();m.dispose();
      for(const material of [m.concrete,m.iron,m.cladding,m.enamel,m.plaster,m.plate,m.tile])material.dispose();
      for(const a of people)a.rig.root.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
      family.dispose();
    },
  };
}

function stateCity(scene,body,city,settings){
  const root=new T.Group();root.name=city.name;
  root.position.copy(cityPosition(body,city,0,0,.012));
  root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(city.east,city.up,city.south));
  const position=cityPosition(body,city,0,-26,2.3);
  const markers=[{name:city.name+' · '+city.berth,position:cityArrival(body,city).point,color:'#ffcf91'},
    ...city.landmarks.map(([,name,x,z])=>({name,position:cityPosition(body,city,x,z,4),color:city.color}))];
  const p=new T.Vector3();let model,weather;
  function clear(){
    if(!model)return;
    root.removeFromParent();model.dispose();weather.dispose();root.clear();model=weather=null;
  }
  return {
    position,markers,
    get visible(){return Boolean(model);},
    get skyOpacity(){return weather?.opacity||0;},
    get footprints(){return model?.bounds||[];},
    update(anchor,live,time){
      const distance=anchor.distanceToSquared(position);
      if(!live||distance>1450**2){clear();return;}
      if(!model&&distance<1060**2){
        scene.add(root);model=buildState(root,body,city,settings.mobile,settings.reduced);
        weather=createCityWeather(root,settings.reduced,city.id==='irontide'?0xe8af8d:0x90fcdd,city.id==='irontide');
        root.updateMatrixWorld(true);
      }
      model?.update(anchor,time);weather?.update(time,anchor);
    },
    blocks(point,margin=.27){
      if(!model)return false;
      p.copy(point).sub(root.position);projectCity(city,p,p);
      return intersectsStructure(p,model.bounds,margin);
    },
    nearestResident(point,range=4.5){
      let closest=null,dist=range**2;
      for(const person of model?.people||[]){
        const r=person.pos.distanceToSquared(point);
        if(person.rig.root.visible&&r<dist){dist=r;closest=person;}
      }
      return closest;
    },
  };
}

export function createNoctisNetwork(scene,body,settings){
  const cities=new Map(noctisCities.map(city=>[city.id,
    city===capital?createNoctis(scene,body,settings):stateCity(scene,body,city,settings)]));
  let region=capital,active=cities.get(region.id);
  return {
    get position(){return active.position;},
    get markers(){return active.markers;},
    get region(){return region;},
    get visible(){return active.visible;},
    get skyOpacity(){return active.skyOpacity||0;},
    get footprints(){return active.footprints||[];},
    reflect(renderer,scene,camera,time){active.reflect?.(renderer,scene,camera,time);},
    update(anchor,live,time){
      if(live){region=closestCityPoint(body,anchor);active=cities.get(region.id);}
      let shadow=false;
      for(const town of cities.values())if(town.update(anchor,live&&town===active,time))shadow=true;
      return shadow;
    },
    occupies(point,margin){return Boolean(cityBounds(body,point,margin))||cityAccessAt(body,point,margin);},
    blocks(point,margin){return cities.get(closestCityPoint(body,point).id).blocks(point,margin);},
    landingPad(point){return cityPadAt(body,point);},
    nearestResident(point,range){return active.nearestResident(point,range);},
  };
}
