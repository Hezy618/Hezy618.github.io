import * as T from './vendor/three.module.min.js';
import { block, mesh, bevel, canvasTexture, tube, seeded } from './mesh.js';
import { avatarKit, poseAvatar, staff } from './personnel.js?v=4';
import { station, stationRegions } from './orbital.js?v=2';

const up=new T.Vector3(0,1,0);
const dir=new T.Vector3();
const forward=new T.Vector3(0,0,-1);
const local=(x,z,y=0)=>new T.Vector3(x,y,z);
const intake=74;
function hardware(){
  const rnd=seeded(941);
  const wear=canvasTexture(512,256,ctx=>{
    ctx.fillStyle='#a3b0b1';ctx.fillRect(0,0,512,256);
    const gradient=ctx.createLinearGradient(0,0,512,256);
    gradient.addColorStop(0,'#dce6de3d');gradient.addColorStop(.45,'#a7b8b40a');gradient.addColorStop(1,'#0c2a353d');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);
    for(let i=0;i<2300;i++){
      const w=.65+rnd()*1.7,h=.4+rnd()**2*24;
      ctx.fillStyle=rnd()>.49?'#ceddd318':'#2c181723';
      ctx.fillRect(rnd()*512,rnd()*256,w,h);
    }
    ctx.strokeStyle='#62737b57';ctx.lineWidth=1.1;
    ctx.strokeRect(6,6,500,244);
    for(let x=12;x<=500;x+=122)for(const y of [15,241]){
      ctx.fillStyle='#384447ae';ctx.beginPath();ctx.arc(x,y,1.8,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffffff38';ctx.fillRect(x-1,y-.4,2,.8);
    }
  });
  wear.anisotropy=5;
  const relief=canvasTexture(256,128,ctx=>{
    ctx.fillStyle='#b7b7b7';ctx.fillRect(0,0,256,128);
    ctx.strokeStyle='#747474';ctx.lineWidth=1.8;ctx.strokeRect(3,3,250,122);
    ctx.strokeStyle='#d9d9d9';ctx.lineWidth=1;ctx.strokeRect(5,5,246,118);
    const metal=seeded(911);
    for(let i=0;i<1050;i++){
      ctx.fillStyle=i%4?'#d1d1d124':'#40404027';
      ctx.fillRect(metal()*256,metal()*128,.8+metal()**2*19,.55);
    }
  });
  relief.colorSpace=T.NoColorSpace;
  const floor={};
  for(const [kind,key] of [['color','map'],['roughness','roughnessMap'],['height','bumpMap']]){
    const map=deckTexture(kind);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
    if(kind!=='color')map.colorSpace=T.NoColorSpace;
    floor[key]=map;
  }
  return {
    deck:new T.MeshStandardMaterial({color:0x4d555a,metalness:.34,roughness:.60}),
    floor,
    panel:new T.MeshStandardMaterial({color:0xa2a9a6,map:wear,bumpMap:relief,bumpScale:.018,metalness:.32,roughness:.51}),
    rib:new T.MeshStandardMaterial({color:0x3c5154,metalness:.54,roughness:.39,bumpMap:relief,bumpScale:.008}),
    black:new T.MeshStandardMaterial({color:0x1e2528,metalness:.13,roughness:.76}),
    orange:new T.MeshStandardMaterial({color:0xb47b47,map:wear,bumpMap:relief,bumpScale:.012,metalness:.25,roughness:.47}),
    stripe:new T.MeshBasicMaterial({color:0xe2aa6b,toneMapped:false}),
    glow:new T.MeshBasicMaterial({color:0x91dcc8,toneMapped:false}),
    warm:new T.MeshBasicMaterial({color:0xffecc6,toneMapped:false}),
    glass:new T.MeshPhysicalMaterial({color:0x8babb0,transparent:true,opacity:.21,metalness:.12,
      roughness:.12,clearcoat:.91,depthWrite:false,side:T.DoubleSide}),
  };
}
function slab(root,m,x,y,z,w,h,d,r=.032){
  return mesh(root,bevel(w,h,d,r),m,x,y,z);
}
function pipe(root,m,x,y,z,r,len){
  return mesh(root,new T.CylinderGeometry(r,r,len,20),m,x,y,z);
}
function textSign(group,x,y,z,w,h,lines,rotation=0,tint='#a9e1d2'){
  const texture=canvasTexture(512,144,ctx=>{
    ctx.fillStyle='#102329';ctx.fillRect(0,0,512,144);
    ctx.fillStyle=tint;ctx.fillRect(1,4,9,136);ctx.fillRect(502,4,8,136);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 47px ui-monospace, monospace';ctx.fillText(lines[0],256,55);
    ctx.font='22px system-ui,sans-serif';ctx.fillText(lines[1],256,106);
  });
  return mesh(group,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,toneMapped:false}),x,y,z).rotateY(rotation);
}
function exterior(root,m){
  slab(root,m.panel,0,-7,27,63,10,95,2.8);
  slab(root,m.panel,0,14.7,28,63,10,93,2.8);
  slab(root,m.panel,0,-5,-27,51,13,56,3.2);
  for(const x of [-1,1]){
    slab(root,m.rib,x*27,5,32,13,15,86,2.0);
    slab(root,m.black,x*19.3,4.6,intake,6.4,10.4,2.8,.94);
    slab(root,m.orange,x*15,0,79,6.8,4.0,8.8,1.5);
    block(root,m.glow,x*10,5,83,.8,.7,.22);
    pipe(root,m.rib,x*36,1,-14,4.2,57).rotation.x=Math.PI/2;
    pipe(root,m.panel,x*37,-8,16,7,26).rotation.x=Math.PI/2;
    block(root,m.panel,x*20,0,-27,24,3,7);
  }
  const ring=new T.Group();ring.position.set(0,0,-35);ring.rotation.x=.42;root.add(ring);
  mesh(ring,new T.TorusGeometry(59,2.8,8,80),m.panel);
  mesh(ring,new T.TorusGeometry(59,.56,6,80),m.glow,0,0,2.4);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const cabin=slab(ring,i%3?m.rib:m.orange,Math.cos(a)*56,Math.sin(a)*56,.2,14,6.7,7.9,.98);
    cabin.rotation.z=a+Math.PI/2;
    if(i%3===0){
      const spoke=block(ring,m.panel,Math.cos(a)*34,Math.sin(a)*34,0,26,3,2.7);
      spoke.rotation.z=a;
    }
  }
  for(const side of [-1,1]){
    const wing=new T.Group();wing.position.set(side*74,1,-43);root.add(wing);wing.rotation.x=.26;
    block(wing,m.rib,-side*9,0,0,40,1.5,3);
    block(wing,m.black,0,0,0,28,1.1,18);
    for(let i=0;i<8;i++)for(let j=0;j<3;j++)block(wing,m.rib,(i-3.5)*3.35,.63,(j-1)*5.55,3.13,.24,5.22);
  }
  block(root,m.rib,0,10.64,intake,40,2.4,3.0);
  textSign(root,0,11.38,intake+1.61,11,2.67,['ARC HARBOR','CIVILIAN PORT 04'],0,'#fbb782');
  for(const side of [-1,1]){
    for(let i=0;i<6;i++)block(root,m.warm,side*(12+i*1.6),9.82,intake+1.51,.78,.11,.09);
    block(root,m.glow,side*16.26,4.48,intake+1.45,.12,8.8,.13);
  }
}

