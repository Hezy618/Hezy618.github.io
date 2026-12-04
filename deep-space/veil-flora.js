import * as T from './vendor/three.module.min.js';
import { seeded } from './mesh.js';
import { localSite, surfaceAt } from './terrain.js?v=13';

const up=new T.Vector3(0,1,0);
const patchSize=13;
const goldenAngle=2.39996323;

function geometryBuilder(){
  const positions=[],colors=[],indices=[];
  return {
    vertex(x,y,z,color){
      positions.push(x,y,z);colors.push(color.r,color.g,color.b);
      return positions.length/3-1;
    },
    triangle(a,b,c){indices.push(a,b,c);},
    finish(){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
    },
  };
}

// A folded ribbon has a light-facing midrib and two independently shaded sides.
function ribbon(g,start,angle,length,width,rise,bend,colors,segments=6){
  const [x,y,z]=start, dx=Math.cos(angle), dz=Math.sin(angle);
  let previous;
  for(let i=0;i<=segments;i++){
    const t=i/segments, breadth=width*Math.sin(Math.PI*t)**.67+.0002;
    const run=length*t, height=y+rise*t+bend*Math.sin(t*Math.PI);
    const px=x+dx*run,pz=z+dz*run;
    const shade=colors[0].clone().lerp(colors[1],Math.min(1,t*1.55));
    const wide=width>.049&&segments>3;
    const row=(wide?[-1,-.48,0,.48,1]:[-1,0,1]).map(u=>{
      const edge=Math.abs(u),fold=(1-edge)*breadth*.43-edge*edge*breadth*.17;
      const curl=Math.sin(t*11+angle)*u*breadth*.18;
      const edgeTint=shade.clone().lerp(colors[1],edge===0?.43:.10*t+.08*edge);
      if(wide&&edge===.48)edgeTint.multiplyScalar(.89+.12*Math.cos(i*2.7+u));
      return g.vertex(px+dz*u*breadth,height+fold+curl,pz-dx*u*breadth,edgeTint);
    });
    if(previous)for(let side=0;side<row.length-1;side++){
      g.triangle(previous[side],row[side],previous[side+1]);
      g.triangle(row[side],row[side+1],previous[side+1]);
    }
    previous=row;
  }
}

