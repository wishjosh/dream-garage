import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CUPS, settleCupRace} from '../dist/race-cups.mjs';
import {ENDING_DURATION, ENDING_FINALE, endingCups, firstEnding} from '../dist/cup-ending-rules.mjs';
import {normalizeSave} from '../dist/garage-core.mjs';
import {recordsPage} from '../dist/studies/garage-mech/garage-mech.mjs';
import {TOURNAMENTS} from '../dist/race-coupes/catalog.mjs';

const win = ['player','bot0','bot1','bot2'];
const second = ['bot0','player','bot1','bot2'];

function lastRound(cup, order, won = []) {
  const index = cup.courses.length-1, token = 'cities-ending-test';
  const prerequisites = cup.tournament ? [] : CUPS.slice(0,CUPS.indexOf(cup)).map(row=>row.id);
  const save = normalizeSave({version:1,cups:{won:[...prerequisites,...won]}});
  // Tournament cups require an eligible car, as they do in the game.
  save.car = {hatch:'hatch-r',gt:'coupe-c',hyper:'coupe-d'}[cup.tournament] ?? 'coupe-c';
  save.cups.runs[cup.id] = {token,rounds:Array.from({length:index},()=>order)};
  const course = cup.courses[index];
  return settleCupRace(save,{id:cup.id,index,token},course,order);
}

test('each cup celebrates a saved first overall win only',()=>{
  for (const cup of CUPS) {
    const first = lastRound(cup,win);
    assert.equal(firstEnding(first,true),cup.id);
    assert.equal(firstEnding(first,false),null);
    assert.equal(firstEnding(lastRound(cup,second),true),null);
    assert.equal(firstEnding(lastRound(cup,win,[cup.id]),true),null);
    assert.equal(firstEnding({...first,complete:false},true),null);
  }
  assert.equal(ENDING_FINALE,'master');
  assert.ok(ENDING_DURATION>=6000 && ENDING_DURATION<=8000);
});

test('existing wins are playable from records and all earned cups surround the chosen cup',()=>{
  const all = CUPS.map(({id})=>id);
  for (const featured of all) {
    assert.deepEqual(endingCups(all,featured).map(({id})=>id),[featured,...all.filter(id=>id!==featured)]);
  }
  assert.deepEqual(endingCups(['rookie','club','gt'],'club').map(({id})=>id),['club','rookie','gt']);
  assert.deepEqual(endingCups(['rookie'],'master'),[]);
  const save = normalizeSave({version:1,cups:{won:['rookie','master']}});
  const page = TOURNAMENTS.map(group=>recordsPage(save,group,true)).join('');
  assert.match(page,/data-action="replay-cup" data-value="master"/);
  assert.match(page,/data-action="replay-cup" data-value="rookie"/);
  assert.doesNotMatch(page,/data-action="replay-cup" data-value="club"/);
  assert.doesNotMatch(recordsPage(save),/data-action="replay-cup"/);
});
