import {
  ARCHER_COUNT,
  ARCHER_RADIUS,
  BOT_NAMES,
  GRASS_PATCH_COUNT,
  GRASS_MIN_W,
  GRASS_W_RANGE,
  GRASS_MIN_H,
  GRASS_H_RANGE,
  REVEAL_TIME,
  BOSS_INTERVAL,
  BOSS_BASE_HP,
  BOSS_HP_PER_WAVE,
  BOSS_RADIUS,
  BOSS_RING_COOLDOWN,
  BOSS_RING_COUNT,
  BOSS_RING_SPEED_RATIO,
  BOSS_RING_RANGE_RATIO,
  BOSS_RING_DAMAGE_RATIO,
  BOSS_KILL_EXP_BASE,
  BOSS_KILL_EXP_PER_WAVE,
  BOSS_DROP_CHESTS,
  ARENA_H,
  ARENA_W,
  ARROW_RADIUS,
  ARROW_RANGE,
  ARROW_SPEED,
  BASE_HP,
  BEAN_MAX,
  BEAN_RADIUS,
  BEAN_SPAWN_INTERVAL,
  BEAN_VALUE,
  BOOMERANG_DAMAGE_RATIO,
  BOOMERANG_RANGE_RATIO,
  BOOMERANG_RETURN_RANGE,
  BOOMERANG_SPEED,
  BURN_DPS_PER_STACK,
  BURN_DURATION,
  BURN_MAX_STACKS,
  DIFFICULTY_PARAMS,
  EXP_PER_LEVEL_FACTOR,
  EXPLOSIVE_RADIUS,
  FIREBALL_DAMAGE_RATIO,
  FIREBALL_EXPLOSIVE_BASE,
  FIREBALL_RANGE_RATIO,
  FIREBALL_SPEED_RATIO,
  FIXED_DT,
  HEAL_INITIAL,
  HEAL_MAX,
  HEAL_RADIUS,
  HEAL_SPAWN_INTERVAL,
  HEAL_VALUE,
  INITIAL_SPAWN_MIN_DIST,
  INITIAL_SPAWN_PROTECTION,
  KILL_BONUS_EXP,
  KILL_EXP_STEAL,
  KILL_LEVEL_EXP,
  MAX_ARROWS,
  MAX_SPIKES,
  MULTISHOT_SPREAD,
  OBSTACLE_COUNT,
  OBSTACLE_GAP,
  OBSTACLE_EDGE_MARGIN,
  POISON_DPS_PER_STACK,
  POISON_DURATION,
  POISON_MAX_STACKS,
  RESPAWN_MAX_TIME,
  RESPAWN_MIN_TIME,
  RESPAWN_SAFE_DISTANCE,
  SHIELD_RECHARGE,
  SHOTGUN_DAMAGE_RATIO,
  SHOTGUN_PELLETS_BONUS,
  SHOTGUN_RANGE_RATIO,
  SHOTGUN_SPREAD,
  SLOW_DURATION,
  SPAWN_PROTECTION,
  SPIKE_DAMAGE_RATIO,
  SPIKE_HIT_RADIUS,
  SPIKE_RANGE_RATIO,
  SPIKE_SPEED,
  SPLIT_ANGLE,
  SPLIT_DAMAGE_RATIO,
  SPLIT_RANGE,
  HP_PER_LEVEL,
  LIGHTNING_DAMAGE_RATIO,
  LIGHTNING_RANGE_RATIO,
  LIGHTNING_SPEED_RATIO,
  LIGHTNING_STUN,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_INVULN,
  DASH_SPEED_MULT,
  TIMED_REWARD_INTERVAL,
  STREAK_WINDOW,
  STREAK_KILLS,
  STREAK_COOLDOWN,
  BOUNTY_INTERVAL,
  CHEST_INTERVAL,
  CHEST_MAX,
  CHEST_RADIUS,
  CHEST_EXP,
  BOUNTY_EXP_MULT,
  CRIT_MULT,
  CHAIN_RANGE,
  CHAIN_DAMAGE_RATIO,
  FROST_SPEED_RATIO,
  FROST_DAMAGE_RATIO,
  FROST_SLOW,
  FROST_SLOW_DURATION,
  LASER_RANGE_RATIO,
  LASER_DAMAGE_RATIO,
  LASER_COOLDOWN,
  LASER_HALF_WIDTH,
  KNOCKBACK_DURATION,
  MAGNET_PULL_RADIUS,
  MAGNET_PULL_SPEED,
  BASE_FIRE_INTERVAL,
  DART_SPEED_RATIO,
  DART_RANGE_RATIO,
  DART_DAMAGE_RATIO,
  DART_BASE_PIERCE,
  JAVELIN_SPEED_RATIO,
  JAVELIN_RANGE_RATIO,
  JAVELIN_DAMAGE_RATIO,
  JAVELIN_BASE_PIERCE,
  BLOWDART_SPEED_RATIO,
  BLOWDART_RANGE_RATIO,
  BLOWDART_DAMAGE_RATIO,
  BLOWDART_INTERVAL_RATIO,
  MISSILE_SPEED_RATIO,
  MISSILE_RANGE_RATIO,
  MISSILE_DAMAGE_RATIO,
  MISSILE_HOMING,
  ELECTRO_SPEED_RATIO,
  ELECTRO_RANGE_RATIO,
  ELECTRO_DAMAGE_RATIO,
  ELECTRO_EXPLOSIVE_BASE,
  BOMB_SPEED_RATIO,
  BOMB_RANGE_RATIO,
  BOMB_DAMAGE_RATIO,
  BOMB_EXPLOSIVE_BASE,
  CHARGE_TIME,
  CHARGE_MOVE_MULT,
  CHARGE_COOLDOWN,
  CHARGE_TAP_THRESHOLD,
  CHARGE_TAP_T,
  CHARGED_MIN_DAMAGE_RATIO,
  CHARGED_MAX_DAMAGE_RATIO,
  CHARGED_MIN_SPEED_RATIO,
  CHARGED_MAX_SPEED_RATIO,
  CHARGED_MIN_CRIT,
  CHARGED_MAX_CRIT,
  CHARGED_FULL_PIERCE,
  CHARGED_RANGE_RATIO,
  RESPAWN_CHOICE_DELAY,
  MELEE_RANGE,
  MELEE_ARC_DEG,
  MELEE_DURATION,
  MELEE_ACTIVE_START,
  MELEE_ACTIVE_END,
  MELEE_COOLDOWN,
  MELEE_DAMAGE_RATIO,
  MELEE_REFLECT_SPEED_MULT,
  MELEE_REFLECT_DAMAGE_MULT,
} from './config';
import { botThink, createBotState } from './ai';
import { defaultLook, rollLook } from './cosmetics';
import { circleRectOverlap, segmentCircleHitT, type Rect } from './geometry';
import { findTarget, isValidTarget } from './perception';
import { mulberry32, type Rng } from './rng';
import { applyUpgrade, computeStats, drawUpgradeChoices } from './upgrades';
import type {
  Archer,
  Arrow,
  ArrowLook,
  BonusSource,
  Difficulty,
  Grass,
  HitPayload,
  MatchState,
  Obstacle,
  SpikeWave,
} from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CreateMatchOptions {
  seed: number;
  difficulty: Difficulty;
  /** Temporary player nickname typed on the title screen (defaults to 你). */
  playerName?: string;
}

function createArcher(id: number, name: string, isBot: boolean): Archer {
  return {
    id,
    name,
    isBot,
    x: 0,
    y: 0,
    radius: ARCHER_RADIUS,
    hp: BASE_HP,
    aimAngle: 0,
    level: 1,
    exp: 0,
    kills: 0,
    stacks: {},
    stats: computeStats({}),
    weapon: 'bow',
    alive: true,
    respawnTimer: 0,
    protection: 0,
    fireCooldown: 0,
    intentX: 0,
    intentY: 0,
    targetId: null,
    ai: null,
    slowTimer: 0,
    slowRatio: 0,
    shield: 0,
    shieldTimer: 0,
    poisonStacks: 0,
    poisonTimer: 0,
    poisonBy: -1,
    burnStacks: 0,
    burnTimer: 0,
    burnBy: -1,
    stunTimer: 0,
    levelHpBonus: 0,
    look: defaultLook('yier'),
    dashCooldown: 0,
    dashTimer: 0,
    dashInvuln: 0,
    dashX: 0,
    dashY: 0,
    killStreak: 0,
    lastKillTime: -999,
    streakCooldown: 0,
    knockVx: 0,
    knockVy: 0,
    charging: false,
    chargeTime: 0,
    chargeCooldown: 0,
    meleeTimer: 0,
    meleeCooldown: 0,
    meleeAngle: 0,
    meleeHitIds: [],
    respawnChoiceTimer: 0,
    hidden: false,
    revealTimer: 0,
    boss: false,
    bossBonusHp: 0,
    bossRingTimer: 0,
    bossRingPhase: 0,
  };
}

function rectsOverlapWithGap(a: Rect, b: Rect, gap: number): boolean {
  return (
    a.x - gap < b.x + b.w &&
    a.x + a.w + gap > b.x &&
    a.y - gap < b.y + b.h &&
    a.y + a.h + gap > b.y
  );
}

function generateObstacles(rng: Rng): Obstacle[] {
  const out: Obstacle[] = [];
  for (let attempts = 0; attempts < 4000 && out.length < OBSTACLE_COUNT; attempts++) {
    const w = 70 + rng() * 110;
    const h = 70 + rng() * 110;
    const x = OBSTACLE_EDGE_MARGIN + rng() * (ARENA_W - OBSTACLE_EDGE_MARGIN * 2 - w);
    const y = OBSTACLE_EDGE_MARGIN + rng() * (ARENA_H - OBSTACLE_EDGE_MARGIN * 2 - h);
    const candidate: Obstacle = { x, y, w, h };
    if (out.some((o) => rectsOverlapWithGap(candidate, o, OBSTACLE_GAP))) continue;
    out.push(candidate);
  }
  return out;
}

/** Grass patches placed clear of the obstacles (and of each other). */
function generateGrass(rng: Rng, obstacles: Obstacle[]): Grass[] {
  const out: Grass[] = [];
  for (let attempts = 0; attempts < 4000 && out.length < GRASS_PATCH_COUNT; attempts++) {
    const w = GRASS_MIN_W + rng() * GRASS_W_RANGE;
    const h = GRASS_MIN_H + rng() * GRASS_H_RANGE;
    const x = 100 + rng() * (ARENA_W - 200 - w);
    const y = 100 + rng() * (ARENA_H - 200 - h);
    const candidate: Grass = { id: out.length, x, y, w, h };
    if (obstacles.some((o) => rectsOverlapWithGap(candidate, o, 50))) continue;
    if (out.some((g) => rectsOverlapWithGap(candidate, g, 80))) continue;
    out.push(candidate);
  }
  return out;
}

