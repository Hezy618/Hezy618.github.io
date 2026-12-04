import * as T from './vendor/three.module.min.js';

// Anatomical sections in metres. A single coloured surface per moving region keeps
// the fine wing ribs, facial palps and occupational fittings inexpensive to render.
const V=(x,y,z)=>new T.Vector3(x,y,z);
const up=V(0,1,0),forward=V(0,0,1);
function sculpt(){
  const points=[],colours=[],finishes=[],indices=[];
  function vertex(p,c,r){
    const i=points.length/3;points.push(p.x,p.y,p.z);colours.push(c.r,c.g,c.b);finishes.push(r);return i;
  }
  function quad(a,b,c,d){indices.push(a,b,c,b,d,c);}
  function sweep(rows,rings,col,finish,pattern){
    const base=points.length/3,centres=rows.map(([x,y,z])=>V(x,y,z));
    const line=centres.at(-1).clone().sub(centres[0]).normalize();
    const guide=Math.abs(line.y)>.86?forward:up;
    for(const [i,[x,y,z,w,h]] of rows.entries()){
      const direction=centres[Math.min(i+1,rows.length-1)].clone().sub(centres[Math.max(i-1,0)]).normalize();
      const u=new T.Vector3().crossVectors(guide,direction).normalize(),v=new T.Vector3().crossVectors(direction,u);
      for(let j=0;j<rings;j++){
        const a=j*2*Math.PI/rings, p=V(x,y,z).addScaledVector(u,w*Math.cos(a)).addScaledVector(v,h*Math.sin(a));
        vertex(p,pattern?pattern(i/(rows.length-1),a,p):col,finish);
        if(i){const prev=base+(i-1)*rings,k=(j+1)%rings;quad(prev+j,prev+k,prev+rings+j,prev+rings+k);}
      }
    }
  }
  return {sweep,vertex,quad,geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(finishes,1));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }};
}

