import * as T from './vendor/three.module.min.js';

const globeUp=new T.Vector3(0,1,0);
const axis=new T.Vector3();
const deg=T.MathUtils.degToRad;

function site(definition){
  const lat=deg(definition.latitude),lon=deg(definition.longitude);
  const up=definition.latitude===90?globeUp.clone():
    new T.Vector3(Math.cos(lat)*Math.sin(lon),Math.sin(lat),Math.cos(lat)*Math.cos(lon));
  const reference=Math.abs(up.z)<.96?new T.Vector3(0,0,-1):new T.Vector3(0,1,0);
  const east=reference.cross(up).normalize();
  const south=east.clone().cross(up);
  return Object.freeze({...definition,up,east,south});
}

export const noctisCities=[
  site({
    id:'xianggang',name:'弦港城',territory:'弦港自治领',latitude:90,longitude:0,color:'#73e2ed',
    elevation:0,extent:[-145,143,-216,33],pad:[0,16,10],berth:'P01',shoulder:120,
    areas:[[1,-81,37,138],[0,13,24,24],[-29,-26,42,32],[-78,-63,58,52],
      [-112,-100,35,35],[-29,-142,42,41],[42,-91,34,58],[79,-137,42,51],[115,-172,35,38]],
    parcels:[
      [-29,-28,13,17,47,-.32],[-37,-52,15,17,66,.12],[-31,-101,17,13,43,-.28],
      [-33,-129,18,12,70,.20],[-33,-153,14,17,55,.39],[29,-31,17,13,37,.23],
      [35,-52,18,17,58,-.31],[30,-88,14,16,62,-.25],[32,-140,15,19,51,.29],
      [-53,-15,13,10,24,-.56],[-63,-39,11,13,62,-.51],[-86,-48,13,14,83,-.38],
      [-110,-64,11,12,49,-.56],[-62,-92,13,10,45,.48],[-84,-99,13,10,71,.62],
      [-103,-116,12,13,57,.16],[-129,-116,10,12,31,-.32],[-60,-139,13,10,34,.03],
      [56,-47,10,11,25,.21],[73,-81,11,13,45,.24],[62,-99,12,10,57,-.41],
      [83,-110,14,13,44,-.38],[52,-145,14,12,77,-.43],[72,-163,13,11,94,-.28],
      [95,-183,13,11,107,.18],[115,-187,14,12,82,.54],[126,-147,11,13,60,.31],
      [104,-139,11,12,36,.38],[135,-174,9,10,34,-.18],
    ],
    access:[[0,8],[11,8],[19,19],[20,38],[16,60],[12,81],[9,114],[17,145],[19,181]],
    approachGrade:[[38,0],[60,1.3],[81,4.5],[114,11.9],[145,19.9],[181,29.2]],
    description:'北极风暴航港。翅脉塔把导雷桁架、通风管和悬挂舱接成一体。',
    tower:{id:'tide-spire',name:'翅脉塔',x:0,z:-183,height:149,approach:[0,-165],color:'#82e4d0'},
    landmarks:[['market','潮汐市集',0,-30],['exchange','导雷广场',6,-81],['echo','回声居住区',0,-134],
      ['tide-spire','翅脉塔',0,-165],['western-terrace','西湾街口',-122,-95],['eastern-ridge','东脊街口',126,-164]],
    roads:[
      [[0,16],[0,8],[0,-74.5],[0,-112],[0,-176]],
      [[0,-74.5],[-36,-74.5],[-63,-65],[-94,-75],[-122,-95],[-135,-98]],
      [[0,-74.5],[22,-74.5],[42,-69],[61,-62],[48,-86],[49,-105],[56,-119]],
      [[0,-112],[31,-112],[56,-119],[69,-131],[87,-150],[107,-164],[126,-164]],
    ],
  }),
  site({
    id:'irontide',name:'铁潮堡',territory:'铁潮工邦',latitude:36,longitude:70,color:'#ffac73',
    elevation:24,extent:[-111,112,-211,49],pad:[0,31,12],berth:'F02',shoulder:105,
    areas:[[0,-68,39,131],[0,28,27,24],[9,-166,51,48],[-44,-55,52,32],[-71,-90,42,44],
      [-86,-122,28,29],[52,-97,45,40],[84,-124,33,32],[63,-147,30,27]],
    parcels:[
      [-37,-32,17,13,27,-.31],[-58,-51,16,13,43,-.32],[-67,-71,16,14,50,-.48],
      [-87,-87,18,15,35,-.58],[-91,-121,14,19,62,.21],[-46,-112,18,14,29,.41],
      [31,-79,17,14,36,.50],[51,-83,14,15,49,-.29],[76,-87,16,13,58,.27],
      [98,-110,15,18,35,-.37],[67,-130,14,11,61,.4],[48,-150,17,12,38,-.62],
      [-21,-174,13,12,26,-.37],[27,-159,14,17,43,.35],
    ],
    access:[[0,22],[-16,23],[-21,39],[-25,56],[-42,81],[-57,102],[-66,141]],
    approachGrade:[[49,0],[76,1.1],[109,1.8],[141,1.4]],
    description:'东部裂谷的工业城邦。悬炉塔将高温炉芯吊离地面，检修路径从三支骨架之间通过。',
    tower:{id:'crucible-spire',name:'悬炉塔',x:0,z:-180,height:162,approach:[0,-158],color:'#ffad82'},
    landmarks:[['yard','铸潮工场',0,-20],['bridge','炉前栈桥',0,-76],['smelter','双炉广场',0,-139],
      ['crucible-spire','悬炉塔',0,-158],['sorting-lane','卸料岔口',-73,-125],['coolant-lane','冷却工段',92,-131]],
    roads:[
      [[0,31],[0,22],[0,-49],[0,-114],[0,-170]],
      [[0,-49],[-28,-49],[-47,-70],[-61,-94],[-73,-125]],
      [[0,-114],[34,-113],[52,-104],[74,-108],[92,-131]],
    ],
  }),
  site({
    id:'mirrorcape',name:'镜岬城',territory:'镜岬联邦',latitude:-32,longitude:-64,color:'#abf2cd',
    elevation:15,extent:[-107,104,-196,48],pad:[0,29,12],berth:'M03',shoulder:107,
    areas:[[0,-63,33,119],[0,26,25,24],[0,-160,40,41],[-29,-44,30,30],[-61,-77,41,41],
      [-72,-124,37,39],[-22,-139,43,31],[36,-101,36,39],[68,-131,38,44]],
    parcels:[
      [-46,-67,12,13,20,-.50],[-80,-77,13,15,27,.29],[-88,-105,13,13,32,.42],
      [-71,-137,15,14,40,-.36],[-48,-157,14,13,30,-.32],[-40,-119,13,12,24,.26],
      [26,-103,13,13,21,-.24],[66,-91,14,14,25,.23],[82,-113,13,15,35,.64],
      [78,-144,15,13,41,-.34],[53,-150,14,13,33,.31],
    ],
    access:[[0,19],[13,20],[20,34],[26,54],[34,76],[25,108],[9,136]],
    approachGrade:[[48,0],[76,1.5],[108,.4],[136,-1.5]],
    description:'南半球观测城邦。折光塔的多层镜瓣朝向不同方位，风镜廊引向塔前广场。',
    tower:{id:'prism-spire',name:'折光塔',x:-1.5,z:-163,height:138,approach:[0,-143],color:'#b8f0da'},
    landmarks:[['glass','环形温室',0,-24],['terrace','风镜露台',0,-72],['observatory','测候广场',0,-130],
      ['prism-spire','折光塔',0,-143],['west-arc','西弧观测径',-69,-114],['east-arc','东岬观测径',55,-132]],
    roads:[
      [[0,29],[0,19],[0,-55],[0,-87],[0,-136],[0,-154]],
      [[0,-55],[-29,-53],[-55,-58],[-68,-91],[-69,-114],[-55,-125],[-34,-137],[0,-136]],
      [[0,-87],[33,-82],[59,-109],[55,-132],[30,-139],[0,-136]],
    ],
  }),
];

