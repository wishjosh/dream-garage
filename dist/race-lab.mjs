const settings = {
  fleet: ['current', 'c', 'd'],
  cars: ['4', '6', '8'],
  chase: ['current', 'near', 'adaptive'],
};
const key = name => 'dream-garage:race-lab:' + name + ':v1';

export function readRaceSetting(name, params) {
  const choices = settings[name];
  try {
    const value = params.get(name) ?? localStorage.getItem(key(name));
    return choices.includes(value) ? value : choices[0];
  } catch { return choices[0]; }
}

export function rememberRaceSetting(name, value) {
  if (settings[name].includes(value)) {
    try { localStorage.setItem(key(name), value); } catch {}
  }
}

// A failed optional download affects this start only. Leave the saved choice available for retry.
export async function loadTrialFleet(load, notify) {
  try { return await load(); }
  catch { notify('새 쿠페를 불러오지 못해 지금 차량으로 출발해요'); return null; }
}

export function raceGridPace(profile, cars) {
  if (cars === 4) return profile;
  const first = profile[0], last = profile.at(-1);
  return Array.from({length: cars - 1}, (_, i) => first + (last - first) * i / (cars - 2));
}

export function nearbyTraffic(player, racers, length) {
  let count = 0;
  for (const rival of racers) {
    if (rival === player) continue;
    let gap = rival.s - player.s;
    if (gap > length / 2) gap -= length;
    if (gap < -length / 2) gap += length;
    if (gap >= -12 && gap <= 20 && ++count === 2) break;
  }
  return count / 2;
}

export function createChaseDistance() {
  let distance = 0, target = 0, hold = 0;
  return {
    reset(value) { distance = target = value; hold = 1; },
    update(value, dt, reduced) {
      if (value >= target) {
        target = value;
        hold = 1;
      } else {
        hold -= dt;
        if (hold <= 0) { target = value; hold = 1; }
      }
      // Cover 95% of a step in 1.5 seconds (3 seconds with reduced motion).
      distance += (target - distance) * -Math.expm1(-dt * (reduced ? 1 : 2));
      return distance;
    },
  };
}
