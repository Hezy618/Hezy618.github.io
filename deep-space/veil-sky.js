import * as T from './vendor/three.module.min.js';
import { canvasTexture, seeded } from './mesh.js';

function cloudMap() {
  const size=384, random=seeded(2194);
  const octaves=[5,10,20,40,80].map(n=>({n, values:Float32Array.from({length:n*n},random)}));
  const texture=canvasTexture(size,size,ctx=>{
    const pixels=ctx.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let value=0, fine=0;
      for(const [i,{n,values}] of octaves.entries()){
        const u=x*n/size,v=y*n/size, a=Math.floor(u),b=Math.floor(v);
        let f=u-a,g=v-b;
        f*=f*(3-2*f);g*=g*(3-2*g);
        const c=(a+1)%n,d=(b+1)%n;
        const noise=T.MathUtils.lerp(T.MathUtils.lerp(values[b*n+a],values[b*n+c],f),
          T.MathUtils.lerp(values[d*n+a],values[d*n+c],f),g);
        value+=noise*.49**i*.53;
        if(i>1)fine+=noise*.59**(i-2)*.55;
      }
      pixels.data.set([value*255,fine*255,0,255],(x+y*size)*4);
    }
    ctx.putImageData(pixels,0,0);
  });
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.colorSpace=T.NoColorSpace;
  return texture;
}

export function createVeilSky(scene,world,sun) {
  const uniforms={
    origin:{value:world.position},worldRadius:{value:world.radius},sun:{value:sun},
    cover:{value:cloudMap()},clock:{value:0},strength:{value:0},
  };
  world.cloudLight.map.value=uniforms.cover.value;
  const material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      uniform vec3 origin,sun;
      uniform float worldRadius,clock,strength;
      uniform sampler2D cover;
      varying vec3 ray;
      #include <logdepthbuf_pars_fragment>

      void main(){
        #include <logdepthbuf_fragment>
        vec3 direction=normalize(ray);
        vec3 observer=cameraPosition-origin;
        vec3 up=normalize(observer);
        float altitude=length(observer)-worldRadius;
        float ascent=dot(up,direction);
        float horizon=pow(1.-max(0.,ascent),3.25);
        float daylight=smoothstep(-.18,.42,dot(up,sun));
        float towardSun=max(0.,dot(direction,sun));
        vec3 zenith=mix(vec3(.028,.095,.26),vec3(.055,.32,.71),daylight);
        vec3 haze=mix(vec3(.24,.16,.26),vec3(.43,.74,.94),daylight);
        vec3 color=mix(zenith,haze,horizon*.86);
        color+=vec3(.42,.28,.12)*pow(towardSun,11.)*(.34+.66*horizon);
        color+=vec3(1.8,1.37,.87)*smoothstep(.99945,.99979,towardSun);

        float band=worldRadius+158.;
        float projected=dot(direction,observer);
        float discriminant=projected*projected+band*band-dot(observer,observer);
        if(discriminant>0. && ascent>-.04 && altitude<154.){
          float hit=sqrt(discriminant)-projected;
          vec3 at=observer+hit*direction;
          vec3 axis=abs(up.y)<.82?vec3(0.,1.,0.):vec3(0.,0.,1.);
          vec3 east=normalize(cross(axis,up));
          vec3 north=cross(up,east);
          vec2 uv=vec2(dot(at,east),dot(at,north))*.00196+vec2(.283,.437);
          uv+=vec2(clock*.00013,clock*.000053);
          vec2 densityTexel=texture2D(cover,uv).rg;
          float edge=densityTexel.x+(densityTexel.y-.5)*.113;
          vec2 lightUV=vec2(dot(sun,east),dot(sun,north))*.030;
          float nearby=texture2D(cover,uv+lightUV).r;
          float volume=smoothstep(.419,.567,edge);
          float sheen=clamp((edge-nearby)*5.1+.59,0.,1.);
          vec3 shade=mix(vec3(.30,.43,.60),vec3(1.28,1.33,1.41),sheen);
          color=mix(color,shade,volume*smoothstep(-.035,.14,ascent)*(1.-smoothstep(112.,154.,altitude)));
        }
        gl_FragColor=vec4(color,strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome=new T.Mesh(new T.SphereGeometry(86600,32,20),material);
  dome.name='Veil atmosphere';dome.frustumCulled=false;dome.renderOrder=-10;dome.visible=false;
  scene.add(dome);
  const layerStrength={value:0};
  const orbitMaterial=new T.ShaderMaterial({
    uniforms:{cover:uniforms.cover,sun:uniforms.sun,clock:uniforms.clock,strength:layerStrength},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 aboveSurface;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        aboveSurface=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec3 aboveSurface;
      uniform sampler2D cover;
      uniform vec3 sun;
      uniform float clock,strength;
      #include <logdepthbuf_pars_fragment>
      float coverAt(vec3 p,vec3 weights){
        return dot(vec3(texture2D(cover,p.zy+vec2(.71,.31)).r,
          texture2D(cover,p.xz+vec2(.283,.437)).r,
          texture2D(cover,p.xy+vec2(.31,.79)).r),weights);
      }
      void main(){
        #include <logdepthbuf_fragment>
        vec3 up=normalize(aboveSurface);
        vec3 weights=pow(abs(up),vec3(4.));
        weights/=dot(weights,vec3(1.));
        // Wind shear bends the broad fronts around latitude bands. Advection and
        // fine filaments use the sphere direction to stay continuous across seams.
        float wind=up.y*1.9+.44*sin(up.y*5.2)+clock*.00009;
        vec3 p=up;
        p.xz=mat2(cos(wind),-sin(wind),sin(wind),cos(wind))*up.xz;
        vec3 w=pow(abs(p),vec3(2.));
        w/=dot(w,vec3(1.));
        float airMass=coverAt(p*.46,w);
        p.y+=(airMass-.5)*.57;
        p.xz+=vec2(sin(p.y*8.+p.z*2.),cos(p.y*6.+p.x))*.08;
        float front=coverAt(p*vec3(.87,1.9,.87),w);
        float plume=coverAt(p*vec3(1.9,4.3,1.9)+front*.36,w);
        float fibre=coverAt(p*4.8+vec3(front*.54,plume*.18,0.),weights);
        float cloud=airMass*.23+front*.45+plume*.23+fibre*.09;
        float day=smoothstep(-.10,.51,dot(up,sun));
        float density=smoothstep(.430,.564,cloud);
        vec3 color=mix(vec3(.075,.146,.245),mix(vec3(.40,.52,.64),vec3(.98,.99,1.),density),day);
        gl_FragColor=vec4(color,density*strength*(.32+.55*day));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const distantClouds=new T.Mesh(new T.SphereGeometry(world.radius+158,60,36),orbitMaterial);
  distantClouds.name='Veil orbital cloud layer';
  distantClouds.position.copy(world.position);distantClouds.visible=false;
  scene.add(distantClouds);
  return (camera,time,enabled)=>{
    const altitude=camera.position.distanceTo(world.position)-world.radius;
    const opacity=enabled?1-T.MathUtils.smoothstep(altitude,70,960):0;
    layerStrength.value=enabled?T.MathUtils.smoothstep(altitude,173,335):0;
    distantClouds.visible=layerStrength.value>.003;
    world.cloudLight.time.value=time;
    world.cloudLight.strength.value=opacity;
    dome.visible=opacity>.004;
    if(dome.visible){dome.position.copy(camera.position);uniforms.strength.value=opacity;}
    if(dome.visible||distantClouds.visible)uniforms.clock.value=time;
    return opacity;
  };
}
