import { describe, expect, test } from 'vitest';
import {
  BEAN_MAX,
  BEAN_VALUE,
  EXP_PER_LEVEL_FACTOR,
} from '../src/sim/config';
import { chooseUpgrade, gainExp, stepMatch } from '../src/sim/match';
import type { Archer, MatchState } from '../src/sim/types';
import { computeStats, UPGRADE_IDS } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: `AI ${id}`,
    isBot: true,
    x: 1200,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

describe('gainExp and leveling', () => {
  test('levels up at 50 × level exp', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, EXP_PER_LEVEL_FACTOR - 1);
    expect(p.level).toBe(1);
    expect(p.exp).toBe(49);

    gainExp(state, p, 1);
    expect(p.level).toBe(2);
    expect(p.exp).toBe(0);
    expect(state.events.some((e) => e.type === 'levelUp' && e.archerId === 0 && e.level === 2)).toBe(
      true,
    );
  });

  test('the next level costs 100 and leftover exp stays', () => {
    const state = soloState();
    const p = state.archers[0];
    p.level = 2;
    gainExp(state, p, 130);
    expect(p.level).toBe(3);
    expect(p.exp).toBe(30);
  });

  test('a bot picks a random upgrade immediately and the game keeps running', () => {
    const state = soloState();
    const bot = addBot(state);
    gainExp(state, bot, 50);
    expect(bot.level).toBe(2);
    expect(bot.exp).toBe(0);
    const picked = Object.entries(bot.stacks).filter(([, n]) => (n ?? 0) > 0);
    expect(picked).toHaveLength(1);
    expect(picked[0][1]).toBe(1);
    expect(UPGRADE_IDS).toContain(picked[0][0]);
    // Level-up also grants +1 max HP.
    expect(bot.stats.maxHp).toBe(computeStats(bot.stacks, bot.levelHpBonus).maxHp);
    expect(bot.levelHpBonus).toBe(20);
    expect(state.status).toBe('playing');
    expect(state.upgradeQueue).toHaveLength(0);
    expect(bot.stats).toEqual(computeStats(bot.stacks, bot.levelHpBonus));
  });

  test('the player level-up pauses the game and offers 3 distinct cards', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, 50);
    expect(state.status).toBe('choosing');
    expect(state.upgradeQueue).toHaveLength(1);
    const cards = state.upgradeQueue[0];
    expect(cards).toHaveLength(3);
    expect(new Set(cards).size).toBe(3);

    const t = state.time;
    stepMatch(state, { x: 1, y: 0 });
    expect(state.time).toBe(t);
  });

  test('multiple level-ups queue multiple choices', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, 200); // 50 -> L2, then 100 -> L3, 50 left
    expect(p.level).toBe(3);
    expect(p.exp).toBe(50);
    expect(state.upgradeQueue).toHaveLength(2);
    expect(state.status).toBe('choosing');
  });

  test('once the player owns an upgrade, the first card offers to upgrade it', () => {
    const state = soloState();
    const p = state.archers[0];
    p.stacks = { damage: 1 };
    p.stats = computeStats(p.stacks);
    gainExp(state, p, 50);
    expect(state.upgradeQueue[0][0]).toBe('damage');
    expect(new Set(state.upgradeQueue[0]).size).toBe(3);
  });
});

