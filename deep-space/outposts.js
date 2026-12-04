// Surface landmarks share the survey network. Each is built only while its landing district is in range.
import * as T from './vendor/three.module.min.js';
import {localSite,surfaceAt,tangentBasis} from './terrain.js?v=13';

const profiles={
  ember:{name:'赤窑矿场',role:'窑场作业记录',line:'赤脊星的昼夜温差会让冷矿裂开。窑场把矿石沿高架管送回余热井，在日落前完成退火。',x:-47,z:65},
  rime:{name:'极光听阵',role:'冰原观测记录',line:'阵列的基脚离开冰层，隔开冰川挪动时的噪声。六瓣接收器朝向霜镜的磁极，一轮极光经过就校准一次。',x:34,z:68},
};
const axis=new T.Vector3(0,1,0);
export function createOutpost(scene,body){
  const info=profiles[body.id],dir=localSite(body,axis,info.x,info.z);
  const origin=surfaceAt(body,dir),{right,forward}=tangentBasis(dir),south=forward.negate();
  const root=new T.Group();root.name=info.name;root.position.copy(origin);
  root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,dir,south));
  const contact=root.localToWorld(new T.Vector3(0,0,7));
  contact.copy(surfaceAt(body,contact.sub(body.position).normalize()));
  const local=new T.Vector3();let built=false,footprints=[],library=[],finishes=[];
  function ground(x,z){
    const d=origin.clone().addScaledVector(right,x).addScaledVector(south,z).sub(body.position).normalize();
    return surfaceAt(body,d).sub(origin).dot(dir);
  }
  function build(){
    const iron=body.id==='ember',batches=new Map(),pose=new T.Object3D();
    const make=(color,metalness,roughness,glow=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive:glow});
    const steel=make(0x46515a,.72,.40),light=make(iron?0xffc16c:0x9cf2ef,.17,.33,iron?0xcb4a0d:0x58aaac);
    const shell=make(iron?0xaa5940:0xceccc0,iron?.53:.35,.54),trim=make(iron?0x815d3e:0x546c79,.68,.34);
    const glass=make(0x223c49,.62,.18);
    finishes=[steel,light,shell,trim,glass];
    const box=new T.BoxGeometry(1,1,1),drum=new T.CylinderGeometry(1,1,1,20),
      taper=new T.CylinderGeometry(.72,1,1,20),cap=new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2);
    library=[box,drum,taper,cap];
    function put(shape,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      const key=shape.uuid+mat.uuid;if(!batches.has(key))batches.set(key,{shape,mat,parts:[]});
      pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();batches.get(key).parts.push(pose.matrix.clone());
    }
    if(iron){
      for(const [x,z,h,r] of [[-6,-3,12,2.1],[0,-5,17,2.6],[7,-6,10,1.8]]){
        const y=ground(x,z);footprints.push([x,z,r+1]);
        put(taper,shell,x,y+h*.5-.65,z,r,h+1.3,r);
        for(let n=1;n<=5;n++)put(drum,steel,x,y+h*n/6,z,r*(1.04-n*.04),.2,r*(1.04-n*.04));
        put(drum,steel,x,y+h+.38,z,r*.84,.86,r*.84);
        put(drum,light,x,y+h+.83,z,r*.72,.12,r*.72);
        put(drum,steel,x,y+h+.90,z,r*.59,.09,r*.59);
        for(const side of [-1,1])put(box,trim,x+side*r*1.12,y+h*.44,z,.26,h*.97,.29,0,0,-side*.055);
        for(let n=0;n<13;n++)put(box,trim,x,y+.45+n*.42,z+r*.96,.58,.065,.18);
      }
      const y=ground(-2,.8);
      put(box,steel,0,y+3.3,1.7,20,.73,1.55);
      for(let n=-8;n<=8;n+=4){put(box,shell,n,y+1.13,1.7,.31,4.05,1.19);put(box,light,n,y+3.45,2.51,.95,.18,.05);}
    }else{
      for(const [x,z,r] of [[0,-5,3.8],[-8,0,2.35],[8,-2,2.6]]){
        const y=ground(x,z);footprints.push([x,z,r]);
        for(const side of [-1,1])for(const end of [-1,1])
          put(box,trim,x+side*r*.58,y+.45,z+end*r*.53,.29,3.8,.31,0,0,side*.12);
        put(drum,trim,x,y+2.2,z,r,.44,r);
        put(drum,glass,x,y+2.95,z,r*.87,1.12,r*.87);
        put(cap,shell,x,y+3.46,z,r*.96,r*.65,r*.96);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          put(box,trim,x+Math.sin(a)*r*.87,y+2.95,z+Math.cos(a)*r*.87,.09,1.21,.12,0,a);
        }
        put(drum,light,x,y+2.44,z,r*.90,.09,r*.90);
      }
      const y=ground(4,-12);footprints.push([4,-12,1.1]);
      put(taper,steel,4,y+5,-12,.92,12,.92);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        put(cap,shell,4+Math.sin(a)*2.45,y+11.1,-12+Math.cos(a)*2.45,.91,1.9,2.9,.52,a,0);
      }
      put(drum,light,4,y+12,-12,.14,4.5,.14);
    }
    const y=ground(0,7);
    put(box,steel,0,y+.46,7,.35,1.4,.38);
    put(box,shell,0,y+1.2,7,1.65,.97,.23);
    put(box,glass,0,y+1.2,7.13,1.42,.75,.06);
    for(let j=0;j<3;j++)put(box,light,-.18+j*.08,y+1.37-j*.18,7.18,.86-j*.22,.048,.04);
    for(const {shape,mat,parts} of batches.values()){
      const m=new T.InstancedMesh(shape,mat,parts.length);parts.forEach((matrix,i)=>m.setMatrixAt(i,matrix));
      m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();root.add(m);
    }
    scene.add(root);built=true;
  }
  function release(){
    root.removeFromParent();for(const m of root.children)m.dispose();root.clear();
    for(const g of library)g.dispose();for(const m of finishes)m.dispose();
    footprints=[];library=[];finishes=[];built=false;
  }
  return {name:info.name,role:info.role,line:info.line,pos:contact,id:body.id+'-field-log',kind:'field-log',world:body.id,
    update(p,active){
      const distance=p.distanceToSquared(origin);
      if(!built&&active&&distance<760**2)build();
      if(built&&(!active||distance>1000**2))release();
    },
    occupies(p,margin=0){
      local.copy(p).sub(origin);return Math.abs(local.dot(right))<12+margin&&Math.abs(local.dot(south))<15+margin&&Math.abs(local.dot(dir))<65;
    },
    blocks(p,margin=.35){
      if(!built||!this.occupies(p,margin))return false;
      local.copy(p).sub(origin);const x=local.dot(right),z=local.dot(south);
      return footprints.some(([cx,cz,r])=>(x-cx)**2+(z-cz)**2<(r+margin)**2);
    },
  };
}
