export const SPEED_FEEL_KEY = 'dream-garage:speed-feel:v1';
export const SPEED_FEEL_CHOICES = Object.freeze({off: 0, weak: 1, strong: 2});
const DEFAULT = 'weak';

export function readSpeedFeel() {
  try {
    const value = localStorage.getItem(SPEED_FEEL_KEY);
    return Object.hasOwn(SPEED_FEEL_CHOICES, value) ? value : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function rememberSpeedFeel(value) {
  if (Object.hasOwn(SPEED_FEEL_CHOICES, value)) {
    try { localStorage.setItem(SPEED_FEEL_KEY, value); } catch {}
  }
}
