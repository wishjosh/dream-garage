import {COUPES,hasCar} from '../race-coupes/customization.mjs?v=songdo-garden-1';
import {DRAG_LEVELS} from './straight-prizes.mjs?v=songdo-garden-1';

export const colors=['paint-sunset','paint-mint','paint-violet','paint-stock'];
export function dragOptions(save,params){
 const available=COUPES.filter(id=>hasCar(save,id));
 const level=Number(params.get('rival'));
 return {
  level:Number.isInteger(level)&&DRAG_LEVELS[level]?level:0,
  duel:params.get('players')==='2',free:params.get('power')==='car',target:params.get('wins')==='2'?2:1,
  cars:[0,1].map(i=>{
   const id=params.get('car'+i);
   return available.includes(id)?id:i===0?save.car:available.find(car=>car!==save.car)??save.car;
  }),
  paint:[0,1].map(i=>colors.includes(params.get('color'+i))?params.get('color'+i):colors[i])
 };
}
export const optionKeys=['strip','rival','players','power','wins','car0','car1','color0','color1'];
export function setDragOptions(params,options){
 for(const key of optionKeys)params.delete(key);
 if(!options.duel){params.set('rival',options.level);return;}
 params.set('players','2');params.set('wins',options.target);params.set('power',options.free?'car':'equal');
 for(const i of [0,1]){
  params.set('car'+i,options.cars[i]);params.set('color'+i,options.paint[i]);
 }
}