function deckTexture(kind){
  const tint={
    color:['#bdc3c1','#858987','#bdc8c4','#d5d9d3','#889493','#eaead7','#4b5a5e'],
    roughness:['#b0b0b0','#d8d8d8','#afafaf','#aaaaaa','#dedede','#f3f3f3','#f8f8f8'],
    height:['#b7b7b7','#797979','#bfbfbf','#b1b1b1','#b8b8b8','#d8d8d8','#717171'],
  }[kind];
  const rng=seeded(143);
  return canvasTexture(512,512,ctx=>{
    for(let row=0;row<4;row++)for(let column=0;column<4;column++){
      const x=column*128,y=row*128;
      ctx.fillStyle=tint[0];ctx.fillRect(x,y,128,128);
      ctx.save();ctx.globalAlpha=.15+rng()*.28;ctx.fillStyle=tint[row%2?2:3];ctx.fillRect(x,y,128,128);ctx.restore();
      ctx.fillStyle=tint[1];ctx.fillRect(x,y,128,2);ctx.fillRect(x,y,2,128);
      ctx.fillStyle=tint[5];ctx.fillRect(x+2,y+2,126,1);ctx.fillRect(x+2,y+3,1,125);
      for(const a of [x+9,x+119])for(const b of [y+9,y+119]){
        ctx.fillStyle=tint[6];ctx.beginPath();ctx.arc(a,b,2.1,0,Math.PI*2);ctx.fill();
      }
    }
    for(let i=0;i<4700;i++){
      ctx.globalAlpha=.025+rng()*.22;ctx.fillStyle=tint[i%3?4:5];
      ctx.fillRect(rng()*512,rng()*512,.6+rng()**3*24,.26+rng()*1.1);
    }
    ctx.globalAlpha=1;
  });
}

