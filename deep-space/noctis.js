import * as T from './vendor/three.module.min.js';
import { canvasTexture, seeded, bevel } from './mesh.js';
import { makeSilkfolkFamily } from './silkfolk.js';
import {capital,cityAccessAt,cityBounds,intersectsStructure} from './noctis-atlas.js?v=4';
import {buildLandmark} from './noctis-landmarks.js';
import {taperedTower} from './noctis-towers.js';
import {structureBuilder,framedTowers} from './noctis-structures.js?v=3';
import { makeStreetMaterials, streetReflection, towerGlazing } from './noctis-materials.js?v=6';
import {buildStreetWorks} from './noctis-verge.js?v=2';

const districts=[
  {name:'潮汐市集',z:-36,accent:'#58e4ea',en:'TIDE MARKET'},
  {name:'导雷广场',z:-88,accent:'#ec66bb',en:'STORM EXCHANGE'},
  {name:'回声居住区',z:-144,accent:'#a2acff',en:'ECHO HABITAT'},
];
const pad={x:0,z:16,radius:10};
const up=new T.Vector3(0,1,0);
const TAU=Math.PI*2;

function envelope(rings,sides=6) {
  const vertices=[],uv=[],index=[];
  for(const [y,rx,rz,turn,drift] of rings){
    for(let j=0;j<=sides;j++){
      const a=j/sides*TAU+Math.PI/6+turn;
      vertices.push(Math.cos(a)*rx+drift,y,Math.sin(a)*rz);
      uv.push(j/sides,y);
    }
  }
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;
    index.push(a,b,b+1,a,b+1,a+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();return g;
}

function lettering(title,english,color){
  const tex=canvasTexture(512,160,ctx=>{
    ctx.fillStyle='#202226';ctx.fillRect(0,0,512,160);
    ctx.fillStyle=color;ctx.fillRect(2,0,508,5);ctx.fillRect(8,148,496,2);
    ctx.fillStyle='#2a2c2f';
    for(let x=12;x<512;x+=9)ctx.fillRect(x,9,2,136);
    ctx.fillStyle=color;ctx.font='bold 62px sans-serif';ctx.fillText(title,28,81);
    ctx.fillStyle='#ddd8ed';ctx.font='23px monospace';ctx.fillText(english,31,120);
    for(let i=0;i<8;i++){ctx.fillStyle=i%2?color:'#42546c';ctx.fillRect(430+i*6,45,3,64-i*3);}
  });
  return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.77,roughness:.71});
}