function randomSpawnPoint(state: MatchState): Vec2 {
  const x = 80 + state.rng() * (ARENA_W - 160);
  // Top margin is deeper so nobody spawns under the HUD bar.
  const y = 140 + state.rng() * (ARENA_H - 140 - 80);
  return { x, y };
}

function isValidSpawnPoint(state: MatchState, x: number, y: number, clearance: number): boolean {
  // Keep the bottom-left corner clear for the virtual joystick overlay.
  if (x < 300 && y > 590) return false;
  return !state.obstacles.some((o) => circleRectOverlap(x, y, clearance, o));
}

/**
 * Bots are placed first, kept as close to INITIAL_SPAWN_MIN_DIST apart as the
 * arena allows (best effort); the player is then placed at the sampled spot
 * farthest from every bot so nobody opens the match surrounded.
 */
function placeArchers(state: MatchState): void {
  const placed: Vec2[] = [];
  const clearance = ARCHER_RADIUS + 30;
  for (const a of state.archers) {
    if (!a.isBot) continue;
    let chosen: Vec2 | null = null;
    let best: Vec2 = { x: ARENA_W / 2, y: ARENA_H / 2 };
    let bestMin = -1;
    for (let i = 0; i < 1200; i++) {
      const p = randomSpawnPoint(state);
      if (!isValidSpawnPoint(state, p.x, p.y, clearance)) continue;
      let minD = Infinity;
      for (const q of placed) minD = Math.min(minD, Math.hypot(q.x - p.x, q.y - p.y));
      if (minD >= INITIAL_SPAWN_MIN_DIST) {
        chosen = p;
        break;
      }
      if (minD > bestMin) {
        bestMin = minD;
        best = p;
      }
    }
    const spot = chosen ?? best;
    a.x = spot.x;
    a.y = spot.y;
    placed.push(spot);
  }

  const player = state.archers.find((a) => !a.isBot);
  if (player) {
    let best: Vec2 | null = null;
    let bestMin = -1;
    for (let i = 0; i < 400; i++) {
      const p = randomSpawnPoint(state);
      if (!isValidSpawnPoint(state, p.x, p.y, clearance)) continue;
      let minD = Infinity;
      for (const q of placed) minD = Math.min(minD, Math.hypot(q.x - p.x, q.y - p.y));
      if (minD > bestMin) {
        bestMin = minD;
        best = p;
      }
    }
    const spot = best ?? { x: ARENA_W / 2, y: ARENA_H / 2 };
    player.x = spot.x;
    player.y = spot.y;
  }
}

function findBeanSpot(state: MatchState): Vec2 {
  let fallback: Vec2 = { x: ARENA_W / 2, y: ARENA_H / 2 };
  for (let i = 0; i < 300; i++) {
    const x = 20 + state.rng() * (ARENA_W - 40);
    const y = 20 + state.rng() * (ARENA_H - 40);
    if (state.obstacles.some((o) => circleRectOverlap(x, y, BEAN_RADIUS + 6, o))) continue;
    fallback = { x, y };
    if (state.beans.some((b) => Math.hypot(b.x - x, b.y - y) < 36)) continue;
    return fallback;
  }
  return fallback;
}

function findHealSpot(state: MatchState): Vec2 {
  let fallback: Vec2 = { x: ARENA_W / 2, y: ARENA_H / 2 };
  for (let i = 0; i < 300; i++) {
    const x = 30 + state.rng() * (ARENA_W - 60);
    const y = 30 + state.rng() * (ARENA_H - 60);
    if (state.obstacles.some((o) => circleRectOverlap(x, y, HEAL_RADIUS + 6, o))) continue;
    fallback = { x, y };
    if (state.healOrbs.some((h) => Math.hypot(h.x - x, h.y - y) < 80)) continue;
    if (state.beans.some((b) => Math.hypot(b.x - x, b.y - y) < 36)) continue;
    return fallback;
  }
  return fallback;
}

