import { describe, expect, test } from 'vitest';
import { GRASS_PATCH_COUNT } from '../src/sim/config';
import { createMatch, stepMatch } from '../src/sim/match';
import { findTarget } from '../src/sim/perception';
import { restoreMatch, snapshotMatch } from '../src/sim/save';
import type { Archer, MatchState } from '../src/sim/types';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: '对浪漫过敏゛',
    isBot: true,
    x: 1000,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

describe('grass bushes', () => {
  test('a match spawns grass patches clear of obstacles', () => {
    const state = createMatch({ seed: 5, difficulty: 'normal' });
    expect(state.grass.length).toBe(GRASS_PATCH_COUNT);
    for (const g of state.grass) {
      expect(g.w).toBeGreaterThan(100);
      expect(g.h).toBeGreaterThan(80);
      for (const o of state.obstacles) {
        const overlap =
          g.x < o.x + o.w + 30 && g.x + g.w + 30 > o.x && g.y < o.y + o.h + 30 && g.y + g.h + 30 > o.y;
        expect(overlap).toBe(false);
      }
    }
  });

  test('standing in grass hides the archer from auto-aim; firing reveals it again', () => {
    const state = soloState();
    const p = state.archers[0];
    const bot = addBot(state, { id: 1, x: 1000, y: 450 });
    state.grass.push({ id: 0, x: p.x - 100, y: p.y - 80, w: 200, h: 160 });
    stepMatch(state, ZERO);
    expect(p.hidden).toBe(true);
    expect(findTarget(state, bot)).toBeNull();
    // The player auto-fires at the visible bot, which reveals them for a moment.
    stepN(state, ZERO, 2);
    expect(p.revealTimer).toBeGreaterThan(0);
    expect(p.hidden).toBe(false);
    expect(findTarget(state, bot)).toBe(p);
    // Move the bot out of range so the player stops firing; then the reveal expires.
    bot.x = 1800;
    stepN(state, ZERO, Math.ceil(1.3 * 60));
    expect(p.hidden).toBe(true);
    // A hidden bot is not offered to the player's auto-aim either.
    bot.x = 860; // bot steps into the same bush
    stepMatch(state, ZERO);
    expect(bot.hidden).toBe(true);
    expect(findTarget(state, p)).toBeNull();
  });

  test('leaving the grass ends the hidden state', () => {
    const state = soloState();
    const p = state.archers[0];
    state.grass.push({ id: 0, x: p.x - 100, y: p.y - 80, w: 200, h: 160 });
    stepMatch(state, ZERO);
    expect(p.hidden).toBe(true);
    p.x = p.x + 400;
    p.revealTimer = 0;
    stepMatch(state, ZERO);
    expect(p.hidden).toBe(false);
  });

  test('grass and hidden state survive a save / restore round trip', () => {
    const state = soloState();
    state.grass.push({ id: 0, x: 700, y: 400, w: 200, h: 160 });
    state.archers[0].x = 800;
    state.archers[0].y = 450;
    stepMatch(state, ZERO);
    const snap = JSON.parse(JSON.stringify(snapshotMatch(state))) as ReturnType<typeof snapshotMatch>;
    const restored = restoreMatch(snap);
    expect(restored.grass).toEqual(state.grass);
    expect(restored.archers[0].hidden).toBe(true);
  });

  test('createMatch accepts a temporary player nickname', () => {
    const named = createMatch({ seed: 1, difficulty: 'normal', playerName: '布布小跟班' });
    expect(named.archers[0].name).toBe('布布小跟班');
    const plain = createMatch({ seed: 1, difficulty: 'normal' });
    expect(plain.archers[0].name).toBe('你');
    const blank = createMatch({ seed: 1, difficulty: 'normal', playerName: '   ' });
    expect(blank.archers[0].name).toBe('你');
  });
});