function buildDistrict(root, mobile, body) {
  const rand=seeded(167924);
  const shared=[],materials=[],batches=new Map(),collisions=[];
  const keep=geometry=>{shared.push(geometry);return geometry;};
  const finish=material=>{materials.push(material);return material;};
  const scans=makeStreetMaterials(root.position);
  const concrete=finish(scans.concrete),iron=finish(scans.iron),cladding=finish(scans.cladding);
  const enamel=finish(scans.enamel),plaster=finish(scans.plaster);
  const tread=finish(scans.plate),paving=finish(scans.tile);
  const metal=finish(new T.MeshStandardMaterial({color:0x303951,metalness:.47,roughness:.54}));
  const dark=finish(new T.MeshStandardMaterial({color:0x191e31,metalness:.40,roughness:.69}));
  const trim=finish(new T.MeshStandardMaterial({color:0x62728d,metalness:.62,roughness:.4}));
  const neon=districts.map(d=>finish(new T.MeshBasicMaterial({color:d.accent,toneMapped:false})));
  const orange=finish(new T.MeshBasicMaterial({color:0xffc37d,toneMapped:false}));
  const glass=finish(new T.MeshPhysicalMaterial({color:0x617371,roughness:.16,metalness:.14,
    transparent:true,opacity:.17,depthWrite:false,envMapIntensity:.92,clearcoat:.37}));
  const room=finish(new T.MeshStandardMaterial({color:0x8d7b66,emissive:0x986c42,emissiveIntensity:.14,roughness:.79}));
  const panel=finish(new T.MeshStandardMaterial({color:0x7b918c,emissive:0x466f64,emissiveIntensity:.28,roughness:.68}));
  const electric=finish(new T.MeshStandardMaterial({color:0x9a9bd1,emissive:0x575aaf,emissiveIntensity:.43,roughness:.52}));
  const ceramic=finish(new T.MeshStandardMaterial({color:0x7b584c,roughness:.64,metalness:.08}));
  const crates=[ceramic,cladding,metal,trim];
  const glaze=finish(new T.MeshPhysicalMaterial({color:0x80694d,roughness:.55,metalness:.025,clearcoat:.3}));
  const seal=finish(new T.MeshStandardMaterial({color:0x919081,roughness:.72,metalness:.06}));
  const chamber=[room,panel,electric];
  const unit=keep(bevel(1,1,1,.052));
  const window=finish(new T.MeshStandardMaterial({color:0x314860,emissive:0x739aab,emissiveIntensity:.48,roughness:.30,metalness:.36}));
  const box=keep(new T.BoxGeometry()),column=keep(new T.CylinderGeometry(.41,.54,1,8));
  const cap=keep(new T.CylinderGeometry(.66,1,.95,6));
  const stamp=new T.Object3D();
  const planter=keep(new T.CylinderGeometry(.53,.47,1,8));
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0,-.11,.44,.05,0,.46,.11,.13,.43,.03,0,.94,-.27,
  ],3));leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);leaf.computeVertexNormals();keep(leaf);
  const plants=finish(new T.MeshStandardMaterial({color:0x566b59,side:T.DoubleSide,roughness:.76}));
  function put(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    stamp.position.set(x,y,z);stamp.scale.set(sx,sy,sz);stamp.rotation.set(rx,ry,rz);stamp.updateMatrix();
    let variants=batches.get(g);
    if(!variants){variants=new Map();batches.set(g,variants);}
    if(!variants.has(m))variants.set(m,[]);
    variants.get(m).push(stamp.matrix.clone());
  }
  function sign(x,y,z,title,english,color,w=6,angle=0){
    const mat=finish(lettering(title,english,color)), geo=keep(new T.PlaneGeometry(w,w*.3125));
    const board=new T.Mesh(geo,mat);
    board.position.set(x,y,z);board.rotation.y=angle;root.add(board);
  }
  const reflection=mobile?null:streetReflection(root,body.streetReflection);
  const shaft=keep(new T.CylinderGeometry(.50,.50,1,10).rotateZ(Math.PI/2));
  const awning=keep(new T.CylinderGeometry(1,1,1,6,1,false,Math.PI/3,Math.PI*4/3));
  const container=(rows)=>keep(new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),20));
  const jar=container([[.03,0],[.38,0],[.45,.09],[.46,.22],[.44,.74],[.40,.84],[.28,.92],[.27,1],[.23,1],[.22,.89]]);
  const cup=container([[.02,0],[.31,0],[.36,.063],[.48,.81],[.49,.92],[.47,.99],[.41,.99],[.39,.88],[.32,.14],[.03,.08]]);
  const lid=container([[0,.02],[.27,.02],[.32,.12],[.31,.35],[.27,.42],[0,.42]]);
  const label=keep(new T.CylinderGeometry(.435,.45,1,20,1,true,Math.PI*.29,Math.PI*.65));
  const gasketRing=keep(new T.TorusGeometry(.43,.035,5,20).rotateX(Math.PI/2));
  const elbow=keep(new T.TorusGeometry(.29,.055,7,8,Math.PI/2));
  function conduit(x,z,side,top){
    put(column,iron,x,top*.43,z,.09,top*.87,.09);
    put(elbow,iron,x,top*.87,z,1,1,1,0,side*Math.PI*.50);
    for(let y=1.2;y<top*.87;y+=1.63)put(unit,trim,x,y,z,.18,.14,.15);
  }
  function shopBay(side,z,width,style,closed){
    const model=chamber[style],spans=width*.50;
    put(unit,cladding,side*8.34,1.60,z,.15,3.2,width);
    put(box,model,side*8.25,1.70,z,.05,2.71,width-.21);
    put(unit,plaster,side*8.21,.34,z,.11,.61,width-.20);
    put(unit,iron,side*8.17,2.93,z,.16,.15,width-.17);
    put(unit,concrete,side*7.69,.105,z,1.54,.19,width);
    put(unit,concrete,side*7.68,3.15,z,1.56,.24,width);
    for(const edge of [-1,1]){
      put(unit,iron,side*7.65,1.65,z+edge*spans,1.54,3.27,.12);
      put(unit,metal,side*6.91,1.65,z+edge*spans,.17,3.16,.097);
    }
    put(unit,trim,side*6.95,.22,z,.20,.17,width);
    if(closed){
      put(unit,iron,side*7.01,1.69,z,.16,2.73,width-.17);
      put(unit,trim,side*6.87,.63,z,.18,.09,width-.24);
      for(let k=0;k<12;k++)put(box,iron,side*6.90,.36+k*.209,z,.045,.047,width-.19);
      return;
    }
    if(style===0){
      put(unit,plaster,side*7.83,.52,z,.62,1.04,width*.88);
      put(unit,iron,side*7.48,.52,z,.12,.87,width*.86);
      for(let rib=0;rib<9;rib++){
        put(box,trim,side*7.41,.51,z+width*(rib/10-.4),.04,.67,.013);
      }
      put(unit,enamel,side*7.79,1.073,z,.72,.087,width*.90);
      for(let i=0;i<6;i++){
        // Glazed infusion pots alternate with handled cups. Lid and stamp
        // remain separate from the porcelain so each catches its own highlight.
        const h=.18+rand()*.24,w=.115+rand()*.071,zz=z+(i/5-.5)*width*.69;
        const jarX=side*(7.78+(i%2)*.18),filled=i%3!==2;
        put(filled?jar:cup,filled?glaze:ceramic,jarX,1.113,zz,w,h,w);
        if(filled){
          put(label,seal,jarX,1.113+h*.49,zz,w*1.009,h*.23,w*1.009,0,side*Math.PI*.54);
          put(lid,trim,jarX,1.113+h*.95,zz,w*1.02,h*.31,w*1.02);
        }else{
          put(gasketRing,trim,jarX+side*w*.40,1.113+h*.61,zz,w*.36,h*.42,h*.48,0,0,Math.PI*.5);
        }
      }
      put(unit,orange,side*7.62,2.70,z,.22,.052,width*.69);
    }else if(style===1){
      for(let shelf=0;shelf<3;shelf++){
        const y=.56+shelf*.69;
        put(unit,trim,side*7.94,y,z,.47,.071,width*.90);
        for(let j=0;j<4;j++){
          const h=.23+rand()*.34;
          put(unit,crates[(shelf+j)%4],side*7.89,y+.03+h/2,z+width*(j/4-.35),.33,h,.22+rand()*.26);
        }
      }
      put(unit,panel,side*7.91,2.73,z,.15,.15,width*.71);
    }else{
      put(unit,trim,side*7.91,1.61,z,.12,2.54,.072);
      put(unit,model,side*7.94,2.23,z,.13,.53,width*.72);
      for(const edge of [-1,1])put(unit,ceramic,side*7.79,1.41,z+edge*width*.36,.55,2.4,.19);
    }
    put(box,glass,side*6.98,1.70,z,.043,2.88,width-.13);
    put(unit,iron,side*6.91,1.69,z,.12,2.88,.063);
  }

  // First-person streets are lined with shopfronts. Between the blocks
  // the road widens into lit intersections and side passages.
  const shops=['菌茶','浮舱修造','夜航食堂','雨衣工坊','晶体交换','潮间住舱','共鸣剧场','热雾诊所'];
  for(let i=0;i<8;i++){
    const z=-27-i*19,di=Math.min(2,Math.floor(i/2.7)),color=neon[di];
    for(const side of [-1,1]){
      if((i===3&&side===1)||(i===4&&side===1)){
        for(let q=0;q<3;q++){
          const px=8+q*4.8,pz=z-2+(q%2)*5;
          put(cap,dark,px,.40,pz,1.65,.80,1.55);
          put(cap,trim,px,.84,pz,1.76,.14,1.68);
          put(column,metal,px,1.95,pz,.38,2.17,.39);
          put(cap,color,px,3.1,pz,1.05,.12,1.0);
          put(cap,metal,px,3.24,pz,1.17,.15,1.17);
          collisions.push([px,pz,1.55,1.42,3.4]);
        }
        continue;
      }
      const x=side*(15+rand()*2), width=side*(Math.abs(x)-7), height=8.2+rand()*6;
      collisions.push([x,z,Math.abs(width),7.5,height]);
      const style=(i+di+(side>0?1:0))%3;
      const face=di===0?(style===1?plaster:concrete):di===1?(style===0?plaster:cladding):enamel;
      const breadth=Math.abs(width);
      // Leave a real cavity behind the street-facing glass. The upper mass starts above it.
      put(unit,face,x,(height+3.24)/2,z,2*breadth,height-3.24,14.78);
      put(unit,cladding,x+side*.74,1.58,z,Math.max(1,2*breadth-1.48),3.15,14.75);
      put(unit,concrete,side*(7+breadth*.58),1.6,z-7.21,breadth*1.16,3.2,.34);
      put(unit,concrete,side*(7+breadth*.58),1.6,z+7.21,breadth*1.16,3.2,.34);
      put(unit,iron,x,height-.24,z,2*breadth+.66,.56,15.26);
      if(style===0){
        put(awning,ceramic,side*6.75,3.24,z,1.69,13.85,.54,Math.PI/2,-side*.13,0);
        put(unit,concrete,side*5.80,3.08,z,.126,.16,14.48);
        put(box,color,side*5.73,3.01,z,.027,.044,12.83);
      }else if(style===1){
        put(unit,enamel,side*6.08,3.37,z,2.27,.33,14.6,0,0,side*.12);
        put(box,color,side*4.98,3.22,z,.044,.057,13.4);
      }else{
        for(const edge of [-1,1]){
          put(unit,enamel,side*5.99,3.46,z+edge*3.59,2.45,.39,6.76,0,0,side*.14);
          put(box,orange,side*5.26,3.23,z+edge*3.54,.078,.107,2.79);
        }
      }
      for(let j=-2;j<=2;j++){
        const zz=z+j*2.64,closed=style===1&&(j+i)%3===0;
        shopBay(side,zz,j===0?2.31:2.52,style,closed);
        for(let floor=1;floor*1.79+4.10<height-.40;floor++){
          const y=4.10+floor*1.79,ww=1.30+rand()*.53;
          put(unit,iron,side*6.98,y,zz,.146,.94,ww+.27);
          put(box,(j+floor+i)%4?window:dark,side*6.88,y+.05,zz,.049,.70,ww);
          put(unit,concrete,side*6.83,y-.41,zz,.28,.12,ww+.30);
          put(box,iron,side*6.85,y+.03,zz,.052,.74,.12);
          if(style!==0&&j%2===0){
            const py=y-.65;
            put(unit,concrete,side*6.31,py,zz,1.45,.13,ww+.51);
            put(box,iron,side*5.60,py+.49,zz,.071,.085,ww+.51);
            for(const arm of [-1,1])put(box,iron,side*5.60,py+.25,zz+arm*(ww+.35)*.50,.08,.53,.08);
          }
        }
      }
      conduit(side*6.87,z-6.56,side,height);
      if(style!==2)for(const edge of [-1,1]){
        const gg=z+edge*4.7,yy=height-.99;
        put(unit,cladding,side*6.77,yy,gg,.87,.80,1.33);
        put(shaft,dark,side*6.31,yy,gg,.032,.64,.64);
        for(let blade=0;blade<4;blade++)put(unit,iron,side*6.29,yy,gg,.040,.048,.55,Math.PI*blade/4);
      }
      put(box,orange,side*5.55,2.98,z-4.5,.48,.10,.58);
      for(const edge of [-1,1]){
        put(column,metal,side*6.70,2.25,z+edge*6.2,.24,4.64,.24);
        put(box,dark,side*6.68,4.98,z+edge*5.5,.51,.56,1.25);
        put(box,trim,side*6.39,5.02,z+edge*5.5,.10,.025,1.04);
        put(box,trim,side*6.39,4.91,z+edge*5.5,.10,.025,1.04);
      }
      if(i%2===0){
        put(box,dark,side*5.24,.49,z-5.8,.91,.95,1.62);
        put(box,trim,side*5.24,.99,z-5.8,.78,.12,1.56);
        put(box,color,side*4.76,.50,z-5.8,.02,.10,1.12);
        for(let rung=0;rung<4;rung++)put(box,trim,side*5.88,.41+rung*.105,z+2.1,.08,.019,.98);
      }else{
        put(box,metal,side*6.1,6.1,z+4,.93,1.19,1.10);
        put(box,color,side*5.61,6.14,z+4,.05,.89,.14);
        put(box,color,side*6.1,6.16,z+4.56,.46,.40,.04);
      }
      const shop=shops[(i*2+(side+1)/2)%shops.length];
      const signColor=style===0?'#f1bd8b':districts[di].accent;
      const frontage=style===0?4.45:style===1?5.4:3.65;
      const signZ=z+(style===2?2.22:0),signHeight=style===1?5.06:4.30;
      put(unit,iron,side*6.89,signHeight,signZ,.25,frontage*.34,frontage+.21);
      sign(side*6.745,signHeight,signZ,shop,'XIANGANG / '+(i+11),signColor,frontage,-side*Math.PI*.5);
      if(i===0&&side===-1){
        // Exposed corner of the night canteen. Deep bays on the return wall
        // make the first building read as a corner shop from the landing apron.
        const frontZ=z+7.50;
        for(let q=0;q<3;q++){
          const nx=-9.0-q*2.19;
          put(unit,iron,nx,1.65,frontZ,1.89,2.72,.28);
          put(unit,room,nx,1.65,frontZ+.16,1.65,2.26,.060);
          put(unit,ceramic,nx,.91,frontZ+.24,1.63,.33,.08);
          put(box,iron,nx,1.63,frontZ+.22,.074,2.37,.082);
          put(unit,concrete,nx,.42,frontZ+.31,1.96,.25,.56);
        }
        put(unit,iron,-11.21,3.13,frontZ+.31,7.17,.41,1.29);
        put(unit,orange,-11.29,2.99,frontZ+.97,2.7,.065,.079);
        sign(-11.22,3.91,frontZ+.16,'潮汐食堂','CANTEEN · 11','#f3bd86',4.33);
      }
      put(box,metal,x,height*.76,z+7.8,7.5,.34,.6);
      for(let q=0;q<4;q++)put(box,trim,x+q*.84-1.25,height*.79,z+7.8,.08,.73,.1);
    }
    put(box,trim,-5.92,.048,z,.36,.10,17.6);put(box,trim,5.92,.048,z,.36,.10,17.6);
    put(box,color,-5.91,.106,z,.09,.025,2.35);put(box,color,5.91,.106,z,.09,.025,2.35);
    for(const side of [-1,1]){
      put(column,metal,side*4.8,1.31,z+6,.13,2.6,.13);
      put(box,orange,side*4.52,2.59,z+6,.70,.07,.32);
      put(box,metal,side*5.54,.42,z+4,.42,.82,.55);
    }
  }
  for(const [index,d] of districts.entries()){
    const z=d.z+11;
    if(index===0){
      sign(0,5.46,z,d.name,d.en,d.accent,8.3);
      sign(0,5.46,z-.24,d.name,d.en,d.accent,8.3,Math.PI);
      put(unit,iron,0,4.11,z-.12,11,.37,1.16);
      for(const side of [-1,1])put(column,iron,side*5.68,2.68,z,.61,5.36,.61);
    }else if(index===1){
      const x=6.8,y=5.77;
      sign(x,y,z,d.name,d.en,d.accent,6.27);
      sign(x,y,z-.35,d.name,d.en,d.accent,6.27,Math.PI);
      put(unit,iron,x,y-.96,z-.18,6.58,.34,1.0);
      put(unit,concrete,9.8,2.9,z-.32,.68,5.8,.97);
      put(unit,iron,9.76,4.67,z-.22,.17,3.9,.33,0,0,-.53);
    }else{
      for(const side of [-1,1]){
        const x=side*5.5;
        put(unit,concrete,x,2.83,z,.81,5.66,.92);
        put(unit,iron,x,4.95,z+.50,3.1,.79,.29);
        sign(x,5.00,z+.67,d.name,d.en,d.accent,3.16);
        put(unit,neon[index],x+.09,2.39,z+.50,.07,2.23,.07);
      }
    }
    for(let j=-5;j<=5;j++)put(box,trim,j*.75,.015,d.z+4,.36,.028,2.1);
  }

  // Shop delivery bays have independent street furniture, barriers and utility runs.
  for(const [index,z] of [-20,-42,-64,-91,-110,-132,-158,-176].entries()){
    const side=index%2===0?-1:1;
    const x=side*(5.25+rand()*.49);
    if(index%3!==1){
      put(planter,concrete,x,.35,z,1.04,.68,1.04);
      put(planter,dark,x,.686,z,.99,.028,.99);
      put(planter,trim,x,.652,z,1.07,.037,1.07);
      for(let blade=0;blade<14;blade++){
        const a=blade*2.39996,h=.47+rand()*.79;
        put(leaf,plants,x+.20*Math.sin(a),.67,z+.20*Math.cos(a),.87+rand()*.39,h,h,.43+rand()*.66,a,0);
      }
      collisions.push([x,z,.48,.48,.77]);
    }else{
      for(let n=0;n<3;n++)put(unit,crates[n],x+side*.23,.38+(n%2)*.32,z+n*.45,.53,.42,.45);
      collisions.push([x+side*.27,z+.42,.43,.80,.96]);
    }
    for(let j=0;j<7;j++){
      put(box,tread,side*4.45,.013,z+j*.102,.36,.025,.043);
    }
    put(unit,concrete,side*5.8,.29,z+3.1,1.03,.52,1.88);
    put(unit,iron,side*5.8,.572,z+3.1,1.1,.092,1.92);
  }
  // The Exchange concourse has a curved metal canopy, exposed ribs and standing-height glazing.
  const canopy=keep(envelope([[0,1.0,1.00,0,0],[.18,1.0,1.00,0,0],[.57,.88,.96,.035,.06],
    [.95,.61,.84,.082,.15],[1.16,.28,.76,.11,.22],[1.22,.014,.72,.11,.22]],8));
  const bolt=keep(new T.CylinderGeometry(.5,.57,1,6));
  const stationX=14.7,stationZ=-87.7;
  put(canopy,enamel,stationX,3.35,stationZ,4.62,1.30,9.9,0,.035);
  put(unit,iron,stationX,3.36,stationZ,7.36,.24,17.38,0,.035);
  put(unit,concrete,stationX,1.62,stationZ+7.5,6.76,3.14,.32,0,.035);
  put(unit,concrete,stationX,.19,stationZ,7.68,.38,17.73);
  put(unit,paving,stationX,.39,stationZ,7.52,.04,17.59);
  put(unit,tread,stationX-3.68,.35,stationZ,.30,.12,17.7);
  for(let i=0;i<9;i++){
    put(box,orange,stationX-3.85,.386,stationZ+(i-4)*1.95,.07,.009,.44);
  }
  const activeWindow=6.87;
  put(unit,trim,stationX+.23,activeWindow,stationZ+.04,.49,5.25,1.55,0,.05,.14);
  put(unit,iron,stationX-.71,activeWindow+.12,stationZ+.15,.48,4.23,1.58,0,.08,-.16);
  put(unit,neon[1],stationX-.98,activeWindow+.29,stationZ+.94,.059,3.61,.052,0,0,-.16);
  for(let j=0;j<7;j++){
    const z=stationZ+(j-3)*2.20;
    put(unit,iron,stationX-.01,3.03,z,7.81,.12,.15);
    put(unit,orange,stationX-1.55,2.97,z+.16,2.4,.042,.09);
    put(unit,enamel,stationX+3.84,1.60,z,.19,3.28,.21);
    put(unit,enamel,stationX-3.77,1.60,z,.24,3.26,.24);
    if(j!==3){
      put(unit,plaster,stationX-3.73,.49,z+.99,.20,.51,1.97);
      put(box,glass,stationX-3.70,1.82,z+.98,.039,1.98,1.97);
      put(unit,iron,stationX-3.70,2.92,z+1.01,.12,.074,2.03);
    }
    for(const side of [-1,1])put(bolt,trim,stationX+side*3.37,2.97,z,.15,.065,.15);
  }
  for(const dz of [-4.1,4.7]){
    put(unit,plaster,stationX+1.16,.52,stationZ+dz,1.32,.54,3.3);
    put(unit,ceramic,stationX+1.09,.81,stationZ+dz,1.46,.11,3.39);
    put(unit,iron,stationX+1.76,1.09,stationZ+dz,.16,.63,3.31);
    for(const dz2 of [-1.46,0,1.46])put(unit,trim,stationX+.63,.66,stationZ+dz+dz2,.075,.51,.075);
  }
  sign(stationX-3.99,2.73,stationZ,'弦港悬轨','EXCHANGE / PLATFORM B','#e0a886',4.14,Math.PI*.5);
  sign(stationX,2.24,stationZ+7.70,'轨道 B','ECHO HABITAT','#c3e7f8',4.47);
  collisions.push([stationX,stationZ,3.85,9.1,4.63]);
  // Edge drains, pavers and painted maintenance marking belong to separate material layers.
  for(const side of [-1,1])for(let j=0;j<26;j++){
    const z=-21-j*6.37,x=side*4.70;
    put(unit,concrete,x,.063,z,.31,.11,5.97);
    put(box,iron,x-side*.23,.012,z,.118,.021,5.97);
    if(j%3===0){
      put(unit,tread,x-side*.31,.02,z+1.67,.33,.025,1.17);
      for(let press=0;press<8;press++){
        put(box,dark,x-side*.31,.035,z+1.15+press*.13,.28,.008,.06);
      }
    }
  }

  const frames=structureBuilder(root);
  const bayLights=[
    [0x48606a,0x10262e,.20],[0x567888,0x204558,.23],[0x2f4449,0x10171c,.065],
    [0x8f765d,0xa96132,.45],[0x537581,0x518e98,.32],[0x313c4b,0x161c2a,.11],
  ].map(([color,emissive,emissiveIntensity])=>towerGlazing(frames.finish,{color,emissive,emissiveIntensity}));
  const towerSkins=scans.towerSurfaces();
  Object.values(towerSkins).forEach(finish);
  const frameMaterials={...towerSkins,lights:bayLights};
  for(const [i,[x,z,width,depth,height,angle]] of capital.parcels.entries()){
    const lot={x,z,width,depth,height,angle,seed:i*73831+110,floor:mobile?5.2:4.0};
    if(i<9){
      framedTowers(frames,frameMaterials,{...lot,bays:mobile?3:5});
    }else{
      taperedTower(frames,{...frameMaterials,signal:neon[i%3]},
        {...lot,variant:i%2,floor:mobile?6.1:4.8});
    }
  }

  // The utility galleries carry conduits across the street on independent
  // masts. Each deck bears on a crosshead directly above its foundations.
  for(const z of [-62,-121,-171]){
    const y=12+(-z-62)*.035;
    const {place,chamfer,block,beam,bounds}=frames;
    place(chamfer,towerSkins.recess,0,y,z,13.75,1.84,3.38);
    place(chamfer,towerSkins.trim,0,y-.94,z,13.92,.27,3.68);
    for(const face of [-1,1]){
      for(let i=-4;i<=4;i++){
        place(block,bayLights[i%3===0?3:1],i*1.35,y+.26,z+face*1.70,1.12,.54,.06);
        place(chamfer,towerSkins.metal,i*1.35-.64,y+.09,z+face*1.76,.11,1.34,.22);
      }
      place(block,neon[1],0,y-.65,z+face*1.80,11.38,.042,.071);
    }
    for(const side of [-1,1]){
      const x=side*6.12;
      place(chamfer,towerSkins.concrete,x,.23,z,1.25,.88,2.01);
      place(chamfer,towerSkins.metal,x,(y-.8)*.5,z,.72,y-.78,1.14);
      for(const front of [-1,1]){
        beam(towerSkins.trim,[x,y-3.28,z],[x-side*.64,y-1.04,z+front*1.46],.29);
      }
      bounds.push([x,z,.63,1.01,y]);
    }
  }
  for(let i=0;i<5;i++){
    taperedTower(frames,{...frameMaterials,signal:neon[1]},{
      x:31+i*3.15,z:-103+i*2.18,width:3.9,depth:5.4,height:28+i*7.1,angle:-.17,
      variant:1,service:true,floor:5.1,
    });
  }

  buildLandmark(frames,scans,capital);
  buildStreetWorks(frames,scans,body,capital);

  const padMark=keep(new T.RingGeometry(7.9,8.25,48).rotateX(-Math.PI/2));
  put(padMark,orange,pad.x,.031,pad.z,1,1,1);
  for(let i=0;i<12;i++){
    const angle=i/12*TAU;
    put(box,orange,pad.x+Math.cos(angle)*9,.075,pad.z+Math.sin(angle)*9,.26,.06,.45);
  }
  sign(0,4.3,3,'弦港城','XIANGANG / P01','#a5deff',7.7);
  for(const side of [-1,1])put(column,metal,side*5,2.15,3,.45,4.3,.45);
  for(const [g,variants] of batches)for(const [mat,matrices] of variants){
    const mesh=new T.InstancedMesh(g,mat,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.receiveShadow=!mobile;
    mesh.castShadow=!mobile&&g===unit&&(mat===cladding||mat===enamel||mat===plaster);
    root.add(mesh);
  }
  // Low-power pools of light let the lights affect moving suits and traffic.
  for(const [index,z] of [-28,-63,-100,-140].entries()){
    const lamp=new T.PointLight(districts[index%3].accent,67,16,2);
    lamp.position.set(index%2?4.7:-4.7,3.65,z);root.add(lamp);
    if(!mobile){
      const warm=new T.PointLight(0xffc78f,66,15,2);
      warm.position.set(index%2?-5.1:5.1,3.1,z-7.2);root.add(warm);
    }
  }
  collisions.push(...frames.bounds);
  const towerMeshes=frames.append(mobile);
  const lanterns=[
    {x:-5.15,z:-23,h:4.45,tint:0xffbc7c,aim:1.1},
    {x:5.4,z:-54,h:4.35,tint:0x83cfff,aim:-1.5},
    {x:9.5,z:-82.4,h:5.35,tint:0xffaf84,aim:3.0},
    {x:-5.15,z:-115,h:4.15,tint:0x94aaff,aim:-2.5},
    {x:5.25,z:-148,h:4.45,tint:0xe8c5ff,aim:1.15},
  ];
  let activeLantern;
  const key=mobile?null:new T.SpotLight(0xffc18d,0,22,.89,.68,2);
  let shadowAt=-Infinity;
  if(key){
    key.castShadow=true;
    key.shadow.mapSize.set(512,512);
    key.shadow.camera.near=.38;key.shadow.camera.far=22;
    key.shadow.bias=-.00012;key.shadow.normalBias=.039;
    key.shadow.autoUpdate=false;
    root.add(key,key.target);
  }
  function illuminate(anchor,time){
    if(!key)return false;
    const x=anchor.x-root.position.x,z=anchor.z-root.position.z;
    if(anchor.y-root.position.y>25||Math.abs(x)>26||z<-197||z>1){
      key.intensity=0;return false;
    }
    let nearest=lanterns[0];
    for(const lamp of lanterns)if(Math.abs(lamp.z-z)<Math.abs(nearest.z-z))nearest=lamp;
    const change=nearest!==activeLantern&&(!activeLantern||Math.abs(activeLantern.z-z)>Math.abs(nearest.z-z)+3.4);
    if(change){
      activeLantern=nearest;
      key.color.setHex(nearest.tint);
      key.position.set(nearest.x,nearest.h,nearest.z);
      key.target.position.set(nearest.aim,.23,nearest.z-2.2);
    }
    key.intensity=226*(1-T.MathUtils.smoothstep(Math.abs(z-activeLantern.z),6,16));
    if(!change&&(time<shadowAt||key.intensity<1))return false;
    shadowAt=time+.18;key.shadow.needsUpdate=true;return true;
  }
  return {collisions,illuminate,reflect:reflection?.render,dispose(){
    key?.shadow.dispose();reflection?.dispose();towerMeshes.dispose();scans.dispose();
    root.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
    shared.forEach(g=>g.dispose());
    materials.forEach(m=>{m.map?.dispose();m.dispose();});
  }};
}

