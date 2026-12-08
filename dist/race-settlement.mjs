import {rankOf,PRIZES} from './race-core.mjs';
import {settleMedal} from './course-medals.mjs?v=medals-1';

// A new settlement belongs to exactly one race. Pause/retry/return cannot award it twice.
export function createRaceSettlement(courseId,{medals=false}={}){
 let settled=false;
 return {finish(save,player,racers,elapsed){
  if(settled||!player?.finished||!Number.isFinite(elapsed)||elapsed<=0)return null;
  settled=true;const rank=rankOf(player,racers),basePrize=PRIZES[rank-1];
  const medal=medals?settleMedal(save,courseId,elapsed):null;
  const prize=basePrize+(medal?.bonus??0);
  save.coins+=prize;save.races++;save.courseBest??={};save.courseBest[courseId]??={};
  const previousBest=save.courseBest[courseId][player.car],record=!Number.isFinite(previousBest)||elapsed<previousBest;
  if(record)save.courseBest[courseId][player.car]=elapsed;
  return {rank,prize,basePrize,medal,record,previousBest,elapsed};
 }};
}
