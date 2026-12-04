import * as T from './vendor/three.module.min.js';

// The three animals share a skinning system and animation solver, but have distinct anatomy.
const species={
  ember:{
    colors:[0x382b2c,0x986443,0xe9a46c,0xaa8774,0x282526,0xe6c19c],height:.94,
    stride:1.02,lift:.18,duty:.71,walk:1.15,flee:3.4,
    body:[[-1.07,.44,.23,.21],[-.85,.30,.39,.42],[-.55,.29,.52,.62],[-.19,.17,.51,.50],
      [.23,.095,.42,.39],[.58,.15,.445,.42],[.90,.14,.32,.31],[1.16,.10,.13,.17],[1.25,.10,.07,.08]],
    legs:[{x:.34,z:-.60,y:-.13,toe:.49,heel:-.58,leg:[.51,.51],width:.22,foot:.13},
          {x:.33,z:.65,y:-.08,toe:.47,heel:.73,leg:[.52,.53],width:.21,foot:.13}],
    neck:[0,.15,-.90], tail:[0,.12,1.09],tailFold:[0,.055,1.67],
  },
  rime:{
    colors:[0x283945,0x627f88,0xb0d5bd,0xc7c7b6,0x23313d,0x8de4db],height:.64,
    stride:.77,lift:.116,duty:.63,walk:1.31,flee:3.9,
    body:[[-1.14,-.04,.20,.09],[-.86,-.039,.36,.20],[-.56,.015,.44,.28],[-.25,.03,.44,.27],
      [.13,.0,.38,.23],[.47,-.025,.42,.22],[.78,-.06,.30,.17],[1.0,-.081,.12,.11],[1.17,-.09,.045,.045]],
    legs:[{x:.30,z:-.66,y:-.100,toe:.69,heel:-.85,leg:[.39,.37],width:.105,foot:.068},
          {x:.34,z:.04,y:-.072,toe:.77,heel:.21,leg:[.42,.40],width:.114,foot:.071},
          {x:.30,z:.63,y:-.080,toe:.71,heel:.87,leg:[.40,.39],width:.108,foot:.067}],
    neck:[0,-.03,-.92],tail:[0,-.08,.96],tailFold:[0,-.12,1.66],
  },
  veil:{
    colors:[0x303a36,0x6f7850,0xcba564,0xbbae88,0x242f32,0xe1cc94],height:1.48,
    stride:1.44,lift:.27,duty:.64,walk:1.43,flee:4.75,
    body:[[-1.08,.43,.124,.19],[-.85,.27,.202,.28],[-.63,.11,.30,.42],[-.35,.015,.32,.39],
      [.02,-.05,.264,.28],[.44,-.015,.25,.23],[.74,.05,.286,.30],[.96,.05,.16,.15],[1.07,.081,.070,.086]],
    legs:[{x:.22,z:-.51,y:-.15,toe:.27,heel:-.54,leg:[.73,.76],width:.128,foot:.071},
          {x:.20,z:.66,y:-.075,toe:.285,heel:.61,leg:[.78,.77],width:.158,foot:.072}],
    neck:[0,.284,-.89],tail:[0,.061,.90],tailFold:[0,.080,1.54],
  },
};

const vector=(x,y,z)=>new T.Vector3(x,y,z);
const worldUp=vector(0,1,0), sideReference=vector(0,0,1);
const noBlend=(bone=0)=>[bone,1,bone,0];
const blend=(a,b,t)=>[a,1-t,b,t];
const paletteColor=new T.Color();
const smooth=T.MathUtils.smoothstep;

