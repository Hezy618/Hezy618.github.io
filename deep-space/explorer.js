// Expedition suit with a soft pressure garment and a ceramic helmet shell.
import * as T from './vendor/three.module.min.js';
import { bevel, canvasTexture, mesh, tube } from './mesh.js';

import {pressureSleeve} from './pressure-fabric.js';

import {acquireEvaSurfaces,textile,enamel,coatedVisor} from './eva-materials.js';

function fabrics(scans){
  const shell=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness});
  return {
    canvas:textile(scans.weave,0xe9d7b1,{repeat:2.6,relief:.98,sheen:.22}),
    cloth:textile(scans.weave,0x303f45,{repeat:3.4,relief:.80,sheen:.15}),
    leather:textile(scans.grip,0x52504b,{repeat:1.18,relief:.84}),
    ceramic:enamel(0xf1e1be),
    ivory:enamel(0xf1e0bd,.55,.09),
    edge:shell(0x353d42,.51,.58),
    gasket:shell(0x603831,.87,.035),
    titanium:enamel(0x92979d,.33,.70),copper:shell(0xbc8253,.42,.52),visor:coatedVisor(),
    light:new T.MeshStandardMaterial({color:0xa0f9ed,emissive:0x51bfbe,emissiveIntensity:.9}),
  };
}
function pivot(parent,x,y,z){
  const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
}
function oval(parent,mat,x,y,z,w,h,d){
  const g=new T.SphereGeometry(1,26,18);g.scale(w,h,d);return mesh(parent,g,mat,x,y,z);
}
function plate(parent,mat,x,y,z,w,h,d,r=.017){
  return mesh(parent,bevel(w,h,d,Math.min(r,w*.45,h*.45,d*.45)),mat,x,y,z);
}
function ring(parent,mat,x,y,z,outer,tubeRadius,axis='y'){
  const r=mesh(parent,new T.TorusGeometry(outer,tubeRadius,8,44),mat,x,y,z);
  if(axis==='y')r.rotation.x=Math.PI/2;
  if(axis==='x')r.rotation.y=Math.PI/2;
  return r;
}
// The visor rim and glass follow the curvature of the helmet, including the recess at the nose.
function visorPanel(parent,mat,w,h,d,angle,top,bottom,glass=false){
  const points=[],normals=[],colors=[],uv=[],indices=[];
  for(let v=0;v<=12;v++)for(let u=0;u<=36;u++){
    const a=(u/36*2-1)*angle,edge=Math.abs(a/angle)**3;
    const latitude=T.MathUtils.lerp(bottom+edge*.23,top-edge*.17,v/12);
    const cp=Math.cos(latitude),x=cp*Math.sin(a),y=Math.sin(latitude),z=-cp*Math.cos(a);
    points.push(x*w,y*h,z*d);normals.push(x,y,z);uv.push(u/36,v/12);
    if(glass){
      const horizon=Math.exp(-((latitude-.12-a*.053)**2)/.0038);
      const warm=Math.max(0,Math.sin(a*1.4-.2))*Math.max(0,.1-latitude);
      const highlight=Math.exp(-(((latitude-.34+(a+.33)*.10)/.065)**2+((a+.42)/.20)**2));
      const rim=Math.max(0,Math.abs(a/angle)-.75)*.13;
      colors.push(.015+horizon*.031+warm*.16+highlight*.49+rim,
        .023+horizon*.044+warm*.087+highlight*.42+rim*.72,
        .035+horizon*.067+highlight*.36+rim*.51);
    }
    if(u&&v){const i=v*37+u;indices.push(i-38,i-1,i,i-38,i,i-37);}
  }
  const g=new T.BufferGeometry();g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(glass)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return mesh(parent,g,mat);
}
function serialMark(parent){
  const stamp=canvasTexture(256,160,ctx=>{
    ctx.fillStyle='#183134';ctx.fillRect(0,0,256,160);
    ctx.fillStyle='#c45c4e';ctx.fillRect(12,10,5,138);
    ctx.fillStyle='#fff1c7';ctx.font='bold 80px sans-serif';ctx.fillText('07',28,96);
    ctx.fillStyle='#a2d4cb';ctx.font='bold 18px sans-serif';ctx.fillText('MERIDIAN  /  EVA',29,131);
    ctx.fillStyle='#c45c4e';
    for(let i=0;i<6;i++)ctx.fillRect(165+i*10,50,3+(i%2)*2,42);
  });
  const mat=new T.MeshStandardMaterial({map:stamp,roughness:.5,metalness:.18});
  mesh(parent,new T.PlaneGeometry(.224,.144),mat,0,.031,.126);
}
// Combine rigid details per material inside each moving joint.
function batch(group){
  for(const child of [...group.children])if(child.isGroup)batch(child);
  const batches=new Map();
  for(const child of group.children)if(child.isMesh){
    const list=batches.get(child.material)||[];list.push(child);batches.set(child.material,list);
  }
  for(const [mat,items] of batches){
    if(items.length<2)continue;
    const pos=[],normal=[],uv=[],idx=[];
    for(const item of items){
      item.updateMatrix();const g=item.geometry;g.applyMatrix4(item.matrix);
      const base=pos.length/3;pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);
      if(g.attributes.uv)uv.push(...g.attributes.uv.array);else for(let i=0;i<g.attributes.position.count;i++)uv.push(0,0);
      const index=g.index;
      for(let i=0;i<(index?index.count:g.attributes.position.count);i++)idx.push(base+(index?index.getX(i):i));
      group.remove(item);g.dispose();
    }
    const geom=new T.BufferGeometry();geom.setIndex(idx);
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh(group,geom,mat);
  }
}
export function createExplorer(reduced=false){
  const root=new T.Group(), pelvis=pivot(root,0,.66,0),torso=pivot(pelvis,0,.10,0);
  root.name='Meridian surveyor 07';
  const scans=acquireEvaSurfaces(),m=fabrics(scans);
  oval(pelvis,m.cloth,0,.022,.012,.228,.169,.167);
  oval(torso,m.cloth,0,.129,.0,.251,.264,.184);
  mesh(torso,pressureSleeve([[-.08,.133],[.025,.208],[.13,.248],[.24,.261],[.315,.209],[.38,.111]],.79,6,.014),m.canvas,0,0,-.014);
  const collar=ring(torso,m.gasket,0,.29,.004,.193,.041);
  collar.scale.y=.93;
  ring(torso,m.titanium,0,.327,.004,.187,.016);
  ring(pelvis,m.gasket,0,.064,.015,.222,.022).scale.y=.74;
  for(const side of [-1,1]){
    const strap=plate(torso,m.cloth,side*.168,.156,-.157,.048,.267,.033);strap.rotation.z=-side*.20;
    plate(torso,m.titanium,side*.169,.151,-.182,.055,.044,.023);
    plate(torso,m.edge,side*.169,.150,-.198,.033,.016,.012);
    for(let n=0;n<4;n++){
      const x=side*(.164+n*.008);
      plate(torso,m.copper,x,.085+n*.007,-.182,.010,.012,.009,.002);
    }
    plate(pelvis,m.ceramic,side*.147,.054,-.121,.109,.109,.055,.017).rotation.y=-side*.46;
  }
  const unit=pivot(torso,0,.181,-.204);
  plate(unit,m.edge,0,0,-.006,.278,.220,.099,.023);
  plate(unit,m.ivory,0,.005,-.052,.249,.192,.059,.017);
  plate(unit,m.edge,-.051,.038,-.086,.093,.059,.016,.006);
  plate(unit,m.light,-.051,.040,-.097,.065,.029,.006);
  ring(unit,m.titanium,.052,.018,-.089,.035,.009,'z');
  oval(unit,m.edge,.052,.018,-.097,.025,.025,.010);
  plate(unit,m.gasket,.004,-.059,-.087,.113,.017,.013,.004);
  for(const x of [-.092,.093])for(const y of [-.063,.068])oval(unit,m.titanium,x,y,-.083,.008,.008,.006);
  for(const side of [-1,1]){
    tube(torso,m.gasket,[[side*.18,.272,-.127],[side*.222,.204,-.100],[side*.198,.062,-.123],[side*.163,-.011,-.111]],.006,true);
    for(let n=0;n<5;n++)oval(torso,m.ivory,side*(.166+n*.007),.03+n*.025,-.127,.0028,.006,.003);
  }
  const pack=pivot(torso,0,.124,.177);
  for(const side of [-1,1]){
    const belt=plate(pelvis,m.gasket,side*.198,.067,.003,.045,.064,.17,.010);
    belt.rotation.z=side*.15;
    plate(pelvis,m.ivory,side*.218,.069,.013,.015,.044,.067,.007);
  }
  plate(pack,m.edge,0,.038,.024,.398,.436,.17,.042);
  plate(pack,m.ceramic,0,.032,.079,.328,.341,.088,.027);
  const handle=ring(pack,m.titanium,0,.242,.062,.11,.013,'z');handle.scale.y=.6;
  plate(pack,m.ivory,0,.112,.087,.339,.073,.105,.018);
  plate(pack,m.gasket,0,-.106,.096,.355,.054,.110,.009);
  for(const x of [-.112,.112]){
    plate(pack,m.edge,x,-.124,.142,.033,.042,.020);
    plate(pack,m.titanium,x,-.123,.156,.025,.020,.012);
  }
  plate(pack,m.gasket,0,-.207,.057,.275,.041,.134);
  for(let i=0;i<3;i++)plate(pack,m.light,-.044+i*.036,-.163,.156,.014,.014,.009);
  serialMark(pack);
  for(const side of [-1,1]){
    oval(pack,m.ivory,side*.20,.025,.08,.072,.171,.075);
    for(const h of [-.072,.105])ring(pack,m.edge,side*.20,h,.08,.064,.009);
    tube(torso,m.cloth,[[side*.19,.22,.27],[side*.271,.172,.213],[side*.283,.065,.082],[side*.227,.043,-.113]],.021,true);
    for(let i=0;i<5;i++)ring(torso,m.edge,side*(.282-i*.001),.073+i*.016,.089+i*.017,.020,.0048);
  }
  for(let i=0;i<4;i++)plate(pack,m.edge,0,-.108+i*.014,.129,.18,.008,.01);
  const head=pivot(torso,0,.534,-.012);
  oval(head,m.ceramic,0,0,0,.371,.354,.351);
  visorPanel(head,m.edge,.379,.362,.36,1.43,.65,-.73);
  visorPanel(head,m.copper,.382,.365,.363,1.37,.582,-.67);
  visorPanel(head,m.visor,.384,.367,.365,1.34,.56,-.64,true);
  ring(head,m.edge,0,-.285,.018,.229,.036);
  ring(head,m.titanium,0,-.281,.018,.237,.012);
  const cameraPod=plate(head,m.ivory,.252,.228,-.090,.120,.105,.167,.027);
  cameraPod.rotation.z=-.21;
  for(const y of [.211,.252]){
    ring(head,m.edge,.262,y,-.174,.017,.0058,'z');
    oval(head,m.edge,.262,y,-.180,.014,.014,.009);
  }
  for(const side of [-1,1]){
    oval(head,m.edge,side*.346,-.009,.036,.053,.137,.133);
    oval(head,m.ivory,side*.375,-.013,.038,.041,.111,.103);
    ring(head,m.copper,side*.411,-.009,.041,.069,.009,'x');
    oval(head,m.edge,side*.413,-.009,.04,.006,.044,.044);
    plate(head,m.light,side*.383,.098,.014,.031,.022,.056);
    tube(head,m.ivory,[[side*.312,.15,.106],[side*.247,.227,.137],[side*.10,.29,.158]],.012,true);
  }
  // An inset crown panel wraps around the back into the two removable ear housings.
  for(const side of [-1,1]){
    const seam=[], piping=[];
    for(let i=0;i<=12;i++){
      const a=-.99+i*.206, x=side*(.138+.047*Math.cos(a));
      const r=Math.sqrt(1-(x/.371)**2);
      seam.push([x,.355*r*Math.cos(a),.353*r*Math.sin(a)]);
      piping.push([x+side*.012,.356*r*Math.cos(a),.354*r*Math.sin(a)]);
    }
    tube(head,m.edge,seam,.006,true);tube(head,m.ivory,piping,.003,true);
    for(const a of [-.65,.19,1.05]){
      oval(head,m.copper,side*.409,-.013+.083*Math.sin(a),.038+.083*Math.cos(a),.006,.009,.009);
    }
  }
  for(const h of [-.10,-.067,-.034])plate(head,m.edge,0,h,.342,.158,.013,.022);
  const limbs=[-1,1].map(side=>{
    const hip=pivot(pelvis,side*.132,.012,0),knee=pivot(hip,0,-.267,0),ankle=pivot(knee,0,-.266,0);
    mesh(hip,pressureSleeve([[-.265,.069],[-.202,.093],[-.10,.112],[.008,.106],[.057,.077]],1.05,4,.011),m.canvas);
    tube(hip,m.gasket,[[side*.066,.018,.074],[side*.099,-.074,.061],[side*.088,-.18,.051],[side*.060,-.258,.040]],.0049,true);
    const cargo=plate(hip,m.cloth,side*.095,-.117,.006,.038,.14,.107);
    cargo.rotation.z=side*-.08;
    plate(hip,m.ivory,side*.115,-.082,.005,.014,.025,.100);
    oval(knee,m.cloth,0,.015,0,.095,.103,.099);
    oval(knee,m.edge,0,.016,-.066,.089,.084,.048);
    oval(knee,m.ivory,0,.024,-.087,.076,.068,.037);
    for(let sill=0;sill<3;sill++){
      plate(knee,m.gasket,0,-.011+sill*.017,-.121,.083+sill*.007,.005,.008,.002);
    }
    oval(knee,m.canvas,0,-.117,0,.10,.139,.105);
    ring(knee,m.gasket,0,-.153,.0,.099,.020);
    mesh(knee,pressureSleeve([[-.252,.067],[-.213,.082],[-.168,.093],[-.129,.096],[-.102,.089]],1.04,4,.014),m.canvas);
    for(const offset of [-.045,.045])plate(knee,m.titanium,offset,.021,-.103,.017,.069,.015);
    oval(ankle,m.leather,0,-.06,-.048,.109,.077,.157);
    oval(ankle,m.ceramic,0,-.061,-.108,.104,.055,.108);
    for(const z of [-.14,-.085,-.026,.035]){
      for(const edge of [-1,1]){
        const tread=plate(ankle,m.edge,edge*.055,-.125,z,.088,.027,.022,.005);
        tread.rotation.y=edge*.32;
      }
    }
    plate(ankle,m.cloth,0,-.114,-.037,.213,.044,.276,.020);
    const shoulder=pivot(torso,side*.249,.247,0),elbow=pivot(shoulder,0,-.195,0);
    mesh(shoulder,pressureSleeve([[-.203,.058],[-.157,.081],[-.06,.097],[.025,.066]],.96,4,.009),m.cloth);
    oval(shoulder,m.gasket,side*.014,-.036,0,.115,.090,.117);
    oval(shoulder,m.canvas,side*.016,-.015,.006,.116,.080,.120);
    plate(shoulder,m.ivory,side*.105,-.034,0,.023,.065,.069);
    oval(elbow,m.cloth,0,0,0,.078,.073,.083);
    mesh(elbow,pressureSleeve([[-.171,.062],[-.134,.077],[-.091,.084],[-.046,.088],[.016,.068]],1.04,4,.011),m.canvas);
    ring(elbow,m.gasket,0,-.146,0,.066,.014);
    ring(elbow,m.ivory,0,-.128,0,.079,.014);
    oval(elbow,m.leather,0,-.181,-.01,.067,.063,.065);
    for(let digit=0;digit<4;digit++){
      const finger=oval(elbow,m.leather,(digit-1.5)*.031,-.233+Math.abs(digit-1.3)*.008,-.03,.02,.047,.024);
      finger.rotation.x=.36;
    }
    const thumb=oval(elbow,m.leather,-side*.06,-.209,-.045,.024,.041,.026);thumb.rotation.z=-side*.48;
    oval(elbow,m.ivory,side*.017,-.180,.022,.063,.059,.045);
    if(side===-1){
      const device=plate(elbow,m.edge,0,-.074,-.081,.097,.110,.033,.009);
      device.rotation.x=.14;
      plate(elbow,m.light,0,-.072,-.099,.060,.041,.010);
      plate(shoulder,m.gasket,-.112,-.032,.014,.016,.064,.083);
      for(let i=0;i<3;i++)plate(shoulder,m.ivory,-.123,-.018-i*.013,.025,.012,.005,.051);
    }
    return {side,hip,knee,ankle,shoulder,elbow};
  });
  batch(pelvis);
  root.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
  const hand=pivot(limbs[1].elbow,0,-.186,-.044);
  let phase=0,t=0,pace=0,aim=0,air=0;
  return {root,hand,
    update(dt,state={}){
      const {speed=0,strafe=0,pitch=0,turn=0,vertical=0,armed=false,recoil=0}=state;
      const damp=(a,b,k)=>T.MathUtils.damp(a,b,k,dt);
      t+=dt;pace=damp(pace,Math.abs(speed),9);aim=damp(aim,armed?1:0,14);air=damp(air,state.air?1:0,12);
      const walk=T.MathUtils.smoothstep(pace,.05,3.6),run=T.MathUtils.smoothstep(pace,4.2,8.7);
      phase+=Math.min(13,Math.max(5.1,pace*1.67))*dt*walk;
      const pulse=Math.sin(phase),double=Math.cos(2*phase),quiet=reduced?.38:1, weight=walk*(1-air);
      const pulseLift=.013*Math.sin(t*2.1)*quiet;
      pelvis.position.set(.029*pulse*weight*quiet,.654+.019*(double-1)*weight+pulseLift*.30,0);
      pelvis.rotation.set(.035*run,.081*pulse*weight,-.033*pulse*weight);
      torso.rotation.set(-.13*run+.034*air-recoil*.05,-pelvis.rotation.y*1.65+.16*aim,-.062*strafe*walk);
      head.rotation.set((pitch*.49-.06*run)*quiet,-torso.rotation.y*.71-turn*.14,.021*pulse*weight);
      for(const limb of limbs){
        const {side,hip,knee,ankle,shoulder,elbow}=limb;
        const stride=pulse*side, swing=weight*stride;
        const flex=weight*Math.max(0,-side*Math.cos(phase));
        hip.rotation.set(swing*(.61+.29*run)+air*(.31+side*.26),0,strafe*.27*swing-side*.025);
        knee.rotation.x=-flex*(.74+.51*run)-air*(.5+Math.max(0,vertical)*.06);
        ankle.rotation.x=-.63*hip.rotation.x-.68*knee.rotation.x+.09*flex;
        const armedPitch=.81+pitch*.70+recoil*.12;
        shoulder.rotation.set(T.MathUtils.lerp(-swing*(.56+.25*run)+.10,armedPitch+(side<0?.18:0),aim),-side*.09*aim,
          side*(.16+.073*walk)-side*.13*aim);
        elbow.rotation.set(T.MathUtils.lerp(.22+.43*run+.15*Math.max(0,-swing),side<0?.88:.68,aim),side*.20*aim,0);
      }
      hand.rotation.x=-(limbs[1].shoulder.rotation.x+limbs[1].elbow.rotation.x)+pitch*.75;
      hand.rotation.y=-.10*aim;
    },
    dispose(){
      hand.clear();scans.release();
      const textures=new Set(),materials=new Set(Object.values(m));
      root.traverse(n=>{if(n.isMesh){n.geometry.dispose();materials.add(n.material);}});
      for(const mat of materials){for(const key of ['map','bumpMap','roughnessMap'])if(mat[key])textures.add(mat[key]);mat.dispose();}
      for(const tex of textures)tex.dispose();root.removeFromParent();
    },
  };
}