function paintDeck(group,m,w,z,len,zone){
  block(group,m.deck,0,-.28,z,w,.55,len);
  const detail=m.deck.clone();
  Object.assign(detail,m.floor);
  detail.color.set(zone==='hangar'?0x565c59:zone==='airlock'?0x706762:0x6c7371);
  detail.roughness=zone==='airlock'?.46:zone==='hangar'?.82:.60;
  detail.bumpScale=.011;
  const geometry=new T.PlaneGeometry(w,.998*len), uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/10,uv.getY(i)*len/10);
  const surface=mesh(group,geometry,detail,0,.004,z);
  surface.rotation.x=-Math.PI/2;surface.receiveShadow=true;
  const rail=zone==='hangar'?m.stripe:m.glow;
  for(const side of [-1,1]){
    block(group,rail,side*(w*.5-.34),.025,z,.065,.018,len*.95);
    const inset=zone==='airlock'?3.17:zone==='hangar'?7.8:3.68;
    for(let q=z-len*.46;q<z+len*.46;q+=3.4){
      block(group,m.rib,side*inset,.010,q,.16,.012,1.52);
      block(group,rail,side*inset,.019,q,.075,.014,.31);
    }
  }
}
function portal(root,m,z,w,h,tag,color){
  for(const x of [-1,1]){
    const col=slab(root,m.rib,x*w/2,h*.46,z,.64,h*.92,.78,.13);
    col.rotation.z=x*.056;
    block(root,color,x*(w/2-.30),h*.51,z+.44,.07,h*.73,.02);
  }
  slab(root,m.rib,0,h-.24,z,w+.68,.85,1.04,.13);
  block(root,color,0,h-.387,z+.56,w*.76,.085,.028);
  if(tag)textSign(root,0,h-.22,z+.60,w*.58,.88,tag);
}
function wall(root,m,x,z,len,height,glazed=false){
  if(glazed){
    block(root,m.rib,x,.56,z,.43,1.12,len);
    block(root,m.rib,x,height-.48,z,.51,.96,len);
    block(root,m.glass,x,height*.55,z,.035,height-1.84,len);
    for(let zz=z-len/2;zz<=z+len/2+.1;zz+=len/5){
      block(root,m.panel,x,height*.51,zz,.63,height,.17);
      block(root,m.glow,x*.985,1.27,zz,.027,.54,.069);
    }
  } else {
    block(root,m.rib,x,height/2,z,.50,height,len);
    for(let zz=z-len/2+2;zz<z+len/2;zz+=4.2){
      slab(root,m.panel,x-Math.sign(x)*.28,height*.53,zz,.12,height*.72,3.8,.04);
      block(root,m.black,x-Math.sign(x)*.38,1.45,zz,.063,.43,2.9);
      for(let j=-1;j<=1;j++)block(root,m.deck,x-Math.sign(x)*.44,1.43+j*.11,zz,.028,.047,2.4);
    }
  }
}
function bench(root,m,x,z) {
  slab(root,m.panel,x,.62,z,4.1,.24,.96,.086);
  slab(root,m.black,x,.89,z-.27,4.04,.42,.30,.076).rotation.x=.13;
  for(const dx of [-1.5,1.5])block(root,m.rib,x+dx,.32,z,.18,.62,.55);
}
function stall(root,m,x,z,name,secondary) {
  slab(root,m.panel,x,.63,z,4.6,1.22,1.56,.13);
  slab(root,m.black,x,1.32,z,4.72,.21,1.72,.072);
  block(root,m.glow,x,.89,z+.792,4.20,.059,.019);
  textSign(root,x,3.20,z,4.88,1.38,[name,secondary],0,'#bce9dd');
  slab(root,m.rib,x,1.59,z-.42,1.11,.34,.132,.046).rotation.x=.16;
  block(root,m.glow,x,1.59,z-.339,.81,.17,.016);
}

function cargoStack(root,m,x,z,columns) {
  for(let row=0;row<columns;row++){
    const y=.42+row*.82;
    slab(root,row%2?m.orange:m.rib,x,y,z,2.40,.79,1.98,.095);
    for(const s of [-1,1]){
      block(root,m.black,x+s*.91,y,z,.22,.82,2.02);
      block(root,m.stripe,x+s*.65,y+.08,z-1.005,.27,.07,.026);
    }
    block(root,m.panel,x,y-.11,z-1.002,.35,.17,.027);
  }
  block(root,m.black,x,.075,z,2.64,.15,2.22);
}

