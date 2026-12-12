import test from 'node:test';
import assert from 'node:assert/strict';
import {bindPress, createProgress, onTap, CLICK_WAIT} from '../dist/tap-feedback.mjs';

class Element extends EventTarget {
  attributes = new Map();
  hidden = true;
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  contains(element) { return element === this; }
  closest() { return this; }
}
function pointer(element, type, id) {
  const event = Object.assign(new Event(type), {pointerId:id, button:0, relatedTarget:null});
  element.dispatchEvent(event);
}

const win = new EventTarget();
test.before(() => { globalThis.window = win; });
test.after(() => { delete globalThis.window; });

test('menu press clears on cancellation, departure and page exit and ignores disabled controls', () => {
  const button = new Element();
  bindPress(button,'button');
  pointer(button,'pointerdown',1);
  assert.ok(button.attributes.has('data-pressed'));
  pointer(window,'pointercancel',1);
  assert.ok(!button.attributes.has('data-pressed'));
  pointer(button,'pointerdown',2);
  pointer(button,'pointerout',2);
  assert.ok(!button.attributes.has('data-pressed'));
  pointer(button,'pointerdown',3);
  window.dispatchEvent(new Event('pagehide'));
  assert.ok(!button.attributes.has('data-pressed'));
  button.disabled=true;
  pointer(button,'pointerdown',4);
  assert.ok(!button.attributes.has('data-pressed'));
});

test('progress paints first, admits one action, and clears after completion or failure', async () => {
  const layer = new Element(), button = new Element(), label = {};
  layer.ownerDocument = new EventTarget();
  layer.querySelector = () => label;
  const frames = [], errors = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  try {
    const progress = createProgress(layer, error => errors.push(error));
    let calls=0;
    const run=progress.run('출발 준비 중',()=>calls++,{button});
    await progress.run('다른 동작',()=>calls++,{button});
    assert.equal(calls,0);
    assert.equal(label.textContent,'출발 준비 중');
    assert.equal(layer.hidden,false);
    assert.equal(button.attributes.get('aria-busy'),'true');
    assert.equal(layer.ownerDocument.dispatchEvent(new Event('click',{cancelable:true})),false);
    frames.shift()();
    assert.equal(calls,0);
    frames.shift()();
    await run;
    assert.equal(calls,1);
    assert.equal(layer.hidden,true);
    assert.ok(!button.attributes.has('aria-busy'));
    const failed=progress.run('불러오는 중',()=>{throw Error('load failed');},{button});
    frames.shift()();frames.shift()();
    await failed;
    assert.equal(errors[0].message,'load failed');
    assert.equal(layer.hidden,true);
    assert.ok(!layer.attributes.has('aria-busy'));
  } finally { delete globalThis.requestAnimationFrame; }
});

function tapButton() {
  const button = new Element();
  button.getBoundingClientRect = () => ({left:0,top:0,right:100,bottom:44});
  button.getClientRects = () => [1];
  const send = (type, {elsewhere, detail = 1, ...rest} = {}) => {
    const event = new Event(type);
    const fields = {pointerId:1, button:0, clientX:50, clientY:20, detail, composedPath:() => elsewhere ? [] : [button], ...rest};
    for (const [key, value] of Object.entries(fields)) Object.defineProperty(event, key, {value});
    if (type === 'click') button.onclick(event);
    else window.dispatchEvent(event);
  };
  return {button, send};
}

test('a thumb that was on a pedal does not press the menu button that appears under it', () => {
  const {button, send} = tapButton();
  let runs = 0;
  onTap(button, () => runs++);
  send('pointerdown', {elsewhere:true});
  send('pointerup');
  send('click');
  assert.equal(runs, 0);
  send('click', {detail:0});
  assert.equal(runs, 1, 'keyboard and assistive clicks still work');
  send('click', {timeStamp:performance.now() + CLICK_WAIT * 2});
  assert.equal(runs, 2, 'a click whose press was never reported still counts');
});

test('a tap runs once with a click and still runs when the browser sends no click', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const {button, send} = tapButton();
  let runs = 0;
  onTap(button, () => runs++);
  send('pointerdown'); send('pointerup'); send('click');
  t.mock.timers.tick(CLICK_WAIT * 2);
  assert.equal(runs, 1);
  send('pointerdown', {pointerId:2}); send('pointerup', {pointerId:2});
  t.mock.timers.tick(CLICK_WAIT);
  assert.equal(runs, 2);
  send('pointerdown', {pointerId:3}); send('pointercancel', {pointerId:3});
  send('pointerdown', {pointerId:4}); send('pointerup', {pointerId:4, clientY:200});
  t.mock.timers.tick(CLICK_WAIT);
  assert.equal(runs, 2, 'scrolling or sliding off does not press');
});
