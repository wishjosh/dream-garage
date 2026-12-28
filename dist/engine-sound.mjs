// Per-sample six-cylinder GT engine synthesiser and AudioWorklet processor.
// Kept free of imports so Safari and Chrome can load the same file directly in AudioWorklet.
export const ENGINE_WORKLET_NAME = 'dream-garage-engine';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const CYLINDER_BALANCE = [1.04, 0.82, 0.94, 1.07, 0.85, 0.93];
const TWO_PI = Math.PI * 2;

function nextRandom(state) {
  state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

// Fast rational tanh-like soft saturation on [-3.2, 3.2].
function softSaturate(x) {
  const c = x < -3.2 ? -3.2 : x > 3.2 ? 3.2 : x;
  const c2 = c * c;
  return c * (27 + c2) / (27 + 9 * c2);
}

export function createEngineSynth(sampleRate = 44100, {seed = 0x51f15e} = {}) {
  const sr = Math.max(8000, Number(sampleRate) || 44100);
  const dt = 1 / sr;

  // Three short exhaust pipe delay lines scaled to sample rate (~3.85 ms, ~7.10 ms, ~12.15 ms).
  const len1 = Math.max(16, Math.round(sr * 0.00385));
  const len2 = Math.max(24, Math.round(sr * 0.00710));
  const len3 = Math.max(32, Math.round(sr * 0.01215));
  const buf1 = new Float32Array(len1), buf2 = new Float32Array(len2), buf3 = new Float32Array(len3);
  let idx1 = 0, idx2 = 0, idx3 = 0, damp1 = 0, damp2 = 0, damp3 = 0;

  const alphaRpm = 1 - Math.exp(-40 * dt);
  const alphaLoadUp = 1 - Math.exp(-26 * dt);
  const alphaLoadDown = 1 - Math.exp(-15 * dt);
  const alphaShift = 1 - Math.exp(-48 * dt);
  const alphaLevel = 1 - Math.exp(-32 * dt);
  const dcPole = Math.exp(-TWO_PI * 26 * dt);
  const lowShelfAlpha = 1 - Math.exp(-TWO_PI * 215 * dt);
  const airLowAlpha = 1 - Math.exp(-TWO_PI * 720 * dt);
  const airHighAlpha = 1 - Math.exp(-TWO_PI * 210 * dt);
  const dampAlpha = 1 - Math.exp(-TWO_PI * 1550 * dt);

  const rng = {seed: (seed ^ 0x9e3779b9) >>> 0};

  let targetRpm = 1050, targetLoad = 0, targetShift = 0, targetSurge = 0, targetCutoff = 3200, targetLevel = 0;
  let rpm = 1050, load = 0, shift = 0, surge = 0, cutoff = 2200, level = 0;
  let cyclePhase = 0, lastCyl = -1, cylRough = 1, wander = 0;
  let airLp = 0, airHp = 0, dcX = 0, dcY = 0, lowLp = 0, outLp1 = 0, outLp2 = 0;

  function setTargets(next = {}) {
    if (Number.isFinite(next.rpm)) targetRpm = clamp(next.rpm, 700, 9000);
    if (Number.isFinite(next.load)) targetLoad = clamp(next.load, 0, 1);
    if (Number.isFinite(next.shift)) targetShift = clamp(next.shift, 0, 1);
    if (Number.isFinite(next.surge)) targetSurge = clamp(next.surge, 0, 1);
    if (Number.isFinite(next.cutoff)) targetCutoff = clamp(next.cutoff, 700, 5500);
    if (Number.isFinite(next.level)) targetLevel = clamp(next.level, 0, 1.5);
  }

  function step() {
    rpm += (targetRpm - rpm) * alphaRpm;
    load += (targetLoad - load) * (targetLoad > load ? alphaLoadUp : alphaLoadDown);
    shift += (targetShift - shift) * alphaShift;
    surge += (targetSurge - surge) * alphaLevel;
    level += (targetLevel - level) * alphaLevel;
    cutoff += (targetCutoff - cutoff) * alphaLevel;

    const rpmNorm = clamp((rpm - 1000) / 6600, 0, 1);
    const idlePresence = clamp(1 - (rpm - 1080) / 850, 0, 1);
    const effLoad = clamp(Math.max(load, 0.24 * idlePresence), 0, 1);

    // Organic idle micro-wander fades out once revs climb.
    const white = nextRandom(rng) * 2 - 1;
    wander += (white - wander) * 0.0018;
    const jitteredRpm = rpm * (1 + wander * 0.014 * (0.25 + 0.75 * idlePresence));

    // Four-stroke cycle frequency = rpm / 120; six firings per cycle = rpm / 20 Hz.
    cyclePhase += (jitteredRpm / 120) * dt;
    if (cyclePhase >= 1) cyclePhase -= Math.floor(cyclePhase);

    const scaled = cyclePhase * 6;
    const cyl = scaled | 0;
    const p = scaled - cyl;
    if (cyl !== lastCyl) {
      lastCyl = cyl;
      cylRough = 1 + (nextRandom(rng) * 2 - 1) * (0.025 + 0.085 * effLoad);
    }

    // Smooth zero-DC asymmetric combustion pulse: rounded puff off-throttle, steep hit under load.
    const q = 1 - p, q2 = q * q;
    const pulseOff = 6.75 * p * q2 - 0.5625;
    const pulseOn = 12.2 * p * q2 * q2 - 0.4067;
    const pulse = (pulseOff + (pulseOn - pulseOff) * effLoad) * CYLINDER_BALANCE[cyl] * cylRough;

    // Phase-locked engine orders computed from a single sin/cos pair.
    const phi = TWO_PI * cyclePhase;
    const s1 = Math.sin(phi), c1 = Math.cos(phi);
    const s2 = 2 * s1 * c1, c2 = c1 * c1 - s1 * s1;
    const s3 = s2 * c1 + c2 * s1, c3 = c2 * c1 - s2 * s1;
    const s6 = 2 * s3 * c3, c6 = c3 * c3 - s3 * s3;
    const s9 = s6 * c3 + c6 * s3;
    const s12 = 2 * s6 * c6, c12 = c6 * c6 - s6 * s6;
    const s18 = s12 * c6 + c12 * s6;

    // Low orders swell under throttle for chest fullness; high orders tighten near the red line.
    const lowBody = (0.04 + 0.24 * effLoad * (1 - 0.35 * rpmNorm)) * s2 + (0.05 + 0.26 * effLoad * (1 - 0.30 * rpmNorm)) * s3;
    const coreTone = (0.30 + 0.22 * effLoad) * s6 + (0.24 + 0.16 * effLoad) * s12;
    const highSing = rpmNorm * ((0.12 + 0.24 * effLoad) * s9 + (0.09 + 0.22 * effLoad) * s18);

    // Band-limited induction airflow roar under heavy throttle.
    airLp += (white - airLp) * airLowAlpha;
    airHp += (airLp - airHp) * airHighAlpha;
    const induction = (airLp - airHp) * effLoad * (0.08 + 0.18 * rpmNorm);

    const rawEngine = pulse * (0.38 + 0.48 * effLoad) + lowBody + coreTone + highSing + induction;
    const drive = 0.95 + 1.35 * effLoad;
    const shaped = softSaturate(rawEngine * drive + 0.15 * effLoad * rawEngine * rawEngine) / (0.88 + 0.30 * effLoad);

    // Three parallel damped exhaust pipe delay resonators fed by the engine pulses.
    const shiftCut = 1 - 0.18 * shift;
    const engineGain = (0.38 + 0.62 * Math.pow(effLoad, 0.85)) * (0.68 + 0.58 * rpmNorm) * shiftCut;
    const pipeIn = shaped * engineGain;

    const r1 = buf1[idx1], r2 = buf2[idx2], r3 = buf3[idx3];
    damp1 += (r1 - damp1) * dampAlpha;
    damp2 += (r2 - damp2) * dampAlpha;
    damp3 += (r3 - damp3) * dampAlpha;
    const fb = 0.13 + 0.08 * effLoad;
    buf1[idx1] = pipeIn + damp1 * fb;
    buf2[idx2] = pipeIn * 0.9 + damp2 * (fb * 0.92);
    buf3[idx3] = pipeIn * 0.8 + damp3 * (fb * 0.85);
    if (++idx1 >= len1) idx1 = 0;
    if (++idx2 >= len2) idx2 = 0;
    if (++idx3 >= len3) idx3 = 0;

    const resonated = pipeIn * 0.68 + (damp1 * 0.40 - damp2 * 0.28 + damp3 * 0.32) * 0.34;

    // DC blocker + load-dependent low-frequency shelf (fuller bass on power, thinner on overrun).
    const dcOut = resonated - dcX + dcPole * dcY;
    dcX = resonated;
    dcY = dcOut;

    lowLp += (dcOut - lowLp) * lowShelfAlpha;
    // The extra push after an upshift adds more low end.
    const bassShelf = -0.28 + 0.72 * effLoad * (1 - 0.42 * rpmNorm) + 0.45 * surge;
    const shelved = dcOut + lowLp * bassShelf;

    // Smooth two-pole low-pass keeps prolonged racing free of harsh high fizz.
    const viewScale = clamp(cutoff / 3600, 0.45, 1.15);
    const dynamicHz = clamp((980 + 820 * effLoad + 920 * rpmNorm) * viewScale, 680, 2800);
    const lpAlpha = 1 - Math.exp(-TWO_PI * dynamicHz * dt);
    outLp1 += (shelved - outLp1) * lpAlpha;
    outLp2 += (outLp1 - outLp2) * lpAlpha;

    return softSaturate(outLp2 * 1.15) * level;
  }

  function render(output) {
    for (let i = 0; i < output.length; i++) output[i] = step();
    return output;
  }

  return {
    setTargets,
    step,
    render,
    stats() {
      return {rpm, load, level};
    },
  };
}

if (typeof AudioWorkletProcessor === 'function' && typeof registerProcessor === 'function') {
  class DreamGarageEngineProcessor extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [
        {name: 'rpm', defaultValue: 1050, minValue: 600, maxValue: 9500, automationRate: 'k-rate'},
        {name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'},
        {name: 'shift', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'},
        {name: 'surge', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'},
        {name: 'cutoff', defaultValue: 3200, minValue: 600, maxValue: 6000, automationRate: 'k-rate'},
        {name: 'level', defaultValue: 0, minValue: 0, maxValue: 1.5, automationRate: 'k-rate'},
      ];
    }
    constructor() {
      super();
      this.synth = createEngineSynth(sampleRate);
      this.stopped = false;
      this.port.onmessage = event => {
        if (event.data === 'stop') this.stopped = true;
      };
    }
    process(_, outputs, parameters) {
      if (this.stopped) return false;
      const out = outputs[0]?.[0];
      if (!out) return true;
      this.synth.setTargets({
        rpm: parameters.rpm[0],
        load: parameters.load[0],
        shift: parameters.shift[0],
        surge: parameters.surge[0],
        cutoff: parameters.cutoff[0],
        level: parameters.level[0],
      });
      this.synth.render(out);
      return true;
    }
  }
  registerProcessor(ENGINE_WORKLET_NAME, DreamGarageEngineProcessor);
}
