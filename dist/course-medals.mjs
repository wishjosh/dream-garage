export const MEDAL_LEVELS = Object.freeze([
  Object.freeze({name: '동', mark: '▲', bonus: 100}),
  Object.freeze({name: '은', mark: '◆', bonus: 200}),
  Object.freeze({name: '금', mark: '★', bonus: 400}),
]);

// Seconds for bronze, silver and gold. Gold stays near the pro pace and within the stock car trial times.
export const MEDAL_TARGETS = Object.freeze({
  'city-geometry-1': Object.freeze([71, 63, 60]),
  'geometry-rhythm-1': Object.freeze([83, 73, 71]),
  'geometry-braking-1': Object.freeze([92, 81, 77]),
  'speed-ring-circuit-1': Object.freeze([96, 84, 78]),
  'marina-city-1': Object.freeze([114, 100, 94]),
  'boost:city-geometry-1': Object.freeze([68, 60, 57]),
  'boost:geometry-rhythm-1': Object.freeze([79, 70, 67]),
  'boost:drift-park-1': Object.freeze([76, 67, 64]),
});

export function medalLevel(course, seconds) {
  if (!Object.hasOwn(MEDAL_TARGETS, course) || !Number.isFinite(seconds) || seconds <= 0) return 0;
  const displayedSeconds = Math.round(seconds * 100) / 100;
  return MEDAL_TARGETS[course].filter(target => displayedSeconds <= target).length;
}

function earnedFromRecords(course, times) {
  return Math.max(0, ...Object.values(times ?? {}).map(seconds => medalLevel(course, seconds)));
}

export function normalizeMedals(raw, courseBest) {
  const medals = {};
  for (const course of Object.keys(MEDAL_TARGETS)) {
    const stored = raw?.[course];
    const valid = Number.isInteger(stored) && stored >= 1 && stored <= MEDAL_LEVELS.length;
    const level = Math.max(valid ? stored : 0, earnedFromRecords(course, courseBest?.[course]));
    if (level) medals[course] = level;
  }
  return medals;
}

export function settleMedal(save, course, seconds) {
  if (!Object.hasOwn(MEDAL_TARGETS, course)) return null;
  const oldLevel = Math.max(save.medals?.[course] ?? 0, earnedFromRecords(course, save.courseBest?.[course]));
  const level = Math.max(oldLevel, medalLevel(course, seconds));
  const bonus = MEDAL_LEVELS.slice(oldLevel, level).reduce((sum, medal) => sum + medal.bonus, 0);
  if (level) (save.medals ??= {})[course] = level;
  const target = MEDAL_TARGETS[course][level];
  return {level, bonus, next: target === undefined ? null : Math.max(0, seconds - target)};
}

export const medalCount = medals => Object.values(medals ?? {}).reduce((sum, level) => sum + level, 0);

export function medalTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
