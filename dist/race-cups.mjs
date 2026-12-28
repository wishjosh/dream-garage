import {tournamentOf} from './race-coupes/catalog.mjs?v=speed-ring-verge-1';
// Each cup follows the world tour from morning to night (see WORLD_TOUR in race-courses.mjs).
const shortCourses = ['tour', 'rhythm', 'braking'];
const tourCourses = ['tour', 'rhythm', 'circuit', 'braking'];
export const CUPS = Object.freeze([
  {id: 'rookie', name: '루키 컵', courses: shortCourses, difficulty: 'rookie', reward: 'paint-rookie-cup', bonus: 500},
  {id: 'club', name: '클럽 컵', courses: tourCourses, difficulty: 'club', reward: 'wheels-club-cup', bonus: 800},
  {id: 'grand-prix', name: '그랑프리', courses: [...tourCourses, 'marina'], difficulty: 'pro', reward: 'paint-grand-prix', bonus: 1200},
  {id: 'master', name: '마스터 컵', courses: [...tourCourses, 'marina'], difficulty: 'master', reward: 'paint-master-cup', bonus: 2000},
  {id: 'hatch', name: '해치 컵', tournament:'hatch', courses: shortCourses, difficulty: 'rookie', bonus: 500},
  {id: 'gt', name: 'GT 컵', tournament:'gt', courses: tourCourses, difficulty: 'club', bonus: 800},
  {id: 'hyper', name: '하이퍼 컵', tournament:'hyper', courses: tourCourses, difficulty: 'club', bonus: 800},
]);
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

export const cupById = id => CUPS.find(cup => cup.id === id);

export function cupOpen(cups, id) {
  const index = CUPS.findIndex(cup => cup.id === id);
  return !!CUPS[index]?.tournament || index === 0 || (index > 0 && Boolean(cups?.won?.includes(CUPS[index-1].id) || cups?.won?.includes(id)));
}

export function normalizeCups(raw) {
  const won = CUPS.filter(cup => Array.isArray(raw?.won) && raw.won.includes(cup.id)).map(cup => cup.id);
  const cups = {won, runs: {}};
  for (const cup of CUPS) {
    const run = raw?.runs?.[cup.id];
    if (!cupOpen(cups, cup.id) || !Array.isArray(run?.rounds) ||
        typeof run.token !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(run.token)) continue;
    const rounds = [];
    for (const order of run.rounds.slice(0, cup.courses.length - 1)) {
      if (!validOrder(order, run.token)) break;
      rounds.push([...order]);
    }
    cups.runs[cup.id] = {token: run.token, rounds};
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

export function nextCupRound(cups, id) {
  const cup = cupById(id);
  if (!cup || !cupOpen(cups, id)) return null;
  const run = cups?.runs?.[id];
  const index = run?.rounds.length ?? 0;
  return {cup, index, course: cup.courses[index], token: run?.token};
}

export function settleCupRace(save, round, course, order) {
  const next = nextCupRound(save.cups, round.id);
  if (!next?.token || !canEnterCup(next.cup,save.car) || next.token !== round.token || next.index !== round.index ||
      next.course !== course || !validOrder(order, next.token)) return null;
  const run = save.cups.runs[round.id];
  run.rounds.push([...order]);
  const {cup} = next;
  const standings = cupStandings(run.rounds,run.token);
  const place = standings.findIndex(row => row.id === 'player') + 1;
  const complete = run.rounds.length === cup.courses.length;
  const firstWin = complete && place === 1 && !save.cups.won.includes(cup.id);
  if (complete) delete save.cups.runs[cup.id];
  let unlocked = null;
  if (firstWin) {
    const following = CUPS[CUPS.indexOf(cup) + 1];
    if (following && !cupOpen(save.cups, following.id)) unlocked = following;
    save.cups.won.push(cup.id);
    if (cup.reward && !save.owned.includes(cup.reward)) save.owned.push(cup.reward);
  }
  return {cup, standings, place, complete, firstWin, unlocked, bonus: firstWin ? cup.bonus : 0};
}
