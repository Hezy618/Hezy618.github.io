import * as T from './vendor/three.module.min.js';
import {bevel,canvasTexture,seeded} from './mesh.js';

// Meshes use metres in the city's local frame. Material and geometry pairs are
// instanced together, including recesses, glazing, vent blades and rail posts.
export function structureBuilder(root){
  const groups=new Map(),solids=new Map(),geometries=new Set(),finishes=new Set(),bounds=[];
  const stamp=new T.Object3D();
  function keep(g){geometries.add(g);return g;}
  const block=keep(new T.BoxGeometry(1,1,1));
  const chamfer=keep(bevel(1,1,1,.036));
  const drum=keep(new T.CylinderGeometry(.5,.5,1,28));
  const angle=keep(new T.CylinderGeometry(.35,.5,1,12));
  const collar=keep(new T.TorusGeometry(.5,.038,8,36).rotateX(Math.PI/2));
  const brace=keep(new T.CylinderGeometry(.5,.5,1,10));
  const prism=keep(new T.CylinderGeometry(.5,.5,1,6));
  const delta=new T.Vector3(),up=new T.Vector3(0,1,0);
  function group(key,material){
    if(!material?.isMaterial)throw new TypeError('City mesh is missing its material');
    geometries.add(key);
    const bucket=groups.get(key)||new Map();
    groups.set(key,bucket);
    if(!bucket.has(material))bucket.set(material,[]);
    return bucket.get(material);
  }
  function place(g,m,x,y,z,w,h,d,yaw=0,tilt=0){
    stamp.position.set(x,y,z);stamp.scale.set(w,h,d);stamp.rotation.set(0,yaw,tilt);
    stamp.updateMatrix();group(g,m).push(stamp.matrix.clone());
  }
  function solid(geometry,material,x,y,z,yaw=0){
    stamp.position.set(x,y,z);stamp.scale.set(1,1,1);stamp.rotation.set(0,yaw,0);stamp.updateMatrix();
    if(!solids.has(material))solids.set(material,[]);
    solids.get(material).push({geometry,matrix:stamp.matrix.clone()});
  }
  function batchSolids(){
    const point=new T.Vector3(),direction=new T.Vector3(),normalMatrix=new T.Matrix3();
    for(const [material,parts] of solids){
      const positions=[],normals=[],indices=[];
      for(const {geometry,matrix} of parts){
        const base=positions.length/3,p=geometry.attributes.position,n=geometry.attributes.normal;
        normalMatrix.getNormalMatrix(matrix);
        for(let i=0;i<p.count;i++){
          point.fromBufferAttribute(p,i).applyMatrix4(matrix);
          direction.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix);
          positions.push(point.x,point.y,point.z);normals.push(direction.x,direction.y,direction.z);
        }
        if(geometry.index)for(const i of geometry.index.array)indices.push(base+i);
        else for(let i=0;i<p.count;i++)indices.push(base+i);
        geometry.dispose();
      }
      const batch=new T.BufferGeometry();
      batch.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      batch.setAttribute('normal',new T.Float32BufferAttribute(normals,3));batch.setIndex(indices);
      place(batch,material,0,0,0,1,1,1);
    }
    solids.clear();
  }
  function beam(m,a,b,thickness,piece=brace){
    delta.fromArray(b).sub(new T.Vector3(...a));
    stamp.position.fromArray(a).addScaledVector(delta,.5);stamp.scale.set(thickness,delta.length(),thickness);
    stamp.quaternion.setFromUnitVectors(up,delta.normalize());
    stamp.updateMatrix();group(piece,m).push(stamp.matrix.clone());
  }
  function finish(options,Material=T.MeshStandardMaterial){
    const material=new Material(options);finishes.add(material);return material;
  }
  function glass(color){
    return finish({color,roughness:.21,metalness:.30,emissive:color,emissiveIntensity:.22,envMapIntensity:1.0});
  }
  function sign(title,sub,color,x,y,z,w,yaw=0){
    const map=canvasTexture(512,152,ctx=>{
      ctx.fillStyle='#162328';ctx.fillRect(0,0,512,152);
      ctx.fillStyle=color;ctx.fillRect(17,18,5,114);
      ctx.font='bold 56px sans-serif';ctx.fillText(title,42,81);
      ctx.font='22px monospace';ctx.fillStyle='#d6e4df';ctx.fillText(sub,43,119);
    });
    const geometry=keep(new T.PlaneGeometry(w,w*.296875));
    const material=finish({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.72,roughness:.8});
    place(geometry,material,x,y,z,1,1,1,yaw);
  }
  return {block,chamfer,drum,angle,collar,prism,place,solid,beam,finish,glass,sign,bounds,
    append(mobile){
      batchSolids();
      const batches=[];
      for(const [geometry,materials] of groups)for(const [material,items] of materials){
        const batch=new T.InstancedMesh(geometry,material,items.length);
        for(const [index,matrix] of items.entries())batch.setMatrixAt(index,matrix);
        batch.computeBoundingSphere();batch.receiveShadow=!mobile;
        batch.castShadow=!mobile&&(geometry===chamfer||geometry===drum)&&items.length>4;
        root.add(batch);batches.push(batch);
      }
      groups.clear();
      return {dispose(){
        for(const batch of batches){batch.removeFromParent();batch.dispose();}
        for(const material of finishes){material.map?.dispose();material.dispose();}
        for(const geometry of geometries)geometry.dispose();
      }};
    },
  };
}