export function createMatch(opts: CreateMatchOptions): MatchState {
  const state: MatchState = {
    seed: opts.seed,
    rng: mulberry32(opts.seed),
    difficulty: opts.difficulty,
    time: 0,
    status: 'playing',
    archers: [],
    arrows: [],
    spikes: [],
    beans: [],
    healOrbs: [],
    chests: [],
    grass: [],
    obstacles: [],
    upgradeQueue: [],
    events: [],
    beanTimer: 0,
    healTimer: 0,
    chestTimer: 0,
    timedRewardTimer: 0,
    bountyId: null,
    bountyTimer: BOUNTY_INTERVAL,
    bossTimer: BOSS_INTERVAL,
    bossWave: 0,
    nextId: 1,
  };

  state.obstacles = generateObstacles(state.rng);
  state.grass = generateGrass(state.rng, state.obstacles);
  state.archers.push(createArcher(0, opts.playerName?.trim() || '你', false));
  // Human-like nicknames, shuffled so every match has a different mix.
  const names = [...BOT_NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  for (let i = 1; i < ARCHER_COUNT; i++) {
    const bot = createArcher(i, names[i - 1] ?? `玩家${i}`, true);
    bot.ai = createBotState(state.rng);
    state.archers.push(bot);
  }
  for (const a of state.archers) a.look = rollLook(state.rng);
  placeArchers(state);
  for (const a of state.archers) a.protection = INITIAL_SPAWN_PROTECTION;

  for (let i = 0; i < BEAN_MAX; i++) {
    const spot = findBeanSpot(state);
    state.beans.push({ id: state.nextId++, x: spot.x, y: spot.y, value: BEAN_VALUE });
  }
  for (let i = 0; i < HEAL_INITIAL; i++) {
    const spot = findHealSpot(state);
    state.healOrbs.push({ id: state.nextId++, x: spot.x, y: spot.y, amount: HEAL_VALUE });
  }

  return state;
}

function applyIntents(state: MatchState, playerIntent: Vec2): void {
  for (const a of state.archers) {
    if (a.isBot) continue;
    a.intentX = playerIntent.x;
    a.intentY = playerIntent.y;
  }
}

function moveAxis(state: MatchState, a: Archer, dx: number, dy: number): void {
  let nx = a.x + dx;
  let ny = a.y + dy;
  nx = Math.min(ARENA_W - a.radius, Math.max(a.radius, nx));
  ny = Math.min(ARENA_H - a.radius, Math.max(a.radius, ny));
  if (state.obstacles.some((o) => circleRectOverlap(nx, ny, a.radius, o))) return;
  a.x = nx;
  a.y = ny;
}

function moveArchers(state: MatchState, dt: number): void {
  for (const a of state.archers) {
    if (!a.alive || a.stunTimer > 0) continue;
    if (a.dashTimer > 0) {
      // Dash: burst movement along the captured dash direction, ignoring slow.
      const step = a.stats.speed * DASH_SPEED_MULT * dt;
      moveAxis(state, a, a.dashX * step, 0);
      moveAxis(state, a, 0, a.dashY * step);
      continue;
    }
    let ix = a.intentX;
    let iy = a.intentY;
    const len = Math.hypot(ix, iy);
    if (len === 0) continue;
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const slowMul = a.slowTimer > 0 ? 1 - a.slowRatio : 1;
    const chargeMul = a.charging ? CHARGE_MOVE_MULT : 1;
    const step = a.stats.speed * slowMul * chargeMul * dt;
    moveAxis(state, a, ix * step, 0);
    moveAxis(state, a, 0, iy * step);
  }
}

/** Slides queued knockback displacement out smoothly (ease-out over KNOCKBACK_DURATION seconds). */
function stepKnockback(state: MatchState, dt: number): void {
  const frac = Math.min(1, dt / KNOCKBACK_DURATION);
  for (const a of state.archers) {
    if (!a.alive) continue;
    if (a.knockVx === 0 && a.knockVy === 0) continue;
    const sx = a.knockVx * frac;
    const sy = a.knockVy * frac;
    moveAxis(state, a, sx, 0);
    moveAxis(state, a, 0, sy);
    a.knockVx -= sx;
    a.knockVy -= sy;
    if (Math.hypot(a.knockVx, a.knockVy) < 0.2) {
      a.knockVx = 0;
      a.knockVy = 0;
    }
  }
}

/** True when (x, y) is inside any grass patch. */
function inGrass(state: MatchState, x: number, y: number): boolean {
  for (const g of state.grass) {
    if (x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h) return true;
  }
  return false;
}

function payloadOf(a: Archer): HitPayload {
  return {
    explosive: a.stats.explosive,
    slow: a.stats.slow,
    lifesteal: a.stats.lifesteal,
    poison: a.stats.poison,
    burn: a.stats.burn,
    stun: a.stats.stun,
    knockback: a.stats.knockback,
    crit: a.stats.crit,
    chain: a.stats.chain,
    throughWall: a.stats.throughWall,
    homing: a.stats.homing,
  };
}

interface ArrowSpec {
  ownerId: number;
  x: number;
  y: number;
  angle: number;
  speed: number;
  range: number;
  damage: number;
  pierce: number;
  ricochet: number;
  split: number;
  look: ArrowLook;
  payload: HitPayload;
  /** Overrides payload.explosive when set (fireball). */
  explosive?: number;
  /** Overrides payload.burn when set (fireball). */
  burn?: number;
  isSplit?: boolean;
  hitIds?: number[];
}

function spawnArrow(state: MatchState, spec: ArrowSpec): Arrow | null {
  if (state.arrows.length >= MAX_ARROWS) return null;
  const arrow: Arrow = {
    id: state.nextId++,
    ownerId: spec.ownerId,
    x: spec.x,
    y: spec.y,
    vx: Math.cos(spec.angle) * spec.speed,
    vy: Math.sin(spec.angle) * spec.speed,
    damage: spec.damage,
    pierce: spec.pierce,
    ricochet: spec.ricochet,
    rangeLeft: spec.range,
    hitIds: spec.hitIds ?? [],
    split: spec.split,
    isSplit: spec.isSplit ?? false,
    look: spec.look,
    boomPhase: 'out',
    hitIdsBack: [],
    explosive: spec.explosive ?? spec.payload.explosive,
    slow: spec.payload.slow,
    lifesteal: spec.payload.lifesteal,
    poison: spec.payload.poison,
    burn: spec.burn ?? spec.payload.burn,
    stun: spec.payload.stun,
    knockback: spec.payload.knockback,
    crit: spec.payload.crit,
    chain: spec.payload.chain,
    throughWall: spec.payload.throughWall,
    homing: spec.payload.homing,
    slowTime: spec.payload.slowTime,
  };
  state.arrows.push(arrow);
  return arrow;
}

function fireWeapon(state: MatchState, a: Archer, baseAngle: number): void {
  // Firing reveals a hidden archer for a moment.
  a.revealTimer = REVEAL_TIME;
  const payload = payloadOf(a);
  const muzzle = a.radius + 4;
  const n = a.stats.arrowCount;
  const spread = (i: number): number => baseAngle + (i - (n - 1) / 2) * MULTISHOT_SPREAD;
  const spawnSimple = (
    angle: number,
    look: ArrowLook,
    speed: number,
    range: number,
    damage: number,
    pierce: number,
    ricochet: number,
    split: number,
    extra?: Partial<HitPayload>,
  ): void => {
    spawnArrow(state, {
      ownerId: a.id,
      x: a.x + Math.cos(angle) * muzzle,
      y: a.y + Math.sin(angle) * muzzle,
      angle,
      speed,
      range,
      damage,
      pierce,
      ricochet,
      split,
      look,
      payload: extra ? { ...payload, ...extra } : payload,
    });
  };
  switch (a.weapon) {
    case 'shotgun': {
      const pellets = n + SHOTGUN_PELLETS_BONUS;
      const step = pellets > 1 ? SHOTGUN_SPREAD / (pellets - 1) : 0;
      for (let i = 0; i < pellets; i++) {
        const angle = baseAngle + (i - (pellets - 1) / 2) * step;
        spawnSimple(angle, 'pellet', ARROW_SPEED, ARROW_RANGE * SHOTGUN_RANGE_RATIO, a.stats.damage * SHOTGUN_DAMAGE_RATIO, a.stats.pierce, a.stats.ricochet, 0);
      }
      break;
    }
    case 'fireball':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'fireball', ARROW_SPEED * FIREBALL_SPEED_RATIO, ARROW_RANGE * FIREBALL_RANGE_RATIO, a.stats.damage * FIREBALL_DAMAGE_RATIO, a.stats.pierce, a.stats.ricochet, 0, {
          explosive: FIREBALL_EXPLOSIVE_BASE + a.stats.explosive,
          burn: a.stats.burn + 1,
        });
      }
      break;
    case 'boomerang':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'boom', BOOMERANG_SPEED, ARROW_RANGE * BOOMERANG_RANGE_RATIO, a.stats.damage * BOOMERANG_DAMAGE_RATIO, 0, 0, 0);
      }
      break;
    case 'spike':
      for (let i = 0; i < n && state.spikes.length < MAX_SPIKES; i++) {
        const angle = spread(i);
        state.spikes.push({
          id: state.nextId++,
          ownerId: a.id,
          x: a.x,
          y: a.y,
          vx: Math.cos(angle) * SPIKE_SPEED,
          vy: Math.sin(angle) * SPIKE_SPEED,
          rangeLeft: ARROW_RANGE * SPIKE_RANGE_RATIO,
          damage: a.stats.damage * SPIKE_DAMAGE_RATIO,
          radius: SPIKE_HIT_RADIUS,
          hitIds: [],
          ...payload,
        });
      }
      break;
    case 'lightning':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'bolt', ARROW_SPEED * LIGHTNING_SPEED_RATIO, ARROW_RANGE * LIGHTNING_RANGE_RATIO, a.stats.damage * LIGHTNING_DAMAGE_RATIO, a.stats.pierce, 0, 0, {
          stun: Math.max(payload.stun, LIGHTNING_STUN),
        });
      }
      break;
    case 'frost':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'frost', ARROW_SPEED * FROST_SPEED_RATIO, ARROW_RANGE, a.stats.damage * FROST_DAMAGE_RATIO, a.stats.pierce, a.stats.ricochet, 0, {
          slow: Math.max(payload.slow, FROST_SLOW),
          slowTime: FROST_SLOW_DURATION,
        });
      }
      break;
    case 'laser':
      // Instant piercing beams (they pass through obstacles too); multishot fans the beams.
      for (let i = 0; i < n; i++) {
        fireLaser(state, a, spread(i), payload);
      }
      break;
    case 'dart':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'dart', ARROW_SPEED * DART_SPEED_RATIO, ARROW_RANGE * DART_RANGE_RATIO, a.stats.damage * DART_DAMAGE_RATIO, a.stats.pierce + DART_BASE_PIERCE, a.stats.ricochet, 0);
      }
      break;
    case 'javelin':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'javelin', ARROW_SPEED * JAVELIN_SPEED_RATIO, ARROW_RANGE * JAVELIN_RANGE_RATIO, a.stats.damage * JAVELIN_DAMAGE_RATIO, a.stats.pierce + JAVELIN_BASE_PIERCE, 0, 0);
      }
      break;
    case 'blowdart':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'blowdart', ARROW_SPEED * BLOWDART_SPEED_RATIO, ARROW_RANGE * BLOWDART_RANGE_RATIO, a.stats.damage * BLOWDART_DAMAGE_RATIO, a.stats.pierce, a.stats.ricochet, 0);
      }
      break;
    case 'missile':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'missile', ARROW_SPEED * MISSILE_SPEED_RATIO, ARROW_RANGE * MISSILE_RANGE_RATIO, a.stats.damage * MISSILE_DAMAGE_RATIO, a.stats.pierce, a.stats.ricochet, 0, {
          homing: payload.homing + MISSILE_HOMING,
        });
      }
      break;
    case 'electro':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'electro', ARROW_SPEED * ELECTRO_SPEED_RATIO, ARROW_RANGE * ELECTRO_RANGE_RATIO, a.stats.damage * ELECTRO_DAMAGE_RATIO, a.stats.pierce, 0, 0, {
          explosive: ELECTRO_EXPLOSIVE_BASE + a.stats.explosive,
        });
      }
      break;
    case 'bomb':
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'bomb', ARROW_SPEED * BOMB_SPEED_RATIO, ARROW_RANGE * BOMB_RANGE_RATIO, a.stats.damage * BOMB_DAMAGE_RATIO, 0, 0, 0, {
          explosive: BOMB_EXPLOSIVE_BASE + a.stats.explosive,
        });
      }
      break;
    case 'bow':
    default:
      for (let i = 0; i < n; i++) {
        spawnSimple(spread(i), 'arrow', ARROW_SPEED, ARROW_RANGE, a.stats.damage, a.stats.pierce, a.stats.ricochet, a.stats.split);
      }
      break;
  }
  // Modifier arrows: 后方箭 (backwards) and 两侧箭 (both sides), one per stack.
  for (let k = 0; k < a.stats.backShot; k++) {
    const angle = baseAngle + Math.PI + (k - (a.stats.backShot - 1) / 2) * MULTISHOT_SPREAD;
    spawnSimple(angle, 'arrow', ARROW_SPEED, ARROW_RANGE, a.stats.damage, a.stats.pierce, 0, 0);
  }
  for (let k = 0; k < a.stats.sideShot; k++) {
    const off = 0.14 * k;
    spawnSimple(baseAngle + Math.PI / 2 + off, 'arrow', ARROW_SPEED, ARROW_RANGE, a.stats.damage, a.stats.pierce, 0, 0);
    spawnSimple(baseAngle - Math.PI / 2 - off, 'arrow', ARROW_SPEED, ARROW_RANGE, a.stats.damage, a.stats.pierce, 0, 0);
  }
  state.events.push({ type: 'shot', archerId: a.id, x: a.x, y: a.y, angle: baseAngle });
}

/** Instant laser beam: pierces obstacles and every enemy along the line. */
function fireLaser(state: MatchState, a: Archer, baseAngle: number, payload: HitPayload): void {
  const cx = Math.cos(baseAngle);
  const cy = Math.sin(baseAngle);
  const muzzle = a.radius + 4;
  const ox = a.x + cx * muzzle;
  const oy = a.y + cy * muzzle;
  let len = ARROW_RANGE * LASER_RANGE_RATIO;
  // Clip the beam at the arena border only (it passes through obstacles).
  if (cx > 1e-6) len = Math.min(len, (ARENA_W - ox) / cx);
  else if (cx < -1e-6) len = Math.min(len, -ox / cx);
  if (cy > 1e-6) len = Math.min(len, (ARENA_H - oy) / cy);
  else if (cy < -1e-6) len = Math.min(len, -oy / cy);
  len = Math.max(0, len);
  const fx = ox + cx * len;
  const fy = oy + cy * len;
  state.events.push({ type: 'laser', archerId: a.id, x1: ox, y1: oy, x2: fx, y2: fy });
  const struck: { a: Archer; t: number }[] = [];
  for (const b of state.archers) {
    if (!b.alive || b.id === a.id || b.protection > 0) continue;
    const t = segmentCircleHitT(ox, oy, fx, fy, b.x, b.y, b.radius + LASER_HALF_WIDTH);
    if (t !== null) struck.push({ a: b, t });
  }
  struck.sort((p, q) => p.t - q.t);
  for (const s of struck) {
    if (!s.a.alive) continue;
    applyHit(state, a.id, s.a, a.stats.damage * LASER_DAMAGE_RATIO, payload, cx, cy);
  }
}

/** Speed of the projectile this archer's current weapon fires (used for aim lead). */
function projectileSpeed(a: Archer): number {
  switch (a.weapon) {
    case 'fireball':
      return ARROW_SPEED * FIREBALL_SPEED_RATIO;
    case 'boomerang':
      return BOOMERANG_SPEED;
    case 'spike':
      return SPIKE_SPEED;
    case 'lightning':
      return ARROW_SPEED * LIGHTNING_SPEED_RATIO;
    case 'frost':
      return ARROW_SPEED * FROST_SPEED_RATIO;
    case 'dart':
      return ARROW_SPEED * DART_SPEED_RATIO;
    case 'javelin':
      return ARROW_SPEED * JAVELIN_SPEED_RATIO;
    case 'blowdart':
      return ARROW_SPEED * BLOWDART_SPEED_RATIO;
    case 'missile':
      return ARROW_SPEED * MISSILE_SPEED_RATIO;
    case 'electro':
      return ARROW_SPEED * ELECTRO_SPEED_RATIO;
    case 'bomb':
      return ARROW_SPEED * BOMB_SPEED_RATIO;
    default:
      return ARROW_SPEED;
  }
}

