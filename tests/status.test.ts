import { describe, expect, test } from 'vitest';
import {
  ARROW_SPEED,
  BURN_DURATION,
  BURN_DPS_PER_STACK,
  BURN_MAX_STACKS,
  KNOCKBACK_PER_STACK,
  POISON_DURATION,
  POISON_DPS_PER_STACK,
  POISON_MAX_STACKS,
  STUN_PER_STACK,
} from '../src/sim/config';
import { stepMatch } from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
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

let nextArrowId = 8000;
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
    rangeLeft: 240,
    hitIds: [],
    split: 0,
    isSplit: false,
    look: 'arrow',
    boomPhase: 'out',
    hitIdsBack: [],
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
  state.arrows.push(arrow);
  return arrow;
}

/** Steps until the arrow connects (or guard runs out). */
function stepUntilHit(state: MatchState, target: Archer, guard = 30): number {
  let n = 0;
  const hp = target.hp;
  while (target.hp === hp && target.alive && target.shield === 0 && n < guard) {
    stepMatch(state, ZERO);
    n++;
  }
  return n;
}

describe('poison (中毒)', () => {
  test('a poisoned hit adds a stack and ticks 4 damage per stack per second for 3 seconds', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state);
    addArrow(state, { poison: 1 });
    stepUntilHit(state, target);
    expect(target.hp).toBe(75);
    expect(target.poisonStacks).toBe(1);
    expect(target.poisonTimer).toBeCloseTo(POISON_DURATION, 5);

    stepN(state, ZERO, 60); // 1 second of poison
    expect(target.hp).toBeCloseTo(75 - POISON_DPS_PER_STACK, 3);
    stepN(state, ZERO, 60);
    expect(target.hp).toBeCloseTo(75 - 2 * POISON_DPS_PER_STACK, 3);
  });

  test('stacks add up, refresh the timer and cap at 8', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state);
    addArrow(state, { poison: 1 });
    stepUntilHit(state, target);
    addArrow(state, { poison: 1, x: 900 });
    stepN(state, ZERO, 10); // second arrow connects (poison ticks meanwhile, so do not wait on HP)
    expect(target.poisonStacks).toBe(2);
    const hpBefore = target.hp;
    stepN(state, ZERO, 60);
    expect(hpBefore - target.hp).toBeCloseTo(2 * POISON_DPS_PER_STACK, 2);

    target.poisonStacks = POISON_MAX_STACKS - 1;
    addArrow(state, { poison: 5 });
    stepN(state, ZERO, 10);
    expect(target.poisonStacks).toBe(POISON_MAX_STACKS);
  });

  test('expires after its duration and clears the stacks', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { hp: 1000 });
    target.stats = { ...target.stats, maxHp: 1000 };
    addArrow(state, { poison: 1 });
    stepUntilHit(state, target);
    stepN(state, ZERO, Math.ceil(POISON_DURATION * 60) + 2);
    expect(target.poisonTimer).toBe(0);
    expect(target.poisonStacks).toBe(0);
    const hp = target.hp;
    stepN(state, ZERO, 60);
    expect(target.hp).toBe(hp);
  });

  test('a poison kill credits the archer who applied it', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const target = addTarget(state, { hp: 26 }); // survives the 25 hit with 1 HP, then dies to poison
    addArrow(state, { poison: 1 });
    stepUntilHit(state, target);
    expect(target.alive).toBe(true);
    expect(target.hp).toBeCloseTo(1, 5);
    stepN(state, ZERO, 60);
    expect(target.alive).toBe(false);
    expect(player.kills).toBe(1);
    expect(state.events.some((e) => e.type === 'kill' && e.killerId === 0 && e.victimId === target.id)).toBe(true);
    expect(target.poisonStacks).toBe(0);
    expect(target.poisonTimer).toBe(0);
  });

  test('protection blocks poison damage; shields do not', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state);
    addArrow(state, { poison: 1 });
    stepUntilHit(state, target);
    target.protection = 1;
    const hp = target.hp;
    stepN(state, ZERO, 30);
    expect(target.hp).toBe(hp);
    target.protection = 0;
    target.shield = 1; // shield blocks hits, not damage-over-time ticks
    stepN(state, ZERO, 30);
    expect(target.hp).toBeLessThan(hp);
  });

  test('respawn clears poison and burn', () => {
    const state = soloState();
    const target = addTarget(state, { hp: 1, respawnTimer: 0.01, poisonStacks: 3, poisonTimer: 2, burnStacks: 2, burnTimer: 2 });
    target.alive = false;
    state.archers[0].fireCooldown = 9999;
    stepN(state, ZERO, 2);
    expect(target.alive).toBe(true);
    expect(target.poisonStacks).toBe(0);
    expect(target.poisonTimer).toBe(0);
    expect(target.burnStacks).toBe(0);
    expect(target.burnTimer).toBe(0);
  });
});

