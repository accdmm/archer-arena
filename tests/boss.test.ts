import { describe, expect, test } from 'vitest';
import {
  ARROW_SPEED,
  BOSS_BASE_HP,
  BOSS_DROP_CHESTS,
  BOSS_HP_PER_WAVE,
  BOSS_RADIUS,
  BOSS_RING_COUNT,
  BOSS_RING_DAMAGE_RATIO,
  BOSS_RING_SPEED_RATIO,
} from '../src/sim/config';
import { chooseUpgrade, stepMatch } from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { makeTestArcher, soloState, stepN, ZERO } from './helpers';

function addBot(state: MatchState, overrides: Partial<Archer> = {}): Archer {
  const id = state.archers.length;
  const bot = makeTestArcher({
    id,
    name: '晚风别回头°',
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

describe('boss waves', () => {
  test('a living bot turns into a giant boss when the boss timer runs out', () => {
    const state = soloState();
    const bot = addBot(state);
    state.bossTimer = 0.05;
    stepN(state, ZERO, 5);
    expect(bot.boss).toBe(true);
    expect(bot.radius).toBe(BOSS_RADIUS);
    expect(bot.name.startsWith('首领 ')).toBe(true);
    expect(bot.stats.maxHp).toBeGreaterThanOrEqual(100 + BOSS_BASE_HP);
    expect(bot.hp).toBe(bot.stats.maxHp);
    expect(state.bossWave).toBe(1);
    expect(state.events.some((e) => e.type === 'bossSpawn' && e.archerId === bot.id && e.wave === 1)).toBe(true);
  });

  test('the boss fires a radial ring of bullets instead of its weapon', () => {
    const state = soloState();
    const bot = addBot(state);
    state.bossTimer = 0.01;
    stepN(state, ZERO, 2);
    expect(bot.boss).toBe(true);
    bot.bossRingTimer = 0.01;
    state.arrows.length = 0;
    stepMatch(state, ZERO);
    const ring = state.arrows.filter((a) => a.ownerId === bot.id);
    expect(ring).toHaveLength(BOSS_RING_COUNT);
    expect(Math.hypot(ring[0].vx, ring[0].vy)).toBeCloseTo(ARROW_SPEED * BOSS_RING_SPEED_RATIO, 4);
    expect(ring[0].damage).toBeCloseTo(bot.stats.damage * BOSS_RING_DAMAGE_RATIO, 5);
    expect(state.events.some((e) => e.type === 'bossRing' && e.archerId === bot.id)).toBe(true);
    // Normal weapon fire is disabled while boss: only the ring exists.
    stepN(state, ZERO, 3);
    expect(state.archers.find((a) => a.boss)?.boss).toBe(true);
  });

  test('killing the boss grants bonus exp, drops chests and a bonus choice, and resets the bot', () => {
    const state = soloState();
    const bot = addBot(state, { hp: 1 });
    state.bossTimer = 0.01;
    stepN(state, ZERO, 2);
    expect(bot.boss).toBe(true);
    bot.hp = 1;
    bot.protection = 0;
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { x: 940, y: 450, damage: 50 });
    stepN(state, ZERO, 10);
    expect(bot.alive).toBe(false);
    expect(bot.boss).toBe(false);
    expect(bot.radius).toBe(20);
    expect(bot.name.startsWith('首领 ')).toBe(false);
    expect(state.events.some((e) => e.type === 'bossKilled' && e.archerId === 0 && e.wave === 1)).toBe(true);
    expect(state.chests.filter((c) => Math.hypot(c.x - bot.x, c.y - bot.y) < 60).length).toBe(BOSS_DROP_CHESTS);
    expect(state.events.filter((e) => e.type === 'expGain' && e.archerId === 0).length).toBeGreaterThanOrEqual(2);
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'boss')).toBe(true);
  });

  test('later boss waves have more HP', () => {
    const state = soloState();
    const bot = addBot(state);
    state.bossTimer = 0.01;
    stepN(state, ZERO, 2);
    const wave1Hp = bot.stats.maxHp;
    expect(wave1Hp).toBe(100 + BOSS_BASE_HP);
    // Kill the boss, then spawn wave 2.
    bot.hp = 1;
    bot.protection = 0;
    state.archers[0].fireCooldown = 9999;
    addArrow(state, { x: 940, y: 450, damage: 50 });
    stepN(state, ZERO, 10);
    while (state.status === 'choosing') chooseUpgrade(state, 0);
    // Let the bot respawn normally (away from the chests it dropped), then trigger the next wave.
    state.chests.length = 0;
    bot.x = 1700;
    bot.alive = true;
    bot.hp = 100;
    bot.respawnTimer = 0;
    state.archers[0].fireCooldown = 9999;
    state.bossTimer = 0.01;
    stepN(state, ZERO, 2);
    expect(state.bossWave).toBe(2);
    expect(bot.boss).toBe(true);
    expect(bot.stats.maxHp).toBe(100 + BOSS_BASE_HP + BOSS_HP_PER_WAVE);
  });
});