/** Cooldown after a shot: blowdart fires faster, laser's 1.6s scales with fire-rate upgrades. */
function fireIntervalFor(a: Archer): number {
  if (a.weapon === 'blowdart') return a.stats.fireInterval * BLOWDART_INTERVAL_RATIO;
  if (a.weapon === 'laser') return Math.max(0.45, LASER_COOLDOWN * (a.stats.fireInterval / BASE_FIRE_INTERVAL));
  return a.stats.fireInterval;
}

/** Estimated velocity of an archer from its movement intent (0 while stunned or standing). */
function velocityOf(a: Archer): Vec2 {
  if (!a.alive || a.stunTimer > 0) return { x: 0, y: 0 };
  const len = Math.hypot(a.intentX, a.intentY);
  if (len === 0) return { x: 0, y: 0 };
  const slowMul = a.slowTimer > 0 ? 1 - a.slowRatio : 1;
  const speed = a.stats.speed * slowMul;
  return { x: a.intentX * speed, y: a.intentY * speed };
}

/**
 * Aim angle with lead: aims where the target will be when the shot arrives.
 * `lead` (0..1) scales how much of the target's velocity is compensated.
 */
function leadAimAngle(a: Archer, target: Archer, lead: number): number {
  const dx = target.x - a.x;
  const dy = target.y - a.y;
  if (lead <= 0) return Math.atan2(dy, dx);
  const v = velocityOf(target);
  if (v.x === 0 && v.y === 0) return Math.atan2(dy, dx);
  const speed = Math.max(1, projectileSpeed(a));
  let t = Math.hypot(dx, dy) / speed;
  let fx = dx + v.x * t * lead;
  let fy = dy + v.y * t * lead;
  t = Math.hypot(fx, fy) / speed;
  fx = dx + v.x * t * lead;
  fy = dy + v.y * t * lead;
  return Math.atan2(fy, fx);
}

function updateAimAndShoot(state: MatchState): void {
  const params = DIFFICULTY_PARAMS[state.difficulty];
  for (const a of state.archers) {
    if (!a.alive) {
      a.targetId = null;
      continue;
    }
    let target: Archer | null = null;
    if (a.isBot && a.ai) {
      // Bots aim at the reaction-delayed target chosen in botThink.
      const cand =
        a.ai.targetId === null
          ? null
          : (state.archers.find((x) => x.id === a.ai!.targetId) ?? null);
      if (isValidTarget(state, a, cand)) target = cand;
    } else {
      target = findTarget(state, a);
    }
    a.targetId = target ? target.id : null;
    if (target) {
      // Auto-aim leads moving targets so shots actually meet them (player: full lead,
      // bots: by difficulty) — without it, orbiting bots dodge every shot by accident.
      // The laser is instant, so it aims straight at the target's current position.
      const lead = a.weapon === 'laser' ? 0 : a.isBot ? params.leadFactor : 1;
      a.aimAngle = leadAimAngle(a, target, lead);
      if (!a.boss && a.fireCooldown <= 0 && a.stunTimer <= 0) {
        const jitter = a.isBot && a.ai ? (state.rng() * 2 - 1) * params.aimErrorRad : 0;
        fireWeapon(state, a, a.aimAngle + jitter);
        a.fireCooldown = fireIntervalFor(a);
      }
    } else if (Math.hypot(a.intentX, a.intentY) > 0.01) {
      a.aimAngle = Math.atan2(a.intentY, a.intentX);
    }
  }
}

export function expToNext(level: number): number {
  const base = EXP_PER_LEVEL_FACTOR * level;
  // Levels 1-4 keep the quick early pace; from level 5 the curve steepens by 10% per level.
  if (level <= 4) return base;
  return Math.round(base * (1 + 0.1 * (level - 4)));
}

export function gainExp(state: MatchState, archer: Archer, amount: number): void {
  archer.exp += amount;
  while (archer.exp >= expToNext(archer.level)) {
    archer.exp -= expToNext(archer.level);
    archer.level += 1;
    // Every level-up grants +1 max HP; the bonus is carried on the archer so it
    // survives applyUpgrade recomputing stats from stacks. (Fallback for saves
    // written before levelHpBonus existed: derive it from the level so it never becomes NaN.)
    if (!Number.isFinite(archer.levelHpBonus)) {
      archer.levelHpBonus = Math.max(0, archer.level - 2) * HP_PER_LEVEL;
    }
    archer.levelHpBonus += HP_PER_LEVEL;
    archer.stats = computeStats(archer.stacks, archer.levelHpBonus);
    state.events.push({
      type: 'levelUp',
      archerId: archer.id,
      level: archer.level,
      x: archer.x,
      y: archer.y,
    });
    // Level up refills the HP bar.
    const healed = archer.stats.maxHp - archer.hp;
    archer.hp = archer.stats.maxHp;
    if (healed > 0.5) {
      state.events.push({
        type: 'heal',
        archerId: archer.id,
        amount: Math.round(healed),
        x: archer.x,
        y: archer.y,
      });
    }
    grantUpgradeChoice(state, archer);
  }
}

/**
 * Offers one three-card upgrade choice: bots pick a random card immediately,
 * the player gets it queued behind any pending choices (pausing the match).
 */
function grantUpgradeChoice(state: MatchState, archer: Archer): void {
  const cards = drawUpgradeChoices(state.rng, archer.stacks, archer.weapon);
  if (archer.isBot) {
    const pick = cards[Math.floor(state.rng() * cards.length)];
    applyUpgrade(archer, pick);
    state.events.push({ type: 'upgradeChosen', archerId: archer.id, upgrade: pick });
  } else {
    state.upgradeQueue.push(cards);
    state.status = 'choosing';
  }
}

/** Bonus upgrade choice from a non-level-up source (streak / bounty / timed / chest). */
function grantBonusChoice(state: MatchState, archer: Archer, source: BonusSource): void {
  if (!archer || !archer.alive) return;
  state.events.push({ type: 'bonusChoice', archerId: archer.id, source, x: archer.x, y: archer.y });
  grantUpgradeChoice(state, archer);
}

export function chooseUpgrade(state: MatchState, index: number): void {
  if (state.status !== 'choosing') return;
  const cards = state.upgradeQueue[0];
  if (!cards || !Number.isInteger(index) || index < 0 || index >= cards.length) return;
  state.upgradeQueue.shift();
  const player = state.archers.find((a) => !a.isBot);
  if (player) {
    applyUpgrade(player, cards[index]);
    state.events.push({ type: 'upgradeChosen', archerId: player.id, upgrade: cards[index] });
  }
  if (state.upgradeQueue.length === 0) state.status = 'playing';
}

/** Ends the match immediately (endless mode: only the player's "结束本局" ends it). */
export function endMatch(state: MatchState): void {
  if (state.status === 'ended') return;
  state.status = 'ended';
  state.events.push({ type: 'matchEnded' });
}

/**
 * Starts a short dash for the archer: burst movement along its intent (or aim
 * direction when standing still) with brief invulnerability. Returns false while
 * dead, stunned or on cooldown.
 */
export function tryDash(state: MatchState, archer: Archer, cooldown: number = DASH_COOLDOWN): boolean {
  if (!archer.alive || archer.dashCooldown > 0 || archer.stunTimer > 0) return false;
  const len = Math.hypot(archer.intentX, archer.intentY);
  let dx: number;
  let dy: number;
  if (len > 0.1) {
    dx = archer.intentX / len;
    dy = archer.intentY / len;
  } else {
    dx = Math.cos(archer.aimAngle);
    dy = Math.sin(archer.aimAngle);
  }
  archer.dashX = dx;
  archer.dashY = dy;
  archer.dashTimer = DASH_DURATION;
  archer.dashInvuln = DASH_INVULN;
  archer.dashCooldown = cooldown;
  state.events.push({
    type: 'dash',
    archerId: archer.id,
    x: archer.x,
    y: archer.y,
    angle: Math.atan2(dy, dx),
  });
  return true;
}

function clearStatuses(a: Archer): void {
  a.slowTimer = 0;
  a.slowRatio = 0;
  a.shield = 0;
  a.shieldTimer = 0;
  a.poisonStacks = 0;
  a.poisonTimer = 0;
  a.poisonBy = -1;
  a.burnStacks = 0;
  a.burnTimer = 0;
  a.burnBy = -1;
  a.stunTimer = 0;
  a.dashTimer = 0;
  a.dashInvuln = 0;
  a.killStreak = 0;
  a.knockVx = 0;
  a.knockVy = 0;
  a.charging = false;
  a.chargeTime = 0;
  a.meleeTimer = 0;
  a.meleeHitIds = [];
  a.respawnChoiceTimer = 0;
  a.hidden = false;
  a.revealTimer = 0;
}

function killArcher(state: MatchState, victim: Archer, killerId: number): void {
  victim.hp = 0;
  victim.alive = false;
  victim.respawnTimer =
    RESPAWN_MIN_TIME + state.rng() * (RESPAWN_MAX_TIME - RESPAWN_MIN_TIME);
  victim.fireCooldown = 0;
  victim.intentX = 0;
  victim.intentY = 0;
  victim.targetId = null;
  clearStatuses(victim);
  state.events.push({ type: 'kill', killerId, victimId: victim.id, x: victim.x, y: victim.y });

  const wasBoss = victim.boss;
  const bossWave = state.bossWave;
  if (wasBoss) {
    // The boss is dead: back to a normal bot (respawns at normal size), next wave timer restarts.
    victim.boss = false;
    victim.bossBonusHp = 0;
    victim.radius = ARCHER_RADIUS;
    victim.name = victim.name.replace(/^首领 /, '');
    victim.stats = computeStats(victim.stacks, victim.levelHpBonus, 0);
    state.bossTimer = BOSS_INTERVAL;
    state.events.push({ type: 'bossKilled', archerId: killerId, wave: bossWave, x: victim.x, y: victim.y });
  }

  const killer = state.archers.find((a) => a.id === killerId);
  if (killer && killer.id !== victim.id) {
    killer.kills += 1;
    const stolen = Math.floor(victim.exp * KILL_EXP_STEAL);
    victim.exp -= stolen;
    const bountyClaim = state.bountyId === victim.id;
    const gained = (KILL_BONUS_EXP + KILL_LEVEL_EXP * victim.level + stolen) * (bountyClaim ? BOUNTY_EXP_MULT : 1);
    if (killer.alive && killer.stats.killHeal > 0) {
      const healed = Math.min(killer.stats.killHeal, killer.stats.maxHp - killer.hp);
      if (healed > 0) {
        killer.hp += healed;
        state.events.push({
          type: 'heal',
          archerId: killer.id,
          amount: Math.round(healed),
          x: killer.x,
          y: killer.y,
        });
      }
    }
    state.events.push({
      type: 'expGain',
      archerId: killer.id,
      amount: gained,
      x: victim.x,
      y: victim.y,
    });
    gainExp(state, killer, gained);

    // Boss kill rewards: extra exp, two chests and a bonus upgrade choice.
    if (wasBoss) {
      const bossExp = BOSS_KILL_EXP_BASE + BOSS_KILL_EXP_PER_WAVE * bossWave;
      state.events.push({ type: 'expGain', archerId: killer.id, amount: bossExp, x: victim.x, y: victim.y });
      gainExp(state, killer, bossExp);
      for (let i = 0; i < BOSS_DROP_CHESTS; i++) {
        state.chests.push({ id: state.nextId++, x: victim.x + (i === 0 ? -26 : 26), y: victim.y + (i === 0 ? 0 : 18) });
      }
      grantBonusChoice(state, killer, 'boss');
    }

    // Bounty claim: double kill exp (above) + a bonus upgrade choice.
    if (bountyClaim) {
      state.bountyId = null;
      state.events.push({ type: 'bountyClaimed', archerId: killer.id, x: victim.x, y: victim.y });
      grantBonusChoice(state, killer, 'bounty');
    }

    // Kill streak: STREAK_KILLS kills within STREAK_WINDOW seconds grant a bonus choice
    // (with a cooldown so it cannot snowball); the streak count resets after triggering.
    if (state.time - killer.lastKillTime <= STREAK_WINDOW) killer.killStreak += 1;
    else killer.killStreak = 1;
    killer.lastKillTime = state.time;
    if (killer.killStreak >= STREAK_KILLS && killer.streakCooldown <= 0) {
      killer.killStreak = 0;
      killer.streakCooldown = STREAK_COOLDOWN;
      grantBonusChoice(state, killer, 'streak');
    }
  }
}