export function createCityWeather(root,reduced,tint=0xb3cfff,storms=true) {
  const local=new T.Vector3();
  const sky=new T.Mesh(new T.SphereGeometry(3200,32,18),new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},flash:{value:0},opacity:{value:0},regionTint:{value:new T.Color(tint)}},
    vertexShader:`varying vec3 ray;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`varying vec3 ray;uniform float clock,flash,opacity;uniform vec3 regionTint;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      float hash(vec2 p){return fract(sin(dot(p,vec2(55.521,23.137)))*5412.24);}
      float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        #include <logdepthbuf_fragment>
        vec3 d=normalize(ray);float y=max(0.,d.y);
        vec3 color=mix(vec3(.102,.145,.227),vec3(.012,.016,.041),smoothstep(-.03,.65,d.y));
        vec2 uv=d.xz/(.21+y)+vec2(clock*.0017,0.);
        float clouds=grain(uv*4.)*.55+grain(uv*9.)*.25+grain(uv*19.)*.13+grain(uv*43.)*.07;
        float cloud=smoothstep(.42,.68,clouds)*smoothstep(-.01,.12,d.y);
        vec3 moon=normalize(vec3(-.39,.46,-.86));float radius=length(d-moon);
        float disk=1.-smoothstep(.124,.127,radius);
        float scar=grain(d.xz*113.)*.55+grain(d.xz*290.)*.31;
        color+=vec3(.25,.31,.43)*disk*(.43+scar)*smoothstep(-.033,.124,d.x-moon.x+.062);
        color+=exp(-radius*10.)*vec3(.065,.064,.105);
        color=mix(color,vec3(.026,.040,.082)+clouds*vec3(.043,.063,.117),cloud*.91);
        color+=flash*cloud*vec3(.11,.24,.45)*max(0.,1.-length(d-normalize(vec3(.2,.44,-1.)))*.98);
        float rim=pow(max(0.,1.-abs(d.y)),7.);
        color=color*mix(vec3(1.),regionTint,.36)+regionTint*rim*.027;
        gl_FragColor=vec4(color,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled=false;sky.renderOrder=-50;root.add(sky);
  const points=[],rand=seeded(921);
  function stroke(x,y,z,steps,dx,dy){
    for(let i=0;i<steps;i++){
      const nextX=x+dx+(rand()-.5)*19,nextY=y+dy,nextZ=z+(rand()-.5)*11;
      points.push(x,y,z,nextX,nextY,nextZ);
      x=nextX;y=nextY;z=nextZ;
    }
  }
  stroke(45,302,-338,22,-1.8,-10.1);
  stroke(41,245,-338,13,6.1,-9);
  stroke(31,189,-338,10,-6.8,-8);
  const lightning=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),
    new T.LineBasicMaterial({color:0xbce6ff,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));
  root.add(lightning);
  const rainGeometry=new T.BufferGeometry();
  const drops=new Float32Array((reduced?0:420)*6);
  for(let i=0;i<drops.length;i+=6){
    const x=(rand()-.5)*31,y=rand()*16,z=(rand()-.5)*37;
    drops.set([x,y,z,x-.04,y+.24+rand()*.22,z],i);
  }
  rainGeometry.setAttribute('position',new T.BufferAttribute(drops,3));
  const rain=new T.LineSegments(rainGeometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`uniform float clock; varying float mist;
      void main(){
        vec3 p=position;
        float fall=clock*(7.+fract(p.z*.16)*3.);
        p.y=mod(p.y-fall,16.);
        p.x+=(p.y-8.)*.17;
        vec4 view=modelViewMatrix*vec4(p,1.);
        mist=smoothstep(2.,7.,length(view.xyz))*(1.-smoothstep(10.,23.,length(view.xyz)));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying float mist;
      void main(){gl_FragColor=vec4(.50,.63,.81,.27*mist);}`,
  }));
  rain.frustumCulled=false;root.add(rain);
  return {
    get opacity(){return sky.material.uniforms.opacity.value;},
    update(t,anchor){
      root.worldToLocal(local.copy(anchor));
      const altitude=local.y;
      const nearby=Math.hypot(local.x,local.z);
      const opacity=(1-T.MathUtils.smoothstep(altitude,260,1000))*
        (1-T.MathUtils.smoothstep(nearby,490,1120));
      const cycle=t%20;
      const flash=reduced||!storms?0:Math.exp(-Math.abs(cycle-8.4)*23)*.88+Math.exp(-Math.abs(cycle-8.62)*26)*.36;
      sky.material.uniforms.clock.value=reduced?0:t;sky.material.uniforms.flash.value=flash;
      sky.material.uniforms.opacity.value=opacity;
      sky.visible=opacity>.001;
      rain.visible=!reduced&&storms&&altitude<32;
      rain.position.set(Math.round(local.x/5)*5,0,Math.round(local.z/5)*5);
      rain.material.uniforms.clock.value=t;
      lightning.visible=flash>.03;lightning.material.opacity=flash*.8;
    },
    dispose(){for(const mesh of [sky,lightning,rain]){mesh.geometry.dispose();mesh.material.dispose();}}
  };
}

