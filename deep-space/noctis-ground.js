import * as T from './vendor/three.module.min.js';
import {capital,closestCity,noctisCities} from './noctis-atlas.js?v=4';
import {loadPackedTile} from './packed-tile.js';

const roadSlots=Math.max(...noctisCities.map(city=>[...city.roads,city.access]
  .reduce((total,road)=>total+road.length-1,0)));
const areaSlots=Math.max(...noctisCities.map(city=>city.areas.length));

export function noctisGround(grit){
  const basis={value:new T.Matrix3()},limits={value:new T.Vector4()},pad={value:new T.Vector3()};
  const paths={value:Array.from({length:roadSlots},()=>new T.Vector4())},widths={value:new Float32Array(roadSlots)};
  const districts={value:Array.from({length:areaSlots},()=>new T.Vector4())},areaCount={value:0};
  const count={value:0},aggregate={value:new T.Color()},capitalDistrict={value:0};
  const pavement={value:grit},response={value:grit};
  const reflection={map:{value:grit},projection:{value:new T.Matrix4()},strength:{value:0},fallback:grit};
  let city,requested=false;
  function update(local){
    const next=closestCity(local);
    if(next===city)return;
    city=next;
    const {east,up,south,extent,roads,access}=city;
    basis.value.set(east.x,east.y,east.z, up.x,up.y,up.z, south.x,south.y,south.z);
    limits.value.set(...extent);pad.value.set(...city.pad);
    areaCount.value=city.areas.length;
    city.areas.forEach((area,i)=>districts.value[i].set(...area));
    capitalDistrict.value=Number(city===capital);
    aggregate.value.set(city===capital?0x5e5962:city.id==='irontide'?0x66534e:0x55605d);
    count.value=0;
    for(const [index,route] of [...roads,access].entries()){
      for(let i=1;i<route.length;i++){
        const slot=count.value++;
        paths.value[slot].set(...route[i-1],...route[i]);
        widths.value[slot]=index===0?city===capital?4.65:4.24:index===roads.length?3.0:2.38;
      }
    }
  }
  update(capital.up);
  return {
    reflection,update,
    load(){
      if(requested)return;
      requested=true;
      loadPackedTile('noctis-asphalt.webp',{color:true,neutral:[138,138,138,128],sampler:pavement});
      loadPackedTile('noctis-asphalt-orm.webp',{neutral:[255,179,0,255],sampler:response});
    },
    uniforms:{cityBasis:basis,cityLimits:limits,cityPad:pad,cityPaths:paths,cityWidths:widths,
      cityPathCount:count,cityDistricts:districts,cityAreaCount:areaCount,
      cityAggregate:aggregate,cityCapital:capitalDistrict,
      cityPavement:pavement,cityResponse:response,cityMirror:reflection.map,
      cityProjection:reflection.projection,cityMirrorStrength:reflection.strength},
  };
}

