import * as T from './vendor/three.module.min.js';
import {surfaceRadius} from './terrain.js?v=13';

export function buildStreetWorks(builder,materials,body,city){
  const {place,chamfer,block,prism,beam,bounds}=builder;
  const {concrete,plate}=materials;
  const beacon=builder.finish({color:city.color,emissive:city.color,emissiveIntensity:.9,roughness:.48});
  const slots=builder.finish({color:0x24272b,roughness:.89,metalness:.21});
  const axis=new T.Vector3(),datum=body.radius+city.elevation;
  function ground(x,z){
    let y=0;
    for(let i=0;i<3;i++){
      axis.copy(city.up).multiplyScalar(datum+y)
        .addScaledVector(city.east,x).addScaledVector(city.south,z).normalize();
      y=surfaceRadius(body,axis)*axis.dot(city.up)-datum;
    }
    return y;
  }

  for(const [index,path] of city.roads.entries()){
    if(index===0)continue;
    for(let i=2;i<path.length;i++){
      const [ax,az]=path[i-1],[bx,bz]=path[i];
      const length=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(bx-ax,bz-az);
      const steps=Math.max(1,Math.floor(length/14));
      for(let lamp=0;lamp<steps;lamp++){
        const t=(lamp+.5)/steps,side=(i+lamp)%2?-1:1;
        const x=T.MathUtils.lerp(ax,bx,t)+side*3.24*Math.cos(yaw);
        const z=T.MathUtils.lerp(az,bz,t)-side*3.24*Math.sin(yaw);
        const y=ground(x,z);
        place(chamfer,concrete,x,y+.075,z,.69,.41,.79,yaw);
        place(prism,plate,x,y+.73,z,.21,1.26,.27,yaw);
        place(chamfer,beacon,x,y+1.37,z,.32,.16,.37,yaw);
      }
    }
  }
  for(const [,label,x,z] of city.landmarks.slice(4)){
    const y=ground(x+3.1,z);
    place(chamfer,concrete,x+3.1,y+.10,z,.87,.43,.95);
    place(prism,plate,x+3.1,y+.83,z,.22,1.6,.22);
    builder.sign(label,city.berth,city.color,x+3.1,y+1.97,z,2.6);
  }

  // Where the connector crosses the fill slope, buried drain boxes and short
  // sections of retaining rail follow the same contour as the actual terrain.
  let routeLength=0;
  let nextPost=13;
  for(let i=1;i<city.access.length;i++){
    const [ax,az]=city.access[i-1],[bx,bz]=city.access[i];
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz),angle=Math.atan2(dx,dz);
    const nx=dz/length,nz=-dx/length;
    while(nextPost<routeLength+length){
      const advance=nextPost-routeLength;
      nextPost+=11;
      if(advance<1.8||length-advance<1.8)continue;
      const f=advance/length;
      const x=ax+f*dx,z=az+f*dz;
      for(const side of [-1,1]){
        const px=x+side*4.1*nx,pz=z+side*4.1*nz;
        const grade=ground(px,pz);
        place(chamfer,concrete,px,grade+.09,pz,.87,.54,1.34,angle);
        place(prism,plate,px,grade+.44,pz,.31,.78,.31,angle);
        place(chamfer,beacon,px,grade+.86,pz,.39,.14,.26,angle);
        bounds.push([px,pz,.42,.42,grade+.93,grade-.13]);
      }
    }
    // The outer bank is held in short lengths, with room for runoff between them.
    if(i<3||i===city.access.length-1){routeLength+=length;continue;}
    for(const side of [-1,1]){
      const a=[ax+dx*.22+side*5.0*nx,az+dz*.22+side*5.0*nz];
      const b=[ax+dx*.78+side*5.0*nx,az+dz*.78+side*5.0*nz];
      const gradeA=ground(...a),gradeB=ground(...b);
      const bank=ground((a[0]+b[0])*.5+side*3.3*nx,(a[1]+b[1])*.5+side*3.3*nz);
      const mid=(gradeA+gradeB)*.5;
      const wall=Math.abs(bank-mid)>.32;
      const height=wall?.59:.26;
      beam(concrete,[a[0],gradeA+.08,a[1]],[b[0],gradeB+.08,b[1]],height,block);
      for(const [x,z,y] of [[a[0],a[1],gradeA],[b[0],b[1],gradeB]]){
        place(chamfer,concrete,x,y-.06,z,.95,.69,.94,angle);
        place(block,slots,x-side*.27*nx,y+.32,z-side*.27*nz,.39,.09,.55,angle);
      }
    }
    routeLength+=length;
  }
}