/**
 * Applies one projectile hit: shield block, damage, lifesteal, slow, statuses,
 * knockback and death. Returns true when the damage actually landed.
 */
function applyHit(
  state: MatchState,
  ownerId: number,
  target: Archer,
  damage: number,
  payload: HitPayload,
  dirX: number,
  dirY: number,
): boolean {
  // A dashing archer is briefly invulnerable: the hit is dodged, shields are not consumed.
  if (target.dashInvuln > 0) return false;
  if (target.shield > 0) {
    target.shield -= 1;
    state.events.push({ type: 'shield', archerId: target.id, x: target.x, y: target.y });
    return false;
  }
  // Critical hit: a lucky roll multiplies the damage.
  let dmg = damage;
  let crit = false;
  if (payload.crit > 0 && state.rng() < payload.crit) {
    dmg *= CRIT_MULT;
    crit = true;
  }
  // Being hit reveals a hidden target for a moment.
  target.revealTimer = REVEAL_TIME;
  // Armor reduces direct hit damage.
  const taken = dmg * (1 - target.stats.armor);
  target.hp -= taken;
  state.events.push({
    type: 'hit',
    archerId: target.id,
    by: ownerId,
    damage: taken,
    x: target.x,
    y: target.y,
    crit,
    look: payload.look,
  });
  if (payload.lifesteal > 0) {
    const owner = state.archers.find((x) => x.id === ownerId);
    if (owner && owner.alive) {
      owner.hp = Math.min(owner.stats.maxHp, owner.hp + taken * payload.lifesteal);
    }
  }
  if (target.hp > 0) {
    if (payload.slow > 0) {
      const existing = target.slowTimer > 0 ? target.slowRatio : 0;
      target.slowRatio = Math.max(existing, payload.slow);
      target.slowTimer = payload.slowTime ?? SLOW_DURATION;
    }
    if (payload.poison > 0) {
      target.poisonStacks = Math.min(POISON_MAX_STACKS, target.poisonStacks + payload.poison);
      target.poisonTimer = POISON_DURATION;
      target.poisonBy = ownerId;
    }
    if (payload.burn > 0) {
      target.burnStacks = Math.min(BURN_MAX_STACKS, target.burnStacks + payload.burn);
      target.burnTimer = BURN_DURATION;
      target.burnBy = ownerId;
    }
    if (payload.stun > 0) {
      target.stunTimer = Math.max(target.stunTimer, payload.stun);
    }
    if (payload.knockback > 0) {
      // Queued as a smooth slide (ease-out over KNOCKBACK_DURATION), not an instant teleport.
      const len = Math.hypot(dirX, dirY) || 1;
      target.knockVx += (dirX / len) * payload.knockback;
      target.knockVy += (dirY / len) * payload.knockback;
    }
  }
  if (target.hp <= 0) killArcher(state, target, ownerId);
  // Chain lightning: after a landed hit, arc to nearby enemies.
  if (payload.chain > 0 && dmg > 0) {
    applyChain(state, ownerId, target, dmg, payload.chain);
  }
  return true;
}

