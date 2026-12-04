import * as T from './vendor/three.module.min.js';
import { bevel, block, mesh, tube, seeded } from './mesh.js';

const up=new T.Vector3(0,1,0);
export const staff = {
  dock:{name:'林岚',role:'泊位调度',color:0xd49864,skin:0xb99074,avatar:'LIN',line:'四号泊位已锁定。交易大厅在前方，离站请回自己的船。'},
  trader:{name:'马洛',role:'物资经纪',color:0x77bfb5,skin:0x8b6658,avatar:'MARLO',line:'矿石按件收，燃料按罐卖。往外环跑之前，记得看油量。'},
  contract:{name:'苏娅',role:'远征承包人',color:0xb0ad73,skin:0xd4ad99,avatar:'SUYA',line:'各处勘察队都在等物资。挑一单顺路的，回站再结算。'},
  tech:{name:'维克',role:'机库技师',color:0xd68d62,avatar:'VIK',line:'推进器检查完了。维修车在靠左的黄线外。'},
  guard:{name:'顾弦',role:'巡查员',color:0x789fc8,avatar:'GU',line:'观景廊开放。停机坪上的乘客请走照明通道。'},
  loader:{name:'宋塔',role:'地勤搬运员',color:0xbf805b,avatar:'SONG',line:'我在给下一班货船分拣装载位。沿绿灯走就能避开货区。'},
  pilot:{name:'戴娜',role:'民航驾驶员',color:0x6d8daa,avatar:'DAINA',line:'从弧港去翡翠幕的巡航线已经清空。出港时留意右侧货船。'},
  commuter:{name:'萨米',role:'候船乘客',color:0x8d9390,avatar:'SAMI',line:'我在等去霜镜的船。你可以从这边看到货船绕过外环。'},
  visitor:{name:'洛汐',role:'外环运输员',color:0xc3a771,avatar:'LUO',line:'我等下一班驳船。观景窗右侧能看见赤脊星。'},
};

