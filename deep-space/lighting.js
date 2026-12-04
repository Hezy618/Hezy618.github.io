import * as T from './vendor/three.module.min.js';

const profiles={
  space:{zenith:[.035,.052,.087],horizon:[.105,.136,.19],ground:[.035,.038,.046],sun:12},
  surface:{zenith:[.31,.56,1.08],horizon:[.69,.77,.84],ground:[.13,.145,.109],sun:7.7},
  frost:{zenith:[.37,.54,.76],horizon:[.83,.88,.92],ground:[.38,.43,.48],sun:5.8},
  noctis:{zenith:[.10,.18,.32],horizon:[.34,.29,.55],ground:[.099,.071,.095],sun:0},
  port:{zenith:[.12,.15,.16],horizon:[.071,.103,.116],ground:[.042,.049,.051],sun:0},
};

function radiance(profile,sun) {
  const width=256,height=128, data=new Uint16Array(width*height*4);
  const portal=profile===profiles.port,street=profile===profiles.noctis;
  for(let y=0;y<height;y++){
    const elevation=(y/(height-1)-.5)*Math.PI, h=Math.sin(elevation), r=Math.cos(elevation);
    for(let x=0;x<width;x++){
      const azimuth=(x/(width-1)-.5)*2*Math.PI, dx=r*Math.cos(azimuth), dz=r*Math.sin(azimuth);
      const sunAngle=dx*sun.x+h*sun.y+dz*sun.z;
      const sunGlow=profile.sun*(Math.max(0,sunAngle)**370+.027*Math.max(0,sunAngle)**16);
      const horizon=1-Math.sqrt(Math.abs(h)), dome=h<0?profile.ground:profile.zenith;
      // Ceiling panels and side bays contribute broad highlights to brushed station surfaces.
      const canopy=portal?Math.max(0,1-Math.abs(dx-.36)*11)*Math.max(0,h)**2.5*2.4:0;
      const bay=portal?Math.max(0,1-Math.abs(h-.19)*10)*Math.max(0,-dz)**10*.65:0;
      const cyan=street?Math.max(0,1-Math.abs(dz-.31)*8)*Math.max(0,dx)*
        Math.max(0,1-Math.abs(h-.15)*4.9)*1.57:0;
      const amber=street?Math.max(0,1-Math.abs(dz+.24)*7)*Math.max(0,-dx)*
        Math.max(0,1-Math.abs(h-.08)*4.4)*1.34:0;
      const interval=(y*width+x)*4;
      for(let c=0;c<3;c++){
        const sky=T.MathUtils.lerp(dome[c],profile.horizon[c],horizon);
        const value=sky+sunGlow*[1,.80,.60][c]+canopy*[1,.71,.42][c]+bay*[.43,.88,1][c]+cyan*[.22,.69,1][c]+amber*[1,.48,.24][c];
        data[interval+c]=T.DataUtils.toHalfFloat(value);
      }
      data[interval+3]=T.DataUtils.toHalfFloat(1);
    }
  }
  const map=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
  map.mapping=T.EquirectangularReflectionMapping;map.colorSpace=T.LinearSRGBColorSpace;
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

export function createReflections(renderer,sun) {
  const cache=new Map();
  return {
    forScene(kind){
      if(!cache.has(kind)){
        const source=radiance(profiles[kind],sun);
        const generator=new T.PMREMGenerator(renderer);
        try{cache.set(kind,generator.fromEquirectangular(source));}
        finally{generator.dispose();source.dispose();}
      }
      return cache.get(kind).texture;
    },
    clear(){
      for(const target of cache.values())target.dispose();
      cache.clear();
    },
  };
}