/** Arcs from `from` to the nearest other enemies (payload.chain targets), each taking 40% damage with no statuses. */
function applyChain(state: MatchState, ownerId: number, from: Archer, baseDamage: number, links: number): void {
  const hit = new Set<number>([from.id, ownerId]);
  let cx = from.x;
  let cy = from.y;
  for (let k = 0; k < links; k++) {
    let best: Archer | null = null;
    let bestD = Infinity;
    for (const b of state.archers) {
      if (!b.alive || b.protection > 0 || hit.has(b.id)) continue;
      const d = Math.hypot(b.x - cx, b.y - cy);
      if (d <= CHAIN_RANGE && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (!best) break;
    hit.add(best.id);
    state.events.push({ type: 'chain', x1: cx, y1: cy, x2: best.x, y2: best.y });
    const plain: HitPayload = {
      explosive: 0,
      slow: 0,
      lifesteal: 0,
      poison: 0,
      burn: 0,
      stun: 0,
      knockback: 0,
      crit: 0,
      chain: 0,
      throughWall: 0,
      homing: 0,
    };
    applyHit(state, ownerId, best, baseDamage * CHAIN_DAMAGE_RATIO, plain, best.x - cx, best.y - cy);
    cx = best.x;
    cy = best.y;
  }
}

function spawnSplitArrows(
  state: MatchState,
  arrow: Arrow,
  hitX: number,
  hitY: number,
  excludeId: number,
): void {
  const baseAngle = Math.atan2(arrow.vy, arrow.vx);
  const count = arrow.split;
  const plain: HitPayload = {
    explosive: 0,
    slow: 0,
    lifesteal: 0,
    poison: 0,
    burn: 0,
    stun: 0,
    knockback: 0,
    crit: 0,
    chain: 0,
    throughWall: 0,
    homing: 0,
  };
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = baseAngle + (t * 2 - 1) * SPLIT_ANGLE;
    spawnArrow(state, {
      ownerId: arrow.ownerId,
      x: hitX + Math.cos(angle) * (ARROW_RADIUS + 4),
      y: hitY + Math.sin(angle) * (ARROW_RADIUS + 4),
      angle,
      speed: ARROW_SPEED,
      range: SPLIT_RANGE,
      damage: arrow.damage * SPLIT_DAMAGE_RATIO,
      pierce: 0,
      ricochet: 0,
      split: 0,
      look: 'arrow',
      payload: plain,
      isSplit: true,
      hitIds: [excludeId],
    });
  }
}

/** Splash damage around a directly hit archer (skips the direct target, the owner and already-hit ids). */
function applyExplosion(
  state: MatchState,
  ownerId: number,
  ex: number,
  ey: number,
  blast: number,
  hitIds: number[],
  excludeId: number = -1,
): void {
  state.events.push({ type: 'explode', x: ex, y: ey, radius: EXPLOSIVE_RADIUS });
  for (const b of state.archers) {
    if (!b.alive || b.protection > 0) continue;
    if (b.id === excludeId || b.id === ownerId) continue;
    if (hitIds.includes(b.id)) continue;
    if (b.dashInvuln > 0) continue;
    if (Math.hypot(b.x - ex, b.y - ey) > EXPLOSIVE_RADIUS) continue;
    hitIds.push(b.id);
    if (b.shield > 0) {
      b.shield -= 1;
      state.events.push({ type: 'shield', archerId: b.id, x: b.x, y: b.y });
      continue;
    }
    // Armor reduces splash damage too.
    const taken = blast * (1 - b.stats.armor);
    b.hp -= taken;
    state.events.push({
      type: 'hit',
      archerId: b.id,
      by: ownerId,
      damage: taken,
      x: b.x,
      y: b.y,
    });
    if (b.hp <= 0) killArcher(state, b, ownerId);
  }
}

/** Sweeps a boomerang segment against archers, hitting each id in `hitList` at most once. */
function sweepBoomerang(
  state: MatchState,
  arrow: Arrow,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  hitList: number[],
): void {
  const hits: { a: Archer; t: number }[] = [];
  for (const a of state.archers) {
    if (!a.alive || a.id === arrow.ownerId || a.protection > 0) continue;
    if (hitList.includes(a.id)) continue;
    const t = segmentCircleHitT(x1, y1, x2, y2, a.x, a.y, a.radius + ARROW_RADIUS);
    if (t !== null) hits.push({ a, t });
  }
  hits.sort((p, q) => p.t - q.t);
  for (const h of hits) {
    const target = h.a;
    if (!target.alive || hitList.includes(target.id)) continue;
    hitList.push(target.id);
    const landed = applyHit(state, arrow.ownerId, target, arrow.damage, arrow, arrow.vx, arrow.vy);
    if (landed && arrow.explosive > 0) {
      applyExplosion(state, arrow.ownerId, target.x, target.y, arrow.damage * arrow.explosive, hitList, target.id);
    }
  }
}

/** Boomerang: flies out ignoring obstacles, turns back at its range and homes to the owner. */
function stepBoomerang(state: MatchState, arrow: Arrow, dt: number): boolean {
  const speed = Math.hypot(arrow.vx, arrow.vy) || BOOMERANG_SPEED;
  if (arrow.boomPhase === 'out') {
    let nx = arrow.x + arrow.vx * dt;
    let ny = arrow.y + arrow.vy * dt;
    arrow.rangeLeft -= speed * dt;
    if (nx < 0 || nx > ARENA_W || ny < 0 || ny > ARENA_H || arrow.rangeLeft <= 0) {
      nx = Math.min(ARENA_W, Math.max(0, nx));
      ny = Math.min(ARENA_H, Math.max(0, ny));
      arrow.boomPhase = 'back';
      arrow.rangeLeft = BOOMERANG_RETURN_RANGE;
    }
    sweepBoomerang(state, arrow, arrow.x, arrow.y, nx, ny, arrow.hitIds);
    arrow.x = nx;
    arrow.y = ny;
    return true;
  }

  const owner = state.archers.find((a) => a.id === arrow.ownerId);
  if (owner && owner.alive) {
    const dx = owner.x - arrow.x;
    const dy = owner.y - arrow.y;
    const d = Math.hypot(dx, dy);
    if (d <= owner.radius + 10) return false;
    arrow.vx = (dx / d) * BOOMERANG_SPEED;
    arrow.vy = (dy / d) * BOOMERANG_SPEED;
  }
  const nx = arrow.x + arrow.vx * dt;
  const ny = arrow.y + arrow.vy * dt;
  arrow.rangeLeft -= Math.hypot(arrow.vx, arrow.vy) * dt;
  sweepBoomerang(state, arrow, arrow.x, arrow.y, nx, ny, arrow.hitIdsBack);
  arrow.x = nx;
  arrow.y = ny;
  return arrow.rangeLeft > 0;
}

/** Turns a homing projectile toward the nearest valid enemy at `arrow.homing` rad/s. */
function steerHoming(state: MatchState, arrow: Arrow, dt: number): void {
  let best: Archer | null = null;
  let bestD = 320;
  for (const b of state.archers) {
    if (!b.alive || b.id === arrow.ownerId || b.protection > 0) continue;
    if (arrow.hitIds.includes(b.id)) continue;
    const d = Math.hypot(b.x - arrow.x, b.y - arrow.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  if (!best) return;
  const speed = Math.hypot(arrow.vx, arrow.vy) || 1;
  const cur = Math.atan2(arrow.vy, arrow.vx);
  const want = Math.atan2(best.y - arrow.y, best.x - arrow.x);
  let diff = want - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const maxTurn = arrow.homing * dt;
  const na = cur + Math.max(-maxTurn, Math.min(maxTurn, diff));
  arrow.vx = Math.cos(na) * speed;
  arrow.vy = Math.sin(na) * speed;
}

function stepArrow(state: MatchState, arrow: Arrow, dt: number): boolean {
  if (arrow.look === 'boom') return stepBoomerang(state, arrow, dt);
  if (arrow.homing > 0) steerHoming(state, arrow, dt);

  const x1 = arrow.x;
  const y1 = arrow.y;
  let x2 = x1 + arrow.vx * dt;
  let y2 = y1 + arrow.vy * dt;
  arrow.rangeLeft -= Math.hypot(x2 - x1, y2 - y1);

  // Arena walls
  let bounced = false;
  if (x2 < 0) {
    x2 = -x2;
    arrow.vx = -arrow.vx;
    bounced = true;
  } else if (x2 > ARENA_W) {
    x2 = 2 * ARENA_W - x2;
    arrow.vx = -arrow.vx;
    bounced = true;
  }
  if (y2 < 0) {
    y2 = -y2;
    arrow.vy = -arrow.vy;
    bounced = true;
  } else if (y2 > ARENA_H) {
    y2 = 2 * ARENA_H - y2;
    arrow.vy = -arrow.vy;
    bounced = true;
  }
  if (bounced) {
    if (arrow.ricochet <= 0) {
      if (arrow.look === 'bomb') {
        applyExplosion(state, arrow.ownerId, x2, y2, arrow.damage * arrow.explosive, arrow.hitIds);
      }
      return false;
    }
    arrow.ricochet -= 1;
    // Bounced arrows get fresh travel range so the bounce can actually reach a target.
    arrow.rangeLeft = Math.max(arrow.rangeLeft, ARROW_RANGE);
    state.events.push({ type: 'bounce', x: x2, y: y2 });
  }

  // Obstacles (穿墙箭 ignores them)
  if (!arrow.throughWall) {
    for (const o of state.obstacles) {
      if (!circleRectOverlap(x2, y2, ARROW_RADIUS, o)) continue;
      if (arrow.ricochet <= 0) {
        if (arrow.look === 'bomb') {
          applyExplosion(state, arrow.ownerId, x2, y2, arrow.damage * arrow.explosive, arrow.hitIds);
        }
        return false;
      }
      arrow.ricochet -= 1;
      arrow.rangeLeft = Math.max(arrow.rangeLeft, ARROW_RANGE);
    const left = x2 + ARROW_RADIUS - o.x;
    const right = o.x + o.w - (x2 - ARROW_RADIUS);
    const top = y2 + ARROW_RADIUS - o.y;
    const bottom = o.y + o.h - (y2 - ARROW_RADIUS);
    const min = Math.min(left, right, top, bottom);
    if (min === left) {
      arrow.vx = -Math.abs(arrow.vx);
      x2 = o.x - ARROW_RADIUS;
    } else if (min === right) {
      arrow.vx = Math.abs(arrow.vx);
      x2 = o.x + o.w + ARROW_RADIUS;
    } else if (min === top) {
      arrow.vy = -Math.abs(arrow.vy);
      y2 = o.y - ARROW_RADIUS;
    } else {
      arrow.vy = Math.abs(arrow.vy);
      y2 = o.y + o.h + ARROW_RADIUS;
    }
      state.events.push({ type: 'bounce', x: x2, y: y2 });
      break;
    }
  }

  // Archers (swept circle test over this tick's segment)
  const hits: { a: Archer; t: number }[] = [];
  for (const a of state.archers) {
    if (!a.alive || a.id === arrow.ownerId || a.protection > 0) continue;
    if (arrow.hitIds.includes(a.id)) continue;
    const t = segmentCircleHitT(x1, y1, x2, y2, a.x, a.y, a.radius + ARROW_RADIUS);
    if (t !== null) hits.push({ a, t });
  }
  hits.sort((p, q) => p.t - q.t);
  for (const h of hits) {
    const target = h.a;
    // An earlier explosion this tick may already have killed or hit it.
    if (!target.alive || arrow.hitIds.includes(target.id)) continue;
    arrow.hitIds.push(target.id);
    const landed = applyHit(state, arrow.ownerId, target, arrow.damage, arrow, arrow.vx, arrow.vy);
    if (landed) {
      if (arrow.explosive > 0) {
        applyExplosion(state, arrow.ownerId, target.x, target.y, arrow.damage * arrow.explosive, arrow.hitIds, target.id);
      }
      if (arrow.split > 0 && !arrow.isSplit && arrow.look === 'arrow') {
        spawnSplitArrows(state, arrow, target.x, target.y, target.id);
        arrow.split = 0;
      }
    }
    if (arrow.pierce > 0) {
      arrow.pierce -= 1;
    } else {
      return false;
    }
  }

  arrow.x = x2;
  arrow.y = y2;
  if (arrow.rangeLeft <= 0) {
    if (arrow.look === 'bomb') {
      applyExplosion(state, arrow.ownerId, x2, y2, arrow.damage * arrow.explosive, arrow.hitIds);
    }
    return false;
  }
  return true;
}

function stepArrows(state: MatchState, dt: number): void {
  const survivors: Arrow[] = [];
  for (const arrow of state.arrows) {
    if (stepArrow(state, arrow, dt)) survivors.push(arrow);
  }
  state.arrows = survivors;
}

/** Ground spikes: travel straight ahead, ignore obstacles, hit each enemy once and keep going. */
function stepSpikes(state: MatchState, dt: number): void {
  const survivors: SpikeWave[] = [];
  for (const spike of state.spikes) {
    const x1 = spike.x;
    const y1 = spike.y;
    const x2 = x1 + spike.vx * dt;
    const y2 = y1 + spike.vy * dt;
    spike.rangeLeft -= Math.hypot(x2 - x1, y2 - y1);

    const hits: { a: Archer; t: number }[] = [];
    for (const a of state.archers) {
      if (!a.alive || a.id === spike.ownerId || a.protection > 0) continue;
      if (spike.hitIds.includes(a.id)) continue;
      const t = segmentCircleHitT(x1, y1, x2, y2, a.x, a.y, a.radius + spike.radius);
      if (t !== null) hits.push({ a, t });
    }
    hits.sort((p, q) => p.t - q.t);
    for (const h of hits) {
      const target = h.a;
      if (!target.alive || spike.hitIds.includes(target.id)) continue;
      spike.hitIds.push(target.id);
      const landed = applyHit(state, spike.ownerId, target, spike.damage, spike, spike.vx, spike.vy);
      if (landed && spike.explosive > 0) {
        applyExplosion(state, spike.ownerId, target.x, target.y, spike.damage * spike.explosive, spike.hitIds, target.id);
      }
    }

    spike.x = x2;
    spike.y = y2;
    const inside = x2 > -40 && x2 < ARENA_W + 40 && y2 > -40 && y2 < ARENA_H + 40;
    if (spike.rangeLeft > 0 && inside) survivors.push(spike);
  }
  state.spikes = survivors;
}

function findRespawnSpot(state: MatchState, a: Archer): Vec2 {
  let best: Vec2 = { x: ARENA_W / 2, y: ARENA_H / 2 };
  let bestMinDist = -1;
  for (let i = 0; i < 160; i++) {
    const x = 60 + state.rng() * (ARENA_W - 120);
    const y = 60 + state.rng() * (ARENA_H - 120);
    if (x < 300 && y > 590) continue; // bottom-left joystick overlay
    if (state.obstacles.some((o) => circleRectOverlap(x, y, a.radius + 10, o))) continue;
    let minDist = Infinity;
    for (const b of state.archers) {
      if (b === a || !b.alive) continue;
      minDist = Math.min(minDist, Math.hypot(b.x - x, b.y - y));
    }
    if (minDist >= RESPAWN_SAFE_DISTANCE) return { x, y };
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = { x, y };
    }
  }
  return best;
}

function respawnArcher(state: MatchState, a: Archer): void {
  const spot = findRespawnSpot(state, a);
  a.x = spot.x;
  a.y = spot.y;
  a.alive = true;
  a.hp = a.stats.maxHp;
  a.protection = SPAWN_PROTECTION;
  a.fireCooldown = 0;
  a.targetId = null;
  a.respawnTimer = 0;
  a.intentX = 0;
  a.intentY = 0;
  a.dashCooldown = 0;
  a.chargeCooldown = 0;
  a.meleeCooldown = 0;
  clearStatuses(a);
  state.events.push({ type: 'respawn', archerId: a.id, x: a.x, y: a.y });
  // Respawn triggers a bonus upgrade choice for the player a short moment after reappearing.
  if (!a.isBot) a.respawnChoiceTimer = RESPAWN_CHOICE_DELAY;
}

function updateArchers(state: MatchState, dt: number): void {
  for (const a of state.archers) {
    if (!a.alive) {
      a.respawnTimer -= dt;
      if (a.respawnTimer <= 0) respawnArcher(state, a);
      continue;
    }
    if (a.protection > 0) {
      a.protection = Math.max(0, a.protection - dt);
      if (a.protection < 1e-9) a.protection = 0;
    }
    if (a.fireCooldown > 0) a.fireCooldown = Math.max(0, a.fireCooldown - dt);
    if (a.dashCooldown > 0) a.dashCooldown = Math.max(0, a.dashCooldown - dt);
    if (a.dashTimer > 0) a.dashTimer = Math.max(0, a.dashTimer - dt);
    if (a.dashInvuln > 0) a.dashInvuln = Math.max(0, a.dashInvuln - dt);
    if (a.streakCooldown > 0) a.streakCooldown = Math.max(0, a.streakCooldown - dt);
    if (a.chargeCooldown > 0) a.chargeCooldown = Math.max(0, a.chargeCooldown - dt);
    if (a.meleeCooldown > 0) a.meleeCooldown = Math.max(0, a.meleeCooldown - dt);
    if (a.charging) a.chargeTime = Math.min(CHARGE_TIME, a.chargeTime + dt);
    if (a.revealTimer > 0) a.revealTimer = Math.max(0, a.revealTimer - dt);
    a.hidden = a.revealTimer <= 0 && inGrass(state, a.x, a.y);
    if (a.respawnChoiceTimer > 0) {
      a.respawnChoiceTimer = Math.max(0, a.respawnChoiceTimer - dt);
      if (a.respawnChoiceTimer <= 0) {
        a.respawnChoiceTimer = 0;
        grantBonusChoice(state, a, 'respawn');
      }
    }
    if (a.slowTimer > 0) {
      a.slowTimer = Math.max(0, a.slowTimer - dt);
      if (a.slowTimer < 1e-9) {
        a.slowTimer = 0;
        a.slowRatio = 0;
      }
    }
    if (a.stunTimer > 0) {
      a.stunTimer = Math.max(0, a.stunTimer - dt);
      if (a.stunTimer < 1e-9) a.stunTimer = 0;
    }
    if (a.poisonTimer > 0) {
      a.poisonTimer = Math.max(0, a.poisonTimer - dt);
      if (a.protection <= 0 && a.poisonStacks > 0) {
        a.hp -= POISON_DPS_PER_STACK * a.poisonStacks * dt;
        if (a.hp <= 0) {
          killArcher(state, a, a.poisonBy);
          continue;
        }
      }
      if (a.poisonTimer < 1e-9) {
        a.poisonTimer = 0;
        a.poisonStacks = 0;
        a.poisonBy = -1;
      }
    }
    if (a.burnTimer > 0) {
      a.burnTimer = Math.max(0, a.burnTimer - dt);
      if (a.protection <= 0 && a.burnStacks > 0) {
        a.hp -= BURN_DPS_PER_STACK * a.burnStacks * dt;
        if (a.hp <= 0) {
          killArcher(state, a, a.burnBy);
          continue;
        }
      }
      if (a.burnTimer < 1e-9) {
        a.burnTimer = 0;
        a.burnStacks = 0;
        a.burnBy = -1;
      }
    }
    if (a.stats.regen > 0) a.hp = Math.min(a.stats.maxHp, a.hp + a.stats.regen * dt);
    if (a.stats.shieldMax > 0) {
      if (a.shield < a.stats.shieldMax) {
        a.shieldTimer += dt;
        while (a.shieldTimer >= SHIELD_RECHARGE && a.shield < a.stats.shieldMax) {
          a.shieldTimer -= SHIELD_RECHARGE;
          a.shield += 1;
          state.events.push({ type: 'shieldGain', archerId: a.id, x: a.x, y: a.y });
        }
        if (a.shield >= a.stats.shieldMax) a.shieldTimer = 0;
      } else {
        a.shieldTimer = 0;
      }
    }
  }
}

/** Magnet: orbs within the pull radius drift toward the nearest magnet archer. */
function pullOrbs(state: MatchState, dt: number, items: { x: number; y: number }[]): void {
  for (const item of items) {
    let best: Archer | null = null;
    let bestD = Infinity;
    for (const a of state.archers) {
      if (!a.alive) continue;
      const stacks = a.stacks.magnet ?? 0;
      if (stacks <= 0) continue;
      const d = Math.hypot(a.x - item.x, a.y - item.y);
      if (d > 0 && d <= MAGNET_PULL_RADIUS * stacks && d < bestD) {
        best = a;
        bestD = d;
      }
    }
    if (!best) continue;
    const step = Math.min(bestD, MAGNET_PULL_SPEED * dt);
    item.x += ((best.x - item.x) / bestD) * step;
    item.y += ((best.y - item.y) / bestD) * step;
  }
}

function updateBeans(state: MatchState, dt: number): void {
  pullOrbs(state, dt, state.beans);
  for (let i = state.beans.length - 1; i >= 0; i--) {
    const b = state.beans[i];
    let picker: Archer | null = null;
    for (const a of state.archers) {
      if (!a.alive) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) <= (a.radius + BEAN_RADIUS) * (1 + a.stats.magnet)) {
        picker = a;
        break;
      }
    }
    if (!picker) continue;
    state.beans.splice(i, 1);
    state.events.push({ type: 'pickup', archerId: picker.id, value: b.value, x: b.x, y: b.y });
    gainExp(state, picker, b.value);
  }

  if (state.beans.length >= BEAN_MAX) {
    state.beanTimer = 0;
    return;
  }
  state.beanTimer += dt;
  while (state.beanTimer >= BEAN_SPAWN_INTERVAL && state.beans.length < BEAN_MAX) {
    state.beanTimer -= BEAN_SPAWN_INTERVAL;
    const spot = findBeanSpot(state);
    state.beans.push({ id: state.nextId++, x: spot.x, y: spot.y, value: BEAN_VALUE });
  }
}

