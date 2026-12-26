import { describe, expect, test } from 'vitest';
import {
  ARENA_H,
  ARENA_W,
  ARCHER_COUNT,
  BASE_HP,
  BASE_SPEED,
  BEAN_MAX,
  MATCH_DURATION,
  OBSTACLE_COUNT,
} from '../src/sim/config';
import { circleRectOverlap } from '../src/sim/geometry';
import { createMatch, stepMatch } from '../src/sim/match';
import type { MatchState } from '../src/sim/types';
import { soloState, stepN, ZERO } from './helpers';

function layout(state: MatchState) {
  return {
    obstacles: state.obstacles,
    archers: state.archers.map((a) => ({ x: a.x, y: a.y })),
    beans: state.beans.map((b) => ({ x: b.x, y: b.y })),
  };
}

describe('createMatch', () => {
  test('creates a playing match with 1 player and 7 bots at level 1', () => {
    const state = createMatch({ seed: 1, difficulty: 'normal' });
    expect(state.status).toBe('playing');
    expect(state.time).toBe(0);
    expect(state.duration).toBe(MATCH_DURATION);
    expect(state.archers).toHaveLength(ARCHER_COUNT);

    const [player, ...bots] = state.archers;
    expect(player.isBot).toBe(false);
    expect(player.name).toBe('你');
    expect(player.id).toBe(0);
    expect(bots.every((b) => b.isBot)).toBe(true);
    expect(bots.map((b) => b.name)).toEqual(['AI 1', 'AI 2', 'AI 3', 'AI 4', 'AI 5', 'AI 6', 'AI 7']);

    for (const a of state.archers) {
      expect(a.hp).toBe(BASE_HP);
      expect(a.level).toBe(1);
      expect(a.exp).toBe(0);
      expect(a.kills).toBe(0);
      expect(a.alive).toBe(true);
    }
  });

  test('spawns 8 obstacles and 24 exp beans clear of obstacles', () => {
    const state = createMatch({ seed: 1, difficulty: 'normal' });
    expect(state.obstacles).toHaveLength(OBSTACLE_COUNT);
    expect(state.beans).toHaveLength(BEAN_MAX);

    for (const b of state.beans) {
      expect(b.value).toBe(10);
      expect(state.obstacles.some((o) => circleRectOverlap(b.x, b.y, 1, o))).toBe(false);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x).toBeLessThanOrEqual(ARENA_W);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeLessThanOrEqual(ARENA_H);
    }
  });

  test('archers spawn inside the arena, clear of obstacles and apart from each other', () => {
    const state = createMatch({ seed: 1, difficulty: 'normal' });
    for (const a of state.archers) {
      expect(a.x).toBeGreaterThanOrEqual(a.radius);
      expect(a.x).toBeLessThanOrEqual(ARENA_W - a.radius);
      expect(a.y).toBeGreaterThanOrEqual(a.radius);
      expect(a.y).toBeLessThanOrEqual(ARENA_H - a.radius);
      expect(state.obstacles.some((o) => circleRectOverlap(a.x, a.y, a.radius, o))).toBe(false);
    }
    for (let i = 0; i < state.archers.length; i++) {
      for (let j = i + 1; j < state.archers.length; j++) {
        const a = state.archers[i];
        const b = state.archers[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(120);
      }
    }
  });

  test('same seed reproduces the same layout, different seeds differ', () => {
    const a = createMatch({ seed: 42, difficulty: 'normal' });
    const b = createMatch({ seed: 42, difficulty: 'normal' });
    const c = createMatch({ seed: 43, difficulty: 'normal' });
    expect(layout(a)).toEqual(layout(b));
    expect(layout(a)).not.toEqual(layout(c));
  });

  test('stores the chosen difficulty', () => {
    expect(createMatch({ seed: 1, difficulty: 'hard' }).difficulty).toBe('hard');
  });
});

describe('stepMatch: time and match flow', () => {
  test('advances match time by dt', () => {
    const state = soloState();
    stepMatch(state, ZERO, 1 / 60);
    expect(state.time).toBeCloseTo(1 / 60);
  });

  test('ends when time reaches the match duration, once', () => {
    const state = soloState();
    state.time = MATCH_DURATION - 0.01;
    stepMatch(state, ZERO, 1 / 60);
    expect(state.status).toBe('ended');
    expect(state.time).toBe(MATCH_DURATION);
    expect(state.events.filter((e) => e.type === 'matchEnded')).toHaveLength(1);

    stepMatch(state, ZERO, 1 / 60);
    expect(state.time).toBe(MATCH_DURATION);
    expect(state.events.filter((e) => e.type === 'matchEnded')).toHaveLength(1);
  });

  test('does nothing while an upgrade choice is pending', () => {
    const state = soloState();
    state.status = 'choosing';
    state.upgradeQueue.push(['damage', 'speed', 'regen']);
    stepMatch(state, { x: 1, y: 0 }, 1 / 60);
    expect(state.time).toBe(0);
    expect(state.archers[0].x).toBe(800);
  });
});

describe('stepMatch: player movement', () => {
  test('moves the player at base speed in the intent direction', () => {
    const state = soloState();
    const p = state.archers[0];
    stepN(state, { x: 1, y: 0 }, 60);
    expect(p.x - 800).toBeCloseTo(BASE_SPEED, 0);
    expect(p.y).toBeCloseTo(450);
  });

  test('normalizes diagonal and oversized intents', () => {
    const state = soloState();
    const p = state.archers[0];
    stepN(state, { x: 3, y: 3 }, 60);
    expect(Math.hypot(p.x - 800, p.y - 450)).toBeCloseTo(BASE_SPEED, 0);
  });

  test('analog intent below 1 scales the speed', () => {
    const state = soloState();
    const p = state.archers[0];
    stepN(state, { x: 0.5, y: 0 }, 60);
    expect(p.x - 800).toBeCloseTo(BASE_SPEED * 0.5, 0);
  });

  test('clamps at the arena edge', () => {
    const state = soloState();
    const p = state.archers[0];
    p.x = ARENA_W - 30;
    stepN(state, { x: 1, y: 0 }, 60);
    expect(p.x).toBeCloseTo(ARENA_W - p.radius);
  });

  test('an obstacle blocks movement', () => {
    const state = soloState();
    state.obstacles.push({ x: 900, y: 400, w: 100, h: 100 });
    const p = state.archers[0];
    p.x = 800;
    p.y = 450;
    stepN(state, { x: 1, y: 0 }, 60);
    // 3.5 units per tick: 800 + 22 * 3.5 = 877, next tick would overlap the rect and is blocked.
    expect(p.x).toBeLessThanOrEqual(880);
    expect(p.x).toBeGreaterThan(876);
  });

  test('diagonal intent slides along an obstacle', () => {
    const state = soloState();
    state.obstacles.push({ x: 900, y: 400, w: 100, h: 100 });
    const p = state.archers[0];
    p.x = 850;
    p.y = 450;
    stepN(state, { x: 1, y: 1 }, 18); // 0.3s -> ~44.5 units per axis if unobstructed
    expect(p.x).toBeCloseTo(880, 0);
    expect(p.y).toBeGreaterThan(490);
    expect(p.y).toBeLessThan(500);
  });

  test('a dead archer does not move', () => {
    const state = soloState();
    const p = state.archers[0];
    p.alive = false;
    p.respawnTimer = 99;
    stepN(state, { x: 1, y: 0 }, 60);
    expect(p.x).toBe(800);
  });
});
