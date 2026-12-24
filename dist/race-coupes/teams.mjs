import {ACTIVE_CARS} from './catalog.mjs?v=nine-1';

// The seed changes between events, never between retries of the same event.
export function raceGrid(player,count,seed,available=ACTIVE_CARS){
  if(!available.includes(player))throw Error('Unknown starting car');
  const pool=available.filter(id=>id!==player);
  let hash=2166136261;
  for(const c of String(seed))hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
  for(let i=pool.length-1;i>0;i--){
    const j=hash%(i+1);
    [pool[i],pool[j]]=[pool[j],pool[i]];
    hash=(Math.imul(hash,1664525)+1013904223)>>>0;
  }
  const grid=pool.slice(0,3);
  if(grid.length<3)grid.push(player);
  const offset=hash%grid.length;
  return [player,...Array.from({length:count-1},(_,i)=>grid[(i+offset)%grid.length])];
}

export const teams = [
  {number:'07', pattern:'twins', base:'#71dec0', accent:'#103d49', trim:'#faf2ce', wing:'high', splitter:'extended'},
  {number:'18', pattern:'slash', base:'#e95332', accent:'#fff1cc', trim:'#222b47', wing:'low', splitter:'short'},
  {number:'31', pattern:'twoTone', base:'#ecd64b', accent:'#332650', trim:'#fcf2dd', wing:'lip', splitter:'extended'},
  {number:'46', pattern:'sash', base:'#265694', accent:'#f3ae39', trim:'#fff1ce', wing:'high', splitter:'short'},
  {number:'59', pattern:'checker', base:'#f1e9dc', accent:'#853659', trim:'#362442', wing:'low', splitter:'extended'},
  {number:'82', pattern:'solid', base:'#90358e', accent:'#251c3a', trim:'#f4eada', wing:'lip', splitter:'short'},
  {number:'64', pattern:'chevron', base:'#2d5941', accent:'#d8ee64', trim:'#161f32', wing:'high', splitter:'short'},
  {number:'93', pattern:'offset', base:'#68b6df', accent:'#712845', trim:'#fff4ce', wing:'low', splitter:'extended'},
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
