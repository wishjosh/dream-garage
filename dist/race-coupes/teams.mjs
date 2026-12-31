import {ACTIVE_CARS,tournamentOf} from './catalog.mjs?v=canyon-impact-1';

// The seed changes between events, never between retries of the same event.
export function raceGrid(player,count,seed,available=ACTIVE_CARS){
  if(!available.includes(player))throw Error('Unknown starting car');
  const pool=tournamentOf(player).cars.filter(id=>id!==player && available.includes(id));
  let hash=2166136261;
  for(const c of String(seed))hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  for(let i=pool.length-1;i>0;i--){
    const j=hash%(i+1);
    [pool[i],pool[j]]=[pool[j],pool[i]];
    hash=(Math.imul(hash,1664525)+1013904223)>>>0;
  }
  const grid=[...pool,player];
  const offset=hash%grid.length;
  return [player,...Array.from({length:count-1},(_,i)=>grid[(i+offset)%grid.length])];
}

export const teams = [
  {number:'07', pattern:'twins', base:'#71dec0', accent:'#103d49', trim:'#faf2ce', wing:'high'},
  {number:'18', pattern:'slash', base:'#e95332', accent:'#fff1cc', trim:'#222b47', wing:'low'},
  {number:'31', pattern:'twoTone', base:'#e6ca3c', accent:'#332650', trim:'#fcf2dd', wing:'lip'},
  {number:'46', pattern:'sash', base:'#265694', finish:'metallic', accent:'#f3ae39', trim:'#fff1ce', wing:'high'},
  {number:'59', pattern:'checker', base:'#f1e9dc', accent:'#853659', trim:'#362442', wing:'low'},
  {number:'82', pattern:'solid', base:'#7a3a78', finish:'metallic', accent:'#251c3a', trim:'#f4eada', wing:'lip'},
  {number:'64', pattern:'chevron', base:'#2d5941', finish:'metallic', accent:'#d8ee64', trim:'#161f32', wing:'high'},
  {number:'93', pattern:'offset', base:'#68b6df', accent:'#712845', trim:'#fff4ce', wing:'low'},
];
const names=['민트','주홍','황금','남빛','체커','자주','숲','하늘'];
teams.forEach((team,i)=>{team.name=names[i]+' 팀';});

export function raceEntry(choice,index,player) {
  const family=choice;
  if(!index && player)return {family,team:{...teams[0],...player}};
  const team=teams[index];
  if(index && player?.number===team.number){
    return {family,team:{...team,number:'07'}};
  }
  return {family,team};
}
