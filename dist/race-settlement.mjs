import {RING_ID,TRACKS_KEY} from './race-coupes/customization.mjs?v=songdo-garden-1';
import {settleCondition} from './car-service.mjs?v=canyon-impact-1';
import {rankOf,placePrize} from './race-core.mjs?v=marina-cups-1';
import {cupRaceOrder, settleCupRace} from './race-cups.mjs?v=songdo-garden-1';
import {settleMedal} from './course-medals.mjs?v=songdo-garden-1';

// A new settlement belongs to exactly one race. Pause/retry/return cannot award it twice.
export function createRaceSettlement(courseId,{medals=false,cupRound=null,courseKey,difficulty}={}){
 let settled=false;
 return {finish(save,player,racers,elapsed,condition){
  if(settled||!player?.finished||!Number.isFinite(elapsed)||elapsed<=0)return null;
  settled=true;const rank=rankOf(player,racers),basePrize=placePrize(rank,difficulty);
  const cup=cupRound?settleCupRace(save,cupRound,courseKey,cupRaceOrder(player,racers,rank)):null;
  if(cupRound&&!cup)return null;
  const medal=medals?settleMedal(save,courseId,elapsed):null;
  const prize=basePrize+(medal?.bonus??0)+(cup?.bonus??0);
  save.coins=Math.min(1e9,save.coins+prize);save.races++;save.courseBest??={};save.courseBest[courseId]??={};
  const previousBest=save.courseBest[courseId][player.car],record=!Number.isFinite(previousBest)||elapsed<previousBest;
  if(record)save.courseBest[courseId][player.car]=elapsed;
  const tracks=(courseId===RING_ID||courseId==='boost:'+RING_ID||courseId==='vegas-city-1'||courseId==='boost:vegas-city-1') && Array.isArray(save.unlocked) && !save.unlocked.includes(TRACKS_KEY);
  if(tracks)save.unlocked.push(TRACKS_KEY);
  const service=condition?settleCondition(save,player.car,condition,basePrize):null;
  return {rank,prize,basePrize,medal,cup,record,previousBest,elapsed,service,...(tracks?{tracks:true}:{})};
 }};
}