export const citySurfaceShader=`
#ifdef NOCTIS_GROUND
  uniform mat3 cityBasis;
  uniform vec4 cityLimits;
  uniform vec3 cityPad,cityAggregate;
  uniform vec4 cityPaths[${roadSlots}];
  uniform vec4 cityDistricts[${areaSlots}];
  uniform float cityWidths[${roadSlots}];
  uniform int cityPathCount,cityAreaCount;
  uniform float cityCapital,cityMirrorStrength;
  uniform sampler2D cityPavement,cityResponse,cityMirror;
  uniform mat4 cityProjection;

  struct CivilSurface {
    vec3 color;
    float roughness;
    float emboss;
    float wet;
    float coverage;
  };

  CivilSurface civSurface(vec3 position, vec3 stone, float distanceToEye, float minerals){
    CivilSurface layer=CivilSurface(stone,.9,0.,0.,0.);
    vec3 site=cityBasis*position;
    if(distanceToEye>1550.||site.y/length(position)<.986)return layer;
    vec2 p=site.xz;
    vec2 outside=max(vec2(cityLimits.x,cityLimits.z)-p,p-vec2(cityLimits.y,cityLimits.w));
    if(outside.x>79.||outside.y>174.)return layer;
    float drift=texture2D(grit,p*.047).r;
    float ripple=sin(p.x*.131+p.y*.084)*sin(p.y*.113-p.x*.062);
    float weather=drift*.72+(ripple*.5+.5)*.28;
    float bed=-cityPad.z+length(p-cityPad.xy);
    float main=1000.,lane=1000.,roadEdge=1000.,run=0.,selectedWidth=1.;
    for(int i=0;i<${roadSlots};i++){
      if(i>=cityPathCount)break;
      vec4 route=cityPaths[i];
      vec2 segment=route.zw-route.xy;
      float t=clamp(dot(p-route.xy,segment)/dot(segment,segment),0.,1.);
      float distanceToRoad=length(p-route.xy-t*segment);
      if(cityWidths[i]>4.)main=min(main,distanceToRoad);
      float edge=distanceToRoad-cityWidths[i];
      if(edge<roadEdge){
        roadEdge=edge;run=t*length(segment);lane=distanceToRoad;selectedWidth=cityWidths[i];
      }
    }
    float borough=1000.;
    for(int i=0;i<${areaSlots};i++){
      if(i>=cityAreaCount)break;
      vec4 area=cityDistricts[i];
      float edge=(length((p-area.xy)/area.zw)-1.)*min(area.z,area.w);
      borough=min(borough,edge);
    }
    float margin=borough+(weather-.5)*29.+ripple*6.;
    float apron=(1.-smoothstep(-13.,34.,margin))*(.27+.43*weather);
    // Exposed basalt persists in the blocks between paved roads and yards.
    float gravel=(1.-smoothstep(1.,14.,roadEdge+(weather-.5)*9.))*.81;
    float padShoulder=(1.-smoothstep(.4,8.,bed+(weather-.5)*3.5))*.86;
    float compacted=max(apron,max(gravel,padShoulder));
    if(compacted<.005)return layer;

    vec4 road=texture2D(cityPavement,p*.41);
    vec3 orm=texture2D(cityResponse,p*.41).rgb;
    float chip=texture2D(grit,p*.92).r;
    float paving=(1.-smoothstep(-.65,1.4,roadEdge+(weather-.52)*1.9));
    float berth=1.-smoothstep(-.25,1.35,bed+(weather-.5)*1.05);
    paving=max(paving,berth);
    float pooling=smoothstep(.51,.70,drift*.55+chip*.31+weather*.14)
      *paving*mix(.34,.88,cityCapital);
    float gutter=exp(-pow((roadEdge-.34)*1.45,2.));
    vec3 spoil=mix(stone,cityAggregate*(.69+.58*weather)*minerals,.61);
    vec3 base=mix(stone,spoil,compacted);
    vec3 wearing=mix(vec3(.040,.045,.052),road.rgb*.44,.61)
      *mix(.68,1.,orm.r)*(1.-pooling*.33);
    float shoulderLine=(1.-smoothstep(.052,.145,abs(roadEdge+.42)))
      *smoothstep(.17,.29,fract(run*.22))*(.56+.42*chip);
    float dash=(1.-smoothstep(.06,.15,lane))*step(.60,fract(run*.212))
      *smoothstep(2.43,2.86,selectedWidth);
    float insidePad=1.-smoothstep(-.2,1.3,bed);
    float westJoint=exp(-pow((abs(p.x)-5.32)*24.,2.));
    float panel=smoothstep(5.,5.4,abs(p.x))*(1.-smoothstep(7.2,7.8,abs(p.x)));
    panel*=cityCapital*(1.-smoothstep(6.9,7.6,main));
    float joint=(1.-smoothstep(.016,.057,abs(fract(p.y*.43)-.5)))*panel;
    base=mix(base,cityAggregate*mix(.70,1.09,chip)*(1.-joint*.27-westJoint*.18),panel*.75);
    layer.color=mix(base,wearing,paving)*(1.-gutter*.13);
    layer.color=mix(layer.color,vec3(.26,.237,.174),
      max(dash*.55,shoulderLine*.51)*(1.-insidePad));
    layer.roughness=mix(.88,mix(clamp(orm.g*.84+.11,.54,.96),.23,pooling),paving);
    layer.coverage=max(paving,compacted);
    layer.emboss=(road.a-.5)*.039*paving*(1.-pooling*.90);
    layer.wet=pooling*cityCapital*(1.-smoothstep(-3.,0.,p.y));
    return layer;
  }
#endif
`;