// Sections run from sole to crown. The forward half of the oval faces local -Z.
function anatomicalSurface(sections,around,shape){
  const points=[],indices=[];
  const rows=(sections.length-1)*3;
  for(let j=0;j<=rows;j++){
    const k=Math.min(Math.floor(j/3),sections.length-2),f=j/3-k;
    const [a,b]=sections.slice(k,k+2);
    const before=sections[Math.max(0,k-1)], after=sections[Math.min(sections.length-1,k+2)];
    const sample=column=>{
      const v0=(b[column]-before[column])*.5,v1=(after[column]-a[column])*.5;
      return (2*f**3-3*f*f+1)*a[column]+(f**3-2*f*f+f)*v0+
        (3*f*f-2*f**3)*b[column]+(f**3-f*f)*v1;
    };
    for(let i=0;i<around;i++){
      const angle=i/around*2*Math.PI;
      const x=Math.sin(angle)*sample(1),y=sample(0),z=sample(3)-Math.cos(angle)*sample(2);
      points.push(...shape(x,y,z,angle));
      if(j){
        const n=j*around+i,next=j*around+(i+1)%around;
        indices.push(n-around,n,next-around,next-around,n,next);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setIndex(indices);
  geometry.computeVertexNormals();return geometry;
}
function headSculpt(width){
  const g=anatomicalSurface([
    [-.073,.027,.043,-.039],[-.053,.067,.077,-.031],[-.017,.091,.093,-.014],
    [.021,.108,.105,-.006],[.071,.120,.115,-.002],[.125,.121,.118,.004],
    [.178,.113,.113,.010],[.211,.087,.095,.013],[.237,.047,.056,.014],[.246,.003,.004,.012],
  ],48,(x,y,z,angle)=>{
    const front=Math.max(0,Math.cos(angle))**2,side=Math.abs(x);
    const hill=(cx,cy,w,h)=>Math.exp(-(((side-cx)/w)**2+((y-cy)/h)**2));
    const relief=.031*hill(0,.073,.021,.050)+.036*hill(0,.040,.022,.018)
      +.014*hill(.022,.033,.015,.012)+.014*hill(.055,.113,.039,.016)
      -.018*hill(.049,.088,.030,.017)+.015*hill(.071,.057,.040,.028)
      +.013*hill(0,.000,.044,.025)+.014*hill(0,-.040,.036,.019);
    return [x*width,y,z-front*relief];
  });
  const pigment=[],p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
    const cheek=Math.exp(-(((x-.066)/.049)**2+((y-.054)/.035)**2))*T.MathUtils.smoothstep(-z,.035,.105);
    const beard=(1-T.MathUtils.smoothstep(y,-.046,.018))*T.MathUtils.smoothstep(-z,.015,.083);
    pigment.push(1-.09*beard,1-.14*cheek-.08*beard,1-.18*cheek-.07*beard);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(pigment,3));return g;
}
const uniformShape=()=>anatomicalSurface([
  [-.045,.13,.098,.006],[.014,.178,.113,0],[.083,.188,.137,0],
  [.18,.181,.127,.004],[.286,.204,.138,.008],[.398,.226,.153,.006],
  [.49,.239,.132,.012],[.549,.198,.115,.01],[.590,.102,.087,.004],
],26,(x,y,z,angle)=>{
  const fold=Math.sin(68*y+3*Math.sin(2*angle)+1.3*Math.sin(angle+.4))*
    (.006+.013*Math.exp(-(((y-.135)/.093)**2)));
  return [x+Math.sin(angle)*fold,y,z-Math.cos(angle)*fold];
});
function tailoredLimb(length,radius,thick){
  return anatomicalSurface([
    [-length,.50,.49,0],[-length*.92,.69,.64,-.01],[-length*.77,.72,.68,0],
    [-length*.54,thick?.91:.84,.81,.014],[-length*.33,1,.96,.013],
    [-length*.18,.99,.99,.002],[0,.67,.71,0],
  ].map(([y,x,z,shift])=>[y,x*radius,z*radius,shift]),16,(x,y,z,a)=>{
    const crease=.006*Math.sin(y*112+2*Math.cos(a*2.2+y*8))*Math.sin(-y/length*Math.PI);
    return [x+crease*Math.sin(a),y,z-crease*Math.cos(a)];
  });
}

function faceMaterial(profile){
  return new T.MeshStandardMaterial({color:profile.skin||0xbca283,roughness:.81});
}
function groupRigid(rig,material){
  const positions=[],normals=[],colors=[],finishes=[], p=new T.Vector3(), n=new T.Vector3(), matrix=new T.Matrix3();
  const parts=rig.children.filter(node=>node.isMesh&&!node.material.transparent);
  if(parts.length<2)return;
  for(const part of parts){
    part.updateMatrix();
    matrix.getNormalMatrix(part.matrix);
    const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry;
    const pa=geo.attributes.position, na=geo.attributes.normal,c=part.material.color;
    for(let i=0;i<pa.count;i++){
      p.fromBufferAttribute(pa,i).applyMatrix4(part.matrix);
      n.fromBufferAttribute(na,i).applyMatrix3(matrix).normalize();
      positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);const pigment=geo.attributes.color;
      colors.push(c.r*(pigment?pigment.getX(i):1),c.g*(pigment?pigment.getY(i):1),c.b*(pigment?pigment.getZ(i):1));
      finishes.push(part.material.roughness??.5,part.material.metalness??0);
    }
    if(geo!==part.geometry)geo.dispose();
    rig.remove(part);
  }
  const geometry=new T.BufferGeometry();
  for(const [key,value] of [['position',positions],['normal',normals],['color',colors]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(value,3));
  geometry.setAttribute('finish',new T.Float32BufferAttribute(finishes,2));
  geometry.computeBoundingSphere();mesh(rig,geometry,material);
}
export function avatarKit(){
  const torso=uniformShape();
  const upperArm=tailoredLimb(.28,.089,false),sleeve=tailoredLimb(.237,.082,false);
  const trouser=tailoredLimb(.43,.118,true),shinCloth=tailoredLimb(.40,.088,false);

  const helmet=new T.SphereGeometry(.171,18,12);
  const helmetGlass=new T.SphereGeometry(.157,17,11,0,Math.PI*2,0,Math.PI);
  const hinge=new T.SphereGeometry(.073,9,8);
  const boot=bevel(.169,.114,.25,.027);
  const pack=bevel(.365,.435,.174,.051);
  const terminalShell=bevel(.154,.024,.20,.009);
  const metal=new T.MeshStandardMaterial({color:0x7a8587,metalness:.44,roughness:.59});
  const fabric=new T.MeshStandardMaterial({color:0x30383c,roughness:.92});
  const rubber=new T.MeshStandardMaterial({color:0x192326,roughness:.96});
  const orange=new T.MeshBasicMaterial({color:0xf6bb87});
  const signal=new T.MeshBasicMaterial({color:0xa7f0dd});
  const visor=new T.MeshPhysicalMaterial({color:0x294c58,roughness:.23,metalness:.41,clearcoat:.85,
    transparent:true,opacity:.71,depthWrite:false});
  const uniform=new Map(), skins=new Map();
  const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
  cloth.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 finish; varying vec2 vFinish;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;');
    shader.fragmentShader='varying vec2 vFinish;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vFinish.x;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vFinish.y;');
  };
  const boneWhite=new T.MeshStandardMaterial({color:0xc4b9a4,roughness:.4});
  const iris=new T.MeshStandardMaterial({color:0x40574e,roughness:.22});
  return (profile,{helmeted=false,terminal=false}={})=>{
    if(!uniform.has(profile.color))uniform.set(profile.color,new T.MeshStandardMaterial({color:profile.color,roughness:.81}));
    const shell=uniform.get(profile.color);
    if(!skins.has(profile.skin))skins.set(profile.skin,faceMaterial(profile));
    const skin=skins.get(profile.skin);
    const root=new T.Group(), hips=new T.Group(), torsoRig=new T.Group(), head=new T.Group();
    root.name=profile.name;root.add(hips);hips.add(torsoRig);hips.position.y=.935;torsoRig.add(head);
    mesh(torsoRig,torso,shell);
    const type=profile.avatar||'EVA';
    const harness=mesh(torsoRig,pack,fabric,0,.34,.139);
    harness.scale.set(helmeted?1:.77,helmeted?1:.73,helmeted?1:.42);
    if(helmeted){
      const chest=mesh(torsoRig,bevel(.23,.153,.036,.013),fabric,0,.386,-.151);
      chest.rotation.x=.09;
      mesh(torsoRig,hinge,metal,.061,.388,-.177).scale.set(.26,.27,.09);
      block(torsoRig,signal,-.049,.407,-.174,.061,.009,.005);
    }else{
      // Civilian jackets close at the sternum. The pockets sit on the curved
      // rib cage and leave the moving abdomen clear of the harness.
      tube(torsoRig,fabric,[[0,.078,-.14],[0,.23,-.13],[0,.398,-.149],[0,.53,-.106]],.005,true);
      for(const side of [-1,1]){
        const pocket=new T.Group();torsoRig.add(pocket);pocket.position.set(side*.112,.354,-.116);
        pocket.rotation.y=-side*.41;
        mesh(pocket,bevel(.096,.091,.018,.009),shell,0,0,-.003);
        mesh(pocket,bevel(.101,.027,.019,.007),fabric,0,.032,-.012);
        block(pocket,metal,0,.027,-.023,.016,.007,.003);
        // Bake the pocket transform so the fittings share the torso draw.
        pocket.updateMatrix();
        for(const part of [...pocket.children]){
          part.updateMatrix();part.applyMatrix4(pocket.matrix);torsoRig.add(part);
        }
        torsoRig.remove(pocket);
      }
      block(torsoRig,signal,-.099,.447,-.131,.059,.011,.004);
      block(torsoRig,orange,-.099,.429,-.136,.039,.006,.005);
    }
    block(torsoRig,rubber,0,.074,-.101,.31,.039,.062);
    head.position.y=.685;
    let hash=0;for(const ch of type)hash=(hash*31+ch.codePointAt(0))>>>0;
    const width=.93+(hash%19)*.008;
    mesh(head,headSculpt(width),skin);
    const hair=new T.MeshStandardMaterial({color:[0x39312d,0x252522,0x574134,0x433a36][hash%4],roughness:.86});
    const lips=skin.clone();lips.color.lerp(new T.Color(0x7e413f),.36);
    const detail=(mat,x,y,z,rx,ry,rz)=>{
      const part=mesh(head,hinge,mat,x,y,z);part.scale.set(rx/.073,ry/.073,rz/.073);return part;
    };
    // Brow ridge, inset eyes, tear duct, lips and the surrounding cheek volume.
    for(const side of [-1,1]){
      const x=side*.048*width;
      detail(boneWhite,x,.089,-.107,.023,.0085,.010);
      detail(iris,x,.089,-.116,.008,.0076,.004);
      detail(rubber,x,.089,-.120,.0038,.005,.0016);
      detail(boneWhite,x-.002,.092,-.122,.0018,.0018,.001);
      const brow=detail(hair,x,.113,-.117,.030,.006,.005);brow.rotation.z=-side*.12;
      tube(head,skin,[[x-.023,.089,-.105],[x,.098,-.117],[x+.024,.089,-.105]],.0028,true);
      detail(skin,side*.016,.036,-.140,.011,.008,.007);
      detail(lips,side*.015,.032,-.146,.004,.002,.0025);
      detail(skin,side*.116*width,.070,.007,.016,.034,.020);
      detail(lips,side*.130*width,.073,.004,.003,.016,.010);
      detail(lips,side*.014,-.002,-.125,.019,.0046,.006);
    }
    detail(lips,0,-.012,-.124,.031,.006,.007);
    detail(rubber,0,-.0065,-.130,.027,.0016,.002);
    if(helmeted){
      mesh(head,helmetGlass,visor,0,.082,-.025).scale.set(.95,1.07,.94);
      for(const side of [-1,1])mesh(head,hinge,metal,side*.141,.077,.031).scale.set(.45,.68,.90);
      const neck=mesh(head,new T.TorusGeometry(.131,.021,5,16),fabric,0,-.038,0);
      neck.rotation.x=Math.PI/2;
    }else{
      const cap=mesh(head,helmet,hair,0,.166,.018);cap.scale.set(.74*width,.51,.69);
      for(const side of [-1,1]){
        detail(hair,side*.103*width,.132,.036,.023,.056,.050);
        for(let j=0;j<4;j++)detail(hair,side*(.012+j*.025)*width,.179-j*.005,-.076+j*.009,.026,.024,.026);
      }
      if(type==='LIN'||type==='SUYA')detail(hair,0,.117,.121,.074,.062,.058);
      mesh(head,hinge,metal,.132,.083,.029).scale.set(.25,.339,.455);
    }
    const neckSeal=mesh(torsoRig,new T.CylinderGeometry(helmeted?.112:.081,helmeted?.132:.092,helmeted?.074:.084,22),helmeted?fabric:skin,0,.591,.008);
    neckSeal.rotation.x=-.10;
    for(const side of [-1,1]){
      tube(torsoRig,fabric,[[side*.084,.58,-.057],[side*.112,.51,-.12],[side*.139,.394,-.142],[side*.154,.225,-.112]],.010,true);
      const bag=mesh(torsoRig,bevel(.099,.115,.038,.008),shell,side*.151,.128,-.097);
      bag.rotation.y=-side*.38;
      block(torsoRig,metal,side*.143,.160,-.122,.062,.008,.009);
    }
    if(type==='VIK'||type==='SONG'||terminal){
      for(let i=0;i<3;i++)block(torsoRig,metal,-.137+i*.027,.33,-.153,.013,.098,.016);
    }else if(type==='GU'){
      mesh(torsoRig,bevel(.065,.11,.026,.007),rubber,.164,.43,-.101);
      block(torsoRig,metal,.172,.510,-.11,.006,.06,.006);
    }
    const arms=[], legs=[];
    for(const side of [-1,1]){
      const shoulder=new T.Group(), forearm=new T.Group(), hip=new T.Group(), shin=new T.Group(), ankle=new T.Group();
      shoulder.position.set(side*.273,.52,0);torsoRig.add(shoulder);shoulder.add(forearm);
      forearm.position.y=-.275;
      const epaulet=mesh(shoulder,hinge,helmeted?metal:shell,0,-.031,0);
      epaulet.scale.set(helmeted?1.21:1.08,.75,1.10);
      mesh(shoulder,upperArm,shell);
      mesh(forearm,sleeve,shell);
      mesh(forearm,new T.CylinderGeometry(.061,.056,.042,14),rubber,0,-.212,0);
      mesh(forearm,hinge,helmeted?fabric:skin,0,-.247,0).scale.set(.52,.57,.76);
      for(let j=0;j<4;j++)mesh(forearm,hinge,helmeted?rubber:skin,side*.007,-.28+Math.abs(j-1)*.004,(j-1.5)*.018).scale.set(.17,.38,.15);
      mesh(forearm,hinge,helmeted?rubber:skin,-side*.032,-.25,-.029).scale.set(.18,.31,.20);
      arms.push({side,shoulder,forearm});
      hip.position.set(side*.135,.015,0);hips.add(hip);hip.add(shin);shin.position.y=-.40;
      shin.add(ankle);ankle.position.y=-.419;
      mesh(hip,trouser,fabric);
      mesh(shin,hinge,shell,0,-.018,-.027).scale.set(.94,.95,.64);
      mesh(shin,shinCloth,fabric);
      mesh(ankle,boot,rubber,0,-.020,-.072);
      block(ankle,metal,0,-.045,-.138,.154,.040,.125);
      legs.push({side,hip,shin,ankle});
    }
    for(const piece of [torsoRig,head,...arms.flatMap(a=>[a.shoulder,a.forearm]),...legs.flatMap(l=>[l.hip,l.shin,l.ankle])])groupRigid(piece,cloth);
    let tablet;
    if(terminal){
      tablet=new T.Group();
      tablet.position.set(.034,-.248,-.056);arms[0].forearm.add(tablet);
      mesh(tablet,terminalShell,rubber);
      block(tablet,signal,0,.014,0,.124,.003,.175);
      block(tablet,metal,0,.017,.04,.124,.003,.038);
      tablet.visible=false;
    }
    return {root,hips,torsoRig,head,arms,legs,tablet,work:0};
  };
}
const turn=new T.Quaternion(), align=new T.Quaternion();
export function poseAvatar(rig,direction,normal,phase,speed,t,attention=0,working=false){
  const cadence=T.MathUtils.smoothstep(speed,.04,2.1);
  const tone=Math.sin(t*1.75);
  align.setFromUnitVectors(up,normal);
  const n=direction.clone().applyQuaternion(turn.copy(align).invert());
  turn.setFromAxisAngle(up,Math.atan2(-n.x,-n.z));
  rig.root.quaternion.copy(align).multiply(turn);
  rig.hips.position.y=.935+Math.cos(phase*2)*.027*cadence;
  rig.hips.rotation.z=Math.sin(phase)*.044*cadence;
  rig.torsoRig.rotation.x=.03+cadence*.04+tone*.012;
  rig.torsoRig.rotation.y=Math.sin(phase)*.115*cadence;
  rig.work=T.MathUtils.lerp(rig.work,working?1:0,.16);
  rig.head.rotation.y=.25*attention+Math.sin(t*.82)*.13*(1-cadence);
  rig.head.rotation.x=-.06*attention+tone*.04-rig.work*.23;
  for(const a of rig.arms){
    const step=Math.sin(phase+a.side*Math.PI/2)*cadence;
    a.shoulder.rotation.set(step*.53-.08,0,a.side*.103);
    a.forearm.rotation.x=-.35+.22*step-.25*Math.max(0,attention);
    a.shoulder.rotation.x-=rig.work*(a.side<0?.37:.27);
    a.shoulder.rotation.z-=a.side*rig.work*.31;
    a.forearm.rotation.x-=rig.work*(a.side<0?1.08:.76+.09*Math.sin(t*5));
  }
  if(rig.tablet)rig.tablet.visible=rig.work>.32;
  for(const leg of rig.legs){
    const step=Math.sin(phase+leg.side*Math.PI/2)*cadence;
    leg.hip.rotation.x=step*.46;
    leg.shin.rotation.x=.08+.59*Math.max(0,-step);
    leg.ankle.rotation.x=-(leg.hip.rotation.x+leg.shin.rotation.x)*.72;
  }
}

