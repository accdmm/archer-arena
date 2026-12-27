import { describe, expect, test } from 'vitest';
import {
  ARROW_RANGE,
  ARROW_SPEED,
  BOUNTY_EXP_MULT,
  CHEST_EXP,
  CHEST_INTERVAL,
  CHEST_MAX,
  CHEST_RADIUS,
  KILL_BONUS_EXP,
  KILL_LEVEL_EXP,
  LASER_COOLDOWN,
  STREAK_COOLDOWN,
  TIMED_REWARD_INTERVAL,
} from '../src/sim/config';
import { chooseUpgrade, expToNext, stepMatch } from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { applyUpgrade } from '../src/sim/upgrades';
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

/** Keeps a solo state quiet: full bean field + full heal orbs far away so nothing spawns or is picked up. */
function quietState(): MatchState {
  const state = soloState();
  for (let i = 0; i < 36; i++) state.beans.push({ id: 900 + i, x: 40, y: 40 + i * 2, value: 10 });
  for (let i = 0; i < 3; i++) state.healOrbs.push({ id: 950 + i, x: 2360, y: 40 + i * 3, amount: 30 });
  // No bots so no bounty is picked.
  return state;
}

describe('exp curve', () => {
  test('levels 1-4 keep 50*L; from level 5 the cost grows 10% per level faster', () => {
    expect(expToNext(1)).toBe(50);
    expect(expToNext(2)).toBe(100);
    expect(expToNext(3)).toBe(150);
    expect(expToNext(4)).toBe(200);
    expect(expToNext(5)).toBe(275);
    expect(expToNext(6)).toBe(360);
    expect(expToNext(8)).toBe(560);
    expect(expToNext(10)).toBe(800);
    expect(expToNext(12)).toBe(1080);
  });
});

describe('timed bonus choice', () => {
  test('the player gets one upgrade choice every TIMED_REWARD_INTERVAL seconds', () => {
    const state = quietState();
    stepN(state, ZERO, 60 * (TIMED_REWARD_INTERVAL - 1));
    expect(state.status).toBe('playing');
    stepN(state, ZERO, 70); // crosses the 45s mark (chests/bounty do not exist / no bots)
    expect(state.status).toBe('choosing');
    expect(state.upgradeQueue).toHaveLength(1);
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'timed')).toBe(true);
  });
});

describe('chest', () => {
  test('a chest spawns every CHEST_INTERVAL seconds (max CHEST_MAX) and can be picked up for exp + a bonus choice', () => {
    const state = quietState();
    // Park two chests far away so no more spawn during the pickup check.
    stepN(state, ZERO, 60 * (CHEST_INTERVAL + 0.1));
    // One chest should have spawned somewhere on the field.
    expect(state.chests.length).toBeGreaterThanOrEqual(1);
    expect(state.chests.length).toBeLessThanOrEqual(CHEST_MAX);
    state.chests.length = 0;
    state.chestTimer = 0;
    const p = state.archers[0];
    state.chests.push({ id: 7777, x: p.x + p.radius + CHEST_RADIUS - 2, y: p.y });
    stepMatch(state, ZERO);
    expect(state.chests).toHaveLength(0);
    expect(state.archers[0].exp).toBe(CHEST_EXP);
    expect(state.status).toBe('choosing');
    expect(state.events.some((e) => e.type === 'chestPickup' && e.archerId === 0)).toBe(true);
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'chest')).toBe(true);
    chooseUpgrade(state, 0);
    expect(state.status).toBe('playing');
  });
});

describe('kill streak bonus', () => {
  test('3 kills within the window grant a bonus choice, reset the streak and start the cooldown', () => {
    const state = soloState();
    for (let i = 0; i < 3; i++) addBot(state, { id: i + 1, x: 870 + i * 30, y: 450, hp: 1 });
    let ticks = 0;
    while (ticks < 60 * 5 && state.status !== 'choosing') {
      stepMatch(state, ZERO);
      ticks++;
    }
    // The 2nd kill levels the player up first; resolve that pick and continue.
    if (state.status === 'choosing' && state.upgradeQueue.length > 0) {
      chooseUpgrade(state, 0);
    }
    while (ticks < 60 * 5 && state.status !== 'choosing') {
      stepMatch(state, ZERO);
      ticks++;
    }
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'streak')).toBe(true);
    expect(state.archers[0].killStreak).toBe(0);
    expect(state.archers[0].streakCooldown).toBeCloseTo(STREAK_COOLDOWN, 5);
    expect(state.status).toBe('choosing');
  });
});