function updateHealOrbs(state: MatchState, dt: number): void {
  pullOrbs(state, dt, state.healOrbs);
  for (let i = state.healOrbs.length - 1; i >= 0; i--) {
    const orb = state.healOrbs[i];
    let picker: Archer | null = null;
    for (const a of state.archers) {
      if (!a.alive) continue;
      if (a.hp >= a.stats.maxHp) continue;
      if (Math.hypot(a.x - orb.x, a.y - orb.y) <= (a.radius + HEAL_RADIUS) * (1 + a.stats.magnet)) {
        picker = a;
        break;
      }
    }
    if (!picker) continue;
    state.healOrbs.splice(i, 1);
    const healed = Math.min(orb.amount, picker.stats.maxHp - picker.hp);
    picker.hp += healed;
    state.events.push({
      type: 'heal',
      archerId: picker.id,
      amount: Math.round(healed),
      x: orb.x,
      y: orb.y,
    });
  }

  if (state.healOrbs.length >= HEAL_MAX) {
    state.healTimer = 0;
    return;
  }
  state.healTimer += dt;
  while (state.healTimer >= HEAL_SPAWN_INTERVAL && state.healOrbs.length < HEAL_MAX) {
    state.healTimer -= HEAL_SPAWN_INTERVAL;
    const spot = findHealSpot(state);
    state.healOrbs.push({ id: state.nextId++, x: spot.x, y: spot.y, amount: HEAL_VALUE });
  }
}

function findChestSpot(state: MatchState): Vec2 {
  let fallback: Vec2 = { x: ARENA_W / 2, y: ARENA_H / 2 };
  for (let i = 0; i < 300; i++) {
    const x = 40 + state.rng() * (ARENA_W - 80);
    const y = 40 + state.rng() * (ARENA_H - 80);
    if (state.obstacles.some((o) => circleRectOverlap(x, y, CHEST_RADIUS + 8, o))) continue;
    fallback = { x, y };
    if (state.chests.some((c) => Math.hypot(c.x - x, c.y - y) < 300)) continue;
    if (state.healOrbs.some((h) => Math.hypot(h.x - x, h.y - y) < 80)) continue;
    return fallback;
  }
  return fallback;
}

/** Golden chests: first archer to touch one gains exp + a bonus upgrade choice. */
function updateChests(state: MatchState, dt: number): void {
  for (let i = state.chests.length - 1; i >= 0; i--) {
    const c = state.chests[i];
    let picker: Archer | null = null;
    for (const a of state.archers) {
      if (!a.alive) continue;
      if (Math.hypot(a.x - c.x, a.y - c.y) <= (a.radius + CHEST_RADIUS) * (1 + a.stats.magnet)) {
        picker = a;
        break;
      }
    }
    if (!picker) continue;
    state.chests.splice(i, 1);
    state.events.push({ type: 'chestPickup', archerId: picker.id, x: c.x, y: c.y });
    gainExp(state, picker, CHEST_EXP);
    grantBonusChoice(state, picker, 'chest');
  }

  if (state.chests.length >= CHEST_MAX) {
    state.chestTimer = 0;
    return;
  }
  state.chestTimer += dt;
  while (state.chestTimer >= CHEST_INTERVAL && state.chests.length < CHEST_MAX) {
    state.chestTimer -= CHEST_INTERVAL;
    const spot = findChestSpot(state);
    state.chests.push({ id: state.nextId++, x: spot.x, y: spot.y });
  }
}

/** Bounty: every BOUNTY_INTERVAL seconds a random living bot is marked as the bounty target. */
function updateBounty(state: MatchState, dt: number): void {
  state.bountyTimer -= dt;
  if (state.bountyTimer > 0) return;
  state.bountyTimer = BOUNTY_INTERVAL;
  const candidates = state.archers.filter((a) => a.isBot && a.alive && a.id !== state.bountyId);
  if (candidates.length === 0) return;
  const pick = candidates[Math.floor(state.rng() * candidates.length)];
  state.bountyId = pick.id;
  state.events.push({ type: 'bounty', archerId: pick.id });
}

/** Starts charging the charged arrow (hold skill); false while stunned / on cooldown / dead. */
export function startCharge(a: Archer): boolean {
  if (!a.alive || a.stunTimer > 0 || a.charging || a.chargeCooldown > 0) return false;
  a.charging = true;
  a.chargeTime = 0;
  return true;
}

/** Cancels an in-progress charge without firing (finger slid off / overlay opened). */
export function cancelCharge(a: Archer): void {
  a.charging = false;
  a.chargeTime = 0;
}