// Interpolate the cross sections as functions of arc length along the back. This keeps the
// withers, rib cage and inguinal fold continuous even where the stations are close together.
function trunkSection(stations,z){
  let i=0;
  while(i<stations.length-2 && z>stations[i+1][0])i++;
  const a=stations[i],b=stations[i+1],prev=stations[Math.max(0,i-1)],next=stations[Math.min(stations.length-1,i+2)];
  const span=b[0]-a[0], t=T.MathUtils.clamp((z-a[0])/span,0,1), q=t*t, k=q*t;
  return [1,2,3].map(j=>
    (2*k-3*q+1)*a[j]+(-2*k+3*q)*b[j]+(k-2*q+t)*span*(b[j]-prev[j])/(b[0]-prev[0])+
    (k-q)*span*(next[j]-a[j])/(next[0]-a[0]));
}
function randomSequence(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

function skinBuilder(){
  const positions=[],indices=[],distantIndices=[],colors=[],traits=[],skinIndices=[],weights=[];
  const tangent=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(), point=new T.Vector3();
  return {
    tube(rows,detail,mark,nearOnly=false){
      const start=positions.length/3;
      if(!nearOnly){
        const stride=detail>=12?3:2, rings=rows.length>20?3:1;
        for(let i=0;i<rows.length-1;i+=rings){
          const last=Math.min(i+rings,rows.length-1);
          for(let j=0;j<detail;j+=stride){
            const k=j+stride<detail?j+stride:0, a=start+i*detail,b=start+last*detail;
            distantIndices.push(a+j,a+k,b+j,a+k,b+k,b+j);
          }
        }
      }
      const path=rows.map(([x,y,z])=>vector(x,y,z));
      const ref=Math.abs(tangent.copy(path.at(-1)).sub(path[0]).normalize().y)>.83?sideReference:worldUp;
      for(const [i,row] of rows.entries()){
        const [x,y,z,radiusU,radiusV,binding]=row;
        tangent.copy(path[Math.min(i+1,path.length-1)]).sub(path[Math.max(i-1,0)]).normalize();
        u.crossVectors(ref,tangent).normalize();v.crossVectors(tangent,u);
        for(let j=0;j<detail;j++){
          const theta=j/detail*Math.PI*2,a=Math.cos(theta),b=Math.sin(theta);
          const ridge=1+.032*Math.cos(theta*5+i*.8)+.018*Math.sin(theta*9-i*.5);
          point.set(x,y,z).addScaledVector(u,radiusU*a*ridge).addScaledVector(v,radiusV*b*ridge);
          const [color,roughness,light]=mark(point,b,theta,i);
          positions.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);traits.push(roughness,light);
          skinIndices.push(binding[0],binding[2],0,0);weights.push(binding[1],binding[3],0,0);
          if(i){
            const prev=start+(i-1)*detail, cur=prev+detail,k=(j+1)%detail;
            indices.push(prev+j,prev+k,cur+j,prev+k,cur+k,cur+j);
          }
        }
      }
    },
    finish(){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setAttribute('bioSurface',new T.Float32BufferAttribute(traits,2));
      geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));
      geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
      const distant=new T.BufferGeometry();
      for(const [key,attr] of Object.entries(geometry.attributes))distant.setAttribute(key,attr);
      distant.setIndex(distantIndices);distant.boundingSphere=geometry.boundingSphere.clone();
      return {geometry,distant};
    },
  };
}
function solveLeg(hip,foot,pole,upper,lower,knee){
  const difference=knee.copy(foot).sub(hip), length=difference.length();
  const reach=T.MathUtils.clamp(length,.05,upper+lower-.008);
  difference.divideScalar(Math.max(length,.001));
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  const projected=pole.clone().addScaledVector(difference,-pole.dot(difference)).normalize();
  return difference.multiplyScalar(along).addScaledVector(projected,height).add(hip);
}
function animalMaterial(id,height){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:.045,envMapIntensity:.57});
  material.defines={['HIDE_'+id.toUpperCase()]:1};
  material.onBeforeCompile=shader=>{
    shader.uniforms.shoulderHeight={value:height};
    shader.vertexShader=`attribute vec2 bioSurface; varying vec2 vBioSurface; varying vec3 vHide;\n`+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vBioSurface=bioSurface; vHide=position;`);
    shader.fragmentShader=`varying vec2 vBioSurface; varying vec3 vHide; uniform float shoulderHeight;
      float hideScale(vec3 p){
        vec3 tile=floor(p), f=fract(p);
        float offset=fract(sin(dot(tile, vec3(31.714,17.913,79.253)))*1151.89);
        vec3 pores=sin((f+vec3(offset*.22))*3.14159265);
        return pow(max(.0,pores.x*pores.y*pores.z),.67)*(.8+offset*.2);
      }\n`+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float rangeToHide=length(vViewPosition), detailFade=1.-smoothstep(4.,16.,rangeToHide);
        float grain=hideScale(vHide*vec3(34.,43.,36.));
        float fur=(sin(vHide.z*274.+cos(vHide.x*81.)*1.6+vHide.y*43.)*.5+.5);
        diffuseColor.rgb*=.98+(grain*.13+fur*.04-.07)*detailFade;
        float flank=vHide.y-shoulderHeight;
        float contour=vHide.z+flank*.51+.034*sin(vHide.y*16.+vHide.z*2.);
        float flankMask=smoothstep(-.28,.06,flank)*(1.-smoothstep(.33,.50,flank));
        #ifdef HIDE_VEIL
          float bars=smoothstep(.33,.90,cos(contour*22.+sin(vHide.z*7.)));
          float shoulder=1.-smoothstep(.72,1.12,abs(vHide.z));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.32,.117),bars*flankMask*shoulder*.72);
          float cheek=1.-smoothstep(.025,.064,abs(flank-.65-(vHide.z+1.7)*.37));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.46,.25),cheek*smoothstep(1.43,1.64,-vHide.z)*.63);
        #elif defined(HIDE_RIME)
          float ripple=abs(sin(contour*18.+sin(vHide.x*19.+vHide.z*5.)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.55,.60),(1.-smoothstep(.08,.42,ripple))*flankMask*.68);
        #else
          float seam=smoothstep(.44,.91,cos(contour*15.+sin(flank*9.)));
          diffuseColor.rgb*=1.-seam*flankMask*.46;
        #endif`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(vBioSurface.x+(grain-.45)*.13*detailFade,.08,1.);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        float hideHeight=grain*.004*detailFade*smoothstep(.25,.7,vBioSurface.x);
        vec2 hideSlope=vec2(dFdx(hideHeight),dFdy(hideHeight));
        vec3 hX=dFdx(-vViewPosition),hY=dFdy(-vViewPosition);
        vec3 hA=cross(hY,normal),hB=cross(normal,hX);
        float hDet=dot(hX,hA);
        if(abs(hDet)>1e-10)normal=normalize(abs(hDet)*normal-sign(hDet)*(hideSlope.x*hA+hideSlope.y*hB));`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vBioSurface.y;`);
  };
  return material;
}