export const noctisRoutes=[['xianggang','irontide'],['irontide','mirrorcape'],['mirrorcape','xianggang']];
export const capital=noctisCities[0];
export const cityById=id=>noctisCities.find(city=>city.id===id);

export function intersectsStructure(point,footprints,margin=.27){
  return footprints.some(([x,z,w,d,top,bottom=0])=>point.y<top+margin&&point.y>=bottom-margin&&
    Math.abs(point.x-x)<w+margin&&Math.abs(point.z-z)<d+margin);
}

export function projectCity(city,relative,out=new T.Vector3()){
  return out.set(relative.dot(city.east),relative.dot(city.up),relative.dot(city.south));
}

export function cityPosition(body,city,x=0,z=0,y=0){
  return body.position.clone().addScaledVector(city.up,body.radius+city.elevation+y)
    .addScaledVector(city.east,x).addScaledVector(city.south,z);
}

export function cityArrival(body,city){
  const [x,z]=city.pad;
  const point=cityPosition(body,city,x,z);
  const radial=point.clone().sub(body.position).normalize();
  return {...city,point,approach:point.clone().addScaledVector(radial,315)};
}

export function closestCity(relative){
  axis.copy(relative).normalize();
  let score=-Infinity,best=capital;
  for(const city of noctisCities){
    const a=axis.dot(city.up);
    if(a>score){score=a;best=city;}
  }
  return best;
}

