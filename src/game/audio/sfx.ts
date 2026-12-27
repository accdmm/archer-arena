import { loadMuted, saveMuted } from '../storage';
import type { WeaponId } from '../../sim/types';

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
let lastPickupAt = -1;
let lastHurtAt = -1;

const MASTER_GAIN = 0.35;

// ---- Background music (looping, low volume; follows the same mute flag) -----
const BGM_URL = 'audio/bgm.m4a';
const BGM_VOLUME = 0.22;
let bgm: HTMLAudioElement | null = null;

function ensureBgm(): HTMLAudioElement | null {
  if (bgm) return bgm;
  if (typeof Audio === 'undefined') return null;
  try {
    bgm = new Audio(BGM_URL);
    bgm.loop = true;
    bgm.volume = BGM_VOLUME;
    bgm.muted = muted;
    bgm.preload = 'auto';
  } catch {
    bgm = null;
  }
  return bgm;
}

/** Starts (or resumes) the looping BGM; call from a user gesture. */
function startBgm(): void {
  const a = ensureBgm();
  if (!a) return;
  a.muted = muted;
  if (a.paused) void a.play().catch(() => {});
}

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
  startBgm();
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  saveMuted(value);
  const a = ensureBgm();
  if (a) {
    a.muted = value;
    if (!value && a.paused) void a.play().catch(() => {});
  }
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
// ---- Driven "punch" voice: soft-clipped sine thump (ZzFX-style layered synth) ---
let shaperCurve: Float32Array<ArrayBuffer> | null = null;

function driveCurve(): Float32Array<ArrayBuffer> {
  if (shaperCurve) return shaperCurve;
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 2.5);
  }
  shaperCurve = curve;
  return curve;
}

/** Low-frequency punchy thump: sine with a pitch drop, soft-clipped for weight. */
function punch(freq: number, dur: number, vol: number, slideTo: number, delay = 0): void {
  const c = ready();
  if (!c || !master) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
  const gain = c.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, vol), t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const shaper = c.createWaveShaper();
  shaper.curve = driveCurve();
  osc.connect(gain);
  gain.connect(shaper);
  shaper.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    shaper.disconnect();
  };
}

function shootVoice(weapon: WeaponId, v: number): void {
  switch (weapon) {
    case 'shotgun':
      // Boom: low thump + blast noise + short crack.
      noise(0.14, 0.16 * v, 900);
      punch(170, 0.14, 0.16 * v, 60);
      tone(240, 0.08, 'square', 0.07 * v, 90);
      break;
    case 'fireball':
      // Fire whoosh: low noise swoosh + falling sine.
      noise(0.22, 0.12 * v, 300);
      tone(220, 0.2, 'sine', 0.12 * v, 70);
      break;
    case 'boomerang':
      // Whirling wobble: two quick opposing glides.
      tone(360, 0.1, 'triangle', 0.1 * v, 560);
      tone(560, 0.12, 'triangle', 0.08 * v, 340, 0.08);
      break;
    case 'spike':
      // Earth rumble: crushed noise + low saw + thump.
      noise(0.2, 0.09 * v, 260);
      tone(130, 0.22, 'sawtooth', 0.1 * v, 50);
      punch(110, 0.16, 0.12 * v, 50);
      break;
    case 'lightning':
      // Zap: high square drop + crackle noise + echo.
      noise(0.06, 0.12 * v, 2400);
      tone(1500, 0.09, 'square', 0.09 * v, 200);
      tone(900, 0.07, 'square', 0.06 * v, 140, 0.02);
      break;
    case 'frost':
      // Icy chime: glassy sine + bright triangle sparkle.
      tone(1250, 0.1, 'sine', 0.11 * v, 900);
      tone(1900, 0.07, 'triangle', 0.06 * v, 1500, 0.02);
      break;
    case 'laser':
      // Sci-fi pew: rising sweep then falling sweep + hiss.
      tone(300, 0.08, 'square', 0.09 * v, 1600);
      tone(1600, 0.14, 'square', 0.07 * v, 380, 0.07);
      noise(0.1, 0.08 * v, 1800);
      break;
    case 'dart':
      // Light throwing "thwip": fast high whistle + tick.
      tone(1150, 0.055, 'triangle', 0.1 * v, 520);
      noise(0.025, 0.05 * v, 3000);
      break;
    case 'javelin':
      // Heavy spear: airy whoosh + wood thunk.
      noise(0.13, 0.1 * v, 600);
      tone(270, 0.14, 'triangle', 0.09 * v, 130);
      punch(150, 0.1, 0.1 * v, 70);
      break;
    case 'blowdart':
      // Blowpipe puff: tiny filtered noise pop + faint tone.
      noise(0.06, 0.14 * v, 1500);
      tone(760, 0.04, 'sine', 0.05 * v, 320);
      break;
    case 'missile':
      // Launch whoosh: rising saw sweep + airy noise.
      noise(0.18, 0.1 * v, 500);
      tone(180, 0.2, 'sawtooth', 0.08 * v, 430);
      break;
    case 'electro':
      // Electric charge: wobbling low saw + crackle + hum blip.
      tone(150, 0.18, 'sawtooth', 0.09 * v, 230);
      noise(0.12, 0.07 * v, 1200);
      tone(880, 0.06, 'square', 0.05 * v, 520, 0.03);
      break;
    case 'bomb':
      // Toss: hollow thunk + lit-fuse spark.
      tone(140, 0.1, 'sine', 0.12 * v, 70);
      noise(0.04, 0.06 * v, 900);
      tone(950, 0.05, 'triangle', 0.04 * v, 1500, 0.03);
      break;
    case 'bow':
    default:
      // Bowstring twang.
      tone(600, 0.08, 'triangle', 0.14 * v, 240);
      noise(0.03, 0.05 * v, 1600);
      break;
  }
}

