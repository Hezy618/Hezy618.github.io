import * as T from './vendor/three.module.min.js';

export const station = {
  id:'station',type:'station',name:'弧港空间站',biome:'独立航运枢纽',accent:'#ffc393',radius:0,
  position:new T.Vector3(-620,2240,-4740),
};
station.berth=station.position.clone().add(new T.Vector3(0,.16,58));
station.approach=station.position.clone().add(new T.Vector3(0,5,193));
export const stationRegions = [
  {name:'四号机库',left:-18,right:18,min:24,max:74},
  {name:'加压通道',left:-4.6,right:4.6,min:5,max:26},
  {name:'交易大厅',left:-18,right:18,min:-25,max:7},
  {name:'观景廊',left:-13,right:13,min:-52,max:-23},
];
const sideFixtures=[-1,1].flatMap(side=>[
  ...[32,44,46.5,59].map(z=>[side*14.2,z,1.4,1.22]),
  ...[-34,-43].map(z=>[side*8,z,2.12,.61]),
  ...[-32.5,-44].map(z=>[side*11.9,z,.65,1.67]),
]);
export const stationFixtures=[
  [-7,-10,2.49,.89],[8,-12,2.49,.89],[0,-15.2,1.35,1.35],
  [-6,-45,1.41,.60],[7,-35,1.41,.60],...sideFixtures,
];
export function stationRegion(pos,margin=0) {
  return stationRegions.find(r=>pos.x>=r.left+margin&&pos.x<=r.right-margin&&pos.z>=r.min+margin&&pos.z<=r.max-margin);
}
export const contracts = [
  {id:'ember-iron',body:'ember',name:'赤脊星结构件',brief:'赤脊星的地表勘察队在找有人愿意带回一批铁矿。',cost:{iron:7},reward:195},
  {id:'rime-silica',body:'rime',name:'霜镜光学原料',brief:'送回硅砂，航站要拿它维护低温观测器。',cost:{silica:5},reward:240},
  {id:'veil-crystal',body:'veil',name:'翡翠幕传感件',brief:'带回辉晶，供航站测试新一批传感设备。',cost:{crystal:4},reward:310},
];
