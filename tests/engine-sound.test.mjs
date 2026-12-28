import test from 'node:test';
import assert from 'node:assert/strict';
import {ENGINE_WORKLET_NAME, createEngineSynth} from '../dist/engine-sound.mjs';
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
    synth.setTargets({rpm, load, shift, cutoff: 3600, level: 0.3});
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

test('letting go at high revs only fades the engine: nothing knocks or crackles', () => {
  const sr = 44100, synth = createEngineSynth(sr), block = () => synth.render(new Float32Array(Math.round(sr * 0.02)));
  synth.setTargets({rpm: 7200, load: 1, throttle: true, cutoff: 3600, level: 0.3});
  for (let i = 0; i < 25; i++) block();
  const before = bandMetrics(block(), sr).peak;
  synth.setTargets({load: 0, throttle: false});
  let last = before;
  for (let i = 0; i < 50; i++) {
    synth.setTargets({rpm: 7200 - i * 40});
    const {peak} = bandMetrics(block(), sr);
    assert.ok(peak < last * 1.25, `block ${i} jumps from ${last} to ${peak}`);
    last = Math.max(peak, before * 0.12);
  }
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
    const scripts = [], sources = [];
    return {
      scripts,
      sources,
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
        createBufferSource: () => {
          const source = {...baseNode(), playbackRate: param(1), start() {}, stop() {}};
          sources.push(source);
          return source;
        },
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
      workletParams = new Map(['rpm', 'load', 'shift', 'surge', 'cutoff', 'level'].map(k => [k, param()]));
      return {...baseNode(), parameters: workletParams, port: {postMessage(m) { workletMessages.push(m); }}};
    },
  });
  const driveState = {active: true, throttle: true, player: {speed: 32, forwardSpeed: 32, gearbox: {gear: 3, rpm: 6100, shifting: false, shifts: 2, downs: 0}}};
  workletAudio.update(driveState);
  await workletAudio.unlock();
  assert.equal(workletAudio.stats().engineMode, 'worklet');
  assert.equal(workletParams.get('rpm').value, 6100);
  assert.equal(workletParams.get('load').value, 1);
  const running = w.sources.length, gear = driveState.player.gearbox;
  for (const change of [{shifts: 3}, {shifts: 3, shifting: true}, {shifts: 3}, {shifts: 3, downs: 1}]) {
    workletAudio.update({...driveState, player: {...driveState.player, gearbox: {...gear, ...change}}});
  }
  assert.equal(w.sources.length, running, 'changing gear up or down plays no extra knock');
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
