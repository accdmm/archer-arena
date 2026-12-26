import { describe, expect, test } from 'vitest';
import { ARENA_H, ARENA_W, RESPAWN_SAFE_DISTANCE } from '../src/sim/config';
import { circleRectOverlap } from '../src/sim/geometry';
import { stepMatch } from '../src/sim/match';
import type { Archer, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addDeadBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: `AI ${id}`,
    isBot: true,
    x: 1000,
    y: 450,
    fireCooldown: 9999,
    alive: false,
    respawnTimer: 2,
    hp: 0,
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

describe('respawn', () => {
  test('a dead archer respawns when its timer runs out, at full HP with protection', () => {
    const state = soloState();
    const bot = addDeadBot(state);
    stepN(state, ZERO, 119);
    expect(bot.alive).toBe(false);
    stepN(state, ZERO, 2);
    expect(bot.alive).toBe(true);
    expect(bot.hp).toBe(bot.stats.maxHp);
    expect(bot.protection).toBeGreaterThan(1.4);
    expect(bot.protection).toBeLessThanOrEqual(1.5);
    expect(state.events.some((e) => e.type === 'respawn' && e.archerId === bot.id)).toBe(true);
  });

  test('respawn keeps level, exp and upgrades', () => {
    const state = soloState();
    const stacks = { damage: 2 };
    const bot = addDeadBot(state, {
      level: 3,
      exp: 40,
      stacks,
      stats: computeStats(stacks),
      respawnTimer: 0.01,
    });
    stepN(state, ZERO, 2);
    expect(bot.alive).toBe(true);
    expect(bot.level).toBe(3);
    expect(bot.exp).toBe(40);
    expect(bot.stacks.damage).toBe(2);
    expect(bot.hp).toBe(bot.stats.maxHp);
  });

  test('respawn picks a spot away from living archers and clear of obstacles', () => {
    const state = soloState();
    state.archers.push(
      makeTestArcher({ id: 1, name: 'AI 1', isBot: true, x: 1200, y: 300, fireCooldown: 9999 }),
    );
    state.obstacles.push({ x: 600, y: 300, w: 200, h: 150 });
    const bot = addDeadBot(state, { id: 2, name: 'AI 2', respawnTimer: 0.01 });
    stepN(state, ZERO, 2);
    expect(bot.alive).toBe(true);

    for (const b of state.archers) {
      if (b === bot || !b.alive) continue;
      expect(Math.hypot(b.x - bot.x, b.y - bot.y)).toBeGreaterThanOrEqual(RESPAWN_SAFE_DISTANCE);
    }
    expect(state.obstacles.some((o) => circleRectOverlap(bot.x, bot.y, bot.radius, o))).toBe(false);
    expect(bot.x).toBeGreaterThanOrEqual(bot.radius);
    expect(bot.x).toBeLessThanOrEqual(ARENA_W - bot.radius);
    expect(bot.y).toBeGreaterThanOrEqual(bot.radius);
    expect(bot.y).toBeLessThanOrEqual(ARENA_H - bot.radius);
  });

  test('protection expires after 1.5 seconds', () => {
    const state = soloState();
    const bot = addDeadBot(state, { respawnTimer: 0.01 });
    stepN(state, ZERO, 2);
    expect(bot.protection).toBeGreaterThan(1.4);
    stepN(state, ZERO, 88);
    expect(bot.protection).toBeGreaterThan(0);
    stepN(state, ZERO, 1);
    expect(bot.protection).toBe(0);
  });

  test('a protected archer is untargetable but can still shoot', () => {
    const state = soloState();
    const player = state.archers[0];
    player.protection = 1;
    const bot = makeTestArcher({
      id: 1,
      name: 'AI 1',
      isBot: true,
      x: 1000,
      y: 450,
      fireCooldown: 9999,
    });
    state.archers.push(bot);

    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1); // the protected player still fires
    expect(player.targetId).toBe(bot.id);
    expect(bot.targetId).toBeNull(); // the protected player is not targeted

    stepN(state, ZERO, 61);
    expect(bot.targetId).toBe(0);
  });
});
