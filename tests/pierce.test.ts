import { describe, expect, test } from 'vitest';
import {
  ARENA_H,
  ARENA_W,
  OBSTACLE_COUNT,
  OBSTACLE_EDGE_MARGIN,
  OBSTACLE_GAP,
} from '../src/sim/config';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Archer, MatchState } from '../src/sim/types';
import { applyUpgrade } from '../src/sim/upgrades';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: '月落归舟☆',
    isBot: true,
    x: 1000,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

describe('穿墙箭 (wallPierce)', () => {
  test('an archer with 穿墙箭 targets and shoots enemies behind obstacles', () => {
    const state = soloState();
    const p = state.archers[0];
    const bot = addBot(state, { id: 1, x: 1000, y: 450 });
    state.obstacles.push({ x: 880, y: 400, w: 40, h: 100 });
    stepMatch(state, ZERO);
    expect(p.targetId).toBeNull(); // blocked without the card

    applyUpgrade(p, 'wallPierce');
    expect(p.stats.throughWall).toBe(1);
    stepMatch(state, ZERO);
    expect(p.targetId).toBe(bot.id); // now auto-aim sees through the wall
    expect(state.arrows).toHaveLength(1);
    expect(state.arrows[0].throughWall).toBe(1);
    p.fireCooldown = 9999;
    stepN(state, ZERO, 25);
    expect(bot.hp).toBeLessThan(100); // the arrow passed the obstacle and hit
  });

  test('without the card the same shot is blocked by the obstacle', () => {
    const state = soloState();
    const p = state.archers[0];
    const bot = addBot(state, { id: 1, x: 1000, y: 450 });
    state.obstacles.push({ x: 880, y: 400, w: 40, h: 100 });
    stepN(state, ZERO, 30);
    expect(bot.hp).toBe(100);
    expect(p.targetId).toBeNull();
  });
});

describe('反弹 (ricochet)', () => {
  test('a bounced arrow gets fresh range and can hit a second target behind it', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'ricochet');
    expect(p.stats.ricochet).toBe(1);
    const t = addBot(state, { id: 1, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    p.fireCooldown = 9999;
    expect(state.arrows).toHaveLength(1);
    expect(state.arrows[0].ricochet).toBe(1);

    // The target dodges away and a wall appears in the arrow's path.
    t.x = 1600;
    state.obstacles.push({ x: 950, y: 400, w: 30, h: 100 });
    stepN(state, ZERO, 20);
    expect(state.events.some((e) => e.type === 'bounce')).toBe(true);
    expect(state.arrows).toHaveLength(1); // survived the bounce thanks to the refreshed range
    expect(state.arrows[0].vx).toBeLessThan(0); // flying back the other way
    expect(state.arrows[0].ricochet).toBe(0);

    // A second enemy behind the bounce point gets hit by the reflected arrow.
    const back = addBot(state, { id: 2, x: 780, y: 450 });
    stepN(state, ZERO, 15);
    expect(back.hp).toBeLessThan(100);
  });

  test('bouncing off the arena wall also keeps the arrow alive for a while', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'ricochet');
    const t = addBot(state, { id: 1, x: 0, y: 450 });
    p.x = ARENA_W - 160;
    p.y = 450;
    t.x = p.x + 120;
    t.y = 450;
    stepMatch(state, ZERO);
    p.fireCooldown = 9999;
    t.x = 100; // target leaves, the arrow flies on into the right wall
    stepN(state, ZERO, 14); // the arrow reaches the right wall and bounces
    expect(state.events.some((e) => e.type === 'bounce')).toBe(true);
    expect(state.arrows).toHaveLength(1);
    expect(state.arrows[0].vx).toBeLessThan(0);
  });
});

describe('bigger, sparser arena', () => {
  test('the arena is larger and obstacles are spread apart and away from the borders', () => {
    const state = createMatch({ seed: 7, difficulty: 'normal' });
    expect(ARENA_W).toBeGreaterThanOrEqual(2800);
    expect(ARENA_H).toBeGreaterThanOrEqual(1600);
    expect(state.obstacles).toHaveLength(OBSTACLE_COUNT);
    const os = state.obstacles;
    for (const o of os) {
      expect(o.x).toBeGreaterThanOrEqual(OBSTACLE_EDGE_MARGIN - 0.01);
      expect(o.x + o.w).toBeLessThanOrEqual(ARENA_W - OBSTACLE_EDGE_MARGIN + 0.01);
      expect(o.y).toBeGreaterThanOrEqual(OBSTACLE_EDGE_MARGIN - 0.01);
      expect(o.y + o.h).toBeLessThanOrEqual(ARENA_H - OBSTACLE_EDGE_MARGIN + 0.01);
    }
    for (let i = 0; i < os.length; i++) {
      for (let j = i + 1; j < os.length; j++) {
        const a = os[i];
        const b = os[j];
        const sepX = a.x >= b.x + b.w + OBSTACLE_GAP - 1e-6 || b.x >= a.x + a.w + OBSTACLE_GAP - 1e-6;
        const sepY = a.y >= b.y + b.h + OBSTACLE_GAP - 1e-6 || b.y >= a.y + a.h + OBSTACLE_GAP - 1e-6;
        expect(sepX || sepY).toBe(true);
      }
    }
  });
});
