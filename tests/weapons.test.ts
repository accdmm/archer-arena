import { describe, expect, test } from 'vitest';
import {
  ARROW_RANGE,
  ARROW_SPEED,
  BOOMERANG_DAMAGE_RATIO,
  BOOMERANG_SPEED,
  BURN_DURATION,
  FIREBALL_DAMAGE_RATIO,
  FIREBALL_SPEED_RATIO,
  SHOTGUN_DAMAGE_RATIO,
  SHOTGUN_RANGE_RATIO,
  SHOTGUN_SPREAD,
  SPIKE_DAMAGE_RATIO,
  SPIKE_RANGE_RATIO,
  SPIKE_SPEED,
} from '../src/sim/config';
import { stepMatch } from '../src/sim/match';
import type { Archer, MatchState, SpikeWave } from '../src/sim/types';
import { applyUpgrade } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addTarget(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const target = makeTestArcher({
    id,
    name: `AI ${id}`,
    isBot: true,
    x: 1000,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(target);
  return target;
}

function addSpike(state: MatchState, o: Partial<SpikeWave> = {}): SpikeWave {
  const spike: SpikeWave = {
    id: 9000 + state.spikes.length,
    ownerId: 0,
    x: 820,
    y: 450,
    vx: SPIKE_SPEED,
    vy: 0,
    rangeLeft: ARROW_RANGE * SPIKE_RANGE_RATIO,
    damage: 25,
    radius: 30,
    hitIds: [],
    explosive: 0,
    slow: 0,
    lifesteal: 0,
    poison: 0,
    burn: 0,
    stun: 0,
    knockback: 0,
    crit: 0,
    chain: 0,
    throughWall: 0,
    homing: 0,
    ...o,
  };
  state.spikes.push(spike);
  return spike;
}

describe('weapon: spike (地刺)', () => {
  test('equipping the spike card fires a spike wave instead of arrows', () => {
    const state = soloState();
    const p = state.archers[0];
    expect(p.weapon).toBe('bow');
    applyUpgrade(p, 'wSpike');
    expect(p.weapon).toBe('spike');
    addTarget(state);
    stepMatch(state, ZERO);

    expect(state.arrows).toHaveLength(0);
    expect(state.spikes).toHaveLength(1);
    const spike = state.spikes[0];
    expect(spike.ownerId).toBe(0);
    expect(spike.damage).toBeCloseTo(25 * SPIKE_DAMAGE_RATIO);
    expect(Math.hypot(spike.vx, spike.vy)).toBeCloseTo(SPIKE_SPEED);
    expect(spike.rangeLeft).toBeCloseTo(ARROW_RANGE * SPIKE_RANGE_RATIO - SPIKE_SPEED / 60);
    expect(state.events.some((e) => e.type === 'shot' && e.archerId === 0)).toBe(true);
  });

  test('spikes pass through obstacles and hit enemies hiding behind walls', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    state.obstacles.push({ x: 880, y: 400, w: 60, h: 100 }); // wall between spike and targets
    const behind = addTarget(state, { x: 980, y: 450 });
    const farther = addTarget(state, { x: 1060, y: 450 });
    addSpike(state);
    stepN(state, ZERO, 35);
    expect(behind.hp).toBeCloseTo(75);
    expect(farther.hp).toBeCloseTo(75);
    // pierces everything and keeps travelling through the wall
    expect(state.spikes).toHaveLength(1);
    expect(state.spikes[0].x).toBeGreaterThan(1080);
  });

  test('a spike wave hits each enemy only once and ends after its range', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { x: 950, y: 450 });
    addSpike(state);
    stepN(state, ZERO, 40); // spike ran its full range through the target
    expect(target.hp).toBeCloseTo(75);
    expect(state.spikes).toHaveLength(0);
  });

  test('spike waves respect shields and carry on-hit statuses/knockback', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const shielded = addTarget(state, { x: 930, y: 450, shield: 1 });
    const poisoned = addTarget(state, { x: 1040, y: 450 });
    addSpike(state, { poison: 1, knockback: 30 });
    stepN(state, ZERO, 80); // world + the smooth knockback slide
    expect(shielded.hp).toBe(100);
    expect(shielded.shield).toBe(0);
    expect(shielded.poisonStacks).toBe(0);
    expect(poisoned.poisonStacks).toBe(1);
    expect(poisoned.x).toBeCloseTo(1040 + 30, 0);
  });
});

