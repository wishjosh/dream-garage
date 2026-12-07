import {CARS, itemById, normalizeSave, transact} from './garage-core.mjs';
import {LEVELS} from './opponent-difficulty.mjs';
import {RACE_COURSES, courseURL} from './race-courses.mjs';

export function garageStudyPreviewURL(href) {
  const url = new URL(href);
  if (!['garage-flow', 'garage-art', 'coastal-motion'].includes(url.searchParams.get('study'))) return null;
  const preview = new URL('./previews/hood-view/', url);
  preview.search = url.search;
  preview.hash = url.hash;
  return preview.href;
}

export function newGarageCourseURL(href, course) {
  const url = new URL(courseURL(href, course, {garage: false}));
  url.searchParams.set('screen', 'garage');
  return url.href;
}

export function newGarageSavedView(view, previous) {
  // The coastal hood view is available for driving, but v1 accepts two saved views.
  return view === 'hood' ? previous : view;
}

export function createMainGarage({getSave, commit, getCourse, getDifficulty, applySetup, getNotice, getStorageOK}) {
  function partAction(id, buy) {
    const save = getSave();
    const item = itemById(id);
    if (!item) return {ok: false, reason: 'invalid'};
    const owned = save.owned.includes(id);
    if (owned === buy) return {ok: false, reason: owned ? 'owned' : 'unowned'};

    const draft = normalizeSave(save);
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
      if (CARS.includes(car)) commit({...getSave(), car});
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