const surfaceNames=['岑遥','塔里克','何见山','伊娜','莫泽','罗温'];
export function createSurveyors(scene, surfaceAt, localSite, tangentBasis, blocked) {
  const root=new T.Group();root.name='Surface visitors';scene.add(root);
  const makeAvatar=avatarKit(), cache=[[],[]];
  let body=null, sector='', actors=[], nextQuery=0, nextMotion=0, elapsed=0;
  const positions=[];
  function clear(){
    for(const actor of actors){root.remove(actor.rig.root);cache[actor.variant].push(actor.rig);}
    actors=[];positions.length=0;
  }
  return {
    targets:positions,
    get activeWorld(){return body;},
    update(world,location,altitude,t,dt){
      if(altitude>55){if(actors.length)clear();body=null;sector='';return;}
      if(t>=nextQuery){
        const d=location.clone().sub(world.position);
        const flat=d.clone().divideScalar(132).round();
        const shelf=d.y>0&&Math.hypot(d.x,d.z)<108;
        const id=shelf?'shelf':flat.toArray().join(',');
        if(world!==body||id!==sector){
          clear();body=world;sector=id;
          const seed=(world.seed*75313^flat.x*65539^flat.y*65543^flat.z*65551)>>>0;
          const rand=seeded(seed);
          if(shelf||rand()>.37){
            const home=shelf?up:flat.clone().normalize();
            for(let i=0;i<(shelf?2:1);i++){
              const radial=localSite(world,home,shelf?-17+i*39:(rand()-.5)*60,shelf?34+i*24:(rand()-.5)*60);
              const pos=surfaceAt(world,radial);
              if(blocked(pos,world)||pos.distanceToSquared(location)<30)continue;
              const name=surfaceNames[Math.floor(rand()*surfaceNames.length)], role=i?'驳船信使':'地表勘察员';
              const profile={name,role,color:i?0x999071:0x7baca4,skin:i?0x9b7661:0xbe927a};
              const rig=cache[i].pop()||makeAvatar(profile,{helmeted:true});
              const direction=tangentBasis(radial).forward;
              rig.root.position.copy(pos);root.add(rig.root);
              const entry={id:`${world.id}:crew:${id}:${i}`,name,role,variant:i,kind:'surveyor',world:world.id,pos:rig.root.position,
                rig,radial,direction,home:radial.clone(),phase:rand()*5,speed:0,pauseUntil:0};
              actors.push(entry);positions.push(entry);
            }
          }
        }
        nextQuery=t+.9;
      }
      elapsed+=dt;
      if(t<nextMotion)return;
      for(const a of actors){
        const near=a.pos.distanceToSquared(location)<5**2||a.pauseUntil>t;
        const localForward=a.direction.clone().applyAxisAngle(a.radial,Math.sin(t*.46+a.phase*.25)*elapsed*.88);
        const returning=a.home.distanceToSquared(a.radial)*world.radius**2>13**2;
        if(returning)localForward.copy(a.home).addScaledVector(a.radial,-a.radial.dot(a.home));
        if(near&&a.pos.distanceToSquared(location)<12**2){
          localForward.copy(location).sub(a.pos);localForward.addScaledVector(a.radial,-localForward.dot(a.radial));
        }
        a.direction.lerp(localForward.normalize(),Math.min(1,elapsed*4)).normalize();
        a.speed=T.MathUtils.damp(a.speed,near?0:1.52,6,elapsed);
        const next=a.radial.clone().multiplyScalar(world.radius).addScaledVector(a.direction,a.speed*elapsed).normalize();
        const place=surfaceAt(world,next);
        if(!blocked(place,world)){a.radial.copy(next);a.pos.copy(place);}else a.direction.applyAxisAngle(a.radial,1.25);
        a.phase+=a.speed*elapsed*4.4;
        poseAvatar(a.rig,a.direction,a.radial,a.phase,a.speed,t,near?.6:0);
      }
      elapsed=0;nextMotion=t+1/25;
    },
  };
}