// Each façade is an open frame around a solid structural core. The glass is
// set behind the columns, so bays parallax and cast silhouettes from the pavement.
export function framedTowers(builder,materials,{
  x,z,width,depth,height,angle=0,seed=0,floor=3.5,bays=4,
}){
  const {block,chamfer,place,beam,bounds}=builder,{concrete,metal,recess,trim,lights}=materials;
  const random=seeded(seed),cs=Math.cos(angle),sn=Math.sin(angle);
  const wx=(a,b)=>x+a*cs+b*sn, wz=(a,b)=>z-a*sn+b*cs;
  const at=(g,m,a,y,b,w,h,d,rotation=0)=>place(g,m,wx(a,b),y,wz(a,b),w,h,d,angle+rotation);
  const levels=Math.max(2,Math.floor(height/floor));
  const w=width/2,d=depth/2;
  at(chamfer,recess,0,height*.49,0,width-.7,height*.98,depth-.7);
  at(chamfer,concrete,0,1.26,0,width+1.9,3.12,depth+1.8);
  at(chamfer,trim,0,2.87,0,width+1.17,.20,depth+1.09);
  for(const side of [-1,1]){
    for(const corner of [-1,1]){
      at(chamfer,metal,side*w,height*.50,corner*d,.53,height,.64);
    }
  }
  for(let level=1;level<=levels;level++){
    const y=Math.min(height,level*floor);
    at(block,metal,0,y,0,width+.84,.24,depth+.80);
    if(level%4===0){
      at(chamfer,concrete,0,y+.25,0,width+1.18,.49,depth+1.17);
      continue;
    }
    for(const side of [-1,1]){
      for(let j=0;j<bays;j++){
        const localX=(j+.5)*width/bays-w;
        const finish=lights[Math.floor(random()*lights.length)];
        at(block,finish,localX,y-floor*.44,side*(d-.17),width/bays-.39,floor*.63,.083);
        at(chamfer,trim,localX-width/bays*.5,y-floor*.44,side*(d+.033),.181,floor*.87,.32);
        at(block,metal,localX,y-floor*.77,side*(d+.06),width/bays-.13,.114,.44);
      }
      for(let j=0;j<3;j++){
        const localZ=(j+.5)*depth/3-d;
        const finish=lights[Math.floor(random()*lights.length)];
        at(block,finish,side*(w-.17),y-floor*.44,localZ,.083,floor*.63,depth/3-.38);
        at(chamfer,trim,side*(w+.045),y-floor*.44,localZ-depth/6,.33,floor*.87,.18);
        at(block,metal,side*(w+.055),y-floor*.77,localZ,.42,.114,depth/3-.14);
      }
    }
  }
  for(const side of [-1,1]){
    const mastX=side*w*.47,mastZ=d*.60,mastHeight=height+width*.46;
    beam(trim,[wx(mastX,mastZ),height-.2,wz(mastX,mastZ)],
      [wx(mastX,mastZ),mastHeight,wz(mastX,mastZ)],.48);
    beam(metal,[wx(side*w,-d),height,wz(side*w,-d)],
      [wx(mastX,mastZ),mastHeight,wz(mastX,mastZ)],.58);
    beam(trim,[wx(side*w,d),height,wz(side*w,d)],
      [wx(mastX,mastZ),mastHeight,wz(mastX,mastZ)],.33);
  }
  at(chamfer,recess,0,height+1.25,0,width*.62,2.5,depth*.59);
  at(chamfer,trim,0,height+2.55,0,width*.66,.22,depth*.62);
  bounds.push([x,z,Math.abs(cs)*w+Math.abs(sn)*d,Math.abs(sn)*w+Math.abs(cs)*d,height+width*.43]);
}