const people=[
  ['涟·汐带','导雷工程师','导雷广场上方的三环是感应线圈。看见城外的云闪烁时，深蓝色那环先接住电荷。'],
  ['瓦绡','菌茶摊主','下雨时菌盖张开，茶汤就有咸味。我的摊位在青色灯带下面。'],
  ['刻岚','浮舱修造师','浮舱走二层货道。你可以沿街步行到广场，去回声居住区就跟着紫灯走。'],
  ['迦汐','回声住舱管理员','这里的塔顶向同一方向弯，能让雨水沿着外骨架汇到地底。'],
  ['雾簇','弦港补给员','P01 泊位在入城牌楼外。沿路面琥珀色灯圈就能找到自己的船。'],
  ['暮梭','夜班运输员','我把新到的运单送去交换所。你要是刚落地，先沿着蓝灯看看市集。'],
  ['艾澜','巡渠员','不同颜色的路灯通向不同街区。每次雷暴后，我都要沿三段灯带巡视一遍。'],
  ['织雨','雨衣工坊学徒','我们用菌丝织挡雨翼，外层透明，拆下来可以单独晾干。'],
];
const routes=[
  [[2.5,-20],[3.4,-34],[2.6,-43]], [[-3.5,-28],[-3.8,-39],[-4,-45]],
  [[3.4,-53],[3.5,-64],[4,-75]], [[-3.7,-124],[-3.6,-142],[-3.7,-162]],
  [[3.2,-8],[3.5,-17],[3.4,-26]], [[-3.5,-54],[-3.9,-75],[-3.1,-91]],
  [[3.6,-92],[3.4,-111],[3.7,-127]], [[-3.3,-98],[-3.7,-108],[-3.6,-124]],
];
function residents(root) {
  const family=makeSilkfolkFamily();
  const palette=[0xa0becd,0x72568f,0xc28c62,0x8bc0aa,0xb78991,0x89a3c6,0xaeb79a,0xca987b];
  const actors=people.map(([name,role,line],i)=>{
    const rig=family.create(i,palette[i]);
    const scale=[1.04,.87,1.10,.98,.91,1.05,.94,.83][i];
    rig.root.scale.setScalar(scale);
    root.add(rig.root);rig.root.name=name;
    const track=routes[i].map(([x,z])=>new T.Vector3(x,0,z));
    return {id:'noctis-'+i,name,role,line,rig,pos:new T.Vector3(),track,step:1,speed:.75+i*.058,phase:i*.5,poseAt:0};
  });
  const local=new T.Vector3(),dir=new T.Vector3();
  for(const a of actors)a.rig.root.position.copy(a.track[0]);
  return {
    actors,
    update(anchor,t,reduced){
      local.copy(anchor).sub(root.position);
      for(const a of actors){
        const person=a.rig.root, distance=person.position.distanceToSquared(local);
        person.visible=distance<158**2;
        root.localToWorld(a.pos.copy(person.position));
        if(!person.visible||t<a.poseAt)continue;
        const elapsed=Math.min(.085,t-a.poseAt+.047);a.poseAt=t+.047;
        const meets=distance<3.8**2,goal=a.track[a.step];
        dir.copy(meets?local:goal).sub(person.position);dir.y=0;
        if(!meets&&dir.lengthSq()<.29)a.step=(a.step+1)%a.track.length;
        if(dir.lengthSq()>.04){
          dir.normalize();a.phase+=elapsed;
          const angle=Math.atan2(-dir.x,-dir.z);
          person.rotation.y+=Math.atan2(Math.sin(angle-person.rotation.y),Math.cos(angle-person.rotation.y))*
            (1-Math.exp(-elapsed*5));
          if(!meets)person.position.addScaledVector(dir,elapsed*a.speed);
        }
        a.rig.update(t+a.phase,elapsed,meets?0:a.speed,meets,reduced,()=>.015);
        root.localToWorld(a.pos.copy(person.position));
      }
    },
    dispose(){
      for(const a of actors)a.rig.root.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
      family.dispose();
    },
  };
}