export function faunaAsset(id){
  const s=species[id], isCrown=id==='veil', isGlacier=id==='rime';
  const [shadow,main,accent,belly,dark,light]=s.colors.map(c=>new T.Color(c));
  const g=skinBuilder();
  const bindPositions=[vector(0,0,0),...[s.neck,s.tail,s.tailFold].map(([x,y,z])=>vector(x,y+s.height,z))];
  const legs=[];
  const simple=(color,roughness=.75,glow=0)=>()=>[color,roughness,glow];
  const skin=(p,top,a)=>{
    const wave=.5+.5*Math.sin(p.z*18+p.x*4+Math.sin(p.x*24+p.y*3)*.48);
    const layer=smooth(top,-.7,.52);
    const grain=paletteColor.copy(belly).lerp(main,layer).lerp(shadow,smooth(top,.15,1)*.46);
    grain.lerp(accent,smooth(wave,.73,1)*(isCrown?.26:isGlacier?.56:.20));
    grain.multiplyScalar(.88+.12*Math.sin(a*1.5+p.z*4.4)**2);
    return [grain,isGlacier?.62:.79,0];
  };
  const bind=(vec,ru,rv,weight)=>[vec.x,vec.y,vec.z,ru,rv,weight];
  const attach=(rows,index,detail,mark)=>g.tube(rows.map(row=>[...row,noBlend(index)]),detail,mark);
  const face=(rows,detail,mark)=>attach(rows,1,detail,mark);
  const y=s.height;
  const start=s.body[0][0],end=s.body.at(-1)[0];
  const trunkRows=[];
  for(let i=0;i<=48;i++){
    const z=T.MathUtils.lerp(start,end,i/48);
    const [h,ru,rv]=trunkSection(s.body,z);
    trunkRows.push([0,y+h,z,ru,rv,blend(0,1,.79*(1-smooth(z,start,-.60)))]);
  }
  g.tube(trunkRows,48,skin);

  // Low-relief fur clusters follow the fall of the coat. At grazing angles their
  // tapered ends break up the silhouette of the brisket, flanks and nape.
  const random=randomSequence(isCrown?913:isGlacier?735:4031);
  if(!isGlacier){
    const amount=isCrown?245:540;
    for(let i=0;i<amount;i++){
      const z=T.MathUtils.lerp(isCrown?-.86:-.94,.89,random());
      const theta=random()*Math.PI*2,side=Math.cos(theta),top=Math.sin(theta);
      const [h,w,d]=trunkSection(s.body,z);
      const rz=z+.002;
      const tilt=(trunkSection(s.body,rz)[0]-h)/.002;
      const tangentScale=1/Math.hypot(tilt,1);
      const x=side*w,cy=y+h+top*d*tangentScale,cz=z-top*d*tilt*tangentScale;
      const mantle=1-smooth(z,-.51,.20);
      const length=(isCrown?.075:.105+mantle*.135)*(.68+.65*random());
      const breadth=length*(.13+.075*random());
      const fall=(.32+.65*(1-top*.40))*length;
      const dx=side*length*(.09+.12*random());
      const dz=length*(isCrown?.91:.41+.23*random());
      const variation=random(), tint=main.clone().lerp(top<-.18?belly:shadow,.12+variation*.40);
      const tip=tint.clone().lerp(accent,.13+variation*.19);
      const binding=blend(0,1,.64*(1-smooth(z,start,-.60)));
      g.tube([[x*.98,cy,cz,breadth*.32,breadth*.18,binding],
        [x+dx*.22,cy-fall*.20,cz+dz*.27,breadth,breadth*.31,binding],
        [x+dx*.75,cy-fall*.65,cz+dz*.68,breadth*.58,breadth*.20,binding],
        [x+dx,cy-fall,cz+dz,.001,.001,binding]],5,(_p,_n,_a,row)=>[row<2?tint:tip,.90,0],true);
    }
  }

  if(isCrown){
    face([[0,y+.32,-.80,.139,.18],[0,y+.57,-1.02,.129,.176],[0,y+.77,-1.24,.132,.166],
      [0,y+.81,-1.43,.157,.167],[0,y+.76,-1.61,.119,.115],[0,y+.67,-1.83,.086,.076],[0,y+.645,-1.956,.012,.026]],30,skin);
    face([[0,y+.67,-1.48,.13,.055],[0,y+.64,-1.71,.098,.047],[0,y+.623,-1.916,.069,.018],[0,y+.63,-1.955,.004,.008]],18,simple(dark));
    for(const side of [-1,1]){
      // Flattened nape vanes overlap down the neck and hinge with the skull.
      for(let i=0;i<6;i++){
        const t=i/5, z=-1.25+t*.50, h=y+.87-t*.37;
        face([[side*.056,h-.045,z,.050,.029],[side*.095,h+.036,z+.015,.073,.032],
          [side*(.14+.035*t),h+.095,z+.085,.057,.017],
          [side*(.175+.045*t),h+.12,z+.16,.004,.003]],14,
          (p,b)=>[paletteColor.copy(shadow).lerp(accent,.44+.32*b),.66,0]);
      }
      // Tear stripe and the soft nostril rims define the narrow muzzle at grazing distance.
      face([[side*.113,y+.757,-1.57,.012,.011],[side*.105,y+.725,-1.67,.013,.009],
        [side*.081,y+.673,-1.81,.006,.006]],10,simple(shadow,.77));
      face([[side*.067,y+.68,-1.817,.017,.012],[side*.074,y+.674,-1.856,.019,.013],
        [side*.061,y+.661,-1.891,.007,.006]],12,simple(dark,.38));
      const ivory=(p,b)=>[paletteColor.copy(accent).lerp(light,smooth(p.y,y+.91,y+1.62))
        .lerp(shadow,.23*smooth(b,.05,.95)),.46,0];
      face([[side*.095,y+.91,-1.39,.08,.075],[side*.18,y+1.02,-1.36,.064,.061],
        [side*.29,y+1.18,-1.23,.052,.053],[side*.37,y+1.34,-1.08,.042,.041],
        [side*.42,y+1.51,-.97,.030,.033],[side*.405,y+1.66,-.92,.004,.005]],16,ivory);
      for(let i=0;i<3;i++){
        const f=i/2;
        face([[side*(.20+.19*f),y+1.06+.34*f,-1.34+.31*f,.053-.019*f,.052-.019*f],
          [side*(.22+.21*f),y+1.18+.34*f,-1.38+.27*f,.034,.033],
          [side*(.18+.23*f),y+1.29+.32*f,-1.49+.24*f,.004,.005]],12,ivory);
      }
      face([[side*.116,y+.80,-1.25,.059,.046],[side*.292,y+.895,-1.19,.112,.035],
        [side*.494,y+.937,-1.09,.058,.020],[side*.56,y+.91,-1.014,.002,.008]],14,simple(accent,.72));
    }
  }else if(isGlacier){
    face([[0,y-.04,-.87,.213,.105],[0,y+.011,-1.08,.26,.135],[0,y+.007,-1.29,.234,.10],
      [0,y-.045,-1.48,.209,.047],[0,y-.064,-1.625,.021,.011]],28,skin);
    for(const side of [-1,1]){
      face([[side*.132,y+.004,-1.18,.035,.031],[side*.264,y-.051,-1.34,.025,.021],
        [side*.36,y-.074,-1.57,.011,.012],[side*.452,y-.045,-1.746,.002,.004]],10,simple(accent,.43,.08));
      for(let i=0;i<4;i++){
        const z=-1.19+i*.11;
        face([[side*.197,y+.016,z,.061,.031],[side*.322,y+.003,z+.10,.078,.028],
          [side*.475,y-.017,z+.176,.046,.013],[side*.565,y-.042,z+.19,.003,.006]],12,simple(light,.44,.045));
      }
    }
  }else{
    face([[0,y+.24,-.82,.239,.193],[0,y+.227,-1.06,.35,.21],[0,y+.127,-1.30,.31,.172],
      [0,y+.065,-1.49,.243,.102],[0,y+.052,-1.55,.071,.052]],32,skin);
    face([[0,y+.041,-1.07,.245,.104],[0,y-.02,-1.29,.271,.087],[0,y-.01,-1.47,.22,.06],
      [0,y-.005,-1.55,.137,.035]],26,simple(belly));
    for(const side of [-1,1]){
      face([[side*.091,y+.058,-1.52,.051,.028],[side*.112,y+.072,-1.551,.056,.034],
        [side*.116,y+.077,-1.573,.033,.022],[side*.106,y+.077,-1.580,.012,.009]],14,simple(dark,.43));
      face([[side*.24,y+.21,-1.25,.063,.067],[side*.36,y+.22,-1.17,.055,.054],
        [side*.391,y+.298,-1.05,.036,.046],[side*.40,y+.414,-.99,.004,.010]],13,simple(accent,.54));
      face([[side*.204,y+.007,-1.34,.058,.057],[side*.26,y-.046,-1.44,.049,.052],
        [side*.255,y-.075,-1.58,.020,.027],[side*.244,y-.033,-1.652,.002,.002]],13,simple(light,.62));
    }
  }

  for(const side of [-1,1]){
    const [ex,ey,ez]=isCrown?[.129,y+.806,-1.568]:isGlacier?[.159,y+.032,-1.376]:[.275,y+.187,-1.283];
    face([[side*(ex-.027),ey,ez,.024,.02],[side*(ex+.006),ey,ez+.007,.060,.052],
      [side*(ex+.032),ey-.001,ez+.006,.045,.042],[side*(ex+.047),ey-.002,ez,.006,.013]],16,simple(shadow,.37));
    face([[side*(ex+.029),ey-.004,ez-.003,.033,.034],[side*(ex+.045),ey-.003,ez-.016,.026,.027],
      [side*(ex+.052),ey-.003,ez-.016,.011,.015]],14,simple(accent,.24));
    face([[side*(ex+.052),ey-.004,ez-.017,.014,.018],[side*(ex+.056),ey-.004,ez-.018,.010,.015]],12,simple(dark,.13));
  }
  for(let i=0;i<(isGlacier?10:isCrown?0:7);i++){
    const z=-.75+i*(isGlacier?.175:.23), w=(isGlacier?.24:.35)*(1-.36*smooth(z,.40,.95));
    const h=isGlacier?.28-.12*Math.abs(z):.485-.128*smooth(z,-.63,.40);
    attach([[0,y+h-.093,z-.083,.044,.015],[0,y+h,z-.035,w,.082],[0,y+h+.020,z+.042,w*.92,.072],
      [0,y+h-.018,z+.11,w*.68,.045],[0,y+h-.054,z+.16,.015,.012]],0,24,
      (p,top,a)=>[paletteColor.copy(main).lerp(light,.47*smooth(top,-.15,.9))
        .lerp(shadow,.34*(.5+.5*Math.sin(a*9+p.z*13))),isGlacier?.33:.53,isGlacier?.06:0]);
  }
  if(isGlacier)for(const side of [-1,1])for(let i=0;i<6;i++){
    const z=-.60+i*.214, h=y+.091;
    attach([[side*.32,h,z,.059,.057],[side*.43,h+.039,z+.040,.096,.057],
      [side*.52,h+.062,z+.109,.070,.039],[side*.58,h+.102,z+.18,.014,.017]],0,13,
      (p,t)=>[paletteColor.copy(main).lerp(light,smooth(Math.abs(p.x),.28,.57)*.80),.36,.10]);
  }
  // The overlapping lateral scutes lie flush at the root; their trailing lips lift
  // off the hide just enough to catch a separate highlight as the animal turns.
  if(isGlacier)for(const side of [-1,1])for(let band=0;band<3;band++){
    const angle=.83-band*.49;
    for(let scale=0;scale<11;scale++){
      const z=-.80+.15*scale+.067*(band%2);
      const [h,w,d]=trunkSection(s.body,z);
      const x=side*Math.cos(angle)*w, level=y+h+Math.sin(angle)*d;
      const shade=main.clone().lerp(accent,.18+.11*random());
      attach([[x*.98,level,z-.074,.015,.009],[x,level+.013,z-.019,.028,.060],
        [x+side*.018,level+.012,z+.044,.034,.065],
        [x+side*.024,level+.008,z+.099,.021,.041],[x+side*.022,level,z+.132,.003,.003]],0,12,
        (_p,t,_a,row)=>[paletteColor.copy(shade).lerp(light,.08+.28*(row===3)+.10*t),.38,0]);
    }
  }
  const tailTip=isCrown?2.63:isGlacier?2.58:2.18;
  const tailSize=isCrown?.088:isGlacier?.11:.145;
  const rows=[
    [0,y+s.tail[1],s.tail[2],tailSize*1.14,tailSize*1.03,noBlend(2)],
    [0,y+.020,s.tail[2]+.29,tailSize,tailSize*.84,noBlend(2)],
    [.047,y+s.tailFold[1],s.tailFold[2],tailSize*.81,tailSize*.73,blend(2,3,.56)],
    [.107,y+.095,s.tailFold[2]+.28,tailSize*.60,tailSize*.52,noBlend(3)],
    [.125,y+.088,tailTip-.23,tailSize*.66,tailSize*.39,noBlend(3)],
    [.083,y+.141,tailTip,tailSize*.09,tailSize*.10,noBlend(3)],
  ];
  g.tube(rows,20,skin);
  if(!isCrown)for(const side of [-1,1]){
    attach([[side*.029,y+.058,tailTip-.47,.049,.031],[side*.091,y+.064,tailTip-.31,.072,.036],
      [side*(isGlacier?.218:.103),y+.115,tailTip-.17,.045,.026],[side*.092,y+.142,tailTip,.004,.010]],3,14,simple(accent,.49));
  }

  for(const side of [-1,1])for(const [i,row] of s.legs.entries()){
    const hip=vector(side*row.x,s.height+row.y,row.z);
    const foot=vector(side*row.toe,isCrown?.076:isGlacier?.066:.115,row.heel);
    const pole=isGlacier?vector(side,.15,i===1?.30:-.18):vector(side*.19,0,i===0?-1:1);
    const knee=solveLeg(hip,foot,pole,...row.leg,new T.Vector3());
    const index=bindPositions.length, width=row.width, f=row.foot;
    bindPositions.push(hip,knee,foot);
    const b0=noBlend(index),b1=noBlend(index+1),b2=noBlend(index+2);
    const intoHip=hip.clone().add(vector(-side*width*.64,width*1.26,i===0?.06:-.07));
    const haunch=i===s.legs.length-1?1.32:1.12;
    const lowerAt=t=>{
      const p=knee.clone().lerp(foot,t);
      // The rear calcaneus projects behind the tendon; the cannon narrows
      // underneath it before flaring again at the fetlock.
      if(isCrown && i===1)p.z+=.19*Math.sin(t*Math.PI)**3;
      if(!isGlacier)p.x+=side*.022*Math.sin(t*Math.PI);
      return p;
    };
    g.tube([
      bind(intoHip,width*.55,width*.69,blend(0,index,.18)),
      bind(intoHip.clone().lerp(hip,.60),width*.97,width*haunch,blend(0,index,.55)),
      bind(hip,width*1.05,width*haunch,b0),
      bind(hip.clone().lerp(knee,.38),width*.94,width*.99*haunch,b0),
      bind(hip.clone().lerp(knee,.80),width*.57,width*.55,blend(index,index+1,.17)),
      bind(knee,width*.55,width*.58,blend(index,index+1,.56)),
      bind(lowerAt(.19),width*.64,width*.66,b1),
      bind(lowerAt(.41),width*.48,width*.49,b1),
      bind(lowerAt(.73),width*.29,width*.35,b1),
      bind(foot,width*.32,width*.38,blend(index+1,index+2,.54)),
    ],20,skin);
    if(isCrown){
      // Paired hoof capsules carry weight on two broad outer walls, divided by a cleft.
      for(const toe of [-1,1]){
        const x=foot.x+toe*f*.43;
        attach([[x,foot.y*.66,foot.z+.064,f*.27,.028],[x,foot.y*.65,foot.z+.030,f*.48,.044],
          [x+toe*.004,foot.y*.63,foot.z-.049,f*.50,.041],[x+toe*.010,foot.y*.45,foot.z-.116,f*.38,.028],
          [x+toe*.012,foot.y*.31,foot.z-.145,f*.14,.016]],index+2,14,simple(dark,.52));
      }
    }else{
      attach([[foot.x,foot.y*.62,foot.z+.094,f*.63,.040],[foot.x,foot.y*.65,foot.z-.009,f,.062],
        [foot.x,foot.y*.51,foot.z-.132,f*.81,.037],[foot.x,foot.y*.43,foot.z-.174,f*.60,.017]],index+2,16,simple(dark,.79));
      for(let c=-2;c<=2;c++){
        const cx=foot.x+c*f*.35, spread=c*(isGlacier?.036:.013);
        attach([[cx,foot.y*.59,foot.z-.079,f*.35,.039],[cx+spread*.48,foot.y*.45,foot.z-.143,f*.295,.032],
          [cx+spread,foot.y*.33,foot.z-.193+Math.abs(c)*.008,f*.19,.018],
          [cx+spread,foot.y*.19,foot.z-.224+Math.abs(c)*.011,.004,.006]],
          index+2,10,simple(accent,.58));
      }
    }
    legs.push({hip,knee,foot,pole,index,upper:row.leg[0],lower:row.leg[1],side,
      offset:isGlacier?((i+(side>0?1:0))%2)*.5:((side>0?.5:0)+(i===1?.72:0))%1,
      upperDirection:knee.clone().sub(hip).normalize(),lowerDirection:foot.clone().sub(knee).normalize()});
  }

  const {geometry,distant}=g.finish(), material=animalMaterial(id,s.height);
  const shadowShape=new T.PlaneGeometry(isGlacier?3.03:isCrown?2.10:2.44,isCrown?3.77:3.50).rotateX(-Math.PI/2);
  const shadowMaterial=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.0,polygonOffsetUnits:-1.0,
    vertexShader:`varying vec2 groundUV;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        groundUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`varying vec2 groundUV;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=groundUV*2.-1.;
        float occlusion=(1.-smoothstep(.12,1.,dot(p,p)))*.34;
        gl_FragColor=vec4(.025,.031,.032,occlusion);
        #include <colorspace_fragment>
      }`,
  });
  return {
    profile:s,
    create(){
      const root=new T.Group(), animal=new T.SkinnedMesh(geometry,material);
      const bones=bindPositions.map((pos,i)=>{const node=new T.Bone();node.name=`joint-${i}`;node.position.copy(pos);return node;});
      animal.add(...bones);root.add(animal);
      const contact=new T.Mesh(shadowShape,shadowMaterial);
      contact.position.y=.047;root.add(contact);
      animal.bind(new T.Skeleton(bones));
      animal.receiveShadow=true;
      // Skinned bounds are evaluated in the neutral pose; pad for full neck and tail travel.
      animal.boundingSphere=geometry.boundingSphere.clone();
      animal.boundingSphere.radius+=.53;
      return {root,animal,bones,legs,profile:s,positions:bindPositions,detail(near){animal.geometry=near?geometry:distant;},release(){animal.skeleton.dispose();}};
    },
    dispose(){geometry.dispose();distant.dispose();material.dispose();shadowShape.dispose();shadowMaterial.dispose();},
  };
}

const gaitHip=new T.Vector3(), gaitFoot=new T.Vector3(), gaitKnee=new T.Vector3(), aim=new T.Vector3();
const locomotion=new T.Euler(), swing=new T.Quaternion();
export function poseFauna(rig,phase,speed,time,alert,turn,ground,reduced,forage=0){
  const {profile,bones,positions,legs}=rig, sway=reduced?.22:1;
  const moving=smooth(speed,.08,.70), effort=smooth(speed,.2,profile.flee);
  const cycle=phase*Math.PI*2;
  const body=bones[0], rise=profile.height*.016;
  body.position.set(Math.sin(cycle)*.030*moving*sway,rise*(.30*Math.sin(time*2.35)+Math.sin(cycle*2)*moving)*sway,0);
  body.quaternion.setFromEuler(locomotion.set(Math.sin(cycle*2)*.035*effort*sway,0,Math.sin(cycle)*.032*moving*sway));
  for(const [i,offset] of [[1,0],[2,.8],[3,1.65]]){
    const joint=bones[i];
    joint.position.copy(positions[i]).applyQuaternion(body.quaternion).add(body.position);
    const feedingPitch=profile===species.veil?-.96:profile===species.ember?-.47:-.18;
    const listening=alert?.12:0;
    const angles=i===1?
      [listening+Math.sin(time*1.26+cycle*.36)*.055+.05*(1-moving)+forage*(feedingPitch+.073*Math.sin(time*3.1)),alert?turn*.72:Math.sin(cycle*.81)*.053,0]:
      [Math.sin(time*1.9+offset)*(.054+.070*moving),Math.sin(time*2.67+offset)*(.155+.156*moving),.03*turn];
    joint.quaternion.copy(body.quaternion).multiply(swing.setFromEuler(locomotion.set(...angles.map(n=>n*sway))));
  }
  bones[3].position.copy(positions[3]).sub(positions[2]).applyQuaternion(bones[2].quaternion).add(bones[2].position);
  for(const leg of legs){
    const normalized=phase+leg.offset-Math.floor(phase+leg.offset), duty=profile.duty-effort*.14;
    const planted=normalized<duty, fraction=planted?0:(normalized-duty)/(1-duty);
    const shift=planted?normalized/duty-.5:.5-smooth(fraction,0,1);
    const stride=profile.stride*duty*moving;
    gaitFoot.copy(leg.foot);
    gaitFoot.z+=stride*shift;
    gaitFoot.y=ground(gaitFoot.x,gaitFoot.z)+leg.foot.y+
      (planted?0:Math.sin(fraction*Math.PI)*profile.lift*moving*(.73+.43*effort));
    gaitHip.copy(leg.hip).applyQuaternion(body.quaternion).add(body.position);
    solveLeg(gaitHip,gaitFoot,leg.pole,leg.upper,leg.lower,gaitKnee);
    const upper=bones[leg.index], lower=bones[leg.index+1], toe=bones[leg.index+2];
    upper.position.copy(gaitHip);upper.quaternion.setFromUnitVectors(leg.upperDirection,aim.copy(gaitKnee).sub(gaitHip).normalize());
    lower.position.copy(gaitKnee);lower.quaternion.setFromUnitVectors(leg.lowerDirection,aim.copy(gaitFoot).sub(gaitKnee).normalize());
    toe.position.copy(gaitFoot);toe.quaternion.setFromEuler(locomotion.set(planted?0:Math.sin(fraction*2*Math.PI)*.24*moving,0,0));
  }
}
