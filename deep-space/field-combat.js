import * as T from './vendor/three.module.min.js';
import {localSite,surfaceAt} from './terrain.js?v=13';

// Both emitters draw from the same regenerating suit capacitor.
export const emitters={
  pulse:{damage:24,cost:9,delay:.22,range:100,color:0x78fff1},
  ion:{damage:62,cost:29,delay:.76,range:75,color:0xb89bff},
};

export function fieldSentinel(){
  const root=new T.Group();
  const shell=new T.MeshStandardMaterial({color:0x50585e,metalness:.77,roughness:.31});
  const copper=new T.MeshStandardMaterial({color:0xb47a48,metalness:.69,roughness:.40});
  const lamp=new T.MeshStandardMaterial({color:0xffc499,emissive:0xff5a19,emissiveIntensity:2});
  const add=(geometry,material,parent=root)=>{
    const mesh=new T.Mesh(geometry,material);parent.add(mesh);mesh.castShadow=true;return mesh;
  };
  add(new T.IcosahedronGeometry(.49,1),shell).scale.set(1,.75,1);
  const ring=add(new T.TorusGeometry(.54,.046,8,38),copper);ring.rotation.x=Math.PI/2;
  const core=add(new T.SphereGeometry(.22,16,10),lamp);core.position.z=.36;
  for(let j=0;j<3;j++){
    const strut=new T.Group();strut.rotation.y=j*Math.PI*2/3;root.add(strut);
    const fin=add(new T.BoxGeometry(.72,.075,.18),shell,strut);fin.position.x=.59;fin.rotation.z=.14;
    const motor=add(new T.CylinderGeometry(.19,.12,.30,12),copper,strut);motor.position.set(.92,.03,0);
    const light=add(new T.SphereGeometry(.102,10,7),lamp,strut);light.position.set(.92,-.10,0);
  }
  let previous,base,up;
  return {root,update(body,active,clock,health){
    root.visible=active&&health>0;if(!root.visible)return;
    if(previous!==body){
      up=localSite(body,new T.Vector3(0,1,0),2,22);base=surfaceAt(body,up,2.25);previous=body;
    }
    root.position.copy(base).addScaledVector(up,.34*Math.sin(clock*1.42));
    root.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up);root.rotateY(Math.sin(clock*.57)*.72);
  }};
}

// Test the actual visible geometry so walls and rocks interrupt both the sight line
// and the path from the barrel. The broad phase skips distant meshes before raycasting.
const ray=new T.Raycaster(), sphere=new T.Sphere(), hits=[];
export function traceField(scene,origin,direction,range,ignore){
  ray.set(origin,direction);ray.near=.015;ray.far=range;hits.length=0;
  function visit(node){
    if(!node.visible||ignore.has(node))return;
    if(node.isMesh){
      const m=node.material;
      if(!Array.isArray(m)&&(!m.depthWrite||m.wireframe||m.side===T.BackSide))return;
      let bound=node.boundingSphere;
      if(!bound&&node.isInstancedMesh){node.computeBoundingSphere();bound=node.boundingSphere;}
      if(!bound){if(!node.geometry.boundingSphere)node.geometry.computeBoundingSphere();bound=node.geometry.boundingSphere;}
      if(bound){
        sphere.copy(bound).applyMatrix4(node.matrixWorld);
        if(sphere.center.distanceTo(origin)-sphere.radius>range||!ray.ray.intersectsSphere(sphere))return;
      }
      node.raycast(ray,hits);
    }
    for(const child of node.children)visit(child);
  }
  visit(scene);
  let closest=null;
  for(const hit of hits)if(!closest||hit.distance<closest.distance)closest=hit;
  return closest;
}

export function boltTrace(start,end,kind){
  const beam=new T.Group(), delta=end.clone().sub(start), length=Math.max(.015,delta.length());
  beam.position.copy(start).lerp(end,.5);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  const radius=kind==='ion'?.052:.021;
  const cylinder=new T.CylinderGeometry(radius,radius,length,7);
  for(const [color,width,opacity] of [[emitters[kind].color,2.9,.24],[0xf4ffff,1,.95]]){
    const layer=new T.Mesh(cylinder,new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false}));
    layer.scale.set(width,1,width);beam.add(layer);
  }
  return {mesh:beam,release(){cylinder.dispose();for(const child of beam.children)child.material.dispose();}};
}
