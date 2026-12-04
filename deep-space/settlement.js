import * as T from './vendor/three.module.min.js';
import { localSite, surfaceAt, tangentBasis } from './terrain.js?v=13';
import { seeded } from './mesh.js';

import {makeSilkfolkFamily} from './silkfolk.js';

const north=new T.Vector3(0,1,0);
// District coordinates use east and south, measured from the market entrance.
const towers=[
  [-15,-7,13,11,2], [15,-12,13,12,3], [-29,-27,12,13,3],
  [0,-40,18,15,5], [28,-39,13,12,3], [-17,-54,12,11,2],
  [18,-62,14,13,4], [-35,-58,11,10,2],
];
const stalls=[[-8,3], [8,-2], [-9,-21], [9,-26]];
const folk=[
  ['丝缆师·璃迦','织梁匠','看檐角的铜索。风从谷口进来，整座屋顶就像我们的翅膜一样呼吸。',-4,-2,-4,-22,0xc98249],
  ['图吏·珞','潮历抄写员','我们把云带经过星环的刻度写在翅纸上。最上层的观云塔保存着三百季的潮历。',4,-10,-4,-10,0x389b9b],
  ['苔商·岑','苔光染匠','这一束青色是山阴的苔光。阿嬷教我把它封在陶釉下，城里的夜窗才有了颜色。',2,2,4,-23,0xaa7356],
  ['风使·伊塔','信使','穿过市集一直向北，就是五重檐的议厅。飞船从城外降落，我们会把信送到谷口。',-6,-27,15,-27,0x859f49],
  ['织卫·索洇','守檐人','高檐留给急风，低廊留给远行的人。你可以在这里歇脚。',-17,-28,-17,-44,0x796da1],
];

