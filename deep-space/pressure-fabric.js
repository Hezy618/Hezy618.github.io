// Tailored pressure garment. The diagonally bunched folds flatten along
// the two taped seams, while the cuff and the attachment rings keep their fit.
import * as T from './vendor/three.module.min.js';

export function pressureSleeve(profile, depth, folds, relief) {
  const sides=32, rows=folds*6, pos=[],uv=[],indices=[];
  const low=profile[0][0], high=profile.at(-1)[0];
  let segment=0;
  for(let i=0;i<=rows;i++){
    const t=i/rows, y=T.MathUtils.lerp(low,high,t);
    while(segment<profile.length-2 && y>profile[segment+1][0])segment++;
    const [lo,r0]=profile[segment],[hi,r1]=profile[segment+1];
    const radius=T.MathUtils.lerp(r0,r1,(y-lo)/(hi-lo));
    for(let j=0;j<=sides;j++){
      const angle=j*2*Math.PI/sides;
      const seam=Math.sin(angle)**2;
      const wave=t*folds*2*Math.PI+1.6*Math.sin(angle+t*4)+.48*Math.cos(3*angle-t*7);
      const fold=Math.cos(wave)-.36*Math.cos(2*wave);
      const r=radius+relief*Math.sin(t*Math.PI)*(.22+.78*seam)*fold;
      pos.push(r*Math.cos(angle),y,r*Math.sin(angle)*depth);uv.push(j/sides,t);
      if(i&&j){const n=i*(sides+1)+j;indices.push(n-sides-2,n-1,n,n-sides-2,n,n-sides-1);}
    }
  }
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const normal=g.attributes.normal;
  for(let i=0;i<=rows;i++){
    const left=i*(sides+1),right=left+sides;
    const n=new T.Vector3().fromBufferAttribute(normal,left).add(new T.Vector3().fromBufferAttribute(normal,right)).normalize();
    normal.setXYZ(left,n.x,n.y,n.z);normal.setXYZ(right,n.x,n.y,n.z);
  }
  return g;
}
