export const viewNames=Object.freeze({chase:'차 뒤',hood:'보닛',cockpit:'운전석'});

export function normalizeRaceView(view){
  return typeof view==='string'&&Object.hasOwn(viewNames,view)?view:'chase';
}

export function nextRaceView(view){
  return view==='chase'?'hood':view==='hood'?'cockpit':'chase';
}
