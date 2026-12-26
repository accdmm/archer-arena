import { loadMuted, saveMuted } from '../storage';

/**
 * Hand-written WebAudio synth (no audio assets), modelled after the open-source
 * archers clone's client/audio.ts: tone() + noise() voices into a 0.35 master gain.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = loadMuted();
let lastShootAt = -1;
let lastHitAt = -1;

const MASTER_GAIN = 0.35;

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const ctor: typeof AudioContext | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) return null;
  try {
    ctx = new ctor();
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

/** Must be called from a user gesture (pointerdown / keydown) to allow playback. */
export function unlockAudio(): void {
  const c = ensureContext();
  if (c && c.state === 'suspended') void c.resume();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  saveMuted(value);
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

function ready(): AudioContext | null {
  if (muted || !ctx || !master) return null;
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  slideTo?: number,
  delay = 0,
): void {
  const c = ready();
  if (!c || !master) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
  }
  gain.gain.setValueAtTime(Math.max(0.0001, vol), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

function noise(dur: number, vol: number, highpass = 800, delay = 0): void {
  const c = ready();
  if (!c || !master) return;
  if (!noiseBuffer) {
    const len = Math.floor(c.sampleRate);
    noiseBuffer = c.createBuffer(1, len, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = highpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, vol), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.02);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

/** The five SFX agreed with the user (params ported from the archers clone). */
export const sfx = {
  /** 520→220 Hz triangle blip; own shots louder than other archers'. */
  shoot(mine: boolean): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastShootAt < 0.045) return;
    lastShootAt = c.currentTime;
    tone(520, 0.07, 'triangle', mine ? 0.12 : 0.035, 220);
  },
  /** 300→120 Hz square tick. */
  hit(): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastHitAt < 0.03) return;
    lastHitAt = c.currentTime;
    tone(300, 0.06, 'square', 0.05, 120);
  },
  /** High-pass noise burst + 180→60 Hz sawtooth thump. */
  kill(): void {
    noise(0.12, 0.08, 1200);
    tone(180, 0.12, 'sawtooth', 0.05, 60);
  },
  /** C5-E5-G5-C6 triangle arpeggio. */
  levelUp(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      tone(freq, 0.22, 'triangle', 0.14, undefined, i * 0.08);
    });
  },
  /** Long 400→50 Hz sawtooth fall + noise. */
  die(): void {
    tone(400, 0.6, 'sawtooth', 0.15, 50);
    noise(0.12, 0.08, 1200);
  },
};