function loadingLane(root,m) {
  for(const side of [-1,1]){
    const x=side*11.9;
    block(root,m.rib,x,.048,43,3.8,.12,32);
    for(let zz=28;zz<=57;zz+=2.4){
      block(root,m.black,x,.118,zz,3.68,.015,.12);
      block(root,m.stripe,side*9.7,.018,zz,.15,.02,1.08);
    }
    for(const [z,columns] of [[32,2],[44,1],[46.5,3],[59,2]])cargoStack(root,m,side*14.2,z,columns);
    for(const z of [33,46,59]){
      slab(root,m.rib,side*16.1,3.6,z,.44,7,.65,.09);
      block(root,m.orange,side*14.5,6.86,z,3.55,.25,.33);
      block(root,m.warm,side*13,6.68,z,.54,.045,1.13);
    }
  }
}

function leafBlade(){
  const points=[],indices=[];
  for(let i=0;i<=9;i++){
    const t=i/9,width=Math.sin(Math.PI*t)**.72*.146;
    const y=Math.sin(t*Math.PI*.68),z=t**1.65*.61;
    points.push(-width,y,z,0,y+width*.30,z-.024*Math.sin(t*Math.PI),width,y,z);
    if(i<9)for(let j=0;j<2;j++){
      const a=i*3+j;indices.push(a,a+1,a+3,a+3,a+1,a+4);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setIndex(indices);
  geometry.computeVertexNormals();return geometry;
}

function waitingArea(root,m) {
  const leaves=[0x64866c,0x61806d,0x50797a,0x8c7c4f]
    .map(color=>new T.MeshStandardMaterial({color,roughness:.69,side:T.DoubleSide}));
  const soil=new T.MeshStandardMaterial({color:0x3e3429,roughness:1});
  const rng=seeded(424), blade=leafBlade();
  for(const x of [-11.9,11.9])for(const z of [-32.5,-44]){
    slab(root,m.panel,x,.46,z,1.11,.91,3.2,.12);
    block(root,soil,x,.914,z,.93,.035,2.86);
    block(root,m.glow,x-Math.sign(x)*.567,.47,z,.023,.072,2.88);
    const sprouts=new T.Group();sprouts.position.set(x,.94,z);root.add(sprouts);
    for(const [i,leaf] of leaves.entries()){
      const foliage=new T.InstancedMesh(blade,leaf,20),plot=new T.Object3D();
      for(let k=0;k<foliage.count;k++){
        const a=(k+i*.25)*2.39,h=.44+rng()**1.55*1.40;
        plot.position.set((rng()-.5)*.68,0,(Math.floor(k/4)-2)*.55+(rng()-.5)*.28);
        plot.rotation.set(-.26-rng()*.37,a,(rng()-.5)*.64);
        plot.scale.set(.8+rng()*.6,h,.58+rng()*.56);
        plot.updateMatrix();foliage.setMatrixAt(k,plot.matrix);
      }
      sprouts.add(foliage);
    }
  }
  for(const [x,z] of [[-6,-45],[7,-35]]){
    slab(root,m.rib,x,.83,z,2.7,.15,1.05,.065);
    slab(root,m.panel,x,.41,z,.38,.82,.48,.068);
    block(root,m.warm,x,.918,z,.36,.022,.19);
  }
  textSign(root,-8,2.2,-50.4,5.6,1.46,['TRANSFER LOUNGE','旅客候船 · 外环窗口'],0,'#ffd8a6');
}

function cargoTug(root,m){
  const unit=new T.Group();
  root.add(unit);
  slab(unit,m.orange,0,.48,0,2.04,.54,3.3,.23);
  slab(unit,m.black,0,.93,-.48,1.83,.62,1.64,.21);
  for(const s of [-1,1]){
    block(unit,m.warm,s*.62,.62,-1.66,.34,.12,.034);
    block(unit,m.glow,s*.96,.51,.49,.022,.09,.39);
    for(const z of [-1.0,1.0])pipe(unit,m.black,s*.91,.28,z,.33,.31).rotateZ(Math.PI/2);
  }
  cargoStack(unit,m,0,1.60,1);
  return unit;
}

function ceilingFixture(root,m,x,y,z,w,light=m.warm){
  slab(root,m.black,x,y,z,w,.23,.53,.08);
  block(root,m.rib,x,y-.10,z,w*.91,.09,.39);
  block(root,light,x,y-.151,z,w*.87,.018,.17);
  for(const sign of [-1,1])block(root,m.panel,x+sign*w*.454,y-.14,z,.075,.038,.265);
}

function spotlight(root,color,power,position,target,angle){
  const light=new T.SpotLight(color,power,26,angle,.69,2);
  light.position.fromArray(position);light.target.position.fromArray(target);
  root.add(light,light.target);
}

function glazedCanopy(root,m,w,z,len){
  // The sloped service wings leave a central clerestory above the public route.
  for(const side of [-1,1]){
    const roof=block(root,m.rib,side*(w/4+2.25),7.57,z,w/2-4.36,.36,len);
    roof.rotation.z=-side*.112;
    block(root,m.black,side*4.53,8.36,z,.35,.31,len);
    block(root,m.warm,side*4.52,8.195,z,.11,.033,len*.97);
    block(root,m.panel,side*4.47,7.79,z,.24,1.04,.43);
  }
  block(root,m.glass,0,8.43,z,8.89,.04,len*.98);
  for(let zz=z-len*.46;zz<z+len*.49;zz+=4.2){
    slab(root,m.rib,0,8.35,zz,9.04,.27,.27,.055);
    slab(root,m.panel,0,8.46,zz,8.82,.073,.095,.025);
  }
}

function windowLight(root){
  const beams=new T.Group();
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{warmth:{value:new T.Color(0xffbc76)}},
    vertexShader:`
      varying vec2 coordinates;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        coordinates=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec2 coordinates;
      uniform vec3 warmth;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float edge=smoothstep(0.0,.44,coordinates.x)*(1.0-smoothstep(.56,1.0,coordinates.x));
        float column=smoothstep(0.0,.26,coordinates.y)*(1.0-smoothstep(.81,1.0,coordinates.y));
        gl_FragColor=vec4(warmth,edge*column*.094);
        #include <colorspace_fragment>
      }`,
  });
  for(const z of [-22,-13.6,-5.2]){
    // Each thin card follows the same sun vector from a clerestory bay to the deck.
    for(const offset of [0,.78]){
      const data=new T.PlaneGeometry(1,1);
      const p=data.attributes.position;
      p.setXYZ(0,-4.1,8.33,z+offset-.82);p.setXYZ(1,-1.8,8.33,z+offset-.13);
      p.setXYZ(2,4.9,.03,z-4.6+offset-1.28);p.setXYZ(3,7.7,.03,z-4.6+offset-.40);
      data.computeBoundingSphere();
      mesh(beams,data,material);
    }
  }
  root.add(beams);
}

