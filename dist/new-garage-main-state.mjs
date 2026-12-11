import {COUPES, normalizeLivery} from './race-coupes/customization.mjs?v=garage-coupes-1';
import {CARS, itemById, normalizeSave, transact} from './garage-core.mjs?v=race-lab-1';
import {LEVELS} from './opponent-difficulty.mjs?v=master-level-1';
import {RACE_COURSES, courseURL} from './race-courses.mjs';

export function garageStudyPreviewURL(href) {
  const url = new URL(href);
  if (!['garage-flow', 'garage-art', 'coastal-motion', 'controls-hud'].includes(url.searchParams.get('study'))) return null;
  const preview = new URL('./previews/hood-view/', url);
  preview.search = url.search;
  preview.hash = url.hash;
  return preview.href;
}

export function newGarageCourseURL(href, course, screen = 'garage') {
  const url = new URL(courseURL(href, course, {garage: false}));
  url.searchParams.set('screen', screen);
  return url.href;
}

export function createMainGarage({getSave, commit, getCourse, getDifficulty, applySetup, getNotice, getStorageOK}) {
  function partAction(id, buy) {
    const save = getSave();
    const item = itemById(id);
    if (!item) return {ok: false, reason: 'invalid'};
    const owned = save.owned.includes(id);
    if (owned === buy) return {ok: false, reason: owned ? 'owned' : 'unowned'};

    const draft = structuredClone(save);
    const result = transact(draft, save.car, id);
    if (result.ok) {
      if (buy) draft.garage[save.car][item.category] = save.garage[save.car][item.category];
      commit(draft);
    }
    return result;
  }

  return {
    get state() {
      return {save: getSave(), course: getCourse(), difficulty: getDifficulty(), notice: getNotice(), storageOK: getStorageOK()};
    },
    selectCar(car) {
      if ((getSave().legacy ? COUPES : CARS).includes(car)) commit({...getSave(), car});
    },
    customize(change) {
      const save=getSave(), car=save.car;
      commit({...save,livery:{...save.livery,[car]:normalizeLivery({...save.livery[car],...change},car)}});
    },
    applySetup(course, difficulty) {
      if (RACE_COURSES.some(candidate => candidate.key === course) && Object.hasOwn(LEVELS, difficulty)) {
        applySetup(course, difficulty);
      }
    },
    buy: id => partAction(id, true),
    equip: id => partAction(id, false),
  };
}
