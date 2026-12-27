import { describe, expect, test } from 'vitest';
import {
  HEAL_INITIAL,
  HEAL_MAX,
  HEAL_SPAWN_INTERVAL,
  HEAL_VALUE,
} from '../src/sim/config';
import { ARENA_H, ARENA_W } from '../src/sim/config';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Archer, MatchState } from '../src/sim/types';
import { circleRectOverlap } from '../src/sim/geometry';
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

describe('heal orbs', () => {
  test('a match starts with 2 heal orbs clear of obstacles', () => {
    const state = createMatch({ seed: 3, difficulty: 'normal' });
    expect(state.healOrbs).toHaveLength(HEAL_INITIAL);
    for (const orb of state.healOrbs) {
      expect(orb.amount).toBe(HEAL_VALUE);
      expect(state.obstacles.some((o) => circleRectOverlap(orb.x, orb.y, 1, o))).toBe(false);
      expect(orb.x).toBeGreaterThanOrEqual(0);
      expect(orb.x).toBeLessThanOrEqual(ARENA_W);
      expect(orb.y).toBeGreaterThanOrEqual(0);
      expect(orb.y).toBeLessThanOrEqual(ARENA_H);
    }
  });

  test('an injured archer picks up the orb and heals, capped at max HP', () => {
    const state = soloState();
    const p = state.archers[0];
    p.hp = 50;
    state.healOrbs.push({ id: 900, x: 800, y: 450, amount: HEAL_VALUE });
    stepMatch(state, ZERO);
    expect(state.healOrbs).toHaveLength(0);
    expect(p.hp).toBe(80);
    expect(state.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 30)).toBe(
      true,
    );

    p.hp = 90;
    state.healOrbs.push({ id: 901, x: 800, y: 450, amount: HEAL_VALUE });
    stepMatch(state, ZERO);
    expect(p.hp).toBe(100);
    expect(state.events.some((e) => e.type === 'heal' && e.archerId === 0 && e.amount === 10)).toBe(
      true,
    );
  });

  test('a full-HP archer does not pick the orb up', () => {
    const state = soloState();
    state.healOrbs.push({ id: 900, x: 800, y: 450, amount: HEAL_VALUE });
    stepN(state, ZERO, 40);
    expect(state.healOrbs).toHaveLength(1);
    expect(state.archers[0].hp).toBe(100);
  });

  test('dead archers do not pick up heal orbs', () => {
    const state = soloState();
    const p = state.archers[0];
    p.alive = false;
    p.respawnTimer = 99;
    p.hp = 10;
    state.healOrbs.push({ id: 900, x: 800, y: 450, amount: HEAL_VALUE });
    stepMatch(state, ZERO);
    expect(state.healOrbs).toHaveLength(1);
    expect(p.hp).toBe(10);
  });

  test('bots pick up heal orbs too', () => {
    const state = soloState();
    const bot = addBot(state, { hp: 40, x: 1000, y: 450 });
    state.healOrbs.push({ id: 900, x: 1000, y: 450, amount: HEAL_VALUE });
    stepMatch(state, ZERO);
    expect(state.healOrbs).toHaveLength(0);
    expect(bot.hp).toBe(70);
  });

  test('spawns a new heal orb every 6s while below the cap', () => {
    const state = soloState();
    stepN(state, ZERO, 359);
    expect(state.healOrbs).toHaveLength(0);
    stepN(state, ZERO, 2);
    expect(state.healOrbs).toHaveLength(1);
    expect(HEAL_SPAWN_INTERVAL).toBe(6);
  });

  test('stops spawning at the 3-orb cap', () => {
    const state = soloState();
    for (let i = 0; i < HEAL_MAX; i++) {
      state.healOrbs.push({ id: 900 + i, x: 100 + i * 60, y: 100, amount: HEAL_VALUE });
    }
    stepN(state, ZERO, 600);
    expect(state.healOrbs).toHaveLength(HEAL_MAX);
  });
});
