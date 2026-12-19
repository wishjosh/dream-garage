import test from 'node:test';
import assert from 'node:assert/strict';
import {CRACKLE_MIN_RPM, ENGINE_WORKLET_NAME, createCrackleState, createEngineSynth, stepCrackle} from '../dist/engine-sound.mjs';
import {createDrivingSound, drivingSoundState} from '../dist/driving-sound.mjs';

function bandMetrics(samples, sampleRate) {
  let sum = 0, peak = 0, lowLp = 0, lowSum = 0, crossings = 0;
  const lowAlpha = 1 - Math.exp(-2 * Math.PI * 240 / sampleRate);
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    assert.ok(Number.isFinite(x) && Math.abs(x) <= 1, `finite bounded sample at ${i}: ${x}`);
    sum += x * x;
    peak = Math.max(peak, Math.abs(x));
    lowLp += (x - lowLp) * lowAlpha;
    lowSum += lowLp * lowLp;
    if (i > 0 && samples[i - 1] <= 0 && x > 0) crossings++;
  }
  return {
    rms: Math.sqrt(sum / samples.length),
    peak,
    lowRms: Math.sqrt(lowSum / samples.length),
    zeroCrossHz: crossings / (samples.length / sampleRate),
  };
}

test('drivingSoundState exposes rpm, load contrast and gear-shift unloading', () => {
  const box = {gear: 3, rpm: 5600, shifting: false, shifts: 2, downs: 0};
  const onGas = drivingSoundState({active: true, throttle: true, player: {speed: 31, forwardSpeed: 31, gearbox: box}});
  const offGas = drivingSoundState({active: true, throttle: false, player: {speed: 31, forwardSpeed: 31, gearbox: box}});
  const midShift = drivingSoundState({active: true, throttle: true, player: {speed: 31, forwardSpeed: 31, gearbox: {...box, shifting: true}}});

  assert.equal(onGas.rpm, 5600);
  assert.equal(onGas.load, 1);
  assert.equal(offGas.load, 0);
  assert.ok(midShift.load > 0.4 && midShift.load < 0.8);
  assert.ok(onGas.engine > offGas.engine && midShift.engine < onGas.engine);
});

test('synthesised engine is louder, fuller in the low end under load, and climbs in pitch across revs', () => {
  const sr = 44100;
  const renderSteady = (rpm, load, shift = 0) => {
    const synth = createEngineSynth(sr);
    synth.setTargets({rpm, load, throttle: load > 0.5, shift, cutoff: 3600, level: 0.3});
    for (let i = 0; i < 8000; i++) synth.step();
    return bandMetrics(synth.render(new Float32Array(Math.round(sr * 0.5))), sr);
  };

  const power = renderSteady(4800, 1);
  const coast = renderSteady(4800, 0);
  const shiftCut = renderSteady(4800, 0.12, 1);
  assert.ok(power.rms > coast.rms * 3, `on-throttle rms ${power.rms} vs coast ${coast.rms}`);
  assert.ok(power.lowRms > coast.lowRms * 3.5, `on-throttle low end ${power.lowRms} vs coast ${coast.lowRms}`);
  assert.ok(shiftCut.rms < power.rms * 0.4, `shift cut rms ${shiftCut.rms} vs power ${power.rms}`);

  const idle = renderSteady(1050, 0);
  const mid = renderSteady(3800, 1);
  const redline = renderSteady(7500, 1);
  assert.ok(idle.rms > 0.01, 'idle remains audible and pulsing');
  assert.ok(idle.zeroCrossHz < mid.zeroCrossHz && mid.zeroCrossHz < redline.zeroCrossHz,
    `pitch progression ${idle.zeroCrossHz} < ${mid.zeroCrossHz} < ${redline.zeroCrossHz}`);
});