function sprigs(seed,flowered,detail=true){
  const rand=seeded(seed),g=geometryBuilder();
  const base=new T.Color(0x233d22), various=[0xa2b747,0x5d8439,0x839441,0x49704a].map(c=>new T.Color(c));
  for(let i=0;i<(detail?7:4);i++){
    const angle=i*goldenAngle+rand()*.5,h=.19+rand()**1.3*.30;
    ribbon(g,[(rand()-.5)*.37,-.075,(rand()-.5)*.34],angle,.12+rand()*.23,.012+rand()*.022,h,h*.31,
      [base,various[i%various.length]],detail?3:2);
  }
  if(flowered){
    const stem=new T.Color(0x517746), petal=new T.Color(seed%2?0xd991b9:0xc6bedf), tip=new T.Color(seed%2?0xebc7b5:0xf2e2c6);
    for(let i=0;i<3;i++){
      const a=i*goldenAngle,y=.32+rand()*.39,x=Math.sin(a)*.22,z=Math.cos(a)*.22;
      ribbon(g,[x,-.05,z],a,.053,.013,y,.04,[base,stem],3);
      for(let j=0;j<5;j++)ribbon(g,[x+Math.cos(a)*.053,y-.053,z+Math.sin(a)*.053],j*Math.PI*.4,.103,.032,.074,.051,[petal,tip],3);
    }
  }
  return g.finish();
}
function branch(g,knots,angle,color){
  const rows=[],sides=12;
  for(const [x,y,z,radius] of knots){
    const shade=color.clone().multiplyScalar(.83+Math.min(y,7)*.043);
    const row=[];
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides, r=radius*(1+.12*Math.sin(i*2.8+angle));
      row.push(g.vertex(x+Math.sin(a)*r,y+Math.sin(a+angle)*r*.23,z+Math.cos(a)*r,shade.clone().multiplyScalar(.72+.17*Math.cos(a)+.22*Math.sin(a*4+angle)**2)));
    }
    if(rows.length)for(let i=0;i<sides;i++){
      const j=(i+1)%sides,previous=rows.at(-1);
      g.triangle(previous[i],previous[j],row[i]);g.triangle(previous[j],row[j],row[i]);
    }
    rows.push(row);
  }
}
function lanternTree(seed,detailed){
  const rand=seeded(seed),g=geometryBuilder();
  const bark=new T.Color(0x62504d), stem=new T.Color(0x53584b);
  const shade=new T.Color(0x314d43), tips=[0x789158,0x98ac4b,0x69946f,0xccab68].map(c=>new T.Color(c));
  const lean=.48+rand()*.47, height=7.35+rand()*1.12;
  const spine=t=>[lean*t*t,height*t,Math.sin(t*2.3)*.31];
  branch(g,[0,.13,.33,.57,.80,1].map((t,i)=>[...spine(t),[.52,.36,.27,.19,.11,.027][i]]),.6,bark);
  for(let i=0;i<5;i++){
    const a=i*goldenAngle;
    branch(g,[[Math.cos(a)*.94,-.18,Math.sin(a)*.94,.09],[Math.cos(a)*.49,.11,Math.sin(a)*.49,.21],[.03,1.11,.08,.13]],a,bark);
  }
  for(let i=0;i<11;i++){
    const band=.42+i*.05,a=i*goldenAngle+seed*.27, span=(.92+1.31*Math.sin((band-.34)*Math.PI*1.26))*(.78+rand()*.34);
    const start=spine(band), x=Math.cos(a)*span,z=Math.sin(a)*span;
    const center=[start[0]+x*.49,start[1]+.49,start[2]+z*.49];
    const end=[start[0]+x,start[1]+.86+rand()*.32,start[2]+z];
    branch(g,[[...start,.14],[...center,.08],[...end,.024]],a,stem);
    if(detailed)for(const side of [-1,1]){
      const f=a+side*.68,tip=[center[0]+Math.cos(f)*.74,center[1]+.64,center[2]+Math.sin(f)*.74];
      branch(g,[[...center,.056],[...tip,.012]],f,stem);
      for(let k=0;k<4;k++)ribbon(g,tip,f+(k-1.5)*.68,.43+.1*k,.068,.03,.18,[shade,tips[(k+i)%4]],5);
    }
    for(const anchor of detailed?[center,end]:[end])for(let j=0;j<7;j++){
      const f=a+(j-3)*.58,len=.59+rand()*.66;
      ribbon(g,anchor,f,len,.104+rand()*.096+(detailed?0:.05),-.18+rand()*.29,.37+rand()*.47,
        [shade,tips[(j+i)%4]],detailed?6:3);
      if(detailed)for(const side of [-1,1])ribbon(g,
        [anchor[0]+Math.cos(f)*len*.52,anchor[1]+.45,anchor[2]+Math.sin(f)*len*.52],
        f+side*.50,len*.61,.080,.17,.21,[shade,tips[(j+i+1)%4]],3);
    }
  }
  return g.finish();
}
function plantMaterial(time,baseGust) {
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88,envMapIntensity:.56});
  material.customProgramCacheKey=()=> 'veil-wind';
  material.onBeforeCompile=shader=>{
    shader.uniforms.vegetationTime=time;
    shader.uniforms.baseGust={value:baseGust};
    shader.vertexShader='varying vec3 leafSite; uniform float vegetationTime,baseGust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      leafSite=position;
      vec2 center=instanceMatrix[3].xz;
      float region=dot(center,vec2(.0865,.059));
      float wind=sin(vegetationTime*1.63+region)*.64+sin(vegetationTime*2.1+region*1.7)*.28;
      float bending=pow(max(transformed.y,0.0),1.73)*baseGust;
      transformed.xz+=vec2(wind,cos(vegetationTime*1.27+region)*.48)*bending;
    `);
    shader.fragmentShader='varying vec3 leafSite;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float nearby=1.-smoothstep(5.,24.,length(vViewPosition));
      float grain=sin(leafSite.y*113.+leafSite.z*83.+sin(leafSite.x*59.));
      diffuseColor.rgb*=1.+nearby*.065*grain;
    `).replace('#include <opaque_fragment>',`
      float aerial=1.-exp(-length(vViewPosition)*.0018);
      outgoingLight=mix(outgoingLight,vec3(.255,.398,.56),aerial*.65);
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function createVeilFlora(scene,body,{mobile,reduced,blocked}){
  const vegetation=new T.Group();vegetation.name='Veil meadow';
  const groves=new T.Group();groves.name='Veil lantern trees';
  vegetation.visible=groves.visible=false;
  scene.add(vegetation,groves);
  const grassPatches=new Map(), matrix=new T.Object3D(), time={value:0};
  const grassMaterial=plantMaterial(time,.54), treeMaterial=plantMaterial(time,.0043);
  const shapes=[sprigs(117,false),sprigs(254,true),sprigs(517,true)];
  const distantGrass=sprigs(284,false,false);
  const treeShapes=[81,109].map(seed=>[lanternTree(seed,false),lanternTree(seed,true)]);
  const roots=[];
  const random=seeded(11523);

  function setTransforms(batch,entries){
    batch.count=entries.length;
    for(const [i,{radial,point,sx,sy,angle}] of entries.entries()){
      matrix.position.copy(point);
      matrix.quaternion.setFromUnitVectors(up,radial);matrix.rotateY(angle);
      matrix.scale.set(sx,sy,sx);matrix.updateMatrix();
      batch.setMatrixAt(i,matrix.matrix);
    }
    batch.instanceMatrix.needsUpdate=true;
    batch.computeBoundingSphere();
  }
  function instances(parent,geometry,material,entries,shadow=false){
    const batch=new T.InstancedMesh(geometry,material,entries.length);
    batch.receiveShadow=true;batch.castShadow=shadow;
    setTransforms(batch,entries);parent.add(batch);
    return batch;
  }
  function collect(x,z,sx,sy,angle,offset=.015){
    const radial=localSite(body,up,x,z), point=surfaceAt(body,radial,offset);
    return {radial,point,sx,sy,angle};
  }
  const layout=[
    [-18,26,.91],[21,34,1.12],[-30,37,.76],[-32,59,1.05],[36,59,.81],
    [48,46,.85],[44,83,1.12],[-19,72,.67],[7,88,.85],[-59,53,1.26],
    [12,-24,.61],[-34,-27,.94],[24,-42,1.16],
  ];
  for(let i=0;i<(mobile?39:73);i++){
    const a=i*goldenAngle,r=96+random()**1.26*232;
    layout.push([Math.cos(a)*r,Math.sin(a)*r,.51+random()*1.05]);
  }
  const forests=[[],[]];
  for(const [x,z,scale] of layout){
    const entry=collect(x,z,scale,scale*(.94+random()*.2),random()*Math.PI*2);
    if(blocked(entry.point,body))continue;
    forests[(forests[0].length+forests[1].length)%2].push(entry);
    roots.push({point:entry.point,radius2:(.55*scale+.35)**2});
  }
  const treeBatches=forests.map((entries,index)=>
    treeShapes[index].map((geometry,level)=>instances(groves,geometry,treeMaterial,entries,level===1&&!mobile)));
  const groveAnchor=new T.Vector3(Infinity,0,0);

  function updateGroves(position){
    if(groveAnchor.distanceToSquared(position)<14**2)return;
    groveAnchor.copy(position);
    const range=(mobile?37:67)**2;
    for(const [index,entries] of forests.entries()){
      const near=[],far=[];
      for(const entry of entries)(entry.point.distanceToSquared(position)<range?near:far).push(entry);
      setTransforms(treeBatches[index][0],far);
      setTransforms(treeBatches[index][1],near);
    }
  }

  let centerX=Infinity,centerZ=Infinity,pending=[],shift=0;
  function remove(key,batches){
    for(const batch of batches){vegetation.remove(batch);batch.dispose();}
    grassPatches.delete(key);
  }
  function makePatch(x,z,key,detailed){
    const rand=seeded((x*73856093^z*83492791^444)>>>0), groups=[[],[],[]];
    const scatter=detailed?(mobile?14:20):8;
    for(let i=0;i<scatter*scatter;i++){
      const px=(x+(i%scatter+rand())/scatter)*patchSize;
      const pz=(z+(Math.floor(i/scatter)+rand())/scatter)*patchSize;
      const variation=.65+.35*Math.sin(px*.21+Math.sin(pz*.33))+.19*Math.cos(pz*.48+px*.12);
      // Bare, worn tracks and random thin patches open sightlines through the meadow.
      const track=5.2*Math.sin((pz+2)*.03);
      if(Math.abs(track-px)<2.0&&pz>-31&&pz<88&&rand()>.15)continue;
      if(variation<.36&&rand()>.34)continue;
      const sy=.45+(rand()**1.1*1.05)*variation,sx=.66+rand()*.68;
      const point=collect(px,pz,sx,sy,rand()*6.28);
      if(blocked(point.point,body))continue;
      const flower=detailed&&variation>.72&&rand()<.082;
      groups[flower?(Math.sin(px*.16+pz*.36)>.18?1:2):0].push(point);
    }
    grassPatches.set(key,groups.flatMap((entries,index)=>entries.length?
      [instances(vegetation,detailed?shapes[index]:distantGrass,grassMaterial,entries)]:[]));
  }
  return {
    blocks(position){return roots.some(({point,radius2})=>point.distanceToSquared(position)<radius2);},
    update(position,altitude,now,live){
      time.value=reduced?0:now;
      const localY=position.y-body.position.y, x=position.x-body.position.x, z=body.position.z-position.z;
      const inside=live&&localY>0&&Math.hypot(x,z)<385;
      groves.visible=inside&&altitude<905;
      if(groves.visible)updateGroves(position);
      vegetation.visible=inside&&altitude<51;
      if(!vegetation.visible){
        for(const [key,batches] of grassPatches)remove(key,batches);
        pending=[];shift=0;centerX=centerZ=Infinity;return;
      }
      const cx=Math.floor(x/patchSize),cz=Math.floor(z/patchSize),range=mobile?2:4;
      if(cx!==centerX||cz!==centerZ){
        centerX=cx;centerZ=cz;
        const cells=[], keep=new Set();
        for(let dx=-range;dx<=range;dx++)for(let dz=-range;dz<=range;dz++){
          const distance=dx*dx+dz*dz;
          if(distance>range*range+1)continue;
          const detailed=distance<=(mobile?2:5);
          const nx=cx+dx,nz=cz+dz,key=`${nx}:${nz}:${detailed}`;
          keep.add(key);if(!grassPatches.has(key))cells.push({nx,nz,key,distance,detailed});
        }
        pending=cells.sort((a,b)=>a.distance-b.distance);
        for(const [key,batches] of grassPatches)if(!keep.has(key))remove(key,batches);
        shift=0;
      }
      if(shift<pending.length){
        const {nx,nz,key,detailed}=pending[shift++];
        makePatch(nx,nz,key,detailed);
      }
    },
  };
}