export function closestCityPoint(body,point){
  return closestCity(axis.subVectors(point,body.position));
}

function districtDistance(city,x,z){
  let distance=Infinity;
  for(const [cx,cz,w,d] of city.areas){
    const edge=(Math.hypot((x-cx)/w,(z-cz)/d)-1)*Math.min(w,d);
    distance=Math.min(distance,edge);
  }
  return distance;
}

// The surveyed datum follows the inhabited pockets and their connecting streets.
// Beyond those pockets, cut and fill return gradually to the native rock.
export function noctisRelief(radius,dir,base){
  const city=closestCity(dir);
  const cosine=dir.dot(city.up);
  if(cosine<.985)return base;
  const plane=(radius+city.elevation)/cosine;
  const x=dir.dot(city.east)*plane,z=dir.dot(city.south)*plane;
  const {shoulder}=city;
  let edge=districtDistance(city,x,z);
  if(edge>0&&z<city.pad[1]+6&&z>city.extent[2]&&Math.abs(x)<153){
    for(const road of city.roads)edge=Math.min(edge,Math.sqrt(accessDistanceSquared(road,x,z))-8);
  }
  if(edge<=0)return plane-radius;
  const skirt=shoulder+15*Math.sin(x*.031+z*.021)+11*Math.sin(z*.049-x*.016);
  const blend=T.MathUtils.smoothstep(edge,0,skirt);
  const banks=(2.9*Math.sin(z*.048+x*.032)+1.6*Math.cos(x*.074-z*.033))*4*blend*(1-blend);
  const earth=T.MathUtils.lerp(plane-radius,base,blend)+banks;
  const start=city.approachGrade[0][0];
  if(z<start-3||z>city.access.at(-1)[1]+42)return earth;
  const distanceSquared=accessDistanceSquared(city.access,x,z);
  if(distanceSquared>=42**2)return earth;
  const t=(1-T.MathUtils.smoothstep(Math.sqrt(distanceSquared),4.5,42))*
    T.MathUtils.smoothstep(z,start-3,start+6);
  const roadDatum=plane-radius+profileAt(city.approachGrade,z,0)/cosine;
  return T.MathUtils.lerp(earth,roadDatum,t);
}

