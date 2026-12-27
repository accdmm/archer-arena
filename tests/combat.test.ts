import { describe, expect, test } from 'vitest';
import { ARENA_W, ARROW_SPEED, MULTISHOT_SPREAD } from '../src/sim/config';
import { stepMatch } from '../src/sim/match';
import type { Arrow, Archer, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

/** Adds a passive bot target (fireCooldown huge so it never shoots back). */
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

let nextArrowId = 5000;
function addArrow(state: MatchState, o: Partial<Arrow> = {}): Arrow {
  const arrow: Arrow = {
    id: nextArrowId++,
    ownerId: 99,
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

describe('auto-aim and shooting', () => {
  test('the player targets and shoots the nearest enemy in range', () => {
    const state = soloState();
    const target = addTarget(state);
    stepMatch(state, ZERO);
    expect(state.archers[0].targetId).toBe(target.id);
    expect(state.archers[0].aimAngle).toBeCloseTo(0);
    expect(state.arrows).toHaveLength(1);
    const arrow = state.arrows[0];
    expect(arrow.ownerId).toBe(0);
    expect(arrow.vx).toBeCloseTo(ARROW_SPEED);
    expect(arrow.vy).toBeCloseTo(0);
  });

  test('auto-aim leads a moving target so the shot lands', () => {
    const state = soloState();
    const target = addTarget(state, { x: 1000, y: 450, intentY: 1 });
    // The target runs straight down at full speed; without lead the arrow would pass behind it.
    stepN(state, ZERO, 45);
    expect(target.hp).toBeLessThan(100);
  });

  test('no enemy in range means no shots', () => {
    const state = soloState();
    addTarget(state, { x: 800 + 250 });
    stepN(state, ZERO, 60);
    expect(state.archers[0].targetId).toBeNull();
    expect(state.arrows).toHaveLength(0);
  });

  test('picks the closest eligible enemy', () => {
    const state = soloState();
    addTarget(state, { x: 1100, y: 450 });
    const near = addTarget(state, { id: 2, x: 900, y: 450 });
    stepMatch(state, ZERO);
    expect(state.archers[0].targetId).toBe(near.id);
  });

  test('an obstacle blocking the line of sight prevents targeting', () => {
    const state = soloState();
    addTarget(state, { x: 1000, y: 450 });
    state.obstacles.push({ x: 880, y: 400, w: 60, h: 100 });
    stepN(state, ZERO, 30);
    expect(state.archers[0].targetId).toBeNull();
    expect(state.arrows).toHaveLength(0);
  });

  test('a protected archer is not targeted until protection expires', () => {
    const state = soloState();
    const target = addTarget(state, { protection: 0.5 });
    stepMatch(state, ZERO);
    expect(state.archers[0].targetId).toBeNull();
    stepN(state, ZERO, 31);
    expect(state.archers[0].targetId).toBe(target.id);
  });

  test('fires every fireInterval seconds (1.0s)', () => {
    const state = soloState();
    addTarget(state, { x: 800 + 200 });
    stepMatch(state, ZERO); // tick 1: first shot
    stepN(state, ZERO, 59); // ticks 2..60: still cooling down
    expect(state.events.filter((e) => e.type === 'shot' && e.archerId === 0)).toHaveLength(1);
    stepMatch(state, ZERO); // tick 61: 1.0s later
    expect(state.events.filter((e) => e.type === 'shot' && e.archerId === 0)).toHaveLength(2);
  });

  test('multishot fires a fan of arrows 10° apart', () => {
    const state = soloState();
    state.archers[0].stacks = { multishot: 2 };
    state.archers[0].stats = computeStats({ multishot: 2 });
    addTarget(state);
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(3);
    const angles = state.arrows.map((a) => Math.atan2(a.vy, a.vx)).sort((a, b) => a - b);
    expect(angles[0]).toBeCloseTo(-MULTISHOT_SPREAD, 5);
    expect(angles[1]).toBeCloseTo(0, 5);
    expect(angles[2]).toBeCloseTo(MULTISHOT_SPREAD, 5);
  });

  test('aims at the movement direction when there is no target', () => {
    const state = soloState();
    stepMatch(state, { x: 0, y: 1 });
    expect(state.archers[0].aimAngle).toBeCloseTo(Math.PI / 2);
  });
});

describe('arrow flight', () => {
  test('removed at the wall without ricochet', () => {
    const state = soloState();
    addArrow(state, { x: ARENA_W - 10, y: 450, vx: ARROW_SPEED });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(0);
  });

  test('bounces off the wall and consumes one ricochet', () => {
    const state = soloState();
    addArrow(state, { x: ARENA_W - 10, y: 450, vx: ARROW_SPEED, ricochet: 1 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    const arrow = state.arrows[0];
    expect(arrow.vx).toBeCloseTo(-ARROW_SPEED);
    expect(arrow.ricochet).toBe(0);
    expect(arrow.x).toBeCloseTo(ARENA_W - (ARENA_W - 10 + ARROW_SPEED / 60 - ARENA_W));
    expect(state.events.some((e) => e.type === 'bounce')).toBe(true);
  });

  test('removed on an obstacle without ricochet', () => {
    const state = soloState();
    state.obstacles.push({ x: 900, y: 400, w: 100, h: 100 });
    addArrow(state, { x: 885, y: 450, vx: ARROW_SPEED });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(0);
  });

  test('bounces off an obstacle and consumes one ricochet', () => {
    const state = soloState();
    state.obstacles.push({ x: 900, y: 400, w: 100, h: 100 });
    addArrow(state, { x: 885, y: 450, vx: ARROW_SPEED, ricochet: 1 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    const arrow = state.arrows[0];
    expect(arrow.vx).toBeLessThan(0);
    expect(arrow.ricochet).toBe(0);
    expect(arrow.x).toBeCloseTo(900 - 7);
  });

  test('disappears once its range is spent', () => {
    const state = soloState();
    addArrow(state, { x: 100, y: 100, vx: ARROW_SPEED, rangeLeft: 520 });
    stepN(state, ZERO, 44); // 44 * 11.67 = 513.3 < 520
    expect(state.arrows).toHaveLength(1);
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(0);
  });

  test('never hits its owner', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    addArrow(state, { x: 810, y: 450, vx: ARROW_SPEED, ownerId: 0 });
    stepN(state, ZERO, 10);
    expect(player.hp).toBe(100);
    expect(state.arrows).toHaveLength(1);
  });
});

describe('arrow hits', () => {
  test('an arrow damages the target for its damage and is consumed', () => {
    const state = soloState();
    const target = addTarget(state);
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { x: 900, y: 450, vx: ARROW_SPEED, ownerId: 0, damage: 25 });
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(75);
    expect(state.arrows).toHaveLength(0);
    expect(state.events.some((e) => e.type === 'hit' && e.archerId === target.id)).toBe(true);
  });

  test('pierce lets the arrow continue and never hits the same target twice', () => {
    const state = soloState();
    const target = addTarget(state);
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { x: 900, y: 450, vx: ARROW_SPEED, ownerId: 0, pierce: 1 });
    stepN(state, ZERO, 20);
    expect(target.hp).toBe(75);
    expect(state.arrows).toHaveLength(1);
    expect(state.arrows[0].pierce).toBe(0);
  });

  test('a protected archer takes no damage from arrows', () => {
    const state = soloState();
    const target = addTarget(state, { protection: 1 });
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { x: 900, y: 450, vx: ARROW_SPEED, ownerId: 0 });
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(100);
  });

  test('a lethal hit kills the target, credits the killer and steals 1/3 exp', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const target = addTarget(state, { hp: 10, exp: 90 });
    addArrow(state, { x: 900, y: 450, vx: ARROW_SPEED, ownerId: 0 });
    stepN(state, ZERO, 10);
    expect(target.alive).toBe(false);
    expect(target.exp).toBe(60);
    expect(player.kills).toBe(1);
    // 30 stolen + (30 + 15 × level 1) kill bonus = 75 exp -> level 2 (cost 50), 25 left over
    expect(player.level).toBe(2);
    expect(player.exp).toBe(25);
    expect(state.status).toBe('choosing');
    expect(
      state.events.some((e) => e.type === 'expGain' && e.archerId === 0 && e.amount === 75),
    ).toBe(true);
    expect(target.respawnTimer).toBeGreaterThanOrEqual(2);
    expect(target.respawnTimer).toBeLessThanOrEqual(3);
    expect(state.events.some((e) => e.type === 'kill' && e.victimId === target.id)).toBe(true);
  });

  test('kill exp scales with the victim level: 30 + 15 × level', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const target = addTarget(state, { hp: 10, level: 4 });
    addArrow(state, { x: 900, y: 450, vx: ARROW_SPEED, ownerId: 0 });
    stepN(state, ZERO, 10);
    expect(target.alive).toBe(false);
    // 30 + 15 × 4 = 90 exp -> level 2 (cost 50), 40 left over
    expect(player.level).toBe(2);
    expect(player.exp).toBe(40);
    expect(
      state.events.some((e) => e.type === 'expGain' && e.archerId === 0 && e.amount === 90),
    ).toBe(true);
  });
});
