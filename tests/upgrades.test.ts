import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../src/sim/rng';
import {
  UPGRADE_IDS,
  applyUpgrade,
  computeStats,
  drawUpgradeChoices,
} from '../src/sim/upgrades';
import { makeTestArcher } from './helpers';

describe('computeStats', () => {
  test('base stats with no upgrades', () => {
    expect(computeStats({})).toEqual({
      damage: 25,
      fireInterval: 0.5,
      arrowCount: 1,
      pierce: 0,
      ricochet: 0,
      speed: 210,
      maxHp: 100,
      regen: 0,
    });
  });

  test('damage: +8 per stack', () => {
    expect(computeStats({ damage: 2 }).damage).toBe(41);
  });

  test('fireRate: -10% per stack, multiplicative, floored at 0.15s', () => {
    expect(computeStats({ fireRate: 3 }).fireInterval).toBeCloseTo(0.5 * 0.9 ** 3);
    expect(computeStats({ fireRate: 50 }).fireInterval).toBe(0.15);
  });

  test('multishot: +1 arrow per stack', () => {
    expect(computeStats({ multishot: 2 }).arrowCount).toBe(3);
  });

  test('pierce and ricochet: +1 per stack', () => {
    const stats = computeStats({ pierce: 1, ricochet: 2 });
    expect(stats.pierce).toBe(1);
    expect(stats.ricochet).toBe(2);
  });

  test('speed: +8% per stack, multiplicative', () => {
    expect(computeStats({ speed: 2 }).speed).toBeCloseTo(210 * 1.08 ** 2);
  });

  test('maxHp: +20 per stack, regen: +0.5/s per stack', () => {
    const stats = computeStats({ maxHp: 3, regen: 2 });
    expect(stats.maxHp).toBe(160);
    expect(stats.regen).toBe(1);
  });
});

describe('drawUpgradeChoices', () => {
  test('returns 3 distinct upgrades from the pool', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const cards = drawUpgradeChoices(rng);
      expect(cards).toHaveLength(3);
      expect(new Set(cards).size).toBe(3);
      for (const c of cards) expect(UPGRADE_IDS).toContain(c);
    }
  });

  test('is deterministic for the same rng seed', () => {
    const a = drawUpgradeChoices(mulberry32(99));
    const b = drawUpgradeChoices(mulberry32(99));
    expect(a).toEqual(b);
  });
});

describe('applyUpgrade', () => {
  test('adds a stack and refreshes stats', () => {
    const archer = makeTestArcher();
    applyUpgrade(archer, 'damage');
    expect(archer.stacks.damage).toBe(1);
    expect(archer.stats.damage).toBe(33);
  });

  test('maxHp upgrade raises max HP and heals 20, capped at the new max', () => {
    const archer = makeTestArcher({ hp: 80 });
    applyUpgrade(archer, 'maxHp');
    expect(archer.stats.maxHp).toBe(120);
    expect(archer.hp).toBe(100);
    applyUpgrade(archer, 'maxHp');
    expect(archer.hp).toBe(120);
  });
});
