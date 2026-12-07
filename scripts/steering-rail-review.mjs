function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function measure(element) {
  const {left, top, width, height} = element.getBoundingClientRect();
  return {x: left + width / 2, y: top + height / 2, half: [width / 2, height / 2]};
}

function near(actual, expected, label, tolerance = 1) {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, expected ${expected}`);
}

export function selectRaceView(game, view) {
  for (let toggles = 0; toggles < 3 && game.document.body.dataset.view !== view; toggles++) {
    game.document.getElementById('camera').click();
  }
  assert(game.document.body.dataset.view === view, 'View unavailable: ' + view);
}

function visible(game, element) {
  return element.getClientRects().length > 0 && game.getComputedStyle(element).visibility === 'visible';
}

function checkInstrumentLayout(game, instrument) {
  const {document, innerWidth, innerHeight} = game;
  const rect = instrument.getBoundingClientRect();
  assert(rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
    'Instrument is clipped');
  const steering = document.body.dataset.steering === 'buttons'
    ? ['[data-control=left]', '[data-control=right]'] : ['#thumb-steering'];
  const controls = [...steering, '#drive-lever', '#drive-console .brake', '#drive-console .throttle'];
  for (const selector of controls) {
    const control = document.querySelector(selector);
    assert(visible(game, control), 'Missing control: ' + selector);
    const other = control.getBoundingClientRect();
    assert(rect.right <= other.left || rect.left >= other.right || rect.bottom <= other.top || rect.top >= other.bottom,
      'Instrument overlaps ' + selector);
  }
  return rect.toJSON();
}

export function checkBonnetInstrument(game, chaseInstrument) {
  const instrument = game.document.querySelector('#gt-readout .gt-instrument');
  for (const selector of ['.gt-tach', '#gt-speed', '#gt-gear', '.gt-input-bars']) {
    assert(visible(game, instrument.querySelector(selector)), 'Bonnet instrument is missing ' + selector);
  }
  const rect = checkInstrumentLayout(game, instrument);
  if (chaseInstrument) {
    for (const key of ['left', 'width', 'height']) near(rect[key], chaseInstrument[key], 'Chase instrument ' + key);
    near(rect.top - chaseInstrument.top, game.innerHeight > game.innerWidth ? 18 : 8, 'Bonnet instrument drop');
  }
  return rect;
}

export function checkCompactChaseInstrument(game) {
  const instrument = game.document.querySelector('#gt-readout .gt-instrument');
  assert(!visible(game, instrument.querySelector('.gt-tach')) &&
    visible(game, instrument.querySelector('.gt-flat-rpm')), 'Brake Loop chase needs the compact instrument');
  const rect = checkInstrumentLayout(game, instrument);
  if (game.innerHeight > game.innerWidth) {
    const steering = game.document.getElementById('steering-mode');
    const original = steering.value;
    const choose = value => {
      steering.value = value;
      steering.dispatchEvent(new game.Event('change', {bubbles: true}));
    };
    try {
      choose('buttons');
      checkInstrumentLayout(game, instrument);
    } finally {
      choose(original);
    }
  }
  return rect;
}

export async function checkRails(game) {
  const {document, __raceQA: qa} = game;
  const context = document.getElementById('world').getContext('webgl2');
  assert(context?.getContextAttributes()?.alpha === false, 'Expected an opaque WebGL context');
  assert(!document.getElementById('hud').hidden, 'Race controls are hidden');
  const controls = [
    {target: '#thumb-steering', rail: '.steering-rail', knob: '.thumb-knob', axis: 'x', size: 0},
    {target: '#drive-lever', rail: '.lever-rail', knob: '.lever-knob', axis: 'y', size: 1},
  ];
  const results = [];
  for (const {target, rail: railSelector, knob: knobSelector, axis, size} of controls) {
    const pad = document.querySelector(target);
    const rail = pad.querySelector(railSelector);
    const knob = pad.querySelector(knobSelector);
    assert(rail.contains(knob), target + ' knob must be a child of its rail');
    const cross = axis === 'x' ? 'y' : 'x';
    const geometry = measure(rail);
    const halfRange = geometry.half[size];
    if (axis === 'x') near(halfRange, 72, 'Steering travel', .01);
    const checkPosition = displacement => {
      const position = measure(knob);
      near(position[axis], geometry[axis] + displacement, target + ' travel');
      near(position[cross], geometry[cross], target + ' cross-axis position');
      assert(Math.abs(position[axis] - geometry[axis]) <= halfRange + .01, target + ' exceeded its rail');
      return [position.x, position.y];
    };
    const rest = checkPosition(0);
    const emit = (type, displacement = 0) => pad.dispatchEvent(new game.PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true,
      clientX: geometry.x + (axis === 'x' ? displacement : 0),
      clientY: geometry.y + (axis === 'y' ? displacement : 0),
    }));
    const capture = pad.setPointerCapture;
    // Untrusted PointerEvents have no browser-managed capture.
    pad.setPointerCapture = () => {};
    try {
      emit('pointerdown');
      checkPosition(0);
      emit('pointermove', 6);
      checkPosition(6);
      if (axis === 'y') assert(qa.snapshot().driveConsole.command === null, 'Lever dead zone did not hold');
      emit('pointermove', -halfRange - 15);
      const min = checkPosition(-halfRange);
      emit('pointermove', halfRange + 15);
      const max = checkPosition(halfRange);
      emit('pointerup');
      await Promise.all(knob.getAnimations().map(animation => animation.finished));
      const released = checkPosition(0);
      results.push({rail: [geometry.x, geometry.y], rest, min, max, released});
    } finally {
      emit('pointercancel');
      pad.setPointerCapture = capture;
    }
  }
  return {view: document.body.dataset.view, size: [game.innerWidth, game.innerHeight],
    alpha: false, steering: results[0], lever: results[1]};
}
