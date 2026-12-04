import * as T from './vendor/three.module.min.js';
import { block, mesh, bevel, tube, canvasTexture, seeded } from './mesh.js';
import { localSite, surfaceAt } from './terrain.js?v=13';
import { materials } from './catalog.js?v=4';

export function paintSet() {
  const rnd=seeded(783);
  const scuffs=canvasTexture(384,384,ctx=>{
    ctx.fillStyle='#c2beb0';ctx.fillRect(0,0,384,384);
    for(let i=0;i<7800;i++){
      const x=rnd()*384,y=rnd()*384,s=rnd()**4*25+.55;
      ctx.fillStyle=rnd()>.6?'#fffaf246':'#3b2d2036';
      ctx.fillRect(x,y,s,.5+rnd()*1.7);
    }
    for(let i=0;i<7;i++){
      ctx.fillStyle='#51392238';ctx.fillRect(0,i*62,384,1+rnd()*2);
    }
  });
  scuffs.wrapS=scuffs.wrapT=T.RepeatWrapping;
  scuffs.anisotropy=6;
  const surface=(color,metalness,roughness)=>new T.MeshStandardMaterial({
    color, metalness, roughness, map:scuffs, roughnessMap:scuffs, bumpMap:scuffs,bumpScale:.035,
  });
  return {
    armor:surface(0xd8cfb4,.22,.97),
    alloy:surface(0x848d8a,.55,.84),
    dark:surface(0x354047,.43,.92),
    rubber:surface(0x202729,.06,1),
    stripe:surface(0xd8793c,.28,.9),
    gold:surface(0xb99353,.57,.86),
    cell:new T.MeshPhysicalMaterial({color:0x233c61,metalness:.60,roughness:.47,clearcoat:.4}),
    glass:new T.MeshPhysicalMaterial({color:0x42818b,metalness:.46,roughness:.3,clearcoat:.95,emissive:0x10303a,emissiveIntensity:.36}),
    lit:new T.MeshBasicMaterial({color:0xc7ebb0}),
    orange:new T.MeshBasicMaterial({color:0xf3b96f}),
    rock:surface(0xa58976,.08,1),
  };
}
function aerospaceFinish(){
  const size=512,random=seeded(922),height=new Uint8Array(size*size);
  const worn=canvasTexture(size,size,ctx=>{
    ctx.fillStyle='#bdbcba';ctx.fillRect(0,0,size,size);
    for(let i=0;i<94;i++){
      const x=random()*size,y=random()*size,r=9+random()*30;
      const cast=ctx.createRadialGradient(x,y,0,x,y,r);
      cast.addColorStop(0,'#473c291c');cast.addColorStop(1,'#473c2900');
      ctx.fillStyle=cast;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    for(let i=0;i<2600;i++){
      const x=random()*size,y=random()*size,w=.35+random()**2*14;
      ctx.fillStyle=random()>.74?'#f7f0dd63':'#5b5d4e22';
      ctx.fillRect(x,y,w,.32+random()*.65);
    }
    const values=ctx.getImageData(0,0,size,size).data;
    for(let i=0;i<height.length;i++)height[i]=values[i*4];
  });
  const relief=canvasTexture(size,size,ctx=>{
    const map=ctx.createImageData(size,size);
    for(let i=0;i<height.length;i++){
      const x=i%size;
      const tooth=Math.sin(x*.32)*3+random()*9;
      map.data.set([125+(height[i]-190)*.82+tooth,161+(height[i]-190)*1.22,128,255],i*4);
    }
    ctx.putImageData(map,0,0);
  });
  relief.colorSpace=T.NoColorSpace;
  for(const map of [worn,relief]){
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=6;
  }
  return {worn,relief};
}
function round(root,m,x,y,z,w,h,d,r) {return mesh(root,bevel(w,h,d,r),m,x,y,z);}
function cylinder(root,m,x,y,z,top,bottom,depth,sides=20) {
  return mesh(root,new T.CylinderGeometry(top,bottom,depth,sides),m,x,y,z);
}
function label(root,font,color,text,x,y,z,w,h) {
  const tex=canvasTexture(256,96,ctx=>{
    ctx.fillStyle='#111a1d';ctx.fillRect(0,0,256,96);
    ctx.strokeStyle=color;ctx.strokeRect(5,5,246,86);
    ctx.fillStyle=color;ctx.font=`bold ${font}px monospace`;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,50);
  });
  return mesh(root,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z);
}
function shadows(root) {
  root.traverse(n=>{if(n.isMesh&&!n.material.isMeshBasicMaterial)n.castShadow=n.receiveShadow=true;});
  return root;
}
// Longitudinal cross-sections keep the hull continuous between distinct armor panels.
const contour=[
  [-.71,.05],[-1,.29],[-.96,.63],[-.68,.89],[0,1],[.68,.89],[.96,.63],[1,.29],[.71,.05],
];
function loft(root,sections,panels,x=0){
  const positions=[],uvs=[],indices=[],groups=[];
  for(let side=0;side<contour.length;side++){
    const points=[contour[side],contour[(side+1)%contour.length]];
    const start=indices.length;
    for(const [i,[z,width,low,high]] of sections.entries()){
      const base=positions.length/3;
      for(const [u,v] of points){
        positions.push(u*width,low+(high-low)*v,z);
        uvs.push((u+1)*.75+side*.38,z*.48);
      }
      if(i>0)indices.push(base-2,base,base-1,base,base+1,base-1);
    }
    groups.push({start,count:indices.length-start,side});
  }
  for(const end of [0,sections.length-1]){
    const [z,width,low,high]=sections[end], origin=positions.length/3;
    const start=indices.length;
    positions.push(0,(high+low)*.5,z);uvs.push(.5,.5);
    for(const [u,v] of contour){positions.push(u*width,low+(high-low)*v,z);uvs.push((u+1)*.5,v);}
    for(let i=0;i<contour.length;i++){
      const a=origin+1+i,b=origin+1+(i+1)%contour.length;
      indices.push(origin,end===0?a:b,end===0?b:a);
    }
    groups.push({start,count:indices.length-start,side:0});
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const palette=[];
  for(const {start,count,side} of groups){
    const material=panels[side];
    if(!palette.includes(material))palette.push(material);
    geo.addGroup(start,count,palette.indexOf(material));
  }
  return mesh(root,geo,palette,x,0,0);
}

function canopy(root,m){
  const profiles=[
    [-3.07,.24,1.94,.083],[-2.84,.63,2.015,.22],[-2.44,.87,2.11,.39],
    [-1.90,1.01,2.13,.54],[-1.27,1.04,2.15,.595],[-.63,.98,2.16,.54],
    [-.16,.86,2.19,.45],[.17,.64,2.21,.35],[.50,.46,2.21,.28],
  ];
  const segments=28, positions=[],uv=[],index=[];
  const point=([z,width,base,rise],angle)=>[width*Math.cos(angle),base+rise*Math.sin(angle),z];
  for(const [row,profile] of profiles.entries())for(let i=0;i<=segments;i++){
    const angle=Math.PI*i/segments;
    positions.push(...point(profile,angle));uv.push(i/segments,row/(profiles.length-1));
    if(row>0&&i<segments){
      const k=row*(segments+1)+i,j=k-(segments+1);
      index.push(j,j+1,k,k,j+1,k+1);
    }
  }
  const ge=new T.BufferGeometry();
  ge.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  ge.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  ge.setIndex(index);ge.computeVertexNormals();
  const glass=new T.MeshPhysicalMaterial({color:0x20343e,roughness:.17,metalness:.47,
    clearcoat:1,clearcoatRoughness:.10,iridescence:.24,iridescenceThicknessRange:[210,370],
    emissive:0x081b27,emissiveIntensity:.25,side:T.DoubleSide});
  mesh(root,ge,glass);
  for(const side of [-1,1]){
    const angle=side<0?Math.PI:0;
    tube(root,m.dark,profiles.map(profile=>point(profile,angle)),.061,true);
    tube(root,m.alloy,profiles.map(profile=>point(profile,angle*.94+.10)),.019,true);
  }
  for(const i of [0,4,8]){
    const rail=Array.from({length:19},(_,j)=>point(profiles[i],j*Math.PI/18));
    tube(root,i===4?m.dark:m.alloy,rail,i===4?.034:.051,true);
  }
}

function inspectionHatches(root,m){
  const fastener=new T.CylinderGeometry(.037,.037,.014,9).rotateZ(Math.PI*.5);
  const print=canvasTexture(512,128,ctx=>{
    ctx.fillStyle='#dcdad0';ctx.font='700 55px monospace';
    ctx.fillText('M-04',21,70);ctx.font='22px monospace';ctx.fillText('CRYOGENIC / SERVICE',25,105);
    ctx.strokeStyle='#ebc274';ctx.lineWidth=5;
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.moveTo(345+i*31,23);ctx.lineTo(321+i*31,68);ctx.stroke();
    }
  });
  const ink=new T.MeshStandardMaterial({map:print,alphaTest:.43,roughness:.73,side:T.DoubleSide});
  for(const side of [-1,1]){
    const frame=new T.Group();
    frame.position.set(side*1.79,1.49,-.94);
    frame.rotation.z=side*.085;frame.rotation.y=side*.013;root.add(frame);
    round(frame,m.graphite,0,0,0,.098,.378,1.26,.044);
    round(frame,m.ceramic,side*.058,.032,0,.055,.255,1.11,.022);
    for(const z of [-.50,.50])for(const y of [-.096,.125])mesh(frame,fastener,m.alloy,side*.09,y,z);
    const decal=mesh(frame,new T.PlaneGeometry(.86,.214),ink,side*.091,.04,.09);
    decal.rotation.y=side*Math.PI*.5;

    const ejector=new T.Group();
    ejector.position.set(side*1.38,1.844,-2.51);
    ejector.rotation.set(-.31,side*-.40,side*-.16);root.add(ejector);
    round(ejector,m.graphite,0,0,0,.31,.061,.55,.025);
    round(ejector,m.alloy,0,.036,0,.21,.030,.39,.011);
    for(const z of [-.117,0,.117])round(ejector,m.graphite,0,.053,z,.134,.018,.035,.008);
  }
}

