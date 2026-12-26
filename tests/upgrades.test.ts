import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../src/sim/rng';
import {
  UPGRADE_IDS,
  UPGRADE_RARITY,
  applyUpgrade,
  computeStats,
  drawUpgradeChoices,
  isRareUpgrade,
} from '../src/sim/upgrades';
import { makeTestArcher } from './helpers';

describe('computeStats', () => {
  test('base stats with no upgrades', () => {
    expect(computeStats({})).toEqual({
      damage: 25,
      fireInterval: 0.7,
      arrowCount: 1,
      pierce: 0,
      ricochet: 0,
      speed: 210,
      maxHp: 100,
      regen: 0,
      explosive: 0,
      split: 0,
      slow: 0,
      lifesteal: 0,
      shieldMax: 0,
      killHeal: 0,
    });
  });

  test('damage: +8 per stack', () => {
    expect(computeStats({ damage: 2 }).damage).toBe(41);
  });

  test('fireRate: -10% per stack, multiplicative, floored at 0.22s', () => {
    expect(computeStats({ fireRate: 3 }).fireInterval).toBeCloseTo(0.7 * 0.9 ** 3);
    expect(computeStats({ fireRate: 50 }).fireInterval).toBe(0.22);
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

  test('explosive: 50% per stack', () => {
    expect(computeStats({ explosive: 2 }).explosive).toBeCloseTo(1);
  });

  test('split: 2 arrows at 1 stack, +1 per extra stack', () => {
    expect(computeStats({}).split).toBe(0);
    expect(computeStats({ split: 1 }).split).toBe(2);
    expect(computeStats({ split: 2 }).split).toBe(3);
  });

  test('slow: 30% per stack, capped at 60%', () => {
    expect(computeStats({ slow: 1 }).slow).toBeCloseTo(0.3);
    expect(computeStats({ slow: 2 }).slow).toBeCloseTo(0.6);
    expect(computeStats({ slow: 5 }).slow).toBeCloseTo(0.6);
  });

  test('lifesteal: 15% per stack', () => {
    expect(computeStats({ lifesteal: 2 }).lifesteal).toBeCloseTo(0.3);
  });

  test('shieldMax: 2 layers at 1 stack, +1 per extra stack', () => {
    expect(computeStats({}).shieldMax).toBe(0);
    expect(computeStats({ shield: 1 }).shieldMax).toBe(2);
    expect(computeStats({ shield: 2 }).shieldMax).toBe(3);
  });

  test('killHeal: 25 per stack', () => {
    expect(computeStats({ killHeal: 2 }).killHeal).toBe(50);
  });
});

describe('upgrade pool and rarity', () => {
  test('8 common stat upgrades and 6 rare mechanic upgrades', () => {
    expect(UPGRADE_IDS).toHaveLength(14);
    const rare = UPGRADE_IDS.filter((id) => isRareUpgrade(id));
    expect(rare).toEqual(['explosive', 'split', 'slow', 'lifesteal', 'shield', 'killHeal']);
    for (const id of UPGRADE_IDS) {
      expect(UPGRADE_RARITY[id]).toBe(rare.includes(id) ? 'rare' : 'common');
    }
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

  test('the first card is an owned upgrade when the archer has one', () => {
    const rng = mulberry32(11);
    for (let i = 0; i < 50; i++) {
      const cards = drawUpgradeChoices(rng, { damage: 1, shield: 2 });
      expect(['damage', 'shield']).toContain(cards[0]);
      expect(new Set(cards).size).toBe(3);
    }
  });

  test('rare cards make up about a third of the pool draws', () => {
    const rng = mulberry32(123);
    let total = 0;
    let rare = 0;
    for (let i = 0; i < 3000; i++) {
      for (const c of drawUpgradeChoices(rng)) {
        total++;
        if (isRareUpgrade(c)) rare++;
      }
    }
    expect(rare / total).toBeGreaterThan(0.27);
    expect(rare / total).toBeLessThan(0.4);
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

  test('the first shield upgrade grants one layer immediately; stacking only raises the cap', () => {
    const archer = makeTestArcher();
    applyUpgrade(archer, 'shield');
    expect(archer.stats.shieldMax).toBe(2);
    expect(archer.shield).toBe(1);
    applyUpgrade(archer, 'shield');
    expect(archer.stats.shieldMax).toBe(3);
    expect(archer.shield).toBe(1);
  });
});