// A swept hip roof with raised corners, a hollowed slope and a thick fascia.
function pavilionRoof(){
  const pos=[],uv=[],indices=[];
  const ring=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let side=0;side<4;side++){
    const [ax,az]=ring[side],[bx,bz]=ring[(side+1)%4],base=pos.length/3;
    for(let j=0;j<=5;j++)for(let i=0;i<=12;i++){
      const v=j/5,t=i/12;
      const x=T.MathUtils.lerp(ax,bx,t), z=T.MathUtils.lerp(az,bz,t);
      const lip=j===0, rise=lip?0:(j-1)/4;
      const edge=Math.pow(Math.abs(t*2-1),4)*.28;
      pos.push(x*(.50-.286*rise),rise*rise*.66+rise*.30+edge*(1-rise)**2-(lip?.11:0),z*(.50-.32*rise));
      uv.push(t*3,rise+v*.07);
      if(i&&j){const k=base+j*13+i;indices.push(k-14,k-1,k,k-14,k,k-13);}
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

function finishMaps(){
  const n=128,rng=seeded(73054),rgb=new Uint8Array(n*n*4),relief=new Uint8Array(rgb.length);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,seam=x%32, joint=x%32<2 || y%64===0,wear=seam===2||seam===31;
    const aged=.42+.21*Math.cos(x*.0982)*Math.sin(y*.0491);
    const grey=Math.round((joint?.54:wear?.96:.84)*230+rng()*14-7);
    rgb.set([grey,grey,grey,255],i);
    const bump=joint?44:wear?211:153+rng()*9;
    relief.set([bump,Math.round((wear?.24:joint?.87:aged)*255),255,255],i);
  }
  const make=(pixels,srgb)=>{
    const t=new T.DataTexture(pixels,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;
    if(srgb)t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;return t;
  };
  return [make(rgb,true),make(relief,false)];
}

function district(root,height,mobile,reduced){
  const maps=finishMaps(), materials=[], batches=new Map(), shape={
    block:new T.BoxGeometry(1,1,1), mast:new T.CylinderGeometry(1,1,1,10),
    roof:pavilionRoof(), bead:new T.SphereGeometry(1,14,10),
    sail:new T.OctahedronGeometry(1,0), fin:new T.ConeGeometry(1,1,12),
  };
  function mat(color,roughness,metalness,extra={}){
    const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra});
    materials.push(m);return m;
  }
  const grain={map:maps[0],roughnessMap:maps[1],bumpMap:maps[1],bumpScale:.032};
  const jade=mat(0x437b77,.91,.59,{...grain,side:T.DoubleSide});
  const midnight=mat(0x385572,.82,.57,{...grain,side:T.DoubleSide});
  const brass=mat(0xc68c4d,.37,.65), wood=mat(0x865137,.77,.10,grain);
  const sill=mat(0x334448,.72,.55,grain),stone=mat(0x73786f,.95,.08,grain);
  const pane=mat(0x28454d,.31,.64), lamp=mat(0xffd690,.41,.18,{emissive:0xff9b40,emissiveIntensity:1.28});
  const enamel=mat(0x70cbbb,.31,.43,{emissive:0x266354,emissiveIntensity:.35});
  const cloth=mat(0xcc7346,.90,.03,{side:T.DoubleSide});
  // Interior silhouettes sit behind the glazing. The mullions and sun hoods remain actual geometry.
  const windowMap=document.createElement('canvas');windowMap.width=256;windowMap.height=64;
  const ctx=windowMap.getContext('2d'),lamps=seeded(8124);
  const dusk=ctx.createLinearGradient(0,0,0,64);
  dusk.addColorStop(0,'#16292c');dusk.addColorStop(.39,'#997050');dusk.addColorStop(.5,'#c1a47b');dusk.addColorStop(1,'#324449');
  ctx.fillStyle=dusk;ctx.fillRect(0,0,256,64);
  for(let i=0;i<16;i++){
    const x=i*16, lit=lamps()>.65;
    ctx.fillStyle=lit?'#bc946c':'#355057';ctx.fillRect(x+1,10,14,17+lamps()*16);
    ctx.fillStyle='#27363b';ctx.fillRect(x+lamps()*10,33+lamps()*7,3+lamps()*5,19);
    ctx.fillStyle='#152529';ctx.fillRect(x,0,1,64);
    if(lit){ctx.fillStyle='#ffeaca';ctx.fillRect(x+3,6,9,2);}
  }
  const glazing=new T.CanvasTexture(windowMap);glazing.colorSpace=T.SRGBColorSpace;maps.push(glazing);
  pane.map=glazing;pane.color.setHex(0xbac5bb);pane.emissive.setHex(0xb18b65);pane.emissiveMap=glazing;pane.emissiveIntensity=.36;
  const stamp=new T.Object3D(),v=new T.Vector3();
  function part(kind,material,x,y,z,w,h,d,rotation=0){
    const key=kind+material.uuid;
    if(!batches.has(key))batches.set(key,{g:shape[kind],material,transforms:[]});
    stamp.position.set(x,y,z);stamp.rotation.set(0,rotation,0);stamp.scale.set(w,h,d);stamp.updateMatrix();
    batches.get(key).transforms.push(stamp.matrix.clone());
  }
  function beam(material,a,b,r){
    v.fromArray(b).sub(new T.Vector3(...a));
    part('mast',material,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,v.length(),r);
    stamp.quaternion.setFromUnitVectors(north,v.normalize());stamp.updateMatrix();
    batches.get('mast'+material.uuid).transforms.at(-1).copy(stamp.matrix);
  }
  const box=(m,x,y,z,w,h,d)=>part('block',m,x,y,z,w,h,d);
  const roof=(m,x,y,z,w,h,d)=>part('roof',m,x,y,z,w,h,d);
  function lantern(x,y,z,s=1){
    part('mast',brass,x,y+.46*s,z,.037*s,.42*s,.037*s);
    part('mast',lamp,x,y,z,.24*s,.55*s,.24*s);
    for(const dy of [-.29,.29])part('mast',sill,x,y+dy*s,z,.28*s,.065*s,.28*s);
  }
  const collisions=[];
  function pillar(x,y,z,r,h){
    part('mast',wood,x,y+h*.5,z,r,h,r);
    part('mast',brass,x,y+h-.18,z,r*1.34,.17,r*1.34);
    part('mast',stone,x,y+.25,z,r*1.65,.5,r*1.65);
  }
  for(const [i,[x,z,w,d,storeys]] of towers.entries()){
    const base=height(x,z),metal=i%3===1?midnight:jade;
    const floor=3.6;
    // Foundations run downslope; the ground-level galleries stand on piers.
    for(let level=0;level<storeys;level++){
      const width=w*(1-level*.105),depth=d*(1-level*.10),y=base+level*floor;
      const wx=width*.36,dz=depth*.35;
      if(!level){
        const footing=Math.min(...[-1,1].flatMap(a=>[-1,1].map(b=>height(x+a*wx,z+b*dz))))-1.2;
        box(stone,x,(footing+y+1)*.5,z,width*.71,y+1-footing,depth*.68);
        collisions.push([x,z,wx+.08,dz+.08]);
      }
      box(wood,x,y+1.55,z,width*.70,3.05,depth*.68);
      box(sill,x,y+.26,z,width*.84,.34,depth*.87);
      for(const face of [-1,1]){
        const zz=z+face*(dz+.02);
        box(pane,x,y+1.74,zz,width*.68,1.9,.13);
        box(brass,x,y+.87,zz,width*.72,.095,.21);
        const bays=level>=3?3:5;
        for(let j=0;j<bays;j++){
          const px=x+(j/(bays-1)-.5)*width*.64;
          box(wood,px,y+1.62,zz+face*.085,.16,2.52,.19);
          if(j+1<bays){
            const cx=px+width*.32/(bays-1);
            box(lamp,cx,y+2.57,zz+face*.10,width*.35/(bays-1),.065,.10);
          }
        }
        const railZ=z+face*depth*.46;
        box(sill,x,y+.34,railZ,width*.89,.17,.52);
        box(brass,x,y+1.01,railZ,width*.87,.055,.06);
        for(let k=-4;k<=4;k++)box(sill,x+k*width*.10,y+.68,railZ,.05,.68,.055);
        box(pane,x+face*width*.354,y+1.70,z,.12,1.68,depth*.6);
        for(let j=-1;j<=1;j++)box(wood,x+face*width*.366,y+1.64,z+j*depth*.24,.13,2.49,.18);
        for(const end of [-1,1]){
          const px=x+end*width*.42,pz=z+face*depth*.43;
          const low=level?y:Math.min(y,height(px,pz))-.2;
          pillar(px,low,pz,.18,y+3.1-low);
          if(!level)collisions.push([px,pz,.28,.28]);
          beam(brass,[px,y+2.40,pz],[px+end*.73,y+3.1,pz],.07);
        }
      }
      roof(metal,x,y+2.91,z,width*1.29,1.63,depth*1.36);
      // Raised copper ribs follow the slopes on both eaves, catching the side light.
      for(const side of [-1,1])for(let j=-3;j<=3;j++){
        const t=j/3, edge=Math.abs(t)**4*.28;
        const a=[x+t*width*.62,y+2.93+edge*1.63,z+side*depth*.673];
        const b=[x+t*width*.435,y+3.45+edge*.42,z+side*depth*.465];
        const c=[x+t*width*.27,y+4.48,z+side*depth*.25];
        beam(brass,a,b,.036);beam(brass,b,c,.032);
      }
      box(brass,x,y+4.51,z,width*.54,.14,depth*.50);
      if(level===storeys-1){
        box(metal,x,y+4.58,z,width*.55,.18,depth*.51);
        part('mast',brass,x,y+5.42,z,.12,1.63,.12);
        part('sail',enamel,x,y+6.27,z,.28,.59,.28);
      }
      if(level===0||level===storeys-1)lantern(x+width*.40,y+2.25,z+depth*.49);
    }
  }
  for(const [i,[x,z]] of stalls.entries()){
    const y=height(x,z);
    box(wood,x,y+.54,z,3.19,1.34,1.38);box(sill,x,y+1.23,z,3.5,.16,1.62);
    collisions.push([x,z,1.76,.81]);
    for(const a of [-1,1])pillar(x+a*1.58,y-.30,z-.59,.10,3.05);
    roof(i%2?cloth:jade,x,y+2.56,z,4.5,.71,2.68);
    for(let n=0;n<5;n++)part(n%2?'sail':'bead',n%2?enamel:brass,x+(n-2)*.47,y+1.49,z,.17,.25,.17);
    lantern(x+1.38,y+2.01,z+.61,.66);
  }
  // A suspended signal canopy connects the towers above the pedestrian court.
  for(const [x,z,width] of [[0,-17,24],[-17,-35,20],[17,-49,20]]){
    const y=height(x,z)+6.85;
    box(wood,x,y,z,width,.53,1.92);
    for(const side of [-1,1]){
      box(brass,x,y+.98,z+side*.90,width,.09,.10);
      for(let j=0;j<=10;j++)box(sill,x+(j/10-.5)*width,y+.51,z+side*.90,.09,.97,.10);
    }
    for(const offset of [-.30,0,.30])lantern(x+width*offset,y-.59,z,.81);
  }
  // Stones individually follow the planetary terrain, preserving the walkable surface.
  for(let iz=0;iz<41;iz++)for(let ix=-2;ix<=2;ix++){
    const x=ix*1.18+(iz%2)*.47,z=10-iz*1.14;
    const h=height(x,z);box(stone,x,h-.18,z,1.16,.44,1.12);
    if(ix===0&&iz%4===0)box(brass,x,h+.075,z,.55,.036,.080);
  }
  for(const b of batches.values()){
    const item=new T.InstancedMesh(b.g,b.material,b.transforms.length);
    b.transforms.forEach((m,i)=>item.setMatrixAt(i,m));item.castShadow=true;item.receiveShadow=true;item.computeBoundingSphere();root.add(item);
  }

  const family=makeSilkfolkFamily();
  const actors=folk.slice(0,mobile?3:folk.length).map(([name,role,line,x,z,ex,ez,color],i)=>{
    const rig=family.create(i,color);root.add(rig.root);
    return {id:'veil-merchant-'+i,name,role,line,pos:new T.Vector3(),person:rig.root,rig,x,z,ex,ez,t:i*1.28,dir:0};
  });
  let nextTick=-1,lastTime=-1;
  function update(time,viewer){
    if(time>=lastTime&&time<nextTick)return;
    const dt=Math.min(.12,Math.max(0,time-lastTime));lastTime=time;nextTick=time+1/(mobile?16:24);
    for(const a of actors){
      const stopped=a.pos.distanceToSquared(viewer)<4.6**2;
      if(!stopped)a.t+=dt*.13;
      const factor=.5-.49*Math.cos(a.t),dx=a.ex-a.x,dz=a.ez-a.z;
      const x=a.x+factor*dx,z=a.z+factor*dz,y=height(x,z);
      a.person.position.set(x,y,z);root.localToWorld(a.pos.copy(a.person.position));
      const sign=Math.sin(a.t)>=0?1:-1;
      const angle=stopped?Math.atan2(a.pos.x-viewer.x,a.pos.z-viewer.z):Math.atan2(-sign*dx,-sign*dz);
      a.dir+=Math.atan2(Math.sin(angle-a.dir),Math.cos(angle-a.dir))*(1-Math.exp(-dt*5));
      a.person.rotation.y=a.dir;
      const c=Math.cos(a.dir),s=Math.sin(a.dir);
      const footLevel=(fx,fz)=>height(x+c*fx+s*fz,z-s*fx+c*fz)-y;
      const speed=stopped?0:Math.hypot(dx,dz)*.49*.13*Math.abs(Math.sin(a.t));
      a.rig.update(time,dt,speed,stopped,reduced,footLevel);

    }
  }
  return {collisions,actors,update,dispose(){
    root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    family.dispose();Object.values(shape).forEach(g=>g.dispose());materials.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());
  }};
}

