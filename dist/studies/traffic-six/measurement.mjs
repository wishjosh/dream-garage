export const ROUND_MS = 15_000;
export const GRID_MS = 4_000;
const WARMUP_MS = 1_500;
const SUSPENSION_MS = 2_000;

export const BASELINE = Object.freeze({
  count: 6, mirrors: true, shadows: true, detail: 'race', ratio: 'current', view: 'cockpit',
});

export const CASES = Object.freeze([
  ['baseline', '기본', {}],
  ['mirrors', '거울 끔', {mirrors: false}],
  ['shadows', '그림자 끔', {shadows: false}],
  ['detail', '단순 상대 차', {detail: 'simple'}],
  ['ratio', '픽셀 1.0', {ratio: 'one'}],
  ['count', '4대', {count: 4}],
].map(([id, label, changes]) => Object.freeze({id, label, options: Object.freeze({...BASELINE, ...changes})})));

export function frameStatistics(frameTimes) {
  const sorted = frameTimes.filter(dt => Number.isFinite(dt) && dt > 0).sort((a, b) => b - a);
  if (!sorted.length) return null;
  const fps = values => 1000 * values.length / values.reduce((sum, dt) => sum + dt, 0);
  const slowest = sorted.slice(0, Math.ceil(sorted.length * .01));
  return {
    frames: sorted.length,
    fps: fps(sorted),
    lowFps: fps(slowest),
    worstMs: sorted[0],
  };
}

export function createMeasurement({roundMs = ROUND_MS, warmupMs = WARMUP_MS} = {}) {
  const rows = [];
  let clock = null;

  function finish(reason = null) {
    const current = CASES[rows.length];
    if (!current) return;
    const stats = reason ? null : frameStatistics(clock.samples);
    rows.push({id: current.id, label: current.label, stats, reason: reason ?? (stats ? null : '프레임 없음')});
    clock = null;
  }

  return {
    rows,
    get current() { return CASES[rows.length] ?? null; },
    get started() { return clock !== null; },
    invalidate: finish,
    tick(now, wallNow) {
      if (!this.current) return null;
      clock ??= {readyAt: now + warmupMs, start: null, previous: now, wall: wallNow, samples: []};
      const dt = now - clock.previous;
      if (dt >= SUSPENSION_MS || wallNow - clock.wall >= SUSPENSION_MS) {
        finish('화면 잠금 또는 긴 재생 중단');
        return null;
      }

      clock.previous = now;
      clock.wall = wallNow;
      if (now < clock.readyAt) return {elapsed: 0, warming: true};
      if (clock.start === null) clock.start = now;
      else if (dt > 0) clock.samples.push(dt);

      const elapsed = now - clock.start;
      if (elapsed >= roundMs) {
        finish();
        return null;
      }
      return {elapsed, warming: false};
    },
  };
}