function contactMaterial(){
  const map=canvasTexture(64,64,ctx=>{
    const gradient=ctx.createRadialGradient(32,32,2,32,32,31);
    gradient.addColorStop(0,'#030709d8');gradient.addColorStop(.46,'#0307099c');gradient.addColorStop(1,'#03070900');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  });
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
}

function contactShadow(root,material,x,z,w,d){
  const patch=mesh(root,new T.PlaneGeometry(w,d),material,x,.015,z);
  patch.rotation.x=-Math.PI/2;patch.renderOrder=1;
}

function windowPools(root){
  const map=canvasTexture(192,256,ctx=>{
    const base=ctx.createRadialGradient(94,130,2,96,128,125);
    base.addColorStop(0,'#ffbc7390');base.addColorStop(.66,'#ffc8926e');base.addColorStop(1,'#ffc58f00');
    ctx.translate(96,128);ctx.scale(.72,1);ctx.translate(-96,-128);
    ctx.fillStyle=base;ctx.fillRect(-40,0,268,256);
    ctx.globalCompositeOperation='destination-out';
    for(const x of [62,119]){ctx.fillStyle='#ffffffa5';ctx.fillRect(x,0,5,256);}
    ctx.fillRect(0,141,192,3);
  });
  const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.75,depthWrite:false,
    toneMapped:false,blending:T.AdditiveBlending});
  for(const z of [-25.8,-17.4,-9]){
    const field=mesh(root,new T.PlaneGeometry(10.7,7),material,5.8,.021,z);
    field.rotation.set(-Math.PI/2,0,-.62);
  }
}

