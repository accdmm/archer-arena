import { describe, expect, test } from 'vitest';
import {
  ARROW_RANGE,
  ARROW_SPEED,
  CHARGE_COOLDOWN,
  CHARGE_MOVE_MULT,
  CHARGE_TIME,
  CHARGED_FULL_PIERCE,
  CHARGED_MAX_CRIT,
  CHARGED_MAX_DAMAGE_RATIO,
  CHARGED_MAX_SPEED_RATIO,
  CHARGED_MIN_DAMAGE_RATIO,
  CHARGED_MIN_SPEED_RATIO,
  MELEE_COOLDOWN,
  MELEE_DAMAGE_RATIO,
  MELEE_DURATION,
  RESPAWN_CHOICE_DELAY,
} from '../src/sim/config';
import {
  chooseUpgrade,
  releaseCharge,
  startCharge,
  startMelee,
  stepMatch,
  cancelCharge,
} from '../src/sim/match';
import type { Archer, Arrow, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';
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
    ownerId: 99,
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

describe('charged arrow skill', () => {
  test('holding charges up to full in CHARGE_TIME and slows movement to 80%', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    expect(startCharge(p)).toBe(true);
    expect(p.charging).toBe(true);
    stepN(state, ZERO, Math.ceil(CHARGE_TIME * 60) + 5);
    expect(p.chargeTime).toBeCloseTo(CHARGE_TIME, 5);

    // Movement while charging: 210 * 0.8 = 168 units per second.
    const x0 = p.x;
    stepN(state, { x: 1, y: 0 }, 60);
    expect(p.x - x0).toBeCloseTo(210 * CHARGE_MOVE_MULT, 0);
  });

  test('a full-charge release fires a heavy fast crit-piercing arrow and starts the cooldown', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    startCharge(p);
    stepN(state, ZERO, Math.ceil(CHARGE_TIME * 60) + 5);
    expect(releaseCharge(state, p)).toBe(true);
    expect(state.arrows).toHaveLength(1);
    const a = state.arrows[0];
    expect(a.look).toBe('charged');
    expect(a.damage).toBeCloseTo(25 * CHARGED_MAX_DAMAGE_RATIO, 5);
    expect(Math.hypot(a.vx, a.vy)).toBeCloseTo(ARROW_SPEED * CHARGED_MAX_SPEED_RATIO, 5);
    expect(a.crit).toBeCloseTo(CHARGED_MAX_CRIT, 5);
    expect(a.pierce).toBe(CHARGED_FULL_PIERCE);
    expect(a.rangeLeft).toBeCloseTo(ARROW_RANGE * 1.15, 4);
    expect(state.events.some((e) => e.type === 'chargedShot' && e.archerId === 0)).toBe(true);
    expect(p.charging).toBe(false);
    expect(p.chargeCooldown).toBeCloseTo(CHARGE_COOLDOWN, 5);
    // On cooldown: cannot start another charge until it expires.
    expect(startCharge(p)).toBe(false);
  });

  test('a half charge scales damage / speed / crit linearly and grants no bonus pierce', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    startCharge(p);
    p.chargeTime = CHARGE_TIME * 0.5;
    releaseCharge(state, p);
    const a = state.arrows[0];
    expect(a.damage).toBeCloseTo(25 * (CHARGED_MIN_DAMAGE_RATIO + (CHARGED_MAX_DAMAGE_RATIO - CHARGED_MIN_DAMAGE_RATIO) * 0.5), 5);
    expect(Math.hypot(a.vx, a.vy)).toBeCloseTo(ARROW_SPEED * (CHARGED_MIN_SPEED_RATIO + (CHARGED_MAX_SPEED_RATIO - CHARGED_MIN_SPEED_RATIO) * 0.5), 5);
    expect(a.crit).toBeCloseTo(0.1 + 0.5 * 0.5, 5);
    expect(a.pierce).toBe(0);
  });

  test('a quick tap fires a fast shot at the baseline 35% charge', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    startCharge(p);
    releaseCharge(state, p);
    const a = state.arrows[0];
    expect(a.look).toBe('charged');
    expect(a.damage).toBeCloseTo(25 * (CHARGED_MIN_DAMAGE_RATIO + (CHARGED_MAX_DAMAGE_RATIO - CHARGED_MIN_DAMAGE_RATIO) * 0.35), 5);
    expect(a.pierce).toBe(0);
    expect(state.events.some((e) => e.type === 'chargedShot' && Math.abs(e.charge - 0.35) < 1e-6)).toBe(true);
  });

  test('cancelCharge aborts without firing or starting the cooldown', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    startCharge(p);
    stepN(state, ZERO, 20);
    cancelCharge(p);
    expect(p.charging).toBe(false);
    expect(p.chargeTime).toBe(0);
    expect(p.chargeCooldown).toBe(0);
    expect(releaseCharge(state, p)).toBe(false);
    expect(state.arrows).toHaveLength(0);
  });
});

