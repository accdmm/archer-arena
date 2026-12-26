import { describe, expect, test } from 'vitest';
import { createBotState } from '../src/sim/ai';
import { ARROW_SPEED } from '../src/sim/config';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Archer, Difficulty, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
import { makeTestArcher, stepN, ZERO } from './helpers';

function aiState(difficulty: Difficulty = 'normal', seed = 1): MatchState {
  const state = createMatch({ seed, difficulty });
  state.archers = [];
  state.obstacles = [];
  state.beans = [];
  state.healOrbs = [];
  state.healTimer = 0;
  return state;
}

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: `AI ${id}`,
    isBot: true,
    x: 400,
    y: 450,
    fireCooldown: 9999,
    ai: createBotState(state.rng),
    ...overrides,
  });
  state.archers.push(bot);
  return bot;
}

function addPassiveEnemy(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const enemy = makeTestArcher({
    id: 10 + state.archers.length,
    name: '靶子',
    isBot: false,
    x: 700,
    y: 450,
    fireCooldown: 9999,
    ...overrides,
  });
  state.archers.push(enemy);
  return enemy;
}

describe('bot movement', () => {
  test('a bot with no enemy moves toward the nearest bean', () => {
    const state = aiState();
    const bot = addBot(state);
    state.beans.push({ id: 1, x: 700, y: 450, value: 10 });
    stepN(state, ZERO, 60);
    expect(bot.x).toBeGreaterThan(500);
  });

  test('a bot in range fights: shoots and orbits its target', () => {
    const state = aiState('normal');
    const bot = addBot(state, { fireCooldown: 0 });
    const enemy = addPassiveEnemy(state);
    stepN(state, ZERO, 60);

    expect(state.events.some((e) => e.type === 'shot' && e.archerId === bot.id)).toBe(true);
    const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
    expect(dist).toBeGreaterThan(120);
    expect(dist).toBeLessThan(450);
  });

  test('a low-HP bot flees from the nearest enemy', () => {
    const state = aiState('normal');
    const bot = addBot(state, { x: 500, y: 450, hp: 20 });
    const enemy = addPassiveEnemy(state, { x: 700, y: 450 });
    stepN(state, ZERO, 30);
    const dist = Math.hypot(enemy.x - bot.x, enemy.y - bot.y);
    expect(dist).toBeGreaterThan(260);
  });

  test('a low-HP bot heads for the nearest heal orb instead', () => {
    const state = aiState('normal');
    const bot = addBot(state, { x: 500, y: 450, hp: 20 });
    addPassiveEnemy(state, { x: 700, y: 450 });
    state.healOrbs.push({ id: 1, x: 300, y: 450, amount: 30 });
    stepN(state, ZERO, 30);
    expect(bot.x).toBeLessThan(460);
    expect(bot.ai?.mode).toBe('heal');
  });

  test('a hard bot sidesteps an incoming arrow', () => {
    let dodged = false;
    for (let seed = 1; seed <= 30 && !dodged; seed++) {
      const state = aiState('hard', seed);
      const bot = addBot(state);
      state.arrows.push({
        id: 77,
        ownerId: 99,
        x: 600,
        y: 455,
        vx: -ARROW_SPEED,
        vy: 0,
        damage: 1,
        pierce: 0,
        ricochet: 0,
        rangeLeft: 520,
        hitIds: [],
        explosive: 0,
        split: 0,
        slow: 0,
        lifesteal: 0,
        isSplit: false,
      });
      stepN(state, ZERO, 4);
      if (Math.abs(bot.y - 450) > 3) dodged = true;
    }
    expect(dodged).toBe(true);
  });

  test('a dodging bot escapes the arrow unharmed', () => {
    let escaped = false;
    for (let seed = 1; seed <= 30 && !escaped; seed++) {
      const state = aiState('hard', seed);
      const bot = addBot(state);
      state.arrows.push({
        id: 77,
        ownerId: 99,
        x: 600,
        y: 455,
        vx: -ARROW_SPEED,
        vy: 0,
        damage: 10,
        pierce: 0,
        ricochet: 0,
        rangeLeft: 520,
        hitIds: [],
        explosive: 0,
        split: 0,
        slow: 0,
        lifesteal: 0,
        isSplit: false,
      });
      stepN(state, ZERO, 25);
      if (bot.hp === 100 && Math.abs(bot.y - 450) > 20) escaped = true;
    }
    expect(escaped).toBe(true);
  });
});

describe('bot perception', () => {
  test('bot shots stay within their difficulty aim error', () => {
    const errors = (difficulty: Difficulty): number[] => {
      const state = aiState(difficulty, 5);
      const bot = addBot(state, { fireCooldown: 0 });
      addPassiveEnemy(state, { hp: 1e6, stats: { ...computeStats({}), maxHp: 1e6 } });
      stepN(state, ZERO, 600);
      const out: number[] = [];
      for (const e of state.events) {
        if (e.type !== 'shot' || e.archerId !== bot.id) continue;
        const exact = Math.atan2(450 - e.y, 700 - e.x);
        let diff = e.angle - exact;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        out.push(Math.abs(diff));
      }
      return out;
    };

    const easy = errors('easy');
    const hard = errors('hard');
    expect(easy.length).toBeGreaterThan(5);
    expect(hard.length).toBeGreaterThan(5);

    const deg = (r: number) => (r * 180) / Math.PI;
    expect(Math.max(...easy.map(deg))).toBeLessThanOrEqual(15 + 1e-6);
    expect(Math.max(...hard.map(deg))).toBeLessThanOrEqual(3 + 1e-6);
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean(easy)).toBeGreaterThan(mean(hard));
  });

  test('easy bots take longer than hard bots to acquire a new target', () => {
    const lockTime = (difficulty: Difficulty): number => {
      const state = aiState(difficulty, 2);
      const bot = addBot(state);
      stepN(state, ZERO, 1); // evaluates with no enemy -> timer reset to reaction
      expect(bot.targetId).toBeNull();
      addPassiveEnemy(state);
      let ticks = 0;
      while (bot.targetId === null && ticks < 120) {
        stepMatch(state, ZERO);
        ticks++;
      }
      return ticks / 60;
    };

    const easy = lockTime('easy');
    const hard = lockTime('hard');
    expect(easy).toBeGreaterThan(0.4);
    expect(easy).toBeLessThan(0.6);
    expect(hard).toBeGreaterThan(0.1);
    expect(hard).toBeLessThan(0.2);
    expect(easy).toBeGreaterThan(hard);
  });
});
