// The order is shared by the picker and the paint shader.
export const MARK_SPOTS = Object.freeze({
  door: '문', frontFender: '앞 펜더', rearFender: '뒤 펜더', hood: '보닛',
  roof: '지붕', rear: '뒤', front: '앞 범퍼',
});
export const MARK_IDS = Object.freeze(Object.keys(MARK_SPOTS));

// Coordinates are in the unscaled body. Each row gives the x, y, z, width and height
// of the normal mark, and (when there is room) the scale of the large mark.
// Side spots use the same projection on both sides.
const fits = {
  'coupe-c': {
    door:[.818,.513,.133,.49,.28,1.25],
    frontFender:[.925,.671,.913,.163,.12],
    rearFender:[.89,.708,-.842,.255,.136,1.25],
    hood:[0,.709,1.504,.44,.34,1.25],
    roof:[0,1.142,-.108,.44,.34,1.25],
    rear:[0,.598,-2.018,.3,.15,1.25],
    front:[0,.396,2.096,.255,.128],
  },
  'coupe-d': {
    door:[.846,.565,-.06,.39,.15],
    frontFender:[.909,.564,.736,.27,.14],
    hood:[0,.437,1.706,.44,.34,1.25],
    roof:[0,.922,-.025,.44,.34,1.25],
  },
  'coupe-g': {
    door:[.817,.552,-.123,.49,.28,1.25],
    rearFender:[.85,.676,-.994,.3,.15],
    hood:[0,.839,.881,.44,.34,1.25],
    roof:[0,1.163,-.914,.44,.34,1.25],
    rear:[0,.641,-1.992,.3,.15,1.25],
    front:[0,.476,2.031,.255,.128],
  },
  'coupe-r': {
    door:[.803,.583,.033,.49,.28,1.25],
    rearFender:[.893,.711,-.962,.3,.15],
    hood:[0,.79,1.254,.44,.34,1.25],
    roof:[0,1.196,-.405,.44,.34,1.25],
    rear:[0,.601,-2.011,.3,.15,1.25],
    front:[0,.511,2.132,.255,.128],
  },
  'coupe-s': {
    door:[.842,.536,.223,.49,.28,1.25],
    frontFender:[.887,.599,.807,.27,.14],
    rearFender:[.944,.641,-1.786,.195,.098],
    hood:[0,.585,1.766,.44,.34,1.25],
    roof:[0,.816,-1.443,.44,.34,1.25],
    rear:[0,.563,-1.92,.3,.15],
  },
  'coupe-p': {
    door:[.85,.544,.118,.49,.28,1.25],
    frontFender:[.869,.529,.657,.203,.105],
    rearFender:[.889,.676,-.81,.3,.15,1.25],
    hood:[0,.603,1.622,.44,.34,1.25],
    roof:[0,1.15,-.189,.44,.34,1.25],
  },
  'hatch-r': {
    door:[.829,.521,.068,.49,.28,1.25],
    frontFender:[.858,.599,.55,.27,.14,1.25],
    rearFender:[.931,.781,-1.716,.195,.098],
    hood:[0,.762,1.318,.44,.34,1.25],
    roof:[0,1.291,-.638,.44,.34,1.25],
    rear:[0,.551,-2.017,.3,.15,1.25],
  },
  'hatch-b': {
    door:[.825,.438,.083,.367,.21],
    hood:[0,.77,1.242,.44,.34],
    roof:[0,1.304,-.602,.44,.34,1.25],
  },
  'hatch-w': {
    door:[.853,.534,.163,.49,.28,1.25],
    frontFender:[.891,.704,.604,.203,.105],
    rearFender:[.936,.781,-1.775,.255,.128],
    hood:[0,.823,1.41,.44,.34,1.25],
    roof:[0,1.349,-.986,.44,.34,1.25],
    rear:[0,.761,-1.952,.3,.15,1.25],
    front:[0,.511,2.07,.3,.15],
  },
};
export function markFit(car, spot) {
  return Object.hasOwn(MARK_SPOTS,spot) && Object.hasOwn(fits,car) ? fits[car][spot] : undefined;
}
export function markSpots(car, marks) {
  return MARK_IDS.filter(spot => markFit(car,spot) || marks?.[spot]?.legacy);
}
export function markName(car, spot) {
  return car === 'coupe-s' && spot === 'roof' ? '뒤 덮개' : MARK_SPOTS[spot];
}

function legacyStickerSide(car) {
  return car === 'coupe-r' ? 'rearFender' : 'frontFender';
}
function legacySpot(car, spot, kind) {
  if (kind === 'number') {
    return spot === 'door' || spot === 'hood' || (spot === 'roof' && car !== 'coupe-s');
  }
  return spot === legacyStickerSide(car) || spot === 'rear';
}

// Earlier records retain their original projections. Once edited, the map owns
// every spot, including empty ones, so a cleared old mark cannot come back.
export function marksForLook(look, car) {
  if (Object.hasOwn(look, 'marks')) return look.marks;
  const marks = {};
  if (look.number !== null && look.number !== undefined && look.number !== '') {
    for (const spot of ['door', 'hood', 'roof']) {
      if (legacySpot(car, spot, 'number')) marks[spot] = {kind:'number', size:'normal', legacy:true};
    }
  }
  if (look.sticker && look.sticker !== 'none') {
    for (const spot of [legacyStickerSide(car), 'rear']) {
      marks[spot] = {kind:look.sticker, size:'normal', legacy:true};
    }
  }
  return marks;
}

export function normalizeMarks(raw, car, number, stickerAllowed) {
  const marks = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return marks;
  for (const spot of MARK_IDS) {
    const mark = Object.hasOwn(raw, spot) && raw[spot];
    if (!mark || typeof mark !== 'object' || Array.isArray(mark)) continue;
    const {kind, size, legacy} = mark;
    if (size !== 'normal' && size !== 'large') continue;
    if (kind === 'number' ? number === null : !stickerAllowed(kind)) continue;
    const keepsOld = legacy === true && size === 'normal' && legacySpot(car, spot, kind);
    const fit = markFit(car, spot);
    if (!fit && !keepsOld) continue;
    marks[spot] = {kind, size: size === 'large' && fit?.[5] ? 'large' : 'normal'};
    if (keepsOld) marks[spot].legacy = true;
  }
  return marks;
}

export function setMark(look, car, spot, kind, size) {
  const marks = {...marksForLook(look, car)};
  if (!kind || kind === 'none') {
    delete marks[spot];
  } else if (marks[spot]?.kind !== kind || (size && marks[spot]?.size !== size)) {
    marks[spot] = {kind, size:size ?? marks[spot]?.size ?? 'normal'};
  }
  return marks;
}