describe('burn (灼烧)', () => {
  test('a burning hit adds a stack and ticks 6 damage per stack per second for 2.5 seconds', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state);
    addArrow(state, { burn: 1 });
    stepUntilHit(state, target);
    expect(target.burnStacks).toBe(1);
    expect(target.burnTimer).toBeCloseTo(BURN_DURATION, 5);

    stepN(state, ZERO, 60);
    expect(target.hp).toBeCloseTo(75 - BURN_DPS_PER_STACK, 3);
    stepN(state, ZERO, 60);
    expect(target.hp).toBeCloseTo(75 - 2 * BURN_DPS_PER_STACK, 3);
    stepN(state, ZERO, 40); // timer runs out before 3 full seconds
    expect(target.burnTimer).toBe(0);
    expect(target.burnStacks).toBe(0);
  });

  test('caps at 8 stacks and a burn kill credits the applier', () => {
    const state = soloState();
    const player = state.archers[0];
    player.fireCooldown = 9999;
    const target = addTarget(state, { hp: 26 }); // survives the 25 hit with 1 HP, then dies to burn
    addArrow(state, { burn: 20 });
    stepUntilHit(state, target);
    expect(target.alive).toBe(true);
    expect(target.burnStacks).toBe(BURN_MAX_STACKS);
    stepN(state, ZERO, 60);
    expect(target.alive).toBe(false);
    expect(player.kills).toBe(1);
  });
});

describe('stun (眩晕)', () => {
  test('a stunned archer cannot move or shoot until the stun wears off', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { isBot: true, ai: null, intentX: 1, fireCooldown: 0 });
    // The stunned bot is a real target for the player only if unprotected; keep the player from shooting.
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { stun: STUN_PER_STACK });
    stepUntilHit(state, target);
    expect(target.hp).toBe(75);
    expect(target.stunTimer).toBeCloseTo(STUN_PER_STACK, 5);

    const x0 = target.x;
    target.fireCooldown = 0.2; // ready to shoot again while still stunned
    const shotsBefore = state.events.filter((e) => e.type === 'shot' && e.archerId === target.id).length;
    stepN(state, ZERO, 20); // 0.33s < 0.4s
    expect(target.x).toBe(x0);
    expect(target.stunTimer).toBeGreaterThan(0);
    expect(state.events.filter((e) => e.type === 'shot' && e.archerId === target.id)).toHaveLength(shotsBefore);

    stepN(state, ZERO, 5); // stun is over: moves and shoots again
    expect(target.stunTimer).toBe(0);
    expect(target.x).toBeGreaterThan(x0);
    expect(
      state.events.filter((e) => e.type === 'shot' && e.archerId === target.id).length,
    ).toBeGreaterThan(shotsBefore);
  });

  test('a hit refreshes a longer stun but never shortens an active one', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { stunTimer: 0.8 });
    addArrow(state, { stun: 0.4 });
    const n = stepUntilHit(state, target);
    expect(target.stunTimer).toBeCloseTo(0.8 - n / 60, 5);
    expect(target.stunTimer).toBeGreaterThan(0.4);
    target.stunTimer = 0.1;
    addArrow(state, { stun: STUN_PER_STACK });
    stepUntilHit(state, target);
    expect(target.stunTimer).toBeCloseTo(STUN_PER_STACK, 5);
  });

  test('shield blocks the stun along with the damage', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { shield: 1 });
    addArrow(state, { stun: STUN_PER_STACK });
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(100);
    expect(target.shield).toBe(0);
    expect(target.stunTimer).toBe(0);
  });
});

describe('knockback (击退)', () => {
  test('pushes the target away along the arrow direction by 30 per stack', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { fireCooldown: 0 });
    addArrow(state, { knockback: KNOCKBACK_PER_STACK });
    stepUntilHit(state, target);
    stepMatch(state, ZERO); // first tick of the slide after the hit
    // Knockback slides out smoothly instead of teleporting: right after the hit only a fraction moved.
    expect(target.x).toBeGreaterThan(1000);
    expect(target.x).toBeLessThan(1000 + KNOCKBACK_PER_STACK);
    stepN(state, ZERO, 60); // ease-out finishes the full distance
    expect(target.x).toBeCloseTo(1000 + KNOCKBACK_PER_STACK, 0);
    expect(target.y).toBeCloseTo(450);
    expect(target.hp).toBe(75);
  });

  test('is blocked by an obstacle behind the target', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state);
    state.obstacles.push({ x: 1012, y: 400, w: 60, h: 100 });
    addArrow(state, { knockback: KNOCKBACK_PER_STACK });
    stepUntilHit(state, target);
    expect(target.x).toBe(1000);
  });

  test('a shield blocks the knockback too', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const target = addTarget(state, { shield: 1 });
    addArrow(state, { knockback: KNOCKBACK_PER_STACK });
    stepN(state, ZERO, 10);
    expect(target.x).toBe(1000);
    expect(target.shield).toBe(0);
  });

  test('stacks scale the distance', () => {
    expect(computeStats({ knockback: 2 }).knockback).toBe(2 * KNOCKBACK_PER_STACK);
    expect(computeStats({ stun: 3 }).stun).toBeCloseTo(0.9, 6);
  });
});