function surfaceMaterial(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.67,metalness:.09});
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute float finish; varying float silkFinish; varying vec3 silkCoord;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsilkFinish=finish;silkCoord=position;');
    s.fragmentShader='varying float silkFinish; varying vec3 silkCoord;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float relief=sin(silkCoord.z*82.+sin(silkCoord.y*27.)*2.4)*sin(silkCoord.x*53.+silkCoord.y*38.);
      float detail=1.-smoothstep(2.,14.,length(vViewPosition));
      diffuseColor.rgb*=1.+relief*.096*detail;
      if(silkFinish<.18){
        vec2 f=vec2(silkCoord.z*169.+silkCoord.x*77.,silkCoord.y*192.);
        f.x+=mod(floor(f.y),2.)*.5;vec2 cell=fract(f)-.5;
        diffuseColor.rgb*=.84+.22*(1.-smoothstep(.25,.50,length(cell)))*detail;
      }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(silkFinish+relief*.046*detail,.11,.96);`);
  };return m;
}

export function makeSilkfolkFamily(){
  const material=surfaceMaterial(),geometries=[];
  const ink=new T.Color(0x263433),tendon=new T.Color(0x51483d),ivory=new T.Color(0xe9d4a6),
    copper=new T.Color(0xb8864e),lens=new T.Color(0x284746),lensGlint=new T.Color(0x87a995),vein=new T.Color(0x52746a);
  function mesh(builder,parent){
    const geo=builder.geometry();geometries.push(geo);
    const part=new T.Mesh(geo,material);part.castShadow=part.receiveShadow=true;parent.add(part);return part;
  }
  // Tapered shaft and expanded articular ends, shared by all eighteen leg sections.
  const legSculpt=sculpt();
  legSculpt.sweep([[0,-.50,0,.21,.23],[0,-.44,0,.58,.48],[0,-.30,.04,.48,.40],
    [0,.04,.025,.31,.28],[0,.33,0,.23,.22],[0,.44,0,.34,.33],[0,.50,0,.16,.15]],12,tendon,.62,
    (t,a)=>tendon.clone().lerp(copper,.32*Math.sin(a)**2+.28*(t<.15||t>.88)));
  const shaft=legSculpt.geometry();geometries.push(shaft);
  return {create(index,colour){
    const root=new T.Group(),thorax=new T.Group(),head=new T.Group();root.add(thorax);thorax.add(head);head.position.set(0,1.37,-.39);
    const coat=new T.Color(colour),glaze=coat.clone().lerp(ivory,.32);
    const g=sculpt(),shell=(t,a)=>coat.clone().lerp(ink,.15+.55*(.5-.5*Math.sin(a))).lerp(ivory,Math.sin(a*3+t*7)**14*.17);
    g.sweep([[0,1.21,-.59,.06,.10],[0,1.23,-.50,.27,.22],[0,1.22,-.35,.38,.32],
      [0,1.16,-.13,.37,.31],[0,1.08,.13,.29,.24],[0,1.04,.32,.22,.19],[0,1.05,.58,.30,.23],
      [0,1.02,.83,.26,.20],[0,.99,1.08,.13,.12],[0,1.,1.24,.006,.012]],32,coat,.55,shell);
    for(let n=0;n<7;n++){
      const z=-.15+n*.172,r=.32-(n>3?(n-3)*.026:0),cy=1.12-n*.014;
      g.sweep([[0,cy,z-.12,r*.88,r*.58],[0,cy+.02,z-.07,r,r*.73],[0,cy+.026,z,r*1.04,r*.74],
        [0,cy+.005,z+.069,r*1.03,r*.67],[0,cy-.018,z+.10,r*.90,r*.53]],28,coat,.44,
        (t,a)=>shell(t,a).lerp(ivory,.28*t**5));
    }
    for(const side of [-1,1]){
      // Forelimbs fold under the pronotum, leaving the six load-bearing legs free.
      g.sweep([[side*.28,1.30,-.4,.079,.09],[side*.42,1.07,-.58,.091,.088],[side*.48,.98,-.67,.079,.066],
        [side*.52,1.08,-.77,.053,.048],[side*.48,1.28,-.83,.037,.033],[side*.44,1.34,-.87,.009,.014]],14,coat,.58,shell);
      for(let j=0;j<4;j++)g.sweep([[side*.49,1.10+j*.047,-.77-j*.015,.017,.016],
        [side*.45,1.14+j*.041,-.80-j*.014,.002,.003]],7,ivory,.47);
      // Braided shoulder sling with specimen cases, loom bobbins or folded charts.
      g.sweep([[side*.09,1.49,-.28,.027,.04],[side*.33,1.37,-.08,.035,.044],[side*.36,1.14,.18,.033,.041],
        [side*.31,.97,.35,.025,.032]],12,tendon,.86);
      for(let j=0;j<2+(index%3);j++){
        const z=.18+j*.10;
        g.sweep([[side*.34,.94,z,.043,.046],[side*.36,.98,z,.063,.062],
          [side*.38,1.18,z,.066,.062],[side*.374,1.21,z,.044,.045]],12,index%2?copper:vein,.51);
      }
    }
    mesh(g,thorax);
    const face=sculpt();
    face.sweep([[0,-.07,.12,.14,.09],[0,.032,.066,.25,.16],[0,.115,.014,.30,.166],
      [0,.15,-.09,.304,.158],[0,.108,-.17,.228,.128],[0,.035,-.25,.093,.091],[0,-.013,-.29,.035,.035]],
      32,coat,.39,shell);
    for(const side of [-1,1]){
      // Raised brow, compound eye and ivory cheek rim follow one continuous facial contour.
      face.sweep([[side*.17,.13,.037,.07,.052],[side*.248,.17,-.024,.125,.095],
        [side*.305,.174,-.102,.117,.106],[side*.296,.145,-.19,.082,.068],[side*.235,.108,-.233,.018,.014]],
        24,lens,.145,(t,a)=>lens.clone().lerp(lensGlint,.28*Math.sin(a+2*t)**2));
      face.sweep([[side*.16,.237,.035,.042,.025],[side*.27,.276,-.041,.042,.027],
        [side*.343,.252,-.128,.031,.023],[side*.323,.197,-.215,.026,.015],[side*.278,.147,-.236,.004,.006]],12,glaze,.49);
      face.sweep([[side*.23,.070,-.068,.046,.054],[side*.199,.015,-.16,.057,.043],
        [side*.144,-.083,-.228,.054,.04],[side*.101,-.106,-.304,.028,.03],[side*.067,-.052,-.347,.003,.005]],14,ivory,.36);
      const arc=[[side*.15,.222,-.036,.031,.026],[side*.22,.357,-.008,.028,.021],
        [side*.34,.485,.046,.021,.018],[side*.48,.542,.123,.012,.012],[side*.60,.557,.21,.002,.003]];
      face.sweep(arc,12,copper,.49);
      for(let j=0;j<12;j++){
        const t=j/12,x=side*(.224+.34*t),y=.36+.19*t,z=.17*t;
        face.sweep([[x,y,z,.008,.006],[x+side*.055,y+.064*(1-t)+.02,z+.023,.004,.003],
          [x+side*(.082-.04*t),y+.072*(1-t)+.036,z+.058,.001,.001]],6,glaze,.64);
      }
    }
    mesh(face,head);
    const wings=[];
    for(const side of [-1,1]){
      const pivot=new T.Group();pivot.position.set(side*.22,1.38,-.25);thorax.add(pivot);wings.push(pivot);
      const wing=sculpt(), rows=29,columns=8;
      function membrane(t,u){
        const width=.011+Math.sin(Math.PI*t)**.78*(.255+.078*(1-t));
        return V(side*(.028+.24*Math.sin(Math.PI*t*.83)+u*width),.068+.12*Math.sin(Math.PI*t)-t*.16-u*u*.076,.012+t*(1.26+.08*(index%3)));
      }
      const teal=vein.clone().lerp(coat,.29),pearl=ivory.clone().lerp(vein,.38);
      for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
        const t=j/rows,u=k/columns*2-1;
        const p=membrane(t,u),mark=Math.sin(t*19+u*2.2);
        wing.vertex(p,teal.clone().lerp(pearl,.19+.33*mark**6+.14*(1-Math.abs(u))),.34);
        if(j&&k){const i=j*(columns+1)+k;wing.quad(i-columns-2,i-columns-1,i-1,i);}
      }
      const rib=(coords,r)=>{
        const knots=coords.map(([t,u],i)=>{const p=membrane(t,u);return [p.x,p.y+.007,p.z,r*(1-.64*i/(coords.length-1)),r*.65];});
        wing.sweep(knots,7,copper,.41);
      };
      rib([[0,0],[.20,-.08],[.44,-.11],[.67,-.06],[.87,.03],[1,0]],.014);
      for(let j=1;j<9;j++)for(const u of [-1,1]){
        const t=j/11;rib([[t,0],[t+.032,u*.37],[t+.072,u*.69],[t+.106,u*.96]],.006);
      }
      mesh(wing,pivot);
    }
    const legs=new T.InstancedMesh(shaft,material,18);legs.frustumCulled=false;legs.castShadow=true;root.add(legs);
    const stamp=new T.Object3D(),d=V(0,0,0);
    function segment(i,a,b,r){d.subVectors(b,a);stamp.position.copy(a).lerp(b,.5);
      stamp.scale.set(r,d.length(),r);stamp.quaternion.setFromUnitVectors(up,d.normalize());stamp.updateMatrix();legs.setMatrixAt(i,stamp.matrix);}
    const hip=V(0,0,0),knee=hip.clone(),ankle=hip.clone(),toe=hip.clone();let gait=0;
    return {root,update(t,dt,speed,attending,reduced,ground){
      gait+=speed*dt*4.7;const energy=Math.min(1,speed*1.4),sway=reduced?.2:1;
      thorax.position.y=(Math.cos(gait*2)*.021*energy+.008*Math.sin(t*2.6+index))*sway;
      head.rotation.set((attending?-.095:.09*Math.sin(t*.95+index))*sway,.13*Math.sin(t*.87+index)*sway,.028*Math.sin(t*1.19)*sway);
      wings.forEach((wing,i)=>{wing.rotation.z=(i?1:-1)*(.034*Math.sin(t*2.6+index)+.09*energy)*sway;});
      for(let k=0;k<6;k++){
        const side=k<3?-1:1,j=k%3,z=(j-1)*.35,phase=gait+(j+(side>0?1:0))*Math.PI;
        const stride=.21*energy*Math.cos(phase),lift=Math.max(0,Math.sin(phase))*.15*energy;
        hip.set(side*.25,1.05+thorax.position.y,z);knee.set(side*(.48+j*.036),.82,z-stride*.42);
        ankle.set(side*(.65+j*.033),.21+lift*.85,z+.13+stride*.83);
        toe.set(side*(.72+j*.034),.027+lift,z+.065+stride);const level=ground(toe.x,toe.z);
        toe.y+=level;ankle.y+=level*.85;knee.y+=level*.32;
        segment(3*k,hip,knee,.19);segment(3*k+1,knee,ankle,.125);segment(3*k+2,ankle,toe,.081);
      }
      legs.instanceMatrix.needsUpdate=true;
    }};
  },dispose(){for(const g of geometries)g.dispose();material.dispose();}};
}
