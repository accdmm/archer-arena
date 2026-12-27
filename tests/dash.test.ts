import { describe, expect, test } from 'vitest';
import { ARROW_SPEED, DASH_COOLDOWN, DASH_SPEED_MULT } from '../src/sim/config';
import { stepMatch, tryDash } from '../src/sim/match';
import type { Arrow, MatchState } from '../src/sim/types';
import { soloState, stepN, ZERO } from './helpers';

function enemyArrow(state: MatchState, x: number, y: number, vx: number, vy: number): Arrow {
  const arrow: Arrow = {
    id: 7000 + state.arrows.length,
    ownerId: 99,
    x,
    y,
    vx,
    vy,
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
  };
  state.arrows.push(arrow);
  return arrow;
}

describe('dash skill', () => {
  test('dashes along the movement intent far faster than normal walking', () => {
    const state = soloState();
    const p = state.archers[0];
    p.intentX = 1;
    p.intentY = 0;
    expect(tryDash(state, p)).toBe(true);
    const x0 = p.x;
    stepN(state, ZERO, 6); // 0.1s inside the 0.16s dash
    expect(p.x - x0).toBeCloseTo(210 * DASH_SPEED_MULT * 0.1, 0);
    expect(state.events.some((e) => e.type === 'dash' && e.archerId === p.id)).toBe(true);
  });

  test('dodges hits while dashing, then takes damage once invulnerability ends', () => {
    const state = soloState();
    const p = state.archers[0];
    p.intentX = 1;
    p.intentY = 0;
    tryDash(state, p);
    enemyArrow(state, p.x + 60, p.y, -ARROW_SPEED, 0);
    stepN(state, ZERO, 20); // the arrow meets the dashing player within the invuln window
    expect(p.hp).toBe(100);
    stepN(state, ZERO, 20); // invulnerability (0.22s) is over now
    enemyArrow(state, p.x + 30, p.y, -ARROW_SPEED, 0);
    stepN(state, ZERO, 6);
    expect(p.hp).toBeLessThan(100);
  });

  test('cooldown blocks re-use until it expires', () => {
    const state = soloState();
    const p = state.archers[0];
    expect(tryDash(state, p)).toBe(true);
    expect(tryDash(state, p)).toBe(false);
    stepN(state, ZERO, Math.ceil(DASH_COOLDOWN * 60) - 2);
    expect(tryDash(state, p)).toBe(false);
    stepN(state, ZERO, 5);
    expect(tryDash(state, p)).toBe(true);
  });

  test('a stunned or dead archer cannot dash', () => {
    const state = soloState();
    const p = state.archers[0];
    p.stunTimer = 0.5;
    expect(tryDash(state, p)).toBe(false);
    p.stunTimer = 0;
    p.alive = false;
    expect(tryDash(state, p)).toBe(false);
    expect(state.events.some((e) => e.type === 'dash')).toBe(false);
    stepMatch(state, ZERO);
  });
});