function profileAt(samples,z,initial){
  let height=initial;
  for(let i=1;i<samples.length;i++){
    const [end,target]=samples[i],begin=samples[i-1][0];
    height=T.MathUtils.lerp(height,target,T.MathUtils.smoothstep(z,begin,end));
    if(z<=end)break;
  }
  return height;
}

export function cityPadAt(body,point){
  const relative=point.clone().sub(body.position),city=closestCity(relative);
  const p=projectCity(city,relative);
  const [x,z,r]=city.pad;
  if(Math.abs(p.y-body.radius-city.elevation)>80||Math.hypot(p.x-x,p.z-z)>=r-3.9)return null;
  const surface=cityPosition(body,city,p.x,p.z,.12);
  return {city,radius:surface.distanceTo(body.position)};
}

export function cityAccessAt(body,point,margin=0){
  const relative=point.clone().sub(body.position),city=closestCity(relative);
  const {x,z}=projectCity(city,relative);
  const reach=5.3+margin;
  if(z<city.access[0][1]-reach||z>city.access.at(-1)[1]+reach)return false;
  return accessDistanceSquared(city.access,x,z)<reach*reach;
}

function accessDistanceSquared(path,x,z){
  let best=Infinity;
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i];
    const dx=bx-ax,dz=bz-az;
    const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    best=Math.min(best,(x-ax-t*dx)**2+(z-az-t*dz)**2);
  }
  return best;
}

export function streetRoute(city,start,finish){
  const nodes=[],edges=[],keys=new Map();
  function junction(point){
    const key=point.join(',');
    if(!keys.has(key)){keys.set(key,nodes.length);nodes.push(point);}
    return keys.get(key);
  }
  const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
  for(const road of [...city.roads,city.access]){
    for(let i=1;i<road.length;i++){
      const a=junction(road[i-1]),b=junction(road[i]);
      edges.push({a,b,length:distance(nodes[a],nodes[b])});
    }
  }
  function snap([x,z]){
    let best,nearest=Infinity;
    for(const edge of edges){
      const [ax,az]=nodes[edge.a],[bx,bz]=nodes[edge.b];
      const dx=bx-ax,dz=bz-az;
      const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/edge.length**2,0,1);
      const point=[ax+t*dx,az+t*dz],dist=distance([x,z],point);
      if(dist<nearest){nearest=dist;best={point,edge,t};}
    }
    return best;
  }
  const a=snap(start),b=snap(finish);
  if(a.edge===b.edge)return [start,a.point,b.point,finish];
  const first=nodes.push(a.point)-1,last=nodes.push(b.point)-1;
  const links=nodes.map(()=>[]);
  function connect(a,b,length){
    links[a].push([b,length]);links[b].push([a,length]);
  }
  for(const {a,b,length} of edges)connect(a,b,length);
  for(const [index,{edge,t}] of [[first,a],[last,b]]){
    connect(index,edge.a,edge.length*t);
    connect(index,edge.b,edge.length*(1-t));
  }
  const costs=nodes.map(()=>Infinity),previous=new Map(),open=new Set(nodes.keys());
  costs[first]=0;
  while(open.size){
    let current,minimum=Infinity;
    for(const index of open){
      if(costs[index]<minimum){minimum=costs[index];current=index;}
    }
    if(current===undefined||current===last)break;
    open.delete(current);
    for(const [next,length] of links[current]){
      if(!open.has(next)||minimum+length>=costs[next])continue;
      costs[next]=minimum+length;previous.set(next,current);
    }
  }
  const route=[finish];
  for(let i=last;i!==undefined;i=previous.get(i))route.unshift(nodes[i]);
  return [start,...route];
}

export function cityBounds(body,point,margin=0){
  const relative=point.clone().sub(body.position),city=closestCity(relative);
  const p=projectCity(city,relative);
  if(p.y<body.radius+city.elevation-3||p.y>body.radius+city.elevation+city.tower.height+8)return null;
  if(districtDistance(city,p.x,p.z)<margin)return city;
  return city.roads.some(road=>accessDistanceSquared(road,p.x,p.z)<(7+margin)**2)?city:null;
}
