export const viewNames=Object.freeze({chase:'차 뒤',hood:'보닛'});

export function normalizeRaceView(view){
  return typeof view==='string'&&Object.hasOwn(viewNames,view)?view:'chase';
}

export function nextRaceView(view){
  return view==='chase'?'hood':'chase';
}
