// Choices that belong to this device rather than to the garage save.
const CHOICES = Object.freeze({
  race: ['normal', 'boost'],
  steering: ['slide', 'buttons'],
  body: ['on', 'off'],
  sound: ['on', 'off'],
  road: ['soft', 'strong', 'bold', 'off'],
  kerb: ['strong', 'soft', 'bold', 'off'],
  sway: ['soft', 'strong', 'bold', 'off'],
  gears: ['on', 'off'],
  shift: ['short', 'long'],
  tyres: ['on', 'off'],
  camera: ['on', 'off'],
  mood: ['night', 'day'],
});
export const preferenceKey = name => 'dream-garage:drive:' + name + ':v1';

// The first choice is the default.
export function readPreference(name) {
  const choices = CHOICES[name];
  try {
    const value = localStorage.getItem(preferenceKey(name));
    return choices.includes(value) ? value : choices[0];
  } catch { return choices[0]; }
}

export function rememberPreference(name, value) {
  if (!CHOICES[name].includes(value)) return;
  try { localStorage.setItem(preferenceKey(name), value); } catch {}
}
