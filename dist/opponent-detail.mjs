export const OPPONENT_DETAIL = Object.freeze({near: 19, far: 26});

export function opponentDetail(previous, player, rival) {
  if (player === rival) return 'full';
  const distanceSq = (player.x - rival.x) ** 2 + (player.z - rival.z) ** 2;
  const {near, far} = OPPONENT_DETAIL;
  if (previous === 'simple') return distanceSq <= near ** 2 ? 'full' : 'simple';
  return distanceSq >= far ** 2 ? 'simple' : 'full';
}