describe('bounty', () => {
  test('killing the bounty target doubles the kill exp and grants a bonus choice', () => {
    const state = soloState();
    const bot = addBot(state, { id: 1, x: 1000, y: 450, hp: 1 });
    state.bountyId = bot.id;
    addArrow(state, { x: 950, y: 450, vx: ARROW_SPEED });
    stepN(state, ZERO, 20);
    expect(bot.alive).toBe(false);
    expect(state.bountyId).toBeNull();
    const gain = state.events.find((e) => e.type === 'expGain' && e.archerId === 0);
    expect(gain && gain.type === 'expGain' ? gain.amount : 0).toBe(
      (KILL_BONUS_EXP + KILL_LEVEL_EXP) * BOUNTY_EXP_MULT,
    );
    expect(state.events.some((e) => e.type === 'bountyClaimed' && e.archerId === 0)).toBe(true);
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'bounty')).toBe(true);
  });

  test('a bounty target is picked every BOUNTY_INTERVAL seconds from living bots', () => {
    const state = soloState();
    const bot = addBot(state, { id: 1, x: 1600, y: 1200 });
    state.beans.length = 0;
    state.bountyTimer = 0.05;
    stepN(state, ZERO, 5);
    expect(state.bountyId).toBe(bot.id);
    expect(state.events.some((e) => e.type === 'bounty' && e.archerId === bot.id)).toBe(true);
  });
});

describe('crit', () => {
  test('a crit roll doubles the damage and flags the hit event', () => {
    const state = soloState();
    const target = addBot(state, { id: 1, x: 950, y: 450 });
    state.archers[0].fireCooldown = 9999; // only the crit arrow may hit
    addArrow(state, { x: 900, y: 450, damage: 20, crit: 1 });
    stepN(state, ZERO, 10);
    expect(target.hp).toBe(100 - 40);
    expect(state.events.some((e) => e.type === 'hit' && e.crit === true)).toBe(true);
  });

  test('computeStats scales crit chance 15% then +10% per stack up to 75%', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'crit');
    expect(p.stats.crit).toBeCloseTo(0.15);
    applyUpgrade(p, 'crit');
    expect(p.stats.crit).toBeCloseTo(0.25);
    for (let i = 0; i < 20; i++) applyUpgrade(p, 'crit');
    expect(p.stats.crit).toBeCloseTo(0.75);
  });
});

describe('armor', () => {
  test('reduces direct hit damage by 15% per stack (max 60%)', () => {
    const state = soloState();
    const target = addBot(state, { id: 1, x: 950, y: 450 });
    target.stacks = { armor: 2 };
    target.stats = { ...target.stats, armor: 0.3 };
    state.archers[0].fireCooldown = 9999; // only this arrow may hit
    addArrow(state, { x: 900, y: 450, damage: 25 });
    stepN(state, ZERO, 10);
    expect(target.hp).toBeCloseTo(100 - 25 * 0.7, 5);
  });
});

describe('magnet', () => {
  test('expands the pickup radius by 40% per stack', () => {
    const state = soloState();
    const p = state.archers[0];
    // A bean just outside the base pickup radius (20 + 9 = 29) but inside 29 * 1.4.
    state.beans.push({ id: 1, x: p.x + 35, y: p.y, value: 10 });
    state.beanTimer = 0;
    stepMatch(state, ZERO);
    expect(state.beans).toHaveLength(1);
    p.stacks = { magnet: 1 };
    p.stats = { ...p.stats, magnet: 0.4 };
    stepMatch(state, ZERO);
    expect(state.archers[0].exp).toBe(10);
  });
});

describe('magnet pull', () => {
  test('exp beans and heal orbs inside the pull radius drift toward the magnet archer and get picked up', () => {
    const state = soloState();
    const p = state.archers[0];
    p.stacks = { magnet: 1 };
    p.stats = { ...p.stats, magnet: 0.4 };
    p.hp = 50;
    state.beans.push({ id: 1, x: p.x + 100, y: p.y, value: 10 });
    state.healOrbs.push({ id: 2, x: p.x, y: p.y + 100, amount: 30 });
    stepMatch(state, ZERO);
    // Pulled toward the archer (x decreases for the bean, y decreases for the heal orb).
    expect(state.beans[0].x).toBeLessThan(p.x + 100);
    expect(state.healOrbs.length === 0 || state.healOrbs[0].y < p.y + 100).toBe(true);
    stepN(state, ZERO, 30);
    expect(state.archers[0].exp).toBeGreaterThanOrEqual(10);
    expect(state.archers[0].hp).toBe(80);
  });

  test('without magnet the orbs stay put', () => {
    const state = soloState();
    const p = state.archers[0];
    state.beans.push({ id: 1, x: p.x + 100, y: p.y, value: 10 });
    stepN(state, ZERO, 30);
    expect(state.beans.some((b) => b.id === 1 && Math.abs(b.x - (p.x + 100)) < 0.01)).toBe(true);
  });
});

