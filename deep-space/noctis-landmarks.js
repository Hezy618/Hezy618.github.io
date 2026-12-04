import * as T from './vendor/three.module.min.js';

const TAU=Math.PI*2;
const v=values=>new T.Vector3(...values);

function finish(builder,color,profile={}){
  const {metalness=.24,roughness=.68,scour=.5}=profile;
  const material=builder.finish({color,metalness,roughness,envMapIntensity:.85});
  material.onBeforeCompile=shader=>{
    shader.uniforms.scour={value:scour};
    shader.vertexShader='varying vec3 shellPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 shellVertex=vec4(position,1.);
      #ifdef USE_INSTANCING
        shellVertex=instanceMatrix*shellVertex;
      #endif
      shellPosition=shellVertex.xyz;
    `);
    shader.fragmentShader=`varying vec3 shellPosition; uniform float scour;
      float laminateHash(vec3 p){return fract(sin(dot(p,vec3(41.9,75.1,11.7)))*4173.91);}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=shellPosition;
      float exposure=.51+.21*sin(.34*p.x+.037*p.y)+.21*sin(p.z*.22-p.y*.19);
      float flow=sin(p.y*.38+sin(p.x*2.06+p.z*.46)+sin(p.z*.31)*1.5);
      float surfaceFinish=1.-smoothstep(18.,55.,length(vViewPosition));
      float chips=laminateHash(floor(p*31.));
      float weather=scour*clamp(.27*exposure+.13*flow+.115*chips*surfaceFinish,0.,.8);
      diffuseColor.rgb*=1.-weather;
      diffuseColor.rgb+=vec3(.018,.025,.026)*weather;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.27*weather+.06*chips*surfaceFinish,.28,1.);
    `);
  };
  return material;
}

function glow(builder,color,strength=.65){
  return builder.finish({color,emissive:color,emissiveIntensity:strength,roughness:.46,metalness:.08});
}

// Elliptical structural ribs use an arc-length spline, with separate radii
// for the load-bearing thickness and the narrower transverse profile.
function spar(builder,material,origin,sections,sides=10){
  const spline=new T.CatmullRomCurve3(sections.map(row=>v(row.slice(0,3))));
  const rows=(sections.length-1)*6,positions=[],index=[];
  const frame=spline.computeFrenetFrames(rows,false);
  for(let j=0;j<=rows;j++){
    const t=j/rows,k=Math.min(sections.length-2,Math.floor(t*(sections.length-1)));
    const f=t*(sections.length-1)-k;
    const radius=T.MathUtils.lerp(sections[k][3],sections[k+1][3],f);
    const thickness=T.MathUtils.lerp(sections[k][4],sections[k+1][4],f);
    const p=spline.getPoint(t),right=frame.normals[j],normal=frame.binormals[j];
    for(let q=0;q<sides;q++){
      const a=q/sides*TAU;
      const p2=p.clone().addScaledVector(right,Math.cos(a)*radius).addScaledVector(normal,Math.sin(a)*thickness);
      positions.push(p2.x,p2.y,p2.z);
      if(j){
        const start=(j-1)*sides,step=(q+1)%sides;
        index.push(start+q,start+step,start+q+sides,start+step,start+step+sides,start+q+sides);
      }
    }
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(index);g.computeVertexNormals();
  builder.solid(g,material,origin[0],0,origin[1]);
}

function capsule(builder,material,x,y,z,sections,sides=28,yaw=0){
  const points=sections.map(([r,h])=>new T.Vector2(r,h));
  builder.solid(new T.LatheGeometry(points,sides),material,x,y,z,yaw);
}

// A closed solid with distinct pressed front and back surfaces. The outline is
// the cross section in the XY plane. Bow gives the middle of the shell depth.
function blade(builder,material,origin,outline,bow,depth,yaw=0){
  const winding=outline.reduce((area,[x,y],i)=>{
    const [nx,ny]=outline[(i+1)%outline.length];return area+x*ny-y*nx;
  },0);
  if(winding<0)outline=outline.slice().reverse();
  const center=outline.reduce((sum,xy)=>[sum[0]+xy[0]/outline.length,sum[1]+xy[1]/outline.length],[0,0]);
  const length=outline.length,p=[],indices=[];
  for(const side of [1,-1]){
    p.push(center[0],center[1],bow+side*depth);
    for(const [x,y] of outline)p.push(x,y,side*depth*.36);
  }
  const back=length+1;
  for(let i=0;i<length;i++){
    const a=i+1,b=(i+1)%length+1;
    indices.push(0,a,b,back,back+b,back+a,a,back+a,b,b,back+a,back+b);
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(indices);g.computeVertexNormals();
  builder.solid(g,material,origin[0],origin[1],origin[2],yaw);
}

function boltedFoot(builder,material,metal,x,z,diameter){
  const {place,chamfer,drum,collar,bounds}=builder;
  place(chamfer,material,x,.62,z,diameter+2.3,1.24,diameter*.88+2);
  place(drum,metal,x,1.44,z,diameter,.74,diameter*.94);
  place(collar,metal,x,1.88,z,diameter*.89,1.32,diameter*.85);
  for(let i=0;i<8;i++){
    const a=i/8*TAU;
    place(drum,metal,x+Math.cos(a)*diameter*.43,1.89,z+Math.sin(a)*diameter*.37,.69,.24,.69);
  }
  bounds.push([x,z,diameter*.50+1.12,diameter*.44+1.0,2.1]);
}


function portalSign(b,landmark,body,trim,light,depth,title,width){
  const {x,z}=landmark;
  const front=z+depth;
  const half=width*.56;
  for(const side of [-1,1]){
    const support=x+side*half;
    b.place(b.chamfer,body,support,.36,front-.16,1.02,.71,1.10);
    b.beam(trim,[support,.53,front-.15],[support,3.89,front-.28],.28,b.prism);
    b.beam(body,[support,.85,front-.38],[support-side*.46,2.22,front-.63],.23);
    b.place(b.block,light,support,.84,front+.42,.33,.08,.024);
    b.bounds.push([support,front-.22,.51,.56,4.1]);
  }
  b.place(b.chamfer,body,x,3.95,front-.19,width*1.14,.27,.57);
  b.sign(landmark.name,title,landmark.color,x,4.64,front+.11,width);
}

function tideSpire(b,m,landmark){
  const {place,block,chamfer,collar,bounds}=b;
  const {x,z,height}=landmark;
  const ceramic=finish(b,0x5b7b75,{metalness:.42,roughness:.58});
  const rim=finish(b,0x80a7a3,{metalness:.55,roughness:.42,scour:.61});
  const laminate=finish(b,0x4b756b,{metalness:.42,roughness:.47});
  const slate=finish(b,0x263638,{metalness:.38,roughness:.70});
  const vein=glow(b,0x65dfca,1.12),pearlescent=glow(b,0xd8b492,.54);
  const window=b.glass(0x93d8c2);
  const origin=[x,z];
  boltedFoot(b,m.concrete,m.plate,x-13,z+1,8.1);
  boltedFoot(b,m.concrete,m.plate,x+14,z-4,8.6);
  for(const side of [-1,1]){
    const direction=side===1?1:.82;
    const root=side===1?14:13;
    const spine=[
      [side*root,1.8,-2,3.6,2.8],[side*14,16,-2,3.2,2.5],
      [side*9,36,-4,2.9,2.9],[side*2,59,-5,2.73,2.58],
      [side*12,84*direction,-2,2.47,1.75],[side*30,104*direction,3,1.9,1.43],
      [side*44,125*direction,1,1.1,.93],[side*48,137*direction,-5,.06,.06],
    ];
    spar(b,ceramic,origin,spine,12);
    spar(b,vein,origin,spine.map(([xx,y,zz])=>[xx,y+.12,zz+2.15,.17,.085]),7);
    const ribs=[
      [[2,58,-2],[20,73,5],[46,84,9],[53,97,7]],
      [[13,83,-1],[36,89,7],[59,98,11],[63,112,6]],
      [[29,103,4],[48,111,10],[56,123,7],[50,135,-3]],
    ];
    for(const [i,path] of ribs.entries()){
      const arm=path.map(([xx,y,zz],j)=>[side*xx,y*direction,zz,(1.59-i*.22)*(1-j*.29),.84*(1-j*.27)]);
      spar(b,rim,origin,arm,9);
      const front=path.map(([xx,y,zz],j)=>[side*xx,y*direction+.24,zz+1.01,.092*(1-j*.13),.072]);
      spar(b,i===2?pearlescent:vein,origin,front,6);
    }
    // Each translucent-looking panel is a sealed, cambered shell with visible gaps.
    for(const [i,rows] of [
      [[8,64],[34,75],[51,92],[43,89],[22,81],[16,73]],
      [[20,86],[49,94],[60,108],[52,105],[37,99],[24,97]],
      [[37,106],[54,115],[49,132],[45,125],[46,119],[41,112]],
    ].entries()){
      const outline=rows.map(([xx,y])=>[side*xx,y*direction]);
      blade(b,i===1?laminate:ceramic,[x,0,z+4+i*1.24],side<0?outline.slice().reverse():outline,1.72,.32);
    }
    for(const [middle,barY,zz] of [[22,70,3],[42,94,6],[48,116,8]]){
      for(let i=0;i<4;i++){
        const yy=(barY+i*.79)*direction,xx=side*(middle+i*.74);
        place(chamfer,i%2?rim:slate,x+xx,yy,z+zz+.92,2.14-i*.32,.73,.46,side*.29,side*.32);
        place(block,vein,x+xx,yy-.27,z+zz+1.17,1.02-i*.14,.057,.087,side*.29,side*.32);
      }
    }
    for(const y of [11,15.5,20,25,30.5]){
      const xx=side*(14-(y-15)*.15);
      place(chamfer,slate,x+xx,y,z+.98,5.4,.51,5.3);
      for(const s of [-1,0,1]){
        place(block,window,x+xx+s*1.30,y+.67,z+3.72,1.03,.74,.06);
        place(block,rim,x+xx+s*1.30+.58,y+.53,z+3.87,.105,1.19,.21);
      }
    }
    bounds.push([x+side*13.6,z-1,4.9,4.5,23]);
    bounds.push([x+side*28,z+4.0,27,12,138,52*direction]);
  }
  capsule(b,slate,x,64,z-8,[[0,-17],[6,-15],[8.2,-11],[9.6,-5],[10.2,1],[9,7],[6.3,12],[2.6,15],[0,17]],28);
  for(const [y,diameter] of [[56,18.2],[61,20.4],[67,21.2],[73,17.8]]){
    place(collar,rim,x,y,z-8,diameter,3.0,diameter);
    for(let i=0;i<14;i++){
      const a=i/14*TAU;
      place(block,window,x+Math.sin(a)*diameter*.504,y+.72,z-8+Math.cos(a)*diameter*.504,1.74,1.10,.075,a);
    }
  }
  spar(b,rim,origin,[[0,76,-8,3.2,2.4],[-2,97,-10,2.7,2.2],[-3,116,-11,1.42,1.12],
    [0,135,-12,.78,.61],[5,height,-16,.04,.055]],12);
  spar(b,pearlescent,origin,[[-2,98,-7,.17,.14],[-3,116,-9.8,.16,.13],
    [0,135,-11.2,.13,.10],[5,height,-15.95,.03,.03]],6);
  bounds.push([x,z-8,10.3,10.8,81,47]);
  bounds.push([x,z-11,6.8,5.0,height,75]);
  // The ground shelters echo the tower's load path at a walking scale.
  // Forks spread from one offset column, leaving the pedestrian side open.
  for(const [sx,sz,turn] of [[8.2,-104,.28],[9.5,-115,-.22],[-8.9,-151,-.44]]){
    const supportX=sx+Math.sign(sx)*2.1;
    place(chamfer,m.concrete,supportX,.24,sz,1.9,.48,2.08);
    bounds.push([supportX,sz,.79,.81,3.8]);
    const side=Math.sign(sx);
    spar(b,ceramic,[sx,sz],[[side*2.1,.39,0,.46,.57],[side*1.88,2.18,-.31,.42,.44],
      [side*.92,3.68,.02,.32,.37],[side*-1.21,4.50,.53,.15,.145],[side*-3.02,4.15,1.03,.021,.045]],10);
    for(const edge of [-1,1]){
      const branch=[[side*1.52,2.87,-.14,.23,.18],[side*.97,3.76,edge*1.3,.24,.16],
        [side*-.43,4.21,edge*2.34,.17,.09],[side*-2.49,4.30,edge*3.03,.021,.04]];
      spar(b,rim,[sx,sz],branch,8);
      spar(b,vein,[sx,sz],branch.map(([bx,by,bz])=>[bx,by-.13,bz+.075,.035,.029]),5);
    }
    const shelter=new T.SphereGeometry(1,25,9,0,TAU,0,Math.PI*.41);
    place(shelter,laminate,sx,3.669,sz,3.23,1.16,2.96,turn,-side*.14);
    place(chamfer,slate,sx-side*.92,.54,sz-.57,1.80,.16,.52,turn);
  }
  portalSign(b,landmark,slate,rim,vein,14.9,'TIDAL SPAN',7.45);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const xx=x+side*(4+i*1.03),zz=z+12.9+i*.43;
      place(chamfer,m.plate,xx,.105,zz,.63,.18,1.30,side*.24);
      place(block,vein,xx,.198,zz,.14,.014,.84,side*.24);
    }
  }
}

function furnaceSpire(b,m,landmark){
  const {place,block,chamfer,collar,prism,beam,bounds}=b;
  const {x,z,height}=landmark;
  const raw=finish(b,0x583630,{metalness:.36,roughness:.67,scour:.85});
  const frame=finish(b,0x465459,{metalness:.59,roughness:.58,scour:.74});
  const hot=glow(b,0xff9161,1.85),ember=glow(b,0xd95d3b,.76);
  const black=finish(b,0x1b2326,{metalness:.36,roughness:.76});
  const origin=[x,z];
  const needles=[
    [[-21,1.8,7],[-16,33,4],[-9,60,0],[-3,89,-5],[6,119,-9],[17,height,-10]],
    [[20,1.8,6],[17,35,5],[10,56,2],[13,83,-6],[6,113,-12],[2,144,-16]],
    [[32,1.8,-15],[30,24,-16],[27,47,-18],[21,75,-17],[12,98,-17],[2,122,-13]],
  ];
  for(const [index,line] of needles.entries()){
    boltedFoot(b,m.concrete,m.plate,x+line[0][0],z+line[0][2],12.25);
    for(let i=1;i<line.length;i++){
      const a=line[i-1],c=line[i],width=Math.max(1.2,8.3-i*1.23);
      beam(i%2?raw:frame,[x+a[0],a[1],z+a[2]],[x+c[0],c[1],z+c[2]],width,prism);
      beam(frame,[x+a[0]-width*.45,a[1],z+a[2]+width*.38],
        [x+c[0]-width*.35,c[1],z+c[2]+width*.48],.71);
      place(chamfer,frame,x+c[0],c[1],z+c[2],width*1.28,1.54,width*1.35,index*.72);
      place(chamfer,black,x+c[0]+.16,c[1]-.04,z+c[2]+width*.62,width*.83,.71,.67);
      place(block,i>3?hot:ember,x+c[0],c[1]-.04,z+c[2]+width*.88,width*.40,.195,.05);
      bounds.push([x+(a[0]+c[0])*.50,z+(a[2]+c[2])*.50,Math.abs(c[0]-a[0])*.50+width*.49,
        Math.abs(c[2]-a[2])*.50+width*.48,c[1]+1.12,a[1]-1.1]);
    }
  }
  for(const side of [-1,1]){
    const tx=x+side*12.5;
    beam(raw,[tx,10.8,z+4.4],[x+side*7.3,54,z+2.6],2.06,prism);
    beam(frame,[tx,13.6,z+3.5],[x+side*3.4,41,z+7.4],.71,prism);
    for(let step=0;step<5;step++){
      const y=12+step*7.0,xx=tx-side*step*.79;
      place(chamfer,black,xx,y,z+5.5,4.33,.62,3.1);
      place(block,ember,xx,y+.18,z+7.09,2.6,.061,.07);
    }
  }
  const cx=x+3.4,cz=z-6.0;
  capsule(b,black,cx,72,cz,[[0,-31],[3.3,-28],[5.8,-19],[8.3,-12],[8.5,4],[7.3,15],[5.1,23],[2.1,28],[0,29]],34);
  const holder=new T.TorusGeometry(.5,.071,9,36).rotateX(Math.PI/2);
  for(let i=0;i<4;i++){
    const y=56+i*11.8,diameter=[16.6,18.4,18.1,15.6][i];
    place(holder,i%2?frame:raw,cx,y,cz,diameter,10.8,diameter,0,.065);
    place(holder,hot,cx,y-.56,cz,diameter+.47,2.05,diameter+.47,0,.065);
  }
  for(let i=0;i<13;i++){
    const xx=(i-6)*.83,dy=Math.abs(i-6)*1.13;
    const face=cz+Math.sqrt(8.45**2-xx*xx);
    place(chamfer,frame,cx+xx,72,face,.37,28-dy,.62,0,-.051);
    place(block,i%3===0?hot:ember,cx+xx+.34,72-dy*.36,face+.25,.119,19-dy,.069,0,-.051);
  }
  bounds.push([cx,cz,13,10,106,43]);
  for(const side of [-1,1]){
    spar(b,raw,origin,[[side*12,2,13,1.15,1.12],[side*13,5,8,.98,.94],
      [side*8,12,7,.92,.86],[side*8.44,24,3,.72,.66],[side*4,43,1,.45,.46]]);
  }
  portalSign(b,landmark,black,raw,hot,19.4,'CRUCIBLE GANTRY',8.4);
}

function prismSpire(b,m,landmark){
  const {place,block,chamfer,collar,prism,beam,bounds}=b;
  const {x,z,height}=landmark;
  const porcelain=finish(b,0x86a596,{metalness:.18,roughness:.57,scour:.32});
  const graphite=finish(b,0x304e4b,{metalness:.46,roughness:.61,scour:.52});
  const mirror=finish(b,0xaacea8,{metalness:.61,roughness:.42,scour:.27});
  const silver=finish(b,0x689299,{metalness:.52,roughness:.49,scour:.32});
  const green=glow(b,0x94e9cd,.73),warm=glow(b,0xdac68e,.47);
  const origin=[x,z];
  boltedFoot(b,m.concrete,m.plate,x-14,z+2.6,10.25);
  boltedFoot(b,m.concrete,m.plate,x+9.4,z-8,8.9);
  const curve=[
    [-14,2.1,2.6,4.3,3.5],[-14,14,3,3.2,2.8],[-10,33,4.5,2.8,2.45],[-1,53,-5,2.85,2.4],
    [9,73,-10,2.45,2.0],[12,94,-12,1.78,1.64],[7,116,-11,1.06,1.13],[-4,height,-9,.13,.10],
  ];
  spar(b,porcelain,origin,curve,14);
  spar(b,silver,origin,curve.map(([xx,y,zz,w,h])=>[xx-2.3,y,zz-.7,w*.54,h*.68]),12);
  spar(b,graphite,origin,[[9.4,2,-8,3.6,3.15],[13,22,-9,2.5,2.13],[12,44,-13,1.98,1.8],[9,69,-11,1.50,1.4],[7,82,-8,.32,.21]]);
  spar(b,green,origin,curve.map(([xx,y,zz])=>[xx+.34,y,zz+2.1,.095,.072]),6);
  const petals=[
    [-20,40,-2,19,11.2,-.39],
    [16,63,-1,18,9.4,.49],
    [-11,83,-3,16,8.6,-.71],
    [20,104,-7,15,6.8,.88],
    [-3,121,-10,9.4,6.0,-.43],
  ];
  for(const [i,[xx,y,zz,span,rise,yaw]] of petals.entries()){
    const outline=[
      [-span*.95,0],[-span*.69,-rise*.34],[-span*.11,-rise*.43],
      [span*.55,-rise*.26],[span,.06*rise],[span*.74,rise*.38],
      [span*.25,rise*.75],[-span*.42,rise*.75],[-span*.83,rise*.45],
    ];
    blade(b,graphite,[x+xx,y-.64,z+zz-.49],outline,.89,.46,yaw);
    const smaller=outline.map(([u,v])=>[u*.88,v*.83+.23]);
    blade(b,i%2===0?mirror:silver,[x+xx,y,z+zz+.23],smaller,1.4,.23,yaw);
    const dx=Math.cos(yaw),dz=-Math.sin(yaw);
    for(let j=-3;j<=3;j++){
      const offset=span*j*.221,inner=rise*(.31-Math.abs(j)*.032);
      const line=[
        [xx+dx*offset,y-inner,zz+dz*offset+.72,.07,.064],
        [xx+dx*offset*1.03,y+rise*.13,zz+dz*offset+1.33,.08,.058],
        [xx+dx*offset*.95,y+rise*.52,zz+dz*offset+.76,.059,.055],
      ];
      spar(b,j===0?green:porcelain,origin,line,5);
    }
    for(const side of [-1,1]){
      const t=side*.74;
      const start=[xx+dx*span*t,y-rise*.13,zz+dz*span*t+.68];
      const end=[xx+dx*span*t*.60,y+rise*.43,zz+dz*span*t*.60+1.1];
      spar(b,green,origin,[
        [...start,.112,.061],[(start[0]+end[0])*.50,(start[1]+end[1])*.50,(start[2]+end[2])*.50+.34,.115,.061],
        [...end,.047,.038],
      ],6);
    }
    const anchorX=i<2?-1:10,anchorZ=i<2?-5:-10;
    beam(graphite,[x+anchorX,y-11,z+anchorZ],[x+xx,y-1.5,z+zz],1.78);
    beam(porcelain,[x+anchorX,y-7,z+anchorZ],[x+xx*.81,y+1.22,z+zz-1.1],.69);
    bounds.push([x+xx,z+zz,span+.73,Math.abs(Math.sin(yaw))*span+3.5,y+rise*.76,y-rise*.47]);
  }
  capsule(b,graphite,x-3,53,z-3,[[0,-9],[2.7,-8],[6.4,-5],[8.25,-.9],[7.6,2],[5.9,5.32],[0,7.1]],28);
  for(const y of [50,53.2,56]){
    place(collar,y===53.2?green:porcelain,x-3,y,z-3,16.7,1.85,16.7);
    for(let i=0;i<16;i++){
      const a=i/16*TAU;
      place(block,i%3===0?warm:green,x-3+Math.sin(a)*7.95,y-.80,z-3+Math.cos(a)*7.95,1.17,.49,.05,a);
    }
  }
  bounds.push([x-14,z+3,5,4.8,25]);
  bounds.push([x+9.5,z-8,4.4,4.15,29]);
  bounds.push([x,z-8,14,10,58,23]);
  bounds.push([x+7,z-9,17,9,height,58]);
  portalSign(b,landmark,graphite,porcelain,green,13.0,'REFRACTION STATION',8.1);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const xx=x+side*(4.6+i*1.7),zz=z+15+Math.sin(i*.45)*2.7;
      place(prism,graphite,xx,.44,zz,1.33,.88,1.38);
      place(prism,porcelain,xx,.94,zz,1.39,.16,1.42);
      place(prism,green,xx,1.04,zz,.58,.09,.63);
    }
  }
}

export function buildLandmark(builder,materials,city){
  if(city.id==='xianggang')tideSpire(builder,materials,city.tower);
  else if(city.id==='irontide')furnaceSpire(builder,materials,city.tower);
  else prismSpire(builder,materials,city.tower);
}
