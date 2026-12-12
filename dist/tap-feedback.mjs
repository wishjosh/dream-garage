// Menu input only. Driving controls keep their own pointer ownership.
export function bindPress(scope, selector) {
  const held = new Map();
  function release(id) {
    const el = held.get(id);
    held.delete(id);
    if (el && ![...held.values()].includes(el)) el.removeAttribute('data-pressed');
  }
  function clear() { for (const id of held.keys()) release(id); }
  scope.addEventListener('pointerdown', event => {
    const el = event.target.closest?.(selector);
    if (!el || el.disabled || event.button !== 0) return;
    held.set(event.pointerId, el);
    el.setAttribute('data-pressed', '');
  }, {passive:true});
  scope.addEventListener('pointerout', event => {
    const el = held.get(event.pointerId);
    if (el && !el.contains(event.relatedTarget)) release(event.pointerId);
  }, {passive:true});
  for (const type of ['pointerup','pointercancel']) {
    window.addEventListener(type, event => release(event.pointerId), {passive:true,capture:true});
  }
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
}

// A thumb still resting on a pedal when the race ends must not press the menu button
// that appears under it, and a tap must count even when the browser sends no click for
// it (another finger is still on the screen). Any other click is taken as it comes.
export const CLICK_WAIT = 400;
export function onTap(el, work) {
  const elsewhere = new Set();
  let own = null, pressed = false, liftedElsewhere = -Infinity, timer = null;
  const passive = {passive:true,capture:true};
  function settle() { clearTimeout(timer); timer = null; own = null; pressed = false; }
  window.addEventListener('pointerdown', event => {
    if (event.composedPath().includes(el)) {
      if (el.disabled || event.button !== 0) return;
      settle();
      own = event.pointerId;
      pressed = true;
    } else elsewhere.add(event.pointerId);
  }, passive);
  window.addEventListener('pointercancel', event => {
    elsewhere.delete(event.pointerId);
    if (event.pointerId === own) settle();
  }, passive);
  window.addEventListener('pointerup', event => {
    if (elsewhere.delete(event.pointerId)) liftedElsewhere = event.timeStamp;
    if (event.pointerId !== own) return;
    own = null;
    const box = el.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) return settle();
    timer = setTimeout(() => {
      settle();
      if (!el.disabled && el.getClientRects().length) work();
    }, CLICK_WAIT);
  }, passive);
  el.onclick = event => {
    // detail 0: keyboard, assistive tools and scripted clicks have no press of their own.
    if (event.detail !== 0 && !pressed && event.timeStamp - liftedElsewhere < CLICK_WAIT) return;
    settle();
    work();
  };
}

export function createProgress(layer, onError) {
  let active, timer;
  const home = layer.parentNode;
  function clear() {
    clearTimeout(timer);
    active?.button?.removeAttribute('aria-busy');
    layer.hidden = true;
    if (home && layer.parentNode !== home) home.append(layer);
    layer.removeAttribute('aria-busy');
    layer.removeAttribute('data-local');
    active = null;
  }
  function message(label) { layer.querySelector('span').textContent = label; }
  function navigate(url, label) {
    message(label);
    layer.removeAttribute('data-local');
    if (!active) active = {};
    active.leaving = true;
    layer.hidden = false;
    layer.setAttribute('aria-busy','true');
    timer = setTimeout(() => { clear(); onError(); }, 60000);
    location.replace(url);
  }
  async function run(label, work, {button, region} = {}) {
    if (active) return;
    const token = active = {button};
    // A modal lives above all body overlays. Keep its pending feedback in that top layer.
    const dialog = button?.closest?.('dialog[open]');
    if (dialog?.open) dialog.append(layer);
    button?.setAttribute('aria-busy','true');
    layer.setAttribute('aria-busy','true');
    if (region) {
      const box = region.getBoundingClientRect();
      layer.style.setProperty('--tap-x',(box.left + box.width / 2)+'px');
      layer.style.setProperty('--tap-y',(box.top + box.height / 2)+'px');
      layer.setAttribute('data-local','');
    }
    message(label);
    layer.hidden = false;
    try {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (active === token) await work();
    } catch (error) {
      clear();
      onError(error);
    } finally {
      if (active === token && !token.leaving) clear();
    }
  }
  // The overlay handles touch. Also guard focused buttons and programmatic clicks.
  function guard(event) {
    if (active) { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  layer.ownerDocument.addEventListener('click', guard, true);
  layer.ownerDocument.addEventListener('keydown', guard, true);
  window.addEventListener('pageshow', e => { if (e.persisted) clear(); });
  return {run, navigate, clear};
}
