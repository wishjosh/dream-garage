import test from 'node:test';
import assert from 'node:assert/strict';

// A minimal page: just enough of the DOM for the thumb steering pad.
function page() {
  const listeners = {window: {}, document: {}, pad: {}};
  const on = scope => (type, fn) => { (listeners[scope][type] ??= []).push(fn); };
  const element = () => ({nodeType: 1, style: {}, hidden: false, value: '', textContent: '', dataset: {},
    classList: {toggle() {}}, setAttribute() {}, append() {}, getBoundingClientRect: () => ({width: 144})});
  const knob = element(), label = element(), rail = element(), buttons = element();
  const captured = new Set();
  const pad = {...element(), clientWidth: 180,
    querySelector: selector => ({'.thumb-knob': knob, '.thumb-caption': label, '.steering-rail': rail})[selector],
    contains: node => node === pad || node === knob || node === rail,
    setPointerCapture: id => captured.add(id), hasPointerCapture: id => captured.has(id), releasePointerCapture: id => captured.delete(id),
    addEventListener: on('pad')};
  const selects = {'steering-mode': element(), 'pause-steering-mode': element()};
  globalThis.document = {body: {dataset: {}}, addEventListener: on('document'),
    getElementById: id => id === 'thumb-steering' ? pad : selects[id], querySelector: () => buttons};
  globalThis.addEventListener = on('window');
  globalThis.location = {search: ''};
  const pointer = (type, id, x) => pad['on' + type]?.({pointerId: id, pointerType: 'touch', clientX: x, button: 0, preventDefault() {}});
  const touch = (type, live, changed = []) => {
    const event = {type, touches: live.map(target => ({target})), changedTouches: changed.map(target => ({target})), cancelable: true, preventDefault() {}};
    for (const fn of [...(listeners.document[type] ?? []), ...(listeners.pad[type] ?? [])]) fn(event);
  };
  return {pad, knob, pedal: element(), pointer, touch};
}

const {installCitySteering} = await import('../dist/city-steering.mjs');
const steer = () => { const p = page(); return {...p, control: installCitySteering({canDrive: () => true, onChange() {}, followRail: true})}; };

test('a normal drag steers and centres on release', () => {
  const {control, knob, pointer, touch} = steer();
  pointer('pointerdown', 1, 100); touch('touchstart', [knob], [knob]);
  pointer('pointermove', 1, 136);
  assert.equal(control.value, -.5);
  pointer('pointerup', 1, 136); touch('touchend', []);
  assert.equal(control.active, false);
  assert.equal(control.value, 0);
});

test('a second thumb on the pad still cannot steal a live wheel', () => {
  const {control, knob, pad, pointer, touch} = steer();
  pointer('pointerdown', 1, 100); touch('touchstart', [knob], [knob]);
  pointer('pointermove', 1, 64);
  pointer('pointerdown', 2, 20); touch('touchstart', [knob, pad], [pad]);
  pointer('pointermove', 2, 0);
  assert.equal(control.value, .5);
});

test('pressing or lifting a pedal keeps a live wheel where it is', () => {
  const {control, knob, pedal, pointer, touch} = steer();
  pointer('pointerdown', 1, 100); touch('touchstart', [knob], [knob]);
  pointer('pointermove', 1, 136);
  touch('touchstart', [knob, pedal], [pedal]); touch('touchend', [knob], [pedal]);
  assert.equal(control.value, -.5);
});

test('a steering thumb that vanished without an end event is released by the next touch', () => {
  const {control, knob, pedal, pointer, touch} = steer();
  pointer('pointerdown', 1, 100); touch('touchstart', [knob], [knob]);
  pointer('pointermove', 1, 172);
  assert.equal(control.value, -1);
  touch('touchstart', [pedal], [pedal]);
  assert.equal(control.active, false);
  assert.equal(control.value, 0);
});

test('touching the pad again takes over from a vanished thumb', () => {
  const {control, knob, pointer, touch} = steer();
  pointer('pointerdown', 1, 100); touch('touchstart', [knob], [knob]);
  pointer('pointermove', 1, 172);
  pointer('pointerdown', 2, 60); touch('touchstart', [knob], [knob]);
  assert.equal(control.value, 0);
  pointer('pointermove', 2, 60); pointer('pointermove', 2, 96);
  assert.equal(control.active, true);
  assert.equal(control.value, -.5);
  pointer('pointerup', 2, 96); touch('touchend', []);
  assert.equal(control.active, false);
});