export const sfx = {
  /** Weapon-specific shot sounds (each weapon has its own voice); own shots loud, others quiet. */
  shoot(mine: boolean, weapon: WeaponId = 'bow'): void {
    const c = ready();
    if (!c) return;
    if (mine && c.currentTime - lastShootAt < 0.045) return;
    if (!mine && c.currentTime - lastShootAt < 0.08) return;
    lastShootAt = c.currentTime;
    shootVoice(weapon, mine ? 1 : 0.3);
  },
  /** Player's shot lands on an enemy: tight thump + crack; crits add a bright ping. */
  hit(mine: boolean, crit = false): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastHitAt < 0.03) return;
    lastHitAt = c.currentTime;
    if (mine) {
      punch(190, 0.1, 0.2, 55);
      noise(0.035, 0.1, 2000);
      tone(440, 0.06, 'square', 0.09, 160);
      if (crit) {
        tone(1320, 0.12, 'triangle', 0.12, 1760);
        noise(0.05, 0.09, 3000);
      }
    } else {
      tone(240, 0.08, 'square', 0.05, 100);
    }
  },
  /** The player takes a hit: heavier and lower than landing one, with a sawtooth groan. */
  hurt(): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastHurtAt < 0.05) return;
    lastHurtAt = c.currentTime;
    punch(150, 0.16, 0.22, 45);
    noise(0.12, 0.14, 500);
    tone(280, 0.16, 'sawtooth', 0.1, 70);
  },
  /** Kill: sub boom + explosion noise + rising reward chime; pitch rises with the kill combo. */
  kill(pitch: number = 1): void {
    punch(210 * pitch, 0.28, 0.26, 38 * pitch);
    noise(0.22, 0.16, 800);
    noise(0.08, 0.12, 2600, 0.02);
    tone(660 * pitch, 0.12, 'triangle', 0.09, 990 * pitch);
    tone(990 * pitch, 0.16, 'triangle', 0.08, 1320 * pitch, 0.06);
  },
  /** Arrow ricochets off a wall: quick bright tick. */
  bounce(): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastHitAt < 0.03) return;
    lastHitAt = c.currentTime;
    tone(1250, 0.05, 'triangle', 0.07, 760);
    noise(0.02, 0.03, 3000);
  },
  /** Boss enters: low menacing horn + rumble. */
  bossSpawn(): void {
    tone(110, 0.55, 'sawtooth', 0.16, 78);
    tone(165, 0.5, 'sawtooth', 0.09, 118, 0.06);
    punch(90, 0.45, 0.24, 38);
    noise(0.3, 0.08, 400);
  },
  /** Boss fires a radial ring: heavy thump + sweep. */
  bossRing(): void {
    punch(140, 0.25, 0.2, 50);
    noise(0.15, 0.1, 700);
    tone(300, 0.15, 'square', 0.06, 120);
  },
  /** Boss defeated: huge boom + triumphant arpeggio. */
  bossDown(): void {
    punch(200, 0.5, 0.3, 30);
    noise(0.42, 0.2, 600);
    noise(0.1, 0.14, 2400, 0.03);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      tone(freq, 0.24, 'triangle', 0.14, undefined, 0.12 + i * 0.07);
    });
  },
  /** Whoosh for the dash skill. */
  dash(): void {
    noise(0.14, 0.08, 700);
    tone(480, 0.12, 'sine', 0.07, 1100);
  },
  /** C5-E5-G5-C6 triangle arpeggio with a light thump. */
  levelUp(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      tone(freq, 0.22, 'triangle', 0.16, undefined, i * 0.08);
    });
    punch(150, 0.18, 0.12, 70);
  },
  /** Long 400→50 Hz sawtooth fall + noise. */
  die(): void {
    tone(400, 0.6, 'sawtooth', 0.16, 50);
    noise(0.12, 0.08, 1200);
    punch(140, 0.35, 0.2, 35);
  },
  /** Tiny rising blip when the player picks up an exp bean. */
  pickup(): void {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastPickupAt < 0.06) return;
    lastPickupAt = c.currentTime;
    tone(880, 0.05, 'sine', 0.05, 1320);
  },
  /** Soft rising chime when the player heals. */
  heal(): void {
    tone(660, 0.12, 'triangle', 0.1, 990);
  },
  /** Charged release: charge whoosh + thump + the equipped weapon's own voice; full charge adds a ping. */
  charged(charge: number, weapon: WeaponId = 'bow'): void {
    const v = 0.5 + 0.5 * charge;
    tone(520 + 260 * charge, 0.12, 'triangle', 0.16 * v, 180);
    noise(0.05, 0.1 * v, 2200);
    punch(170 + 40 * charge, 0.14, 0.16 * v, 55);
    shootVoice(weapon, 0.85 * v);
    if (charge >= 0.95) tone(1320, 0.16, 'triangle', 0.1, 1760, 0.03);
  },
  /** Melee swing whoosh. */
  melee(): void {
    noise(0.14, 0.1, 900);
    tone(620, 0.1, 'triangle', 0.08, 240);
  },
  /** Reflected bullet: bright metallic clink. */
  parry(): void {
    tone(1320, 0.09, 'triangle', 0.14, 1760);
    tone(880, 0.08, 'square', 0.07, 1320, 0.02);
    noise(0.04, 0.08, 3200);
  },
  /** Bullet destroyed by the swing: dull thud. */
  parryBreak(): void {
    noise(0.06, 0.09, 1400);
    tone(320, 0.08, 'square', 0.07, 140);
  },
};
