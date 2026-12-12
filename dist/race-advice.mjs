// What the race tells the driver, and where. The road ahead stays clear of text:
// slowing for a corner lights a lamp over the brake pedal, and only situations the driver
// cannot get out of unaided are written out (shown under the clock).
export const ADVICE = Object.freeze({
  corner: '코너 앞 · 브레이크',
  wrongWay: '반대 방향 · 도로 복귀',
  missedRoute: '지나친 구간이 있어요 · 도로로 복귀를 눌러 이어가세요',
  reverseBlocked: '멈춘 뒤 후진을 다시 눌러요'
});

// cornerCue: 'brake' | 'kerb' | '' from a course's own braking boards.
export function raceCue({player, racing = true, reversing = false, cornerCue = '', advice = null}) {
  const text = player.missedRoute ? ADVICE.missedRoute
    : player.reverseBlocked ? ADVICE.reverseBlocked
    : advice === ADVICE.wrongWay && !reversing ? ADVICE.wrongWay : '';
  const slowDown = cornerCue === 'brake' || (cornerCue !== 'kerb' && advice === ADVICE.corner);
  const canLight = racing && !text && !player.braking && !player.drifting && !reversing;
  return {text, canLight, brakeLight: canLight && slowDown};
}

// Linked corners drop the advice for a few tenths; keep the lamp lit across those
// gaps so it does not blink. Braking still puts it out at once.
export const LIGHT_HOLD = .45;
export function createBrakeLight() {
  let until = -Infinity;
  return (cue, time) => {
    if (!cue.canLight) until = -Infinity;
    else if (cue.brakeLight) until = time + LIGHT_HOLD;
    return time < until;
  };
}