function sweptWing(root,m,side){
  const points=[[1.18,-1.95],[1.71,-1.83],[3.29,.24],[3.74,1.11],[3.69,1.72],[2.82,2.12],[1.22,1.85]];
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(side*x,z)));
  const geo=new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelSize:.075,bevelThickness:.06,bevelSegments:3});
  mesh(root,geo.rotateX(Math.PI/2),m.wing,0,1.42,0);
  tube(root,m.dark,points.slice(0,6).map(([x,z])=>[side*x,1.409,z]),.084,true);
  tube(root,m.alloy,[[side*2.31,1.44,1.76],[side*3.04,1.44,1.91],[side*3.61,1.44,1.59]],.033,true);
  for(let i=0;i<4;i++){
    const band=round(root,m.livery,side*(2.71+i*.21),1.456,.61+i*.12,.105,.018,.49,.007);
    band.rotation.y=side*.49;
  }
  round(root,side<0?m.orange:m.lit,side*3.695,1.432,1.41,.145,.055,.22,.025);
}
function exhaust(root,m,x){
  const metal=new T.LatheGeometry([
    [.47,-.36],[.53,-.30],[.59,-.08],[.59,.21],[.53,.33],
    [.47,.35],[.42,.31],[.35,.18],[.28,-.06],[.28,-.24],
  ].map(([r,y])=>new T.Vector2(r,y)),36);
  mesh(root,metal,m.alloy,x,1.46,3.65).rotation.x=Math.PI/2;
  cylinder(root,m.rubber,x,1.46,3.39,.295,.295,.035,28).rotation.x=Math.PI/2;
  for(const [radius,z] of [[.496,3.92],[.437,3.98],[.33,3.65]]){
    mesh(root,new T.TorusGeometry(radius,.022,6,32),radius>.4?m.dark:m.gold,x,1.46,z);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const strake=round(root,m.dark,x+Math.cos(a)*.546,1.46+Math.sin(a)*.546,3.59,.092,.063,.41,.021);
    strake.rotation.z=a;
  }
}
export function makeShip(m) {
  const root=new T.Group();
  const landingGear=[];
  m={...m};
  const {worn,relief}=aerospaceFinish();
  const composite=(color,metalness,roughness)=>new T.MeshPhysicalMaterial({
    color,metalness,roughness,map:worn,roughnessMap:relief,bumpMap:relief,bumpScale:.004,
    clearcoat:.28,clearcoatRoughness:.33,envMapIntensity:.82,
  });
  m.ceramic=composite(0xbcc1b9,.39,.63);
  m.wing=composite(0x556168,.62,.58);
  m.livery=composite(0x923e2d,.34,.66);
  m.graphite=composite(0x28373b,.51,.71);
  const main=[
    [-3.91,.24,1.26,1.43],[-3.69,.68,1.12,1.60],[-3.25,1.23,.96,1.82],[-2.65,1.60,.88,2.05],
    [-1.8,1.81,.79,2.13],[-.74,1.85,.71,2.22],[.56,1.88,.73,2.35],
    [1.48,1.78,.79,2.46],[2.37,1.65,.91,2.37],[3.24,1.24,1.05,1.99],[3.51,.98,1.21,1.76],
  ];
  loft(root,main,[m.graphite,m.livery,m.ceramic,m.ceramic,m.ceramic,m.ceramic,m.livery,m.graphite,m.dark]);
  canopy(root,m);
  inspectionHatches(root,m);
  round(root,m.graphite,0,1.41,-3.83,.51,.09,.19,.035);
  for(const side of [-1,1]){
    sweptWing(root,m,side);
    const x=side*2.15;
    const housing=[
      [-2.23,.21,1.28,1.59],[-1.79,.44,1.13,1.83],[-1.17,.61,1.10,2.10],
      [-.47,.69,1.04,2.24],[.61,.72,1.04,2.21],[1.66,.69,1.02,2.12],
      [2.38,.66,1.02,2.04],[3.18,.55,1.01,1.91],[3.39,.45,1.01,1.89],
    ];
    loft(root,housing,[m.graphite,m.graphite,m.livery,m.livery,m.livery,m.livery,m.graphite,m.graphite,m.dark],x);
    tube(root,m.graphite,[[side*.56,1.59,-3.63],[side*1.08,1.83,-3.02],[side*1.51,2.01,-1.97],
      [side*1.55,2.075,-.36],[side*1.51,2.26,1.52],[side*1.22,1.99,2.82]],.043,true);
    tube(root,m.lit,[[side*.63,1.62,-3.50],[side*.92,1.739,-3.15],[side*1.17,1.866,-2.75]],.018,true);
    const heatSink=round(root,m.graphite,x,2.233,.35,.81,.096,1.30,.047);
    heatSink.rotation.x=-.027;
    for(let i=0;i<11;i++){
      const vane=round(root,i%4?m.alloy:m.dark,x,2.289,-.20+i*.103,.72,.035,.032,.013);
      vane.rotation.y=side*.12;
    }
    round(root,m.dark,x+side*.608,1.58,1.71,.137,.44,.83,.058);
    for(let i=0;i<6;i++)round(root,m.gold,x+side*.674,1.609,1.39+i*.12,.035,.275,.026,.010);
    tube(root,m.alloy,[[x,1.93,2.15],[x+side*.43,1.78,2.55],[x+side*.42,1.24,3.19]],.079,true);
    tube(root,m.gold,[[x+side*.48,1.91,2.30],[x+side*.59,1.74,2.73],[x+side*.33,1.72,3.15]],.039,true);
    exhaust(root,m,x);
    for(const z of [-1.70,2.63]){
      const foot=side*2.65,leg=new T.Group();
      const hinge=new T.Vector3(side*1.86,1.14,z);
      root.add(leg);
      tube(leg,m.graphite,[[side*1.88,1.16,z],[side*2.23,.65,z],[foot,.13,z]],.125);
      tube(leg,m.alloy,[[side*1.72,1.02,z+.24],[foot,.26,z]],.065);
      cylinder(leg,m.graphite,foot,.084,z,.29,.43,.165,16);
      cylinder(leg,m.alloy,foot,.174,z,.19,.25,.047,16);
      round(leg,m.lit,side*2.30,.47,z+.095,.09,.1,.049,.022);
      for(const part of leg.children)part.position.sub(hinge);
      leg.position.copy(hinge);
      landingGear.push({side,leg});
    }
    const rudder=round(root,m.ceramic,side*1.59,2.48,2.01,.19,.83,1.61,.087);
    rudder.rotation.set(-.16,side*.13,side*-.50);
    const tip=round(root,m.livery,side*1.75,2.82,2.17,.13,.24,1.23,.058);
    tip.rotation.copy(rudder.rotation);
    for(let y=0;y<3;y++)round(root,m.dark,side*1.177,2.38+y*.035,1.46+y*.24,.36,.043,.070,.020);
  }
  const transfer=round(root,m.graphite,0,1.59,3.47,1.43,.96,.25,.090);
  transfer.rotation.x=.15;
  round(root,m.dark,0,1.56,3.61,.98,.73,.12,.059);
  round(root,m.lit,0,1.99,3.582,.43,.046,.039,.016);
  for(const side of [-1,1]){
    tube(root,m.gold,[[side*.68,.36,3.74],[side*.53,1.18,3.70],[side*.59,1.86,3.64]],.036,true);
    round(root,m.livery,side*.72,1.31,3.60,.078,.43,.078,.025);
  }
  for(let i=0;i<6;i++)round(root,m.alloy,0,.23+i*.157,3.87-i*.046,.89,.052,.23,.021);
  label(root,37,'#e3d4ad','WM–04',0,2.17,3.12,.69,.269);
  const title=label(root,24,'#e3e9d9','MERIDIAN / 04',0,2.29,.77,1.14,.38);
  title.rotation.set(-Math.PI/2+.11,0,0);
  return {root:shadows(root),poseGear(extension,load=0){
    for(const {side,leg} of landingGear){
      leg.rotation.z=side*(1-extension)*1.62;
      leg.scale.y=1-.15*load;
    }
  }};
}
function solar(root,m) {
  cylinder(root,m.dark,0,.28,0,.42,.69,.56);
  tube(root,m.alloy,[[0,.35,0],[0,1.5,0]],.17);
  const rack=new T.Group(); rack.position.y=1.7;rack.rotation.x=.33;root.add(rack);
  block(rack,m.alloy,0,0,0,5.55,.12,3);
  for(let x=0;x<10;x++)for(let z=0;z<5;z++){
    const a=(x-4.5)*.55,b=(z-2)*.59;
    block(rack,m.cell,a,.075,b,.51,.06,.55);
    block(rack,m.alloy,a,.112,b-.14,.48,.012,.014);
  }
}
export function makeStructure(id,m) {
  const root=new T.Group();
  if(id==='solar') solar(root,m);
  else if(id==='core'){
    cylinder(root,m.dark,0,.18,0,1.29,1.52,.34,8);
    cylinder(root,m.armor,0,.61,0,.77,1.05,.62,8);
    cylinder(root,m.stripe,0,1.02,0,.48,.76,.25,8);
    tube(root,m.alloy,[[0,1,0],[0,3.65,0]],.085);
    cylinder(root,m.lit,0,2.54,0,.14,.14,.33,10);
    for(const side of [-1,1])tube(root,m.alloy,[[side*.1,2.28,0],[side*.83,2.1,0],[side*1.38,2.3,0]],.042);
  } else if(id==='pad'){
    cylinder(root,m.dark,0,.165,0,5,5.34,.32,12);
    cylinder(root,m.alloy,0,.346,0,4.93,4.93,.056,12);
    const ring=mesh(root,new T.TorusGeometry(3.61,.045,7,48),m.orange,0,.382,0);ring.rotation.x=Math.PI/2;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      cylinder(root,m.lit,Math.sin(a)*4.66,.383,Math.cos(a)*4.66,.096,.096,.07,10);
    }
    for(const x of [-.64,.64])block(root,m.orange,x,.388,0,.13,.026,1.63);
    block(root,m.orange,0,.389,0,1.24,.026,.13);
  } else {
    const hab=id==='hab', length=hab?6.4:3.9;
    round(root,m.dark,0,.38,0,4.9,.53,length,.2);
    round(root,m.armor,0,1.82,0,4.65,2.61,length-.15,.59);
    round(root,m.stripe,0,2.81,0,4.59,.44,length-.28,.15);
    for(const side of [-1,1]){
      for(const z of [-length*.34,0,length*.34]){
        round(root,m.alloy,side*2.21,1.53,z,.25,2.32,.15,.069);
      }
      round(root,m.glass,side*2.31,1.91,0,.089,.51,1.48,.039);
      tube(root,m.dark,[[side*2.11,.48,-length*.4],[side*2.48,.62,-length*.28],[side*2.45,.74,length*.32]],.047);
    }
    round(root,m.dark,0,1.42,length/2,1.54,1.98,.19,.089);
    round(root,m.alloy,0,1.43,length/2+.12,1.29,1.79,.1,.049);
    round(root,m.lit,0,2.412,length/2+.19,.64,.052,.039,.014);
    label(root,32,'#e2e9c3',hab?'HAB':'FAB LAB',0,2.71,length/2-.032,1.02,.36);
    for(let i=0;i<5;i++)round(root,m.alloy,0,.15+i*.104,length/2+.86-i*.156,1.55,.093,.24,.03);
    round(root,m.alloy,1.1,3.22,-.45,1.02,.28,1.1,.10);
    for(let i=0;i<5;i++)block(root,m.dark,1.1,3.365,-.77+i*.16,.78,.035,.035);
  }
  return shadows(root);
}
export function makeRuin(m, world) {
  const root=new T.Group();
  const material=m.alloy.clone();material.color.set(world.accent).multiplyScalar(.66);
  cylinder(root,m.dark,0,.22,0,2.55,2.88,.42,8);
  cylinder(root,material,0,.58,0,1.93,2.23,.43,8);
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*2/5;
    const monolith=round(root,material,Math.sin(angle)*1.42,2.2,Math.cos(angle)*1.42,.47,3.05,.54,.12);
    monolith.rotation.y=angle;monolith.rotation.z=.14*Math.cos(angle);
  }
  const light=mesh(root,new T.IcosahedronGeometry(.52,0),m.lit,0,2.4,0);
  light.rotation.set(.4,.2,-.3);
  return shadows(root);
}
const oreMats={};
export function makeDeposit(m,type,size) {
  const root=new T.Group();
  const random=seeded(type==='silica'?168:type==='iron'?763:880);
  const stone=new T.IcosahedronGeometry(1,2), co=stone.attributes.position;
  for(let i=0;i<co.count;i++){
    const x=co.getX(i),y=co.getY(i),z=co.getZ(i);
    const wear=.89+.16*Math.sin(x*11.1+z*7.2)*Math.cos(y*8.9+z*1.6)+.085*Math.sin(y*21.2+z*15);
    co.setXYZ(i,x*wear,y*wear,z*wear);
  }
  stone.computeVertexNormals();
  const base=mesh(root,stone,m.alloy,0,.16,0);
  base.scale.set(1.06,.43,.87);base.rotation.y=.31;
  oreMats[type]??=new T.MeshPhysicalMaterial({
    color:materials[type].color,metalness:type==='iron'?.58:.16,roughness:.55,
    clearcoat:type==='crystal'?.6:.13,emissive:materials[type].color,emissiveIntensity:.11,
  });
  for(let i=0;i<10;i++){
    const a=i*2.39996,r=.24+random()*.37;
    const height=.25+random()**1.9*.76, width=.066+height*.18;
    const points=[[width,-height*.44],[width*.73,height*.20],[width*.58,height*.34],[.006,height*.56]]
      .map(([x,y])=>new T.Vector2(x,y));
    const shard=mesh(root,new T.LatheGeometry(points,6),oreMats[type],
      Math.sin(a)*r,.31+height*.12,Math.cos(a)*r*.86);
    shard.rotation.set(.40*Math.sin(a),a,.44*Math.cos(a));
  }
  root.scale.setScalar(size);
  return shadows(root);
}
export function alignSurface(root,world,up,offset=0) {
  root.position.copy(surfaceAt(world,up,offset));
  root.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up);
  return root;
}
export function boulders(scene,m,world,axis,excluded) {
  const random=seeded(world.seed*517);
  const geo=new T.IcosahedronGeometry(1,2);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const wave=.90+.15*Math.sin(6*x+7*z)*Math.cos(3*z+8*y)+.09*Math.sin(y*19+x*12);
    p.setXYZ(i,x*wave,y*wave,z*wave);
  }
  geo.computeVertexNormals();
  const veil=world.id==='veil';
  const surface=veil?m.rock.clone():m.rock;
  if(veil){surface.color.set(0xa4b2a6);surface.bumpScale=.06;}
  const rock=new T.InstancedMesh(geo,surface,580);
  const tr=new T.Object3D();
  let written=0;
  for(let i=0;i<rock.count;i++){
    const theta=random()*Math.PI*2, r=18+random()**1.2*470;
    const dx=Math.cos(theta)*r,dz=Math.sin(theta)*r;
    const dir=localSite(world,axis,dx,dz), size=.35+random()**6*(r>52?8.7:1.6);
    tr.position.copy(surfaceAt(world,dir,size*.04));
    tr.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);tr.rotateY(theta);
    tr.scale.set(size*(.7+random()*.75),size*(.37+random()*.64),size*(.68+random()*.64));
    const tint=new T.Color(veil?0x586a67:world.dust).lerp(new T.Color(veil?0xb1b3a9:0xc4b8a8),random()*.5);
    if(excluded?.(tr.position,size))continue;
    tr.updateMatrix();rock.setMatrixAt(written,tr.matrix);rock.setColorAt(written++,tint);
  }
  rock.count=written;rock.castShadow=rock.receiveShadow=true;
  if(!veil){scene.add(rock);return rock;}

  const outcrops=new T.Group();outcrops.name='Veil basalt outcrops';
  const sites=[[-13,30,2.0],[27,41,2.3],[-38,59,3.7],[18,91,2.8],[-72,123,4.8],[58,142,5.1],[-94,211,7.2],[91,197,6.1]];
  const fins=new T.InstancedMesh(geo,surface,sites.length*5);
  let finCount=0;
  for(const [x,z,size] of sites){
    const angle=random()*.86;
    for(let piece=0;piece<5;piece++){
      const k=piece-2, d=localSite(world,axis,x+k*size*.33,z+(random()-.5)*size*.6);
      const height=size*(.41+random()*.5)*(1-Math.abs(k)*.19);
      tr.position.copy(surfaceAt(world,d,height*.39));
      tr.quaternion.setFromUnitVectors(axis,d);tr.rotateY(angle+k*.23);tr.rotateZ(.26+k*.059);
      tr.scale.set(size*(.21+random()*.079),height,size*(.27+random()*.14));
      const tint=new T.Color(0x596369).lerp(new T.Color(0xbdd0c8),random()*.57);
      if(excluded?.(tr.position,size))continue;
      tr.updateMatrix();fins.setMatrixAt(finCount,tr.matrix);fins.setColorAt(finCount++,tint);
    }
  }
  fins.count=finCount;fins.castShadow=fins.receiveShadow=true;outcrops.add(rock,fins);scene.add(outcrops);
  return outcrops;
}