export function createSettlement(scene,body,{mobile=false,reduced=false}={}){
  const direction=localSite(body,north,0,95),position=surfaceAt(body,direction);
  const {right,forward}=tangentBasis(direction), south=forward.negate();
  const root=new T.Group();root.name='岚栖城';root.position.copy(position);
  root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,direction,south));root.updateMatrixWorld(true);
  const delta=new T.Vector3(),local=new T.Vector3(),sample=new T.Vector3();
  function coordinates(point){delta.subVectors(point,position);return local.set(delta.dot(right),delta.dot(direction),delta.dot(south));}
  function height(x,z){
    sample.copy(position).addScaledVector(right,x).addScaledVector(south,z).sub(body.position).normalize();
    return surfaceAt(body,sample).sub(position).dot(direction);
  }
  let town;
  const clear=()=>{if(town){root.removeFromParent();town.dispose();root.clear();town=null;}};
  return {
    position,
    update(anchor,active,time){
      const distance=anchor.distanceToSquared(position);
      if(!active||distance>1500**2){clear();return;}
      if(distance>1120**2&&!town)return;
      if(!town){town=district(root,height,mobile,reduced);scene.add(root);root.updateMatrixWorld(true);}
      if(distance<170**2)town.update(time,anchor);
      for(const a of town.actors)a.person.visible=distance<170**2;
    },
    occupies(point,margin=0){
      const p=coordinates(point);
      if(Math.abs(p.y)>65)return false;
      const district=p.x>-45-margin&&p.x<40+margin&&p.z>-74-margin&&p.z<12+margin;
      const approach=Math.abs(p.x)<5+margin&&p.z>9-margin&&p.z<36+margin;
      return district||approach;
    },
    blocks(point,margin=.35){
      if(!town)return false;
      const p=coordinates(point);
      return town.collisions.some(([x,z,w,d])=>Math.abs(p.x-x)<w+margin&&Math.abs(p.z-z)<d+margin);
    },
    nearestResident(point,range=4.5){
      let nearest=null,limit=range*range;
      for(const a of town?.actors||[]){const d=a.pos.distanceToSquared(point);if(a.person.visible&&d<limit){nearest=a;limit=d;}}
      return nearest;
    },
    dispose:clear,
  };
}
