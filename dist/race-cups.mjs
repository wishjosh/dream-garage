import {ACTIVE_CARS,tournamentOf} from './race-coupes/catalog.mjs?v=songdo-garden-1';
// The first three open cups visit all 12 cities. Class cups remix these by driving style.
export const CUPS = Object.freeze([
  {id: 'rookie', name: '루키 컵', courses: Object.freeze(['songdoBay', 'singapore', 'sydney']), difficulty: 'rookie', reward: 'paint-rookie-cup', bonus: 500},
  {id: 'club', name: '클럽 컵', courses: Object.freeze(['utrecht', 'innsbruck', 'marrakech', 'capeTown']), difficulty: 'club', reward: 'wheels-club-cup', bonus: 800},
  {id: 'grand-prix', name: '그랑프리', courses: Object.freeze(['vegas', 'vancouver', 'rio', 'valparaiso', 'queenstown']), difficulty: 'pro', reward: 'paint-grand-prix', bonus: 1200},
  {id: 'master', name: '마스터 컵', courses: Object.freeze(['vancouver', 'capeTown', 'singapore', 'valparaiso', 'queenstown']), difficulty: 'master', reward: 'paint-master-cup', bonus: 2000},
  {id: 'hatch', name: '해치 컵', tournament:'hatch', courses: Object.freeze(['utrecht', 'marrakech', 'songdoBay']), difficulty: 'rookie', bonus: 500},
  {id: 'gt', name: 'GT 컵', tournament:'gt', courses: Object.freeze(['rio', 'vancouver', 'capeTown', 'sydney']), difficulty: 'club', bonus: 800},
  {id: 'hyper', name: '하이퍼 컵', tournament:'hyper', courses: Object.freeze(['vegas', 'songdoBay', 'singapore', 'queenstown']), difficulty: 'club', bonus: 800},
]);
const driftPrizes = {rookie:'paint-drift-coral',club:'wheels-drift', 'grand-prix':'paint-drift-jade',master:'paint-drift-onyx'};
export const DRIFT_CUPS = Object.freeze(CUPS.map(cup=>Object.freeze({
  ...cup,id:'drift-'+cup.id,name:'드리프트 '+cup.name,style:'boost',reward:driftPrizes[cup.id]
})));
export const ALL_CUPS = Object.freeze([...CUPS,...DRIFT_CUPS]);
const series = id=>id?.startsWith?.('drift-') ? DRIFT_CUPS : CUPS;

export function canEnterCup(cup,car) {
  if (!cup) return false;
  const group = tournamentOf(car);
  return !cup.tournament || (group.id===cup.tournament && group.cars.includes(car));
}
export const CUP_POINTS = Object.freeze([10, 6, 4, 2, 1, 0, 0, 0]);
// Existing v1 tokens have no prefix and keep their original four entrants.
export function cupGridSize(token) {
  return token?.startsWith('grid8-') ? 8 : token?.startsWith('grid6-') ? 6 : 4;
}

export function cupToken(random, count) {
  return count === 6 || count === 8 ? 'grid' + count + '-' + random : random;
}

const entrants = count => Array.from({length:count}, (_,i) => i ? 'bot'+(i-1) : 'player');

export const cupById = id => ALL_CUPS.find(cup => cup.id === id);

export function cupOpen(cups, id) {
  const CUPS=series(id);
  const index = CUPS.findIndex(cup => cup.id === id);
  return !!CUPS[index]?.tournament || index === 0 || (index > 0 && Boolean(cups?.won?.includes(CUPS[index-1].id) || cups?.won?.includes(id)));
}

export function normalizeCups(raw) {
  const won = ALL_CUPS.filter(cup => Array.isArray(raw?.won) && raw.won.includes(cup.id)).map(cup => cup.id);
  const cups = {won, runs: {}};
  for (const cup of ALL_CUPS) {
    const run = raw?.runs?.[cup.id];
    if (!cupOpen(cups, cup.id) || !Array.isArray(run?.rounds) ||
        typeof run.token !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(run.token)) continue;
    const rounds = [];
    for (const order of run.rounds.slice(0, cup.courses.length - 1)) {
      if (!validOrder(order, run.token)) break;
      rounds.push([...order]);
    }
    const saved=cups.runs[cup.id] = {token: run.token, rounds};
    if(ACTIVE_CARS.includes(run.car)&&canEnterCup(cup,run.car))saved.car=run.car;
    if(typeof run.number==='string'&&/^\d{0,2}$/.test(run.number))saved.number=run.number;
    if(!rounds.length){
      if(Number.isFinite(run.qualifyingTime)&&run.qualifyingTime>0)saved.qualifyingTime=run.qualifyingTime;
      else if(run.qualifying===true)saved.qualifying=true;
    }
  }
  return cups;
}

