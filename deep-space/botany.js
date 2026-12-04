import * as T from './vendor/three.module.min.js';
import {seeded} from './mesh.js';

// Leaf and cup surfaces use actual folded geometry. Pigment follows the midrib
// and the spore-bearing underside so turning a plant changes its appearance.
export function specimenGeometry(body,variant,distant=false){
  const pts=[],cols=[],idx=[],rand=seeded(body.seed*641+variant*93);
  const colour=c=>new T.Color(c),scratch=new T.Color();
  function vert(x,y,z,c){pts.push(x,y,z);cols.push(c.r,c.g,c.b);return pts.length/3-1;}
  function grid(rows,columns,fn){
    const start=pts.length/3;
    for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
      fn(j/rows,k/columns,j,k);
      if(j&&k){const d=start+j*(columns+1)+k;idx.push(d-columns-2,d-1,d,d-columns-2,d,d-columns-1);}
    }
  }
  function stem(x,z,h,bx,bz,r,base,tip){
    grid(distant?2:5,distant?5:8,(t,f)=>{const a=f*Math.PI*2,radius=r*(1-.79*t);
      vert(x+bx*t*t+Math.cos(a)*radius,h*t-.027,z+bz*t*t+Math.sin(a)*radius,
        scratch.copy(base).lerp(tip,t*.56+.22*Math.sin(a*3)**2));});
  }
  function blade(x,y,z,a,len,w,rise,arch,base,tip,serrate=false){
    const dx=Math.cos(a),dz=Math.sin(a);
    grid(distant?3:w<.032?4:9,distant?2:w<.032?2:4,(t,f)=>{
      const u=f*2-1,edge=Math.abs(u),bladeWidth=w*Math.sin(Math.PI*t)**.75*(1-.20*t);
      const saw=serrate?1-.15*(.5+.5*Math.cos(t*12*Math.PI))*edge**4:1;
      const cross=u*bladeWidth*saw,centre=w*.26*Math.sin(t*3.14);
      const lift=rise*t+arch*Math.sin(Math.PI*t)+centre*(1-edge)-edge*edge*bladeWidth*.43;
      const vein=Math.exp(-Math.abs(Math.sin((t-Math.abs(u)*.14)*Math.PI*7))*8)*edge;
      const tint=scratch.copy(base).lerp(tip,.15+.62*t+.14*edge+.06*vein);
      if(edge<.05)tint.lerp(tip,.52);
      vert(x+dx*len*t-dz*cross,y+lift,z+dz*len*t+dx*cross,tint);
    });
  }
  function cup(x,y,z,r,h,base,lip,flutes){
    // Inner lamellae run down from the rim into the darker receptacle.
    const rings=distant?[[.14,-.12],[.66,.44],[1,1],[.08,.30]]:[[.14,-.12],[.35,.02],[.66,.44],[.89,.80],[1,1],[.94,1.01],[.80,.76],[.53,.42],[.08,.30]];
    const n=distant?9:flutes*2;
    grid(rings.length-1,n,(_t,f,j,k)=>{
      const [width,level]=rings[j],a=f*Math.PI*2;
      const flute=Math.cos(a*flutes),w=r*width*(1+.05*Math.sin(a*3+.8)+.027*flute);
      const tint=scratch.copy(base).lerp(lip,j<5?.14+.64*level:.20+.53*level+.22*flute);
      vert(x+w*Math.cos(a),y+h*level+.11*r*width*Math.sin(5*a)+.047*r*flute*width,z+w*Math.sin(a),tint);
    });
  }
  const phyllo=2.39996323;
  if(body.id==='veil'){
    const teal=colour(0x315243),gold=colour(0xd0b87d),underside=colour(0x775947);
    for(let j=0;j<5;j++){
      const a=j*phyllo,h=(.42+rand()*.48)*(variant?.87:1.13),x=Math.cos(a)*.18,z=Math.sin(a)*.18;
      const bx=Math.cos(a)*.17,bz=Math.sin(a)*.17;
      stem(x,z,h,bx,bz,.066,teal,underside);
      for(let k=0;k<2;k++)cup(x+bx*(k?.99:.58),h*(k?.97:.70),z+bz*(k?.99:.58),(.085+.11*h)*(k?1:.68),.10,teal,k?gold:underside,17);
    }
    for(let j=0;j<7;j++)blade(0,.035,0,j*phyllo,.39,.07,.11,.13,teal,gold);
  }else if(body.id==='rime'){
    const cold=colour(0x47747b),wax=colour(0xc8dfd0),inner=colour(0x749fa8);
    for(let j=0;j<18;j++){
      const a=j*phyllo,innerRow=j>=10;
      blade(0,.015,0,a,innerRow?.29:.53,innerRow?.067:.086,innerRow?.29:.12,.115,cold,wax);
    }
    for(let j=0;j<(variant?3:5);j++){
      const a=j*phyllo,x=Math.cos(a)*.19,z=Math.sin(a)*.19,h=.26+rand()*.29;
      stem(x,z,h,x*.22,z*.22,.025,cold,wax);
      cup(x*1.22,h-.035,z*1.22,.085+rand()*.050,.145,inner,wax,14);
    }
  }else{
    const olive=colour(0x585c3c),sage=colour(0xa7a370),rust=colour(0x9c4422),pollen=colour(0xf5b55d);
    for(let j=0;j<13;j++)blade(0,.015,0,j*phyllo,.4+rand()*.20,.043+rand()*.026,.12,.16,olive,sage,true);
    for(let n=0;n<(variant?3:4);n++){
      const a=n*phyllo,x=.10*Math.cos(a),z=.10*Math.sin(a),bx=x*1.6,bz=z*1.6,h=.70+rand()*.39;
      stem(x,z,h,bx,bz,.024,olive,sage);
      for(let j=0;j<25;j++){
        const t=j/25,angle=j*phyllo+a,w=Math.sin(Math.PI*t);
        blade(x+bx,h-.21+t*.29,z+bz,angle,.043+.069*w,.012+.013*w,.082,.014,rust,pollen);
      }
    }
  }
  const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