test('lift-off above 4,500 rpm schedules sparse exhaust crackle while low rpm and upshifts do not', () => {
  const high = createCrackleState({seed: 42});
  for (let i = 0; i < 20; i++) stepCrackle(high, {rpm: 6800, throttle: true, dt: 1 / 60});
  let popFrames = 0, activeFrames = 0;
  for (let i = 0; i < 60; i++) {
    const out = stepCrackle(high, {rpm: 6600 - i * 20, throttle: false, dt: 1 / 60});
    if (out.active) activeFrames++;
    if (out.pop > 0) popFrames++;
  }
  assert.equal(high.events, 1);
  assert.ok(popFrames >= 3 && popFrames <= 8, `sparse irregular pops: ${popFrames} in 60 frames`);
  assert.ok(activeFrames >= 18 && activeFrames <= 50, `crackle window ~0.3-0.8 s: ${activeFrames / 60}s`);
  assert.equal(stepCrackle(high, {rpm: 5000, throttle: false, dt: 1 / 60}).active, false, 'crackle finishes cleanly');

  const low = createCrackleState({seed: 42});
  for (let i = 0; i < 20; i++) stepCrackle(low, {rpm: CRACKLE_MIN_RPM - 300, throttle: true, dt: 1 / 60});
  for (let i = 0; i < 60; i++) stepCrackle(low, {rpm: 4000, throttle: false, dt: 1 / 60});
  assert.equal(low.events, 0);
  assert.equal(low.pops, 0);

  const shifting = createCrackleState({seed: 42});
  for (let i = 0; i < 20; i++) stepCrackle(shifting, {rpm: 7500, throttle: true, dt: 1 / 60});
  for (let i = 0; i < 10; i++) stepCrackle(shifting, {rpm: 6000, throttle: true, shifting: true, dt: 1 / 60});
  assert.equal(shifting.events, 0, 'upshift cut does not trigger lift-off crackle');
});

test('createDrivingSound uses AudioWorklet when available and falls back to ScriptProcessor(>=1024) on failure', async () => {
  const param = (initial = 0) => ({
    value: initial,
    setTargetAtTime(v) { this.value = v; },
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
  });
  const baseNode = () => ({
    connect(d) { return d; },
    disconnect() {},
    gain: param(),
    frequency: param(),
    Q: param(),
    threshold: param(),
    knee: param(),
    ratio: param(),
  });
  const makeContext = ({workletOk, withScript}) => {
    const scripts = [];
    return {
      scripts,
      context: {
        state: 'running',
        sampleRate: 44100,
        currentTime: 0,
        destination: baseNode(),
        audioWorklet: {
          async addModule() {
            if (!workletOk) throw Error('Worklet blocked');
          },
        },
        createGain: baseNode,
        createBiquadFilter: baseNode,
        createDynamicsCompressor: baseNode,
        createBuffer: (_, n) => ({getChannelData: () => new Float32Array(n)}),
        createBufferSource: () => ({...baseNode(), playbackRate: param(1), start() {}, stop() {}}),
        ...(withScript ? {
          createScriptProcessor(size, ins, outs) {
            const sp = {...baseNode(), bufferSize: size, ins, outs, onaudioprocess: null};
            scripts.push(sp);
            return sp;
          },
        } : {}),
        async resume() {},
        async close() {},
        async decodeAudioData() { return {}; },
      },
    };
  };

  // 1. AudioWorklet path
  const workletMessages = [];
  let workletParams = null;
  const w = makeContext({workletOk: true, withScript: true});
  const workletAudio = createDrivingSound({
    contextFactory: () => w.context,
    fetchAudio: async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(1)}),
    workletNodeFactory: (_, name) => {
      assert.equal(name, ENGINE_WORKLET_NAME);
      workletParams = new Map(['rpm', 'load', 'throttle', 'shift', 'surge', 'cutoff', 'level', 'blip'].map(k => [k, param()]));
      return {...baseNode(), parameters: workletParams, port: {postMessage(m) { workletMessages.push(m); }}};
    },
  });
  const driveState = {active: true, throttle: true, player: {speed: 32, forwardSpeed: 32, gearbox: {gear: 3, rpm: 6100, shifting: false, shifts: 2, downs: 0}}};
  workletAudio.update(driveState);
  await workletAudio.unlock();
  assert.equal(workletAudio.stats().engineMode, 'worklet');
  assert.equal(workletParams.get('rpm').value, 6100);
  assert.equal(workletParams.get('load').value, 1);
  workletAudio.stop();
  assert.deepEqual(workletMessages, ['stop']);
  workletAudio.dispose();

  // 2. Graceful fallback to ScriptProcessor when AudioWorklet addModule rejects
  const f = makeContext({workletOk: false, withScript: true});
  const fallbackAudio = createDrivingSound({
    contextFactory: () => f.context,
    fetchAudio: async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(1)}),
  });
  fallbackAudio.update(driveState);
  await fallbackAudio.unlock();
  assert.equal(fallbackAudio.stats().engineMode, 'script');
  assert.equal(f.scripts.length, 1);
  assert.ok(f.scripts[0].bufferSize >= 1024);
  const block = new Float32Array(f.scripts[0].bufferSize);
  f.scripts[0].onaudioprocess({outputBuffer: {getChannelData: () => block}});
  assert.ok(block.some(v => Math.abs(v) > 0.01), 'fallback processor renders live engine audio');
  fallbackAudio.stop();
  assert.equal(f.scripts[0].onaudioprocess, null, 'fallback callback detached on stop');
  fallbackAudio.dispose();
});