function interior(root,m, mobile){
  for(const region of stationRegions){
    const w=region.right-region.left,z=(region.min+region.max)/2,len=region.max-region.min;
    const h=region.min===24?9.6:region.min===5?5.3:6.9;
    const glass=region.min<5;
    const atrium=region.min===-25;
    const airlock=region.min===5;
    const deckStart=airlock?7:region.min, deckEnd=airlock?24:region.max===-23?-25:region.max;
    paintDeck(root,m,w,(deckStart+deckEnd)/2,deckEnd-deckStart,region.min===24?'hangar':airlock?'airlock':'lounge');
    if(atrium)glazedCanopy(root,m,w,z,len);
    else block(root,m.black,0,h,z,w+.26,.32,len);
    for(const sign of [-1,1])wall(root,m,sign*w/2,z,len,h,glass);
    for(let zz=region.min+3;zz<region.max;zz+=7){
      if(atrium){
        for(const side of [-1,1])ceilingFixture(root,m,side*10.7,h+.19,zz,5.1,m.glow);
      }else{
        slab(root,m.rib,0,h-.34,zz,w+.12,.42,.65,.09);
        if(airlock)ceilingFixture(root,m,0,h-.65,zz,3.3);
        else for(const side of [-1,1])ceilingFixture(root,m,side*w*.22,h-.68,zz,w*.22);
      }
      if(region.min===24)for(const sign of [-1,1])block(root,m.stripe,sign*9.5,.031,zz,3.2,.038,.082);
    }
  }
  portal(root,m,26,8.7,5.3,['RECEPTION','加压通道'],m.glow);
  block(root,m.rib,0,7.54,24.02,9.1,4.3,.54);
  textSign(root,0,6.60,24.34,7.65,1.72,['ARC HARBOR','机库 04 / 旅客通道'],0,'#f8c99c');
  for(const x of [-1,1]){
    block(root,m.orange,x*7.7,5.24,24.34,6,.18,.054);
    const directory=textSign(root,x*10.9,3.65,24.38,4.6,1.42,
      [x<0?'EXCHANGE':'DISPATCH',x<0?'交易所 · 通过前方气闸':'运输调度 · 通过前方气闸']);
    directory.rotateZ(x*.002);
    tube(root,m.orange,[[x*7.9,8.5,25],[x*7.9,8.5,52],[x*8.55,8.1,64]],.125);
    tube(root,m.rib,[[x*7.6,8.42,25],[x*7.6,8.42,59],[x*8.05,8.1,64]],.095);
    for(let zz=29;zz<71;zz+=6.4){
      const arrow=block(root,m.glow,x*4.0,.026,zz,.13,.031,.64);
      arrow.rotation.y=x*.61;
      block(root,m.rib,x*7.9,8.51,zz,.55,.43,.115);
    }
  }
  portal(root,m,7,8.7,5.3,['EXCHANGE','交易大厅'],m.glow);
  portal(root,m,-25,24,6.65,['OBSERVATION','观景廊'],m.glow);
  for(const s of [-1,1]){
    block(root,m.panel,s*11,4.9,24,14,9.8,.64);
    block(root,m.panel,s*11,3.3,5,14,6.6,.6);
    block(root,m.panel,s*14,4.5,intake,8,9.0,.36);
    block(root,m.glass,s*6,3.6,-52,12,6.9,.036);
    slab(root,m.rib,s*7,3.2,-51.91,14,.23,.19,.046);
    bench(root,m,s*8,-34);
    bench(root,m,s*8,-43);
  }
  block(root,m.rib,0,-.48,intake,36,.81,.24);
  for(const s of [-1,1]){
    block(root,m.stripe,s*9.86,.025,72,.15,.05,3.5);
    block(root,m.glow,s*9.68,4.8,intake-.25,.086,8.8,.081);
  }
  block(root,m.rib,0,.57,-52,26,1.15,.26);
  block(root,m.glow,0,1.15,-51.83,25,.037,.02);
  textSign(root,0,7.9,73.85,8.0,1.72,['BAY 04','航站泊位'],Math.PI,'#ffcb95');
  stall(root,m,-7,-10,'EXCHANGE','燃料与货舱物资');
  stall(root,m,8,-12,'DISPATCH','跨星运输合同');
  loadingLane(root,m);
  waitingArea(root,m);
  for(const side of [-1,1]){
    for(let z=-22;z<3;z+=6){
      slab(root,m.rib,side*15.82,3.26,z,.5,6.40,.72,.09);
      block(root,m.glow,side*15.55,3.3,z,.03,5.4,.07);
    }
    block(root,m.black,side*12.82,4.95,-13,.28,1.18,19.7);
    block(root,m.warm,side*12.66,4.59,-13,.03,.067,19.2);
  }
  for(const x of [-11,12]){
    bench(root,m,x,.3);
    textSign(root,x,3.43,-21.1,4.0,1.16,[x<0?'FUEL 02':'BULLETIN',x<0?'信用点交易':'外环公共频道']);
    const unit=slab(root,m.panel,x,1.60,-18,1.11,3.11,1.1,.12);
    unit.rotation.y=x<0?.38:-.32;
    block(root,m.glow,x,1.82,-17.41,.59,.72,.035);
  }
  spotlight(root,0xffdcaf,1040,[6.9,8.7,52],[3.5,0,59],.84);
  if(!mobile)spotlight(root,0xb1e7ff,1110,[-7,8.7,33],[0,0,39],.83);
  spotlight(root,0xffb36c,448,[.9,4.55,17.6],[-.7,0,19],.71);
  spotlight(root,0xffd3a1,1680,[-4,8.26,-8],[5.9,0,-13],.88);
  spotlight(root,0x98d8f5,710,[10.7,6.94,-16],[5,0,-19],.80);
  spotlight(root,0xc4dfec,735,[5.6,6.06,-39],[.5,0,-42],.91);
  const bounce=new T.PointLight(0x63ccda,22,15,1.62);bounce.position.set(-3,2.9,-8);root.add(bounce);
  windowPools(root);
  if(!mobile)windowLight(root);
}
function concourseBeacon(root,m){
  const base=new T.Group();
  base.position.set(0,0,-15.2);root.add(base);
  pipe(base,m.black,0,.40,0,1.23,.76);
  const light=mesh(base,new T.TorusGeometry(1.05,.035,6,32),m.glow,0,.81,0);
  light.rotateX(Math.PI/2);
  const display=new T.Group();base.add(display);
  display.position.y=1.47;
  const cyan=new T.MeshBasicMaterial({color:0xa2ffe3,wireframe:true,transparent:true,opacity:.68,depthWrite:false});
  mesh(display,new T.IcosahedronGeometry(.49,1),cyan);
  mesh(display,new T.TorusGeometry(.95,.006,5,45),m.glow).rotateX(Math.PI*.35);
  mesh(display,new T.TorusGeometry(.82,.008,5,45),m.stripe).rotateY(.53);
  textSign(base,0,.58,.98,1.5,.38,['ARCLINK','民用航线图']);
  return display;
}

