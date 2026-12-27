import { describe, expect, test } from 'vitest';
import {
  ARROW_RANGE,
  ARROW_SPEED,
  BLOWDART_INTERVAL_RATIO,
  DART_DAMAGE_RATIO,
  DART_RANGE_RATIO,
  DART_SPEED_RATIO,
  ELECTRO_DAMAGE_RATIO,
  ELECTRO_EXPLOSIVE_BASE,
  ELECTRO_SPEED_RATIO,
  JAVELIN_BASE_PIERCE,
  JAVELIN_DAMAGE_RATIO,
  MISSILE_SPEED_RATIO,
} from '../src/sim/config';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { applyUpgrade, computeStats } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: `AI ${id}`,
    isBot: true,
    x: 1000,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

function addArrow(state: MatchState, o: Partial<Arrow> = {}): Arrow {
  const arrow: Arrow = {
    id: 5000 + state.arrows.length,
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

describe('fresh match', () => {
  test('every archer starts at level 1 with empty upgrade stacks and base stats', () => {
    const state = createMatch({ seed: 3, difficulty: 'normal' });
    for (const a of state.archers) {
      expect(a.level).toBe(1);
      expect(a.stacks).toEqual({});
      expect(a.stats).toEqual(computeStats({}));
      expect(a.weapon).toBe('bow');
    }
  });

  test('switching weapons keeps previously chosen attributes (multishot fans the new weapon too)', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'multishot');
    applyUpgrade(p, 'multishot');
    applyUpgrade(p, 'wFireball');
    expect(p.stats.arrowCount).toBe(3);
    expect(p.stacks.multishot).toBe(2);
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows.filter((a) => a.look === 'fireball')).toHaveLength(3);
  });
});

describe('new weapons', () => {
  test('dart: fast, long range, built-in pierce 1', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wDart');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    const d = state.arrows[0];
    expect(d.look).toBe('dart');
    expect(Math.hypot(d.vx, d.vy)).toBeCloseTo(ARROW_SPEED * DART_SPEED_RATIO);
    expect(d.damage).toBeCloseTo(25 * DART_DAMAGE_RATIO);
    expect(d.pierce).toBe(1);
    expect(d.rangeLeft + (ARROW_SPEED * DART_SPEED_RATIO) / 60).toBeCloseTo(ARROW_RANGE * DART_RANGE_RATIO, 2);
  });

  test('javelin: high damage with 2 extra pierces', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wJavelin');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    const j = state.arrows[0];
    expect(j.look).toBe('javelin');
    expect(j.damage).toBeCloseTo(25 * JAVELIN_DAMAGE_RATIO);
    expect(j.pierce).toBe(JAVELIN_BASE_PIERCE);
  });

  test('blowdart: small fast shot with a much shorter fire interval', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wBlowdart');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows[0].look).toBe('blowdart');
    expect(p.fireCooldown).toBeCloseTo(1.0 * BLOWDART_INTERVAL_RATIO, 5);
  });

  test('missile: slower projectile with light homing that curves toward the target', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wMissile');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(Math.hypot(state.arrows[0].vx, state.arrows[0].vy)).toBeCloseTo(ARROW_SPEED * MISSILE_SPEED_RATIO);
    expect(state.arrows[0].homing).toBeGreaterThan(0);

    // A straight-flying homing arrow bends toward an enemy above its path.
    const s2 = soloState();
    s2.archers[0].fireCooldown = 9999;
    addBot(s2, { id: 1, x: 980, y: 360 });
    addArrow(s2, { x: 800, y: 450, vx: ARROW_SPEED, vy: 0, homing: 3, damage: 5 });
    stepN(s2, ZERO, 6);
    expect(s2.arrows[0].vy).toBeLessThan(-50);
  });

  test('electro orb: slow and heavy, exploding on hit', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wElectro');
    addBot(state, { id: 1, x: 950, y: 450 });
    stepMatch(state, ZERO);
    const e = state.arrows[0];
    expect(e.look).toBe('electro');
    expect(Math.hypot(e.vx, e.vy)).toBeCloseTo(ARROW_SPEED * ELECTRO_SPEED_RATIO);
    expect(e.damage).toBeCloseTo(25 * ELECTRO_DAMAGE_RATIO);
    expect(e.explosive).toBeCloseTo(ELECTRO_EXPLOSIVE_BASE);
  });

  test('bomb: detonates when it hits an obstacle, splashing nearby enemies', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const bot = addBot(state, { id: 1, x: 960, y: 450 });
    state.obstacles.push({ x: 900, y: 400, w: 40, h: 100 });
    const dmg = 30;
    addArrow(state, { x: 860, y: 450, vx: 490, look: 'bomb', explosive: 0.8, damage: dmg });
    stepN(state, ZERO, 20);
    expect(state.events.some((e) => e.type === 'explode')).toBe(true);
    expect(bot.hp).toBeCloseTo(100 - dmg * 0.8, 5);
  });
});

describe('new modifier cards', () => {
  test('穿墙箭 lets arrows pass through obstacles', () => {
    const state = soloState();
    state.archers[0].fireCooldown = 9999;
    const bot = addBot(state, { id: 1, x: 1000, y: 450 });
    state.obstacles.push({ x: 900, y: 400, w: 40, h: 100 });
    addArrow(state, { x: 860, y: 450, throughWall: 0 });
    stepN(state, ZERO, 20);
    expect(bot.hp).toBe(100);
    addArrow(state, { x: 860, y: 450, throughWall: 1 });
    stepN(state, ZERO, 20);
    expect(bot.hp).toBeLessThan(100);
  });

  test('后方箭 fires one extra arrow backwards per stack', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'backShot');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(2);
    expect(state.arrows.some((a) => a.vx < 0)).toBe(true);
    expect(state.arrows.some((a) => a.vx > 0)).toBe(true);
  });

  test('两侧箭 fires one extra arrow to each side', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'sideShot');
    addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(3);
    expect(state.arrows.some((a) => a.vy < -300)).toBe(true);
    expect(state.arrows.some((a) => a.vy > 300)).toBe(true);
  });
});

describe('laser through walls (per 弓箭手大作战 list)', () => {
  test('the beam passes through an obstacle and still hits an enemy behind it', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wLaser');
    const visible = addBot(state, { id: 1, x: 1000, y: 450 });
    const behind = addBot(state, { id: 2, x: 1090, y: 450 });
    state.obstacles.push({ x: 1040, y: 400, w: 30, h: 100 });
    stepMatch(state, ZERO);
    expect(visible.hp).toBeCloseTo(100 - 25 * 0.9, 5);
    expect(behind.hp).toBeCloseTo(100 - 25 * 0.9, 5);
  });
});