function shuttles(root,mobile){
  const hull=new T.CylinderGeometry(.75,1,1,7).scale(1,.37,2.6);
  const cockpit=new T.SphereGeometry(.66,12,8).scale(.91,.46,1.6);
  const rail=new T.BoxGeometry(.083,.071,1.56);
  const armor=new T.MeshStandardMaterial({color:0x5c6786,roughness:.31,metalness:.63});
  const visor=new T.MeshStandardMaterial({color:0x111d2e,roughness:.16,metalness:.60});
  const nav=new T.MeshBasicMaterial({color:0x79e6ff,toneMapped:false});
  const ships=Array.from({length:mobile?3:6},(_,i)=>{
    const ship=new T.Group();ship.add(new T.Mesh(hull,armor));
    const glass=new T.Mesh(cockpit,visor);glass.position.set(0,.21,-.50);ship.add(glass);
    for(const side of [-1,1]){const light=new T.Mesh(rail,nav);light.position.set(side*.61,-.12,.12);ship.add(light);}
    root.add(ship);return {ship,offset:i/6*440};
  });
  return {update(t){
    for(const [i,{ship,offset}] of ships.entries()){
      const distance=(offset+t*(8+i%3))%440;
      const side=i%2===0?1:-1;
      ship.position.set(side*(10+i%3*7),24+i%3*10+.3*Math.sin(t*.81+i),side*(distance-240)-80);
      ship.rotation.set(0,side>0?Math.PI:0,.07*Math.sin(t*.75+i));
    }
  },dispose(){for(const r of [hull,cockpit,rail,armor,visor,nav])r.dispose();}};
}