describe('weapon: boomerang (回旋镖)', () => {
  test('flies out, turns back at its range and is caught by the owner', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wBoomerang');
    addTarget(state, { x: 950, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    p.fireCooldown = 9999; // keep only this boomerang alive
    const boom = state.arrows[0];
    expect(boom.look).toBe('boom');
    expect(Math.hypot(boom.vx, boom.vy)).toBeCloseTo(BOOMERANG_SPEED);
    expect(boom.damage).toBeCloseTo(25 * BOOMERANG_DAMAGE_RATIO);
    expect(boom.boomPhase).toBe('out');
    expect(boom.rangeLeft).toBeCloseTo(ARROW_RANGE * 0.9 - BOOMERANG_SPEED / 60);

    stepN(state, ZERO, 80); // fly out ~0.4s then home back to the owner
    expect(state.arrows).toHaveLength(0);
  });

  test('hits a target once on the way out and once on the way back', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wBoomerang');
    const target = addTarget(state, { x: 950, y: 450 });
    stepMatch(state, ZERO); // fires
    expect(state.arrows).toHaveLength(1);
    p.fireCooldown = 9999; // only one boomerang
    stepN(state, ZERO, 80);
    expect(target.hp).toBeCloseTo(100 - 2 * 25 * BOOMERANG_DAMAGE_RATIO);
    expect(state.arrows).toHaveLength(0);
  });

  test('passes over obstacles', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wBoomerang');
    // Beyond the target so the line of sight stays clear; the boomerang flies
    // out past the target and crosses the obstacle both ways unharmed.
    state.obstacles.push({ x: 1000, y: 400, w: 60, h: 100 });
    const target = addTarget(state, { x: 980, y: 450 });
    stepMatch(state, ZERO);
    p.fireCooldown = 9999; // only one boomerang
    stepN(state, ZERO, 80);
    expect(target.hp).toBeCloseTo(100 - 2 * 25 * BOOMERANG_DAMAGE_RATIO);
  });
});

describe('weapon: shotgun (散弹)', () => {
  test('fires a fan of 3 pellets at 55% damage with a shorter range', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wShotgun');
    addTarget(state);
    stepMatch(state, ZERO);

    expect(state.arrows).toHaveLength(3);
    const angles = state.arrows.map((a) => Math.atan2(a.vy, a.vx)).sort((a, b) => a - b);
    expect(angles[0]).toBeCloseTo(-SHOTGUN_SPREAD / 2, 5);
    expect(angles[1]).toBeCloseTo(0, 5);
    expect(angles[2]).toBeCloseTo(SHOTGUN_SPREAD / 2, 5);
    for (const a of state.arrows) {
      expect(a.look).toBe('pellet');
      expect(a.damage).toBeCloseTo(25 * SHOTGUN_DAMAGE_RATIO);
      expect(a.rangeLeft).toBeCloseTo(ARROW_RANGE * SHOTGUN_RANGE_RATIO - ARROW_SPEED / 60);
    }
  });

  test('multishot adds one more pellet', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wShotgun');
    applyUpgrade(p, 'multishot');
    addTarget(state);
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(4);
  });
});

describe('weapon: fireball (火球)', () => {
  test('is slower, deals 150% damage, always explodes and ignites the target', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wFireball');
    const target = addTarget(state, { x: 950, y: 450 });
    const near = addTarget(state, { x: 950, y: 520 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    p.fireCooldown = 9999; // only this fireball matters
    const ball = state.arrows[0];
    expect(ball.look).toBe('fireball');
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(ARROW_SPEED * FIREBALL_SPEED_RATIO);
    expect(ball.damage).toBeCloseTo(25 * FIREBALL_DAMAGE_RATIO);
    expect(ball.explosive).toBeCloseTo(0.5);
    expect(ball.burn).toBe(1);

    let guard = 0;
    while (target.burnStacks === 0 && guard < 60) {
      stepMatch(state, ZERO);
      guard++;
    }
    expect(guard).toBeLessThan(60);
    expect(target.hp).toBeCloseTo(100 - 25 * FIREBALL_DAMAGE_RATIO);
    expect(target.burnStacks).toBe(1);
    expect(target.burnTimer).toBeCloseTo(BURN_DURATION, 5);
    expect(state.events.some((e) => e.type === 'explode')).toBe(true);
    expect(near.hp).toBeCloseTo(100 - 25 * FIREBALL_DAMAGE_RATIO * 0.5);

    // The burn keeps ticking: 1 stack = 6 dps for 2.5s.
    stepN(state, ZERO, 60);
    expect(target.hp).toBeCloseTo(100 - 25 * FIREBALL_DAMAGE_RATIO - 6, 1);
  });
});

describe('weapon: lightning (雷电)', () => {
  test('fires a fast bolt that stuns the target briefly', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wLightning');
    const target = addTarget(state, { x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    const bolt = state.arrows[0];
    expect(bolt.look).toBe('bolt');
    expect(Math.hypot(bolt.vx, bolt.vy)).toBeCloseTo(ARROW_SPEED * 1.8);
    expect(bolt.damage).toBeCloseTo(25 * 1.1);
    expect(bolt.stun).toBeCloseTo(0.25);
    p.fireCooldown = 9999; // freeze further shots
    let guard = 0;
    while (target.stunTimer === 0 && guard < 30) {
      stepMatch(state, ZERO);
      guard++;
    }
    expect(guard).toBeLessThan(30);
    expect(target.hp).toBeCloseTo(100 - 25 * 1.1);
    expect(target.stunTimer).toBeGreaterThan(0);
  });
});