function batchPanels(root){
  const groups=new Map();
  for(const piece of root.children){
    if(!piece.isMesh||piece.material.transparent)continue;
    const ring=piece.position.z<-23?0:piece.position.z<23?1:2;
    const id=`${piece.material.id}:${ring}`;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(piece);
  }
  const world=new T.Vector3(), vectors=new T.Matrix3();
  for(const pieces of groups.values()){
    if(pieces.length<4)continue;
    const positions=[], normals=[], uvs=[];
    for(const item of pieces){
      item.updateMatrix();
      vectors.getNormalMatrix(item.matrix);
      const geo=item.geometry.index?item.geometry.toNonIndexed():item.geometry;
      const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
      for(let i=0;i<p.count;i++){
        world.fromBufferAttribute(p,i).applyMatrix4(item.matrix);
        positions.push(world.x,world.y,world.z);
        world.fromBufferAttribute(n,i).applyMatrix3(vectors).normalize();
        normals.push(world.x,world.y,world.z);
        uvs.push(uv.getX(i),uv.getY(i));
      }
      if(geo!==item.geometry)geo.dispose();
      root.remove(item);item.geometry.dispose();
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geometry.computeBoundingSphere();mesh(root,geometry,pieces[0].material);
  }
}

export function createPort(scene,mobile){
  const m=hardware(), outer=new T.Group(), inner=new T.Group(), traffic=new T.Group();
  for(const node of [outer,inner,traffic]){node.position.copy(station.position);scene.add(node);}
  outer.name='Arc Harbor exterior';inner.name='Arc Harbor concourse';
  exterior(outer,m);interior(inner,m,mobile);
  const navBeacon=concourseBeacon(inner,m);
  const tug=cargoTug(inner,m);
  batchPanels(outer);batchPanels(inner);
  outer.visible=inner.visible=traffic.visible=false;
  const makeAvatar=avatarKit();
  const people=[
    ['dock',[[4.1,49],[4.8,45]]],['tech',[[-10,51],[-9,63],[-11,58]]],
    ['trader',[[-7,-8],[-5,-8]]],['contract',[[8,-10],[6,-10]]],
    ['guard',[[2,21],[2,4],[3,-11],[3,-18],[-3,-19],[-3,-10],[-2,7]]],
    ['visitor',[[-7,-36],[1,-36],[3,-43],[3,-47],[-6,-47]]],
    ['loader',[[11,61],[10,51],[9.5,42],[10.2,35]]],
    ['pilot',[[-2,31],[-1,8],[-4,-3],[-13,-3],[-14,1]]],
    ['commuter',[[9,-16],[10,-22],[9,-31],[9,-39],[3,-41]]],
  ].map(([id,path],i)=>{
    const profile=staff[id], working=['tech','loader','trader','contract'].includes(id);
    const rig=makeAvatar(profile,{helmeted:['tech','visitor','loader'].includes(id),terminal:working});
    rig.root.position.copy(local(...path[0]));
    inner.add(rig.root);
    return {...profile,id,kind:'station-npc',pos:rig.root.position,direction:forward.clone(),rig,
      path:path.map(row=>local(...row)),step:1,stop:0,speed:0,phase:i*.55,working};
  });
  const shadowMat=contactMaterial();
  contactShadow(inner,shadowMat,0,58,8.1,9.1);
  contactShadow(inner,shadowMat,0,-15.2,3.7,3.5);
  for(const side of [-1,1]){
    for(const z of [32,44,46.5,59])contactShadow(inner,shadowMat,side*14.2,z,3.1,2.7);
    for(const z of [-34,-43])contactShadow(inner,shadowMat,side*8,z,4.9,1.82);
    for(const z of [-32.5,-44])contactShadow(inner,shadowMat,side*11.9,z,1.8,3.9);
  }
  for(const [x,z] of [[-7,-10],[8,-12]])contactShadow(inner,shadowMat,x,z,5.7,2.8);
  const personShadows=new T.InstancedMesh(new T.PlaneGeometry(1.28,.91).rotateX(-Math.PI/2),shadowMat,people.length);
  personShadows.frustumCulled=false;personShadows.renderOrder=1;inner.add(personShadows);
  const transform=new T.Matrix4();
  const freighters=[0,1].map(i=>{
    const carrier=new T.Group();traffic.add(carrier);
    slab(carrier,m.panel,0,0,0,5.25,2.55,11.3,.58);
    slab(carrier,m.orange,0,.38,-5.12,3.6,1.63,3.2,.43);
    for(const s of [-1,1]){
      slab(carrier,m.rib,s*2.28,-.3,2,1.65,1.55,5.7,.37);
      block(carrier,m.glow,s*2.35,-.33,4.87,.71,.45,.055);
    }
    return {carrier,offset:i*Math.PI};
  });
  let motionAt=0,elapsed=0;
  const observers=people.map(npc=>({...npc,position:new T.Vector3()}));
  return {
    people,outer,inner,traffic,
    navigation(){
      for(const item of observers)item.position.copy(station.position).add(item.pos).addScaledVector(up,1.8);
      return observers;
    },
    update(viewer, inside, t, dt) {
      const near=viewer.distanceToSquared(station.position)<1950**2;
      outer.visible=!inside||viewer.z>station.position.z+intake+.4;
      inner.visible=inside||viewer.distanceToSquared(station.position)<400**2;
      traffic.visible=near;
      if(near){
        for(const {carrier,offset} of freighters){
          const a=t*.053+offset;
          carrier.position.set(Math.sin(a)*237,27+Math.cos(a*.8)*21,Math.cos(a)*203);
          carrier.rotation.y=a-Math.PI/2;
        }
      }
      if(!inside){elapsed=0;return;}
      navBeacon.rotation.set(t*.13,t*.47,.13);
      const track=t*.16;
      tug.position.set(11.9+.74*Math.cos(track),.13,43+11.9*Math.sin(track));
      tug.rotation.y=Math.atan2(.74*Math.sin(track),-11.9*Math.cos(track));
      elapsed+=dt;if(t<motionAt)return;
      const localViewer=viewer.clone().sub(station.position);
      for(const [index,npc] of people.entries()){
        npc.rig.root.visible=npc.pos.distanceToSquared(localViewer)<(mobile?48:58)**2;
        const someone=npc.pos.distanceToSquared(localViewer)<4.2**2;
        const destination=npc.path[npc.step];
        dir.copy(destination).sub(npc.pos);
        if(dir.lengthSq()<.33){npc.step=(npc.step+1)%npc.path.length;npc.stop=t+(npc.id==='guard'?1.4:4.9);}
        const stationary=someone||t<npc.stop;
        if(someone){dir.copy(localViewer).sub(npc.pos);dir.y=0;}
        if(dir.lengthSq()>.01)npc.direction.lerp(dir.normalize(),Math.min(1,elapsed*4.5)).normalize();
        npc.speed=T.MathUtils.damp(npc.speed,stationary?0:npc.id==='guard'?2.15:1.39,6,elapsed);
        npc.pos.addScaledVector(npc.direction,npc.speed*elapsed);
        npc.phase+=npc.speed*elapsed*4.67;
        poseAvatar(npc.rig,npc.direction,up,npc.phase,npc.speed,t,someone?.49:0,
          npc.working&&!someone&&t<npc.stop);
        transform.makeTranslation(npc.pos.x,.017,npc.pos.z);
        personShadows.setMatrixAt(index,transform);
      }
      personShadows.instanceMatrix.needsUpdate=true;
      motionAt=t+1/25;elapsed=0;
    },
  };
}