function validOrder(order, token) {
  const entrantIds = entrants(cupGridSize(token));
  return Array.isArray(order) && order.length === entrantIds.length &&
    entrantIds.every(id => order.includes(id));
}

export function cupRaceOrder(player, racers, rank) {
  // Use the same positions as the player's race result, at the moment the player finishes.
  const order = racers.filter(racer => racer !== player).sort((a, b) =>
    Number(b.finished) - Number(a.finished) ||
    (a.finished ? a.finishTime - b.finishTime : b.distance - a.distance) ||
    a.id.localeCompare(b.id)).map(racer => racer.id);
  order.splice(rank - 1, 0, 'player');
  return order;
}

export function cupStandings(rounds, token) {
  const latest = rounds.at(-1) ?? entrants(cupGridSize(token));
  return entrants(latest.length).map(id => ({id, points: rounds.reduce((sum, order) => sum + CUP_POINTS[order.indexOf(id)], 0)}))
    .sort((a, b) => b.points - a.points || latest.indexOf(a.id) - latest.indexOf(b.id));
}

// Keep the exact old calendar for a cup already underway, including its qualifying benchmark.
// New tokens retain the player-count prefix used by saved grids and old backups.
export const cityCupToken=(random,count=6)=>cupToken('cities-'+random,count);
const previous=['tour','rhythm','circuit','braking','marina'];
export function calendarFor(cup,run) {
  if(!run?.token || /^(?:grid[68]-)?cities-/.test(run.token))return cup.courses;
  return cup.courses.length===3?['tour','rhythm','braking']:previous.slice(0,cup.courses.length);
}
export function nextCupRound(cups, id) {
  const cup = cupById(id);
  if (!cup || !cupOpen(cups, id)) return null;
  const run = cups?.runs?.[id];
  const index = run?.rounds.length ?? 0;
  return {cup, index, course: calendarFor(cup,run)[index], token: run?.token};
}

export function settleCupRace(save, round, course, order) {
  const next = nextCupRound(save.cups, round.id);
  if (!next?.token || !canEnterCup(next.cup,save.car) || next.token !== round.token || next.index !== round.index ||
      next.course !== course || !validOrder(order, next.token)) return null;
  const run = save.cups.runs[round.id];
  if(run.qualifying)return null;
  delete run.qualifyingTime;
  run.rounds.push([...order]);
  const {cup} = next;
  const standings = cupStandings(run.rounds,run.token);
  const place = standings.findIndex(row => row.id === 'player') + 1;
  const complete = run.rounds.length === cup.courses.length;
  const firstWin = complete && place === 1 && !save.cups.won.includes(cup.id);
  if (complete) delete save.cups.runs[cup.id];
  let unlocked = null;
  if (firstWin) {
    const list=series(cup.id),following=list[list.indexOf(cup)+1];
    if (following && !cupOpen(save.cups, following.id)) unlocked = following;
    save.cups.won.push(cup.id);
    if (cup.reward && !save.owned.includes(cup.reward)) save.owned.push(cup.reward);
  }
  return {cup, standings, place, complete, firstWin, unlocked, bonus: firstWin ? cup.bonus : 0};
}

// Reference laps in seconds for the stock GT. Compare the hundredths shown to the driver.
const cityPole={rookie:139,club:82,'grand-prix':98,master:92,hatch:93,gt:96,hyper:106};
export function qualifyingField(cup,run){
  const pole=calendarFor(cup,run)===cup.courses ? cityPole[cup.id.replace(/^drift-/,'')]
    : {rookie:74,club:65,pro:60,master:57}[cup.difficulty];
  const scale=tournamentOf(run.car).lapFactor/(cup.style==='boost'?1.04:1);
  const cars=cupGridSize(run.token);
  return entrants(cars).slice(1).reverse().map((id,i)=>({
    id,time:Math.round(pole*scale*(1+.18*i/(cars-2))*100)/100
  }));
}
export function cupGridOrder(cup,run){
  if(run.rounds.length)return [...run.rounds.at(-1)];
  const field=qualifyingField(cup,run);
  const order=field.map(row=>row.id);
  const time=run.qualifyingTime;
  const start=time?field.filter(row=>row.time<Math.round(time*100)/100).length:order.length;
  order.splice(start,0,'player');
  return order;
}
export function gridSlot(order,id){
  const slot=order.length-1-order.indexOf(id);
  return {s:slot*7,lane:slot%2?2.3:-2.3};
}
