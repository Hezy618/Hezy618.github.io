import * as T from './vendor/three.module.min.js';

export function loadPackedTile(file,{color=false,neutral=[128,128,128,255],sampler={}}={}){
  const colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  const placeholder=new T.DataTexture(new Uint8Array(neutral),1,1);
  placeholder.colorSpace=colorSpace;
  placeholder.needsUpdate=true;
  sampler.value=placeholder;
  let disposed=false;
  const texture=new T.TextureLoader().load(new URL(`textures/${file}`, import.meta.url).href,loaded=>{
    if(!disposed)sampler.value=loaded;
  });
  texture.colorSpace=colorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=6;
  return {sampler,dispose(){
    disposed=true;
    texture.dispose();
    placeholder.dispose();
  }};
}