/** Releases the charged arrow: damage / speed / crit scale with the charge; full charge pierces. */
export function releaseCharge(state: MatchState, a: Archer): boolean {
  if (!a.charging) return false;
  const raw = Math.min(1, Math.max(0, a.chargeTime / CHARGE_TIME));
  // A quick tap fires a fast shot at a fixed baseline charge; holding scales up to full.
  const t = raw < CHARGE_TAP_THRESHOLD ? CHARGE_TAP_T : raw;
  a.charging = false;
  a.chargeTime = 0;
  a.chargeCooldown = CHARGE_COOLDOWN;
  if (!a.alive) return false;
  const base = payloadOf(a);
  const crit = Math.max(base.crit, CHARGED_MIN_CRIT + (CHARGED_MAX_CRIT - CHARGED_MIN_CRIT) * t);
  const angle = a.aimAngle;
  spawnArrow(state, {
    ownerId: a.id,
    x: a.x + Math.cos(angle) * (a.radius + 4),
    y: a.y + Math.sin(angle) * (a.radius + 4),
    angle,
    speed: ARROW_SPEED * (CHARGED_MIN_SPEED_RATIO + (CHARGED_MAX_SPEED_RATIO - CHARGED_MIN_SPEED_RATIO) * t),
    range: ARROW_RANGE * CHARGED_RANGE_RATIO,
    damage: a.stats.damage * (CHARGED_MIN_DAMAGE_RATIO + (CHARGED_MAX_DAMAGE_RATIO - CHARGED_MIN_DAMAGE_RATIO) * t),
    pierce: t >= 0.95 ? Math.max(a.stats.pierce, CHARGED_FULL_PIERCE) : a.stats.pierce,
    ricochet: a.stats.ricochet,
    split: 0,
    look: 'charged',
    payload: { ...base, crit },
  });
  state.events.push({ type: 'chargedShot', archerId: a.id, x: a.x, y: a.y, angle, charge: t });
  return true;
}

/** Starts a melee swing: arc damage to enemies and destroys / reflects enemy bullets in the arc. */
export function startMelee(state: MatchState, a: Archer): boolean {
  if (!a.alive || a.stunTimer > 0 || a.meleeTimer > 0 || a.meleeCooldown > 0) return false;
  a.meleeTimer = MELEE_DURATION;
  a.meleeCooldown = MELEE_COOLDOWN;
  a.meleeAngle = a.aimAngle;
  a.meleeHitIds = [];
  state.events.push({ type: 'melee', archerId: a.id, x: a.x, y: a.y, angle: a.meleeAngle });
  return true;
}

function inMeleeArc(ax: number, ay: number, tx: number, ty: number, facing: number, range: number, arcDeg: number): boolean {
  const dx = tx - ax;
  const dy = ty - ay;
  if (Math.hypot(dx, dy) > range) return false;
  let diff = Math.abs(Math.atan2(dy, dx) - facing);
  diff = Math.min(diff, Math.PI * 2 - diff);
  return diff <= ((arcDeg * Math.PI) / 180) / 2;
}

/** 导弹 / 炸弹 / 电磁球 / 回旋镖 / 子母弹 / 弹射弹 / 追踪弹 cannot be reflected — only destroyed. */
function isReflectable(arrow: Arrow): boolean {
  if (arrow.look === 'missile' || arrow.look === 'bomb' || arrow.look === 'electro' || arrow.look === 'boom') return false;
  if (arrow.isSplit || arrow.split > 0 || arrow.ricochet > 0 || arrow.homing > 0) return false;
  return true;
}

/** Melee swings: only the active window hits enemies and handles bullets (once per target / swing). */
function stepMelee(state: MatchState, dt: number): void {
  for (const a of state.archers) {
    if (!a.alive || a.meleeTimer <= 0) continue;
    const elapsed = MELEE_DURATION - a.meleeTimer;
    if (elapsed >= MELEE_ACTIVE_START && elapsed <= MELEE_ACTIVE_END) {
      for (const b of state.archers) {
        if (!b.alive || b.id === a.id || b.protection > 0) continue;
        if (a.meleeHitIds.includes(b.id)) continue;
        if (!inMeleeArc(a.x, a.y, b.x, b.y, a.meleeAngle, MELEE_RANGE + b.radius, MELEE_ARC_DEG)) continue;
        a.meleeHitIds.push(b.id);
        applyHit(state, a.id, b, a.stats.damage * MELEE_DAMAGE_RATIO, payloadOf(a), Math.cos(a.meleeAngle), Math.sin(a.meleeAngle));
      }
      const keep: Arrow[] = [];
      for (const arrow of state.arrows) {
        if (arrow.ownerId === a.id || !inMeleeArc(a.x, a.y, arrow.x, arrow.y, a.meleeAngle, MELEE_RANGE, MELEE_ARC_DEG)) {
          keep.push(arrow);
          continue;
        }
        if (isReflectable(arrow)) {
          arrow.ownerId = a.id;
          arrow.vx = -arrow.vx * MELEE_REFLECT_SPEED_MULT;
          arrow.vy = -arrow.vy * MELEE_REFLECT_SPEED_MULT;
          arrow.damage *= MELEE_REFLECT_DAMAGE_MULT;
          arrow.hitIds = [];
          arrow.hitIdsBack = [];
          arrow.crit = 0;
          arrow.chain = 0;
          arrow.split = 0;
          arrow.ricochet = 0;
          arrow.homing = 0;
          arrow.rangeLeft = Math.max(arrow.rangeLeft, ARROW_RANGE * 0.6);
          state.events.push({ type: 'parry', x: arrow.x, y: arrow.y, reflected: true });
          keep.push(arrow);
        } else {
          state.events.push({ type: 'parry', x: arrow.x, y: arrow.y, reflected: false });
        }
      }
      state.arrows = keep;
    }
    a.meleeTimer = Math.max(0, a.meleeTimer - dt);
  }
}

/** Timed reward: the player gets a bonus upgrade choice every TIMED_REWARD_INTERVAL seconds. */
function updateTimedReward(state: MatchState, dt: number): void {
  const player = state.archers.find((a) => !a.isBot);
  if (!player) return;
  state.timedRewardTimer += dt;
  while (state.timedRewardTimer >= TIMED_REWARD_INTERVAL) {
    state.timedRewardTimer -= TIMED_REWARD_INTERVAL;
    grantBonusChoice(state, player, 'timed');
  }
}

/** Boss waves: every BOSS_INTERVAL seconds a random living bot turns into a giant boss that fires radial rings. */
function stepBoss(state: MatchState, dt: number): void {
  const boss = state.archers.find((a) => a.boss);
  if (!boss) {
    state.bossTimer -= dt;
    if (state.bossTimer > 0) return;
    const candidates = state.archers.filter((a) => a.isBot && a.alive && !a.boss);
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(state.rng() * candidates.length)];
    state.bossWave += 1;
    pick.boss = true;
    pick.bossBonusHp = BOSS_BASE_HP + BOSS_HP_PER_WAVE * (state.bossWave - 1);
    pick.radius = BOSS_RADIUS;
    pick.stats = computeStats(pick.stacks, pick.levelHpBonus, pick.bossBonusHp);
    pick.hp = pick.stats.maxHp;
    pick.protection = Math.max(pick.protection, 1);
    pick.bossRingTimer = 1.4;
    if (!pick.name.startsWith('首领 ')) pick.name = `首领 ${pick.name}`;
    state.events.push({ type: 'bossSpawn', archerId: pick.id, wave: state.bossWave, x: pick.x, y: pick.y });
    return;
  }
  if (!boss.alive || boss.stunTimer > 0) return;
  boss.bossRingTimer -= dt;
  if (boss.bossRingTimer > 0) return;
  boss.bossRingTimer = BOSS_RING_COOLDOWN;
  boss.bossRingPhase += 0.37;
  const plain: HitPayload = {
    explosive: 0,
    slow: 0,
    lifesteal: 0,
    poison: 0,
    burn: 0,
    stun: 0,
    knockback: 0,
    crit: 0,
    chain: 0,
    throughWall: 0,
    homing: 0,
  };
  for (let k = 0; k < BOSS_RING_COUNT; k++) {
    const angle = boss.bossRingPhase + (k * Math.PI * 2) / BOSS_RING_COUNT;
    spawnArrow(state, {
      ownerId: boss.id,
      x: boss.x + Math.cos(angle) * (boss.radius + 4),
      y: boss.y + Math.sin(angle) * (boss.radius + 4),
      angle,
      speed: ARROW_SPEED * BOSS_RING_SPEED_RATIO,
      range: ARROW_RANGE * BOSS_RING_RANGE_RATIO,
      damage: boss.stats.damage * BOSS_RING_DAMAGE_RATIO,
      pierce: 0,
      ricochet: 0,
      split: 0,
      look: 'arrow',
      payload: plain,
    });
  }
  state.events.push({ type: 'bossRing', archerId: boss.id, x: boss.x, y: boss.y });
}

export function stepMatch(state: MatchState, playerIntent: Vec2, dt: number = FIXED_DT): void {
  if (state.status !== 'playing') return;

  state.time += dt;

  applyIntents(state, playerIntent);
  for (const a of state.archers) {
    if (a.isBot && a.ai && a.alive) botThink(state, a, dt);
  }
  // Bots spend queued dashes (longer cooldown than the player, scaled by difficulty).
  const dashScale = DIFFICULTY_PARAMS[state.difficulty].dashCooldownScale;
  for (const a of state.archers) {
    if (a.isBot && a.ai && a.ai.wantDash) {
      a.ai.wantDash = false;
      tryDash(state, a, DASH_COOLDOWN * dashScale);
    }
  }
  moveArchers(state, dt);
  stepKnockback(state, dt);
  updateArchers(state, dt);
  updateAimAndShoot(state);
  stepArrows(state, dt);
  stepSpikes(state, dt);
  stepMelee(state, dt);
  stepBoss(state, dt);
  updateBeans(state, dt);
  updateHealOrbs(state, dt);
  updateChests(state, dt);
  updateBounty(state, dt);
  updateTimedReward(state, dt);
}

/** Ranking order: kills desc, then level desc, then id asc. */
export function getRanking(state: MatchState): Archer[] {
  return [...state.archers].sort(
    (a, b) => b.kills - a.kills || b.level - a.level || a.id - b.id,
  );
}

/** 1-based rank of the given archer in the current ranking. */
export function getRank(state: MatchState, archerId: number): number {
  return getRanking(state).findIndex((a) => a.id === archerId) + 1;
}

/** Score used for per-difficulty high scores. */
export function scoreOf(archer: Archer): number {
  return archer.kills * 100 + archer.level * 10;
}