describe('chooseUpgrade', () => {
  test('applies the chosen card, emits an event and resumes', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, 50);
    const card = state.upgradeQueue[0][1];
    chooseUpgrade(state, 1);
    expect(p.stacks[card]).toBe(1);
    expect(p.stats).toEqual(computeStats(p.stacks, p.levelHpBonus));
    expect(state.status).toBe('playing');
    expect(state.upgradeQueue).toHaveLength(0);
    expect(state.events.some((e) => e.type === 'upgradeChosen' && e.upgrade === card)).toBe(true);
  });

  test('stays paused while the queue still has choices', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, 200);
    chooseUpgrade(state, 0);
    expect(state.status).toBe('choosing');
    expect(state.upgradeQueue).toHaveLength(1);
    chooseUpgrade(state, 0);
    expect(state.status).toBe('playing');
    expect(Object.values(p.stacks).reduce((s, n) => s + (n ?? 0), 0)).toBe(2);
  });

  test('ignores invalid indexes and calls when not choosing', () => {
    const state = soloState();
    const p = state.archers[0];
    chooseUpgrade(state, 0);
    expect(state.status).toBe('playing');
    expect(p.stacks).toEqual({});

    gainExp(state, p, 50);
    chooseUpgrade(state, 3);
    chooseUpgrade(state, -1);
    expect(state.status).toBe('choosing');
    expect(p.stacks).toEqual({});
  });
});

describe('exp beans', () => {
  test('walking over a bean picks it up and grants its value', () => {
    const state = soloState();
    state.beans.push({ id: 100, x: 800, y: 450, value: BEAN_VALUE });
    stepMatch(state, ZERO);
    expect(state.beans).toHaveLength(0);
    expect(state.archers[0].exp).toBe(BEAN_VALUE);
    expect(state.events.some((e) => e.type === 'pickup' && e.archerId === 0)).toBe(true);
  });

  test('a bean just outside the pickup radius is not picked up', () => {
    const state = soloState();
    state.beans.push({ id: 100, x: 800 + 30, y: 450, value: BEAN_VALUE });
    stepMatch(state, ZERO);
    expect(state.archers[0].exp).toBe(0);
    expect(state.beans).toHaveLength(1);
  });

  test('spawns a new bean every 1.5s while below the cap', () => {
    const state = soloState();
    stepN(state, ZERO, 89);
    expect(state.beans).toHaveLength(0);
    stepN(state, ZERO, 2);
    expect(state.beans).toHaveLength(1);
  });

  test('stops spawning at the 36-bean cap', () => {
    const state = soloState();
    for (let i = 0; i < BEAN_MAX; i++) {
      state.beans.push({ id: 100 + i, x: 100 + i * 20, y: 100, value: BEAN_VALUE });
    }
    stepN(state, ZERO, 200);
    expect(state.beans).toHaveLength(BEAN_MAX);
  });
});

describe('level-up full heal', () => {
  test('leveling up grants +20 max HP (one HP-bar segment) and refills the HP bar with a heal event', () => {
    const state = soloState();
    const p = state.archers[0];
    p.hp = 40;
    gainExp(state, p, 50);
    expect(p.level).toBe(2);
    // +20 max HP from the level-up (level bonus, not the maxHp card).
    expect(p.stats.maxHp).toBe(120);
    expect(p.levelHpBonus).toBe(20);
    expect(p.hp).toBe(120);
    expect(state.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 80)).toBe(
      true,
    );
  });

  test('a level-up at full HP adds one segment worth of max HP and heals 20', () => {
    const state = soloState();
    const p = state.archers[0];
    gainExp(state, p, 50);
    expect(p.stats.maxHp).toBe(120);
    expect(p.hp).toBe(120);
    expect(state.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 20)).toBe(
      true,
    );
  });

  test('bots are refilled on level up too', () => {
    const state = soloState();
    const bot = addBot(state, { hp: 30 });
    gainExp(state, bot, 50);
    expect(bot.level).toBe(2);
    expect(bot.hp).toBe(bot.stats.maxHp);
  });
});

describe('regen', () => {
  test('heals by regen per second up to max HP', () => {
    const state = soloState();
    const p = state.archers[0];
    p.stacks = { regen: 1 };
    p.stats = computeStats(p.stacks);
    p.hp = 50;
    stepN(state, ZERO, 120);
    expect(p.hp).toBeCloseTo(51, 2);
    p.hp = 100;
    stepN(state, ZERO, 60);
    expect(p.hp).toBe(100);
  });
});
