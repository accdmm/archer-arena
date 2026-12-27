import { describe, expect, test } from 'vitest';
import { ARROW_SPEED, SPLIT_ANGLE, SPLIT_RANGE } from '../src/sim/config';
import { stepMatch } from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

/** Adds a passive bot target (never shoots, never thinks). */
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

let nextArrowId = 7000;
function addArrow(state: MatchState, o: Partial<Arrow> = {}): Arrow {
  const arrow: Arrow = {
    id: nextArrowId++,
    ownerId: 0,
    x: 900,
    y: 450,
    vx: ARROW_SPEED,
    vy: 0,
    damage: 25,
    pierce: 0,
    ricochet: 0,
    rangeLeft: 520,
    hitIds: [],
    explosive: 0,
    split: 0,
    slow: 0,
    lifesteal: 0,
    isSplit: false,
    look: 'arrow',
    boomPhase: 'out',
    hitIdsBack: [],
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
  state.arrows.push(arrow);
  return arrow;
}

describe('explosive arrow', () => {
  test('deals 50% splash damage to other archers within 100 units', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const direct = addTarget(state, { hp: 100 });
    const near = addTarget(state, { x: 1000, y: 520, hp: 100 });
    const far = addTarget(state, { x: 1220, y: 450, hp: 100 });
    addArrow(state, { explosive: 0.5 });
    stepN(state, ZERO, 10);

    expect(direct.hp).toBe(75);
    expect(near.hp).toBeCloseTo(87.5);
    expect(far.hp).toBe(100);
    expect(state.events.some((e) => e.type === 'explode' && e.radius === 100)).toBe(true);
    expect(
      state.events.some((e) => e.type === 'hit' && e.archerId === near.id && e.damage === 12.5),
    ).toBe(true);
  });

  test('splash kills credit the killer and grant kill exp', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const direct = addTarget(state, { hp: 10 });
    const near = addTarget(state, { x: 1000, y: 520, hp: 10 });
    addArrow(state, { explosive: 0.5 });
    stepN(state, ZERO, 10);

    expect(direct.alive).toBe(false);
    expect(near.alive).toBe(false);
    expect(player.kills).toBe(2);
    expect(state.events.filter((e) => e.type === 'expGain' && e.archerId === 0)).toHaveLength(2);
    expect(player.level).toBe(2);
  });
});

describe('split arrow', () => {
  test('spawns 2 half-damage arrows at ±45° that cannot hit the same target again', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { hp: 100 });
    addArrow(state, { split: 2 });
    stepN(state, ZERO, 8);

    expect(target.hp).toBe(75);
    expect(state.arrows).toHaveLength(2);
    const angles = state.arrows.map((a) => Math.atan2(a.vy, a.vx)).sort((a, b) => a - b);
    expect(angles[0]).toBeCloseTo(-SPLIT_ANGLE, 5);
    expect(angles[1]).toBeCloseTo(SPLIT_ANGLE, 5);
    for (const a of state.arrows) {
      expect(a.isSplit).toBe(true);
      expect(a.damage).toBeCloseTo(12.5);
      expect(a.split).toBe(0);
      expect(a.rangeLeft).toBeLessThanOrEqual(SPLIT_RANGE);
      expect(a.hitIds).toContain(target.id);
    }

    stepN(state, ZERO, 30);
    expect(target.hp).toBe(75);
  });
});

describe('slow arrow', () => {
  test('slows the target by 30% for 1.5s', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { hp: 100, intentX: 1 });
    addArrow(state, { slow: 0.3 });

    let guard = 0;
    while (target.slowTimer <= 0 && guard < 30) {
      stepMatch(state, ZERO);
      guard++;
    }
    expect(guard).toBeLessThan(30);
    expect(target.slowTimer).toBeCloseTo(1.5, 5);
    expect(target.slowRatio).toBeCloseTo(0.3);
    expect(target.hp).toBe(75);

    const x0 = target.x;
    stepN(state, ZERO, 30); // 0.5s while slowed
    expect(target.x - x0).toBeCloseTo(210 * 0.7 * 0.5, 1);

    stepN(state, ZERO, 60);
    expect(target.slowTimer).toBe(0);
    expect(target.slowRatio).toBe(0);
    const x1 = target.x;
    stepN(state, ZERO, 30);
    expect(target.x - x1).toBeCloseTo(210 * 0.5, 1);
  });
});

describe('lifesteal arrow', () => {
  test('heals the owner for 15% of the damage dealt', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    player.hp = 50;
    const target = addTarget(state, { hp: 100 });
    addArrow(state, { lifesteal: 0.15 });
    stepN(state, ZERO, 10);

    expect(target.hp).toBe(75);
    expect(player.hp).toBeCloseTo(53.75);
  });
});

describe('shield', () => {
  test('a layer blocks one hit and recharges every 10 seconds up to shieldMax', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const target = addTarget(state, { hp: 100, shield: 1, stacks: { shield: 1 } });
    expect(target.stats.shieldMax).toBe(2);

    addArrow(state);
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(100);
    expect(target.shield).toBe(0);
    expect(state.arrows).toHaveLength(0);
    expect(state.events.some((e) => e.type === 'shield' && e.archerId === target.id)).toBe(true);

    addArrow(state);
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(75);

    target.shieldTimer = 0;
    stepN(state, ZERO, 599);
    expect(target.shield).toBe(0);
    stepN(state, ZERO, 2);
    expect(target.shield).toBe(1);

    target.shieldTimer = 0;
    stepN(state, ZERO, 601);
    expect(target.shield).toBe(2);
    expect(
      state.events.filter((e) => e.type === 'shieldGain' && e.archerId === target.id),
    ).toHaveLength(2);

    target.shieldTimer = 0;
    stepN(state, ZERO, 601);
    expect(target.shield).toBe(2);
  });
});

describe('kill heal', () => {
  test('kills heal the killer by 25 per stack, capped at max HP', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    player.stacks = { killHeal: 1 };
    player.stats = computeStats(player.stacks);
    player.hp = 50;
    const target = addTarget(state, { hp: 10 });
    addArrow(state);
    stepN(state, ZERO, 10);

    expect(target.alive).toBe(false);
    expect(player.hp).toBe(75);
    expect(
      state.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 25),
    ).toBe(true);

    const state2 = soloState();
    const killer = state2.archers[0];
    killer.fireCooldown = 9999;
    killer.stacks = { killHeal: 1 };
    killer.stats = computeStats(killer.stacks);
    killer.hp = 95;
    addTarget(state2, { hp: 10 });
    addArrow(state2);
    stepN(state2, ZERO, 10);
    expect(killer.hp).toBe(100);
    expect(state2.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 5)).toBe(
      true,
    );
  });
});