describe('melee / parry skill', () => {
  test('a reflected enemy bullet becomes the player bullet: owner swapped and velocity reversed', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    const bullet = addArrow(state, { x: 860, y: 450, vx: -300, vy: 0, ownerId: 99, damage: 30 });
    expect(startMelee(state, p)).toBe(true);
    // During windup (first ticks) nothing happens yet.
    stepMatch(state, ZERO);
    expect(bullet.ownerId).toBe(99);
    stepN(state, ZERO, 6); // inside the active window (0.08 - 0.18s)
    expect(bullet.ownerId).toBe(p.id);
    expect(bullet.vx).toBeCloseTo(300, 5);
    expect(bullet.damage).toBeCloseTo(30, 5);
    expect(bullet.hitIds).toEqual([]);
    expect(bullet.crit).toBe(0);
    expect(bullet.ricochet).toBe(0);
    expect(state.events.some((e) => e.type === 'parry' && e.reflected === true)).toBe(true);
  });

  test('missiles / bombs / bouncing bullets are destroyed instead of reflected', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    addArrow(state, { id: 1, x: 850, y: 450, vx: -100, look: 'missile' });
    addArrow(state, { id: 2, x: 850, y: 470, vx: -100, ricochet: 1 });
    expect(startMelee(state, p)).toBe(true);
    stepN(state, ZERO, 8);
    expect(state.arrows).toHaveLength(0);
    expect(state.events.filter((e) => e.type === 'parry' && e.reflected === false)).toHaveLength(2);
  });

  test('hits enemies inside the swing arc once and ignores enemies behind', () => {
    const state = soloState();
    const p = state.archers[0];
    p.fireCooldown = 9999;
    const front = addBot(state, { id: 1, x: 870, y: 450 }); // 70 ahead (arc facing right/0)
    const back = addBot(state, { id: 2, x: 730, y: 450 }); // behind
    expect(startMelee(state, p)).toBe(true);
    stepN(state, ZERO, 20);
    expect(front.hp).toBeCloseTo(100 - 25 * MELEE_DAMAGE_RATIO, 5);
    expect(back.hp).toBe(100);
  });

  test('swing has a cooldown and cannot restart mid-swing', () => {
    const state = soloState();
    const p = state.archers[0];
    expect(startMelee(state, p)).toBe(true);
    expect(startMelee(state, p)).toBe(false);
    stepN(state, ZERO, Math.ceil(MELEE_DURATION * 60) + 2);
    expect(startMelee(state, p)).toBe(false); // still on cooldown
    stepN(state, ZERO, Math.ceil(MELEE_COOLDOWN * 60));
    expect(startMelee(state, p)).toBe(true);
  });
});

describe('respawn bonus choice', () => {
  test('the player gets an upgrade choice on respawn and keeps existing upgrades', () => {
    const state = soloState();
    const p = state.archers[0];
    const stacks = { damage: 2 };
    p.stacks = stacks;
    p.stats = computeStats(stacks);
    p.alive = false;
    p.hp = 0;
    p.respawnTimer = 0.01;
    stepN(state, ZERO, 2);
    // Respawned and alive right away, but the choice only pops a moment later.
    expect(p.alive).toBe(true);
    expect(state.status).toBe('playing');
    expect(p.respawnChoiceTimer).toBeGreaterThan(0.5);
    stepN(state, ZERO, Math.ceil(RESPAWN_CHOICE_DELAY * 60) + 2);
    expect(p.stacks.damage).toBe(2);
    expect(state.status).toBe('choosing');
    expect(state.upgradeQueue).toHaveLength(1);
    expect(state.events.some((e) => e.type === 'bonusChoice' && e.source === 'respawn' && e.archerId === 0)).toBe(true);
    chooseUpgrade(state, 0);
    expect(state.status).toBe('playing');
  });

  test('bots respawn without a bonus choice', () => {
    const state = soloState();
    const bot = addBot(state, { id: 1, alive: false, hp: 0, respawnTimer: 0.01 });
    stepN(state, ZERO, 2);
    expect(bot.alive).toBe(true);
    expect(state.status).toBe('playing');
  });
});
