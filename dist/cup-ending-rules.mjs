import {ALL_CUPS as CUPS} from './race-cups.mjs?v=canyon-impact-1';

export const ENDING_DURATION = 7200;
export const ENDING_FINALE = 'master';

export function firstEnding(result, saved) {
  return saved && result?.complete && result.place === 1 && result.firstWin ? result.cup.id : null;
}

export function endingCups(won, featured) {
  return won.includes(featured) ? CUPS.filter(cup => won.includes(cup.id))
    .sort((a, b) => Number(b.id === featured) - Number(a.id === featured)) : [];
}
