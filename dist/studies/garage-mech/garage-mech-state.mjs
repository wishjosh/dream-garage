import {CARS, itemById, normalizeSave, transact} from '../../garage-core.mjs';
import {DEFAULT_LEVEL, LEVELS} from '../../opponent-difficulty.mjs?v=master-level-1';
import {RACE_COURSES} from '../../race-courses.mjs';

export const STUDY_KEY = 'dream-garage:garage-mech-study:v1';
export const REVIEW_BALANCES = [500, 1200];

function normalizeStudy(raw) {
  return {
    save: normalizeSave(raw?.save ?? {version: 1, coins: REVIEW_BALANCES[0]}),
    course: RACE_COURSES.some(course => course.key === raw?.course) ? raw.course : RACE_COURSES[0].key,
    difficulty: Object.hasOwn(LEVELS, raw?.difficulty) ? raw.difficulty : DEFAULT_LEVEL,
  };
}

export function createGarageStudy(storage) {
  let initial;
  try {
    initial = JSON.parse(storage?.getItem(STUDY_KEY) ?? 'null');
  } catch {
    // The study can still run for this visit when storage is blocked.
  }
  let state = normalizeStudy(initial);

  function commit(next) {
    state = next;
    try {
      storage?.setItem(STUDY_KEY, JSON.stringify(state));
    } catch {
      // Keep playing with the in-memory state.
    }
  }

  function partAction(id, mode) {
    const {save} = state;
    const item = itemById(id);
    if (!item) return {ok: false, reason: 'invalid'};
    const owned = save.owned.includes(id);
    if (owned === (mode === 'buy')) return {ok: false, reason: owned ? 'owned' : 'unowned'};

    const draft = normalizeSave(save);
    const result = transact(draft, save.car, id);
    if (result.ok) {
      // The game transaction also mounts the part. A study purchase keeps the old fitting.
      if (mode === 'buy') draft.garage[save.car][item.category] = save.garage[save.car][item.category];
      commit({...state, save: draft});
    }
    return result;
  }

  return {
    get state() { return state; },
    selectCar(car) {
      if (CARS.includes(car)) commit({...state, save: {...state.save, car}});
    },
    applySetup(course, difficulty) {
      if (RACE_COURSES.some(candidate => candidate.key === course) && Object.hasOwn(LEVELS, difficulty)) {
        commit({...state, course, difficulty});
      }
    },
    buy: id => partAction(id, 'buy'),
    equip: id => partAction(id, 'equip'),
    setReviewBalance(coins) {
      if (REVIEW_BALANCES.includes(coins)) commit({...state, save: {...state.save, coins}});
    },
    reset() {
      commit(normalizeStudy());
    },
  };
}