export function createNoctis(scene,body,{mobile,reduced}){
  const root=new T.Group();root.name='弦港城';
  root.position.copy(body.position).addScaledVector(up,body.radius+.018);
  const position=root.position.clone().add(new T.Vector3(0,2.7,-28));
  const landing=root.position.clone().add(new T.Vector3(pad.x,1,pad.z));
  const markers=[{name:'弦港 · P01 泊位',position:landing,color:'#ffcb8c'},
    ...capital.landmarks.map(([,name,x,z])=>({name,position:root.position.clone().add(new T.Vector3(x,3.9,z)),color:capital.color}))];
  let buildings,sky,crowd,traffic;
  let lastTime=-Infinity;
  const clear=()=>{
    if(!buildings)return;
    scene.remove(root);buildings.dispose();sky.dispose();crowd.dispose();traffic.dispose();
    root.clear();buildings=sky=crowd=traffic=null;lastTime=-Infinity;
  };
  const offset=new T.Vector3();
  return {
    position,markers,
    reflect(renderer,scene,camera,time){buildings?.reflect?.(renderer,scene,camera,time);},
    get visible(){return Boolean(buildings);},
    get footprints(){return buildings?.collisions||[];},
    get skyOpacity(){return sky?.opacity||0;},
    update(anchor,active,t){
      const distance=anchor.distanceToSquared(position);
      if(!active||distance>1600**2){clear();return;}
      if(!buildings){
        if(distance>1180**2)return;
        buildings=buildDistrict(root,mobile,body);sky=createCityWeather(root,reduced);crowd=residents(root);traffic=shuttles(root,mobile);
        scene.add(root);root.updateMatrixWorld(true);
      }
      sky.update(t,anchor);
      if(distance<380**2&&t>=lastTime){
        lastTime=t+.045;traffic.update(t);crowd.update(anchor,t,reduced);
      }
      return buildings.illuminate(anchor,t);
    },
    occupies(point,margin){return cityBounds(body,point,margin)===capital;},
    blocks(point,margin=.27){
      const p=offset.copy(point).sub(root.position);
      return !!buildings&&(cityBounds(body,point,margin)===capital||cityAccessAt(body,point,margin))&&
        intersectsStructure(p,buildings.collisions,margin);
    },
    landingPad(point){
      const p=offset.copy(point).sub(root.position);
      if(Math.hypot(p.x-pad.x,p.z-pad.z)<pad.radius-3.9)return {radius:point.distanceTo(body.position)-p.y+.10};
      return null;
    },
    nearestResident(point,range=4.5){
      let best=null,dist=range**2;
      for(const a of crowd?.actors||[]){
        const d=a.pos.distanceToSquared(point);
        if(a.rig.root.visible&&d<dist){best=a;dist=d;}
      }
      return best;
    },
  };
}
