import * as T from './vendor/three.module.min.js';
import {seeded} from './mesh.js';

// Sections share a floor datum. Each row is height, half-width, half-depth,
// rotation and lateral drift, expressed relative to the tower dimensions.
const profiles=[
  [[0,.43,.40,0,0],[.12,.44,.41,0,0],[.48,.42,.38,.035,.018],
    [.78,.34,.32,.14,.045],[1,.21,.23,.22,.065]],
  [[0,.43,.42,0,0],[.18,.44,.41,.045,0],[.51,.40,.35,.16,-.035],
    [.81,.27,.30,.31,-.12],[1,.105,.14,.43,-.184]],
];

export function taperedTower(builder,materials,{
  x,z,width,depth,height,angle,variant=0,seed=1,floor=4.3,service=false,
}){
  const {concrete,metal,trim,recess,lights,signal}=materials;
  const profile=profiles[variant],sides=variant===0?6:5,phase=Math.PI/6;
  const random=seeded(seed),geometry=new Map();
  const co=Math.cos(angle),si=Math.sin(angle);
  const toWorld=([a,y,b])=>[x+a*co+b*si,y,z-a*si+b*co];
  const lerp=T.MathUtils.lerp;
  function section(row,i){
    const [q,w,d,yaw,shift]=row,theta=phase+i*Math.PI*2/sides+yaw;
    return [width*(Math.cos(theta)*w+shift),q*height,depth*Math.sin(theta)*d];
  }
  function point(y,i,out=0){
    const h=y/height;
    let j=1;
    while(j<profile.length-1&&h>profile[j][0])j++;
    const a=profile[j-1],b=profile[j];
    const t=T.MathUtils.clamp((h-a[0])/(b[0]-a[0]),0,1);
    const low=section(a,i),high=section(b,i);
    const rotation=phase+i*Math.PI*2/sides+lerp(a[3],b[3],t);
    return [lerp(low[0],high[0],t)+Math.cos(rotation)*out,y,lerp(low[2],high[2],t)+Math.sin(rotation)*out];
  }
  function polygon(material,...corners){
    if(!geometry.has(material))geometry.set(material,[]);
    const positions=geometry.get(material);
    for(let i=1;i+1<corners.length;i++)positions.push(...corners[0],...corners[i],...corners[i+1]);
  }
  function face(material,i,bottom,top,start=0,end=1,offset=0){
    const panelPoint=(y,t)=>{
      const a=point(y,i,offset),b=point(y,i+1,offset);
      return [lerp(a[0],b[0],t),y,lerp(a[2],b[2],t)];
    };
    polygon(material,panelPoint(bottom,start),panelPoint(top,start),
      panelPoint(top,end),panelPoint(bottom,end));
  }
  function lid(material,y,rim,top){
    const perimeter=Array.from({length:sides},(_,i)=>point(y,top?sides-i-1:i,rim));
    polygon(material,...perimeter);
  }
  function band(material,bottom,top,rim){
    for(let i=0;i<sides;i++)face(material,i,bottom,top,0,1,rim);
    lid(material,top,rim,true);lid(material,bottom,rim,false);
  }

  // The foundation repeats the ground section exactly, with a short plinth
  // under the skin and a skirt embedded below the surveyed grade.
  const foot=service?.72:1.0;
  band(concrete,-.31,foot,.48);
  band(trim,foot-.19,foot+.18,.21);
  for(let j=1;j<profile.length;j++){
    const bottom=profile[j-1][0]*height,top=profile[j][0]*height;
    for(let i=0;i<sides;i++){
      face(j===1?recess:metal,i,bottom,top);
      if(!service)builder.beam(trim,toWorld(point(bottom,i,.047)),toWorld(point(top,i,.047)),.16);
    }
  }
  lid(trim,height,.03,true);

  const floors=Math.floor((height-foot-2)/floor);
  for(let level=0;level<floors;level++){
    const base=foot+level*floor,top=base+floor;
    const mechanical=level%5===3;
    band(mechanical?metal:trim,top-.19,top+.13,mechanical?.44:.17);
    for(let i=0;i<sides;i++){
      if(service){
        if(i===1||i===2)face(signal,i,base+.19,top-.25,.49,.54,.085);
      }else if(mechanical){
        for(let blade=0;blade<4;blade++){
          const y=base+.66+blade*(floor-.95)/5;
          face(trim,i,y,y+.115,.12,.88,.095);
        }
      }else{
        face(recess,i,base+.58,top-.63,.055,.945,.053);
        const a=point(base,i),b=point(base,i+1);
        const span=Math.hypot(a[0]-b[0],a[2]-b[2]);
        const panes=span>8.4?4:span>4.7?3:2;
        const pier=Math.min(.05,.23/span),step=.84/panes;
        for(let j=0;j<panes;j++){
          const left=.08+step*j+pier*.48,right=left+step-pier;
          const glass=lights[Math.floor(random()*lights.length)];
          face(glass,i,base+.78,top-.78,left,right,.114);
          if(span>4.2){
            const transom=base+floor*.53;
            face(recess,i,transom-.026,transom+.026,left,right,.155);
          }
          if(j===0)continue;
          face(trim,i,base+.63,top-.62,left-pier*.89,left-pier*.12,.172);
        }
        face(metal,i,base+.62,base+.78,.07,.93,.20);
        if(level===0&&i%2===0)face(signal,i,top-.51,top-.44,.19,.72,.117);
      }
    }
  }
  if(!service){
    band(metal,height-1.12,height-.67,.31);
    band(trim,height-.64,height-.27,.14);
    const crown=point(height,0),back=point(height,Math.floor(sides/2));
    const cx=(crown[0]+back[0])*.5,cz=(crown[2]+back[2])*.5;
    const [wx,,wz]=toWorld([cx,height,cz]);
    builder.place(builder.prism,metal,wx,height+1.08,wz,.62,2.3,.62,angle);
    builder.place(builder.prism,signal,wx,height+2.23,wz,.34,.28,.34,angle);
  }
  for(const [material,positions] of geometry){
    const mesh=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3));
    mesh.computeVertexNormals();
    builder.solid(mesh,material,x,0,z,angle);
  }
  const fw=width*.5+.56,fd=depth*.47+.56;
  builder.bounds.push([x,z,Math.abs(co)*fw+Math.abs(si)*fd,Math.abs(si)*fw+Math.abs(co)*fd,
    height+(service?0:2.4)]);
}