describe('chain lightning', () => {
  test('a hit arcs to the nearest other enemy within range for 40% damage with no statuses', () => {
    const state = soloState();
    const primary = addBot(state, { id: 1, x: 950, y: 450 });
    const near = addBot(state, { id: 2, x: 950, y: 560 }); // 110 away from primary -> chained
    const far = addBot(state, { id: 3, x: 950, y: 760 }); // 200 away from primary -> out of range
    state.archers[0].fireCooldown = 9999; // only this arrow may hit
    addArrow(state, { x: 900, y: 450, damage: 25, chain: 1 });
    stepN(state, ZERO, 10);
    expect(primary.hp).toBe(75);
    expect(near.hp).toBeCloseTo(100 - 25 * 0.4, 5);
    expect(far.hp).toBe(100);
    expect(near.poisonStacks).toBe(0);
    expect(near.stunTimer).toBe(0);
    expect(state.events.some((e) => e.type === 'chain')).toBe(true);
  });
});

describe('weapon: frost staff (冰霜法杖)', () => {
  test('fires a slower ice bolt that deals 110% and slows 40% for 2 seconds', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wFrost');
    const target = addBot(state, { id: 1, x: 950, y: 450 });
    stepMatch(state, ZERO);
    expect(state.arrows).toHaveLength(1);
    const bolt = state.arrows[0];
    expect(bolt.look).toBe('frost');
    expect(Math.hypot(bolt.vx, bolt.vy)).toBeCloseTo(ARROW_SPEED * 0.75);
    expect(bolt.damage).toBeCloseTo(25 * 1.1);
    p.fireCooldown = 9999;
    let guard = 0;
    while (target.slowTimer === 0 && guard < 40) {
      stepMatch(state, ZERO);
      guard++;
    }
    expect(guard).toBeLessThan(40);
    expect(target.hp).toBeCloseTo(100 - 25 * 1.1, 5);
    expect(target.slowRatio).toBeCloseTo(0.4, 5);
    expect(target.slowTimer).toBeCloseTo(2, 5);
  });
});

describe('weapon: laser (激光)', () => {
  test('fires an instant piercing beam that hits every enemy in line and sets a 1.6s cooldown', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wLaser');
    const a = addBot(state, { id: 1, x: 900, y: 450 });
    const b = addBot(state, { id: 2, x: 1000, y: 450 });
    stepMatch(state, ZERO);
    expect(state.events.some((e) => e.type === 'laser' && e.archerId === 0)).toBe(true);
    expect(a.hp).toBeCloseTo(100 - 25 * 0.9, 5);
    expect(b.hp).toBeCloseTo(100 - 25 * 0.9, 5);
    expect(p.fireCooldown).toBeCloseTo(LASER_COOLDOWN, 5);
    expect(state.arrows).toHaveLength(0);
  });

  test('an obstacle blocks the line of sight; once clear the beam fires and respects its cooldown', () => {
    const state = soloState();
    const p = state.archers[0];
    applyUpgrade(p, 'wLaser');
    const behind = addBot(state, { id: 1, x: p.x + 200, y: 450 });
    state.obstacles.push({ x: p.x + 80, y: 400, w: 40, h: 100 });
    stepMatch(state, ZERO);
    expect(behind.hp).toBe(100);
    expect(state.events.some((e) => e.type === 'laser')).toBe(false);
    state.obstacles.length = 0;
    stepMatch(state, ZERO);
    expect(behind.hp).toBeCloseTo(100 - 25 * 0.9, 5);
    expect(p.fireCooldown).toBeCloseTo(LASER_COOLDOWN, 5);
    stepN(state, ZERO, 30); // still cooling down: no second beam
    expect(behind.hp).toBeCloseTo(100 - 25 * 0.9, 5);
    stepN(state, ZERO, Math.ceil(LASER_COOLDOWN * 60));
    expect(behind.hp).toBeCloseTo(100 - 2 * 25 * 0.9, 5);
    expect(ARROW_RANGE * 1.2).toBeGreaterThan(200);
  });
});
