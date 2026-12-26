import {
  ARCHER_COUNT,
  ARCHER_RADIUS,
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
  DIFFICULTY_PARAMS,
  EXP_PER_LEVEL_FACTOR,
  EXPLOSIVE_RADIUS,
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
  MATCH_DURATION,
  MAX_ARROWS,
  MULTISHOT_SPREAD,
  OBSTACLE_COUNT,
  RESPAWN_MAX_TIME,
  RESPAWN_MIN_TIME,
  RESPAWN_SAFE_DISTANCE,
  SHIELD_RECHARGE,
  SLOW_DURATION,
  SPAWN_PROTECTION,
  SPLIT_ANGLE,
  SPLIT_DAMAGE_RATIO,
  SPLIT_RANGE,
} from './config';
import { botThink, createBotState } from './ai';
import { defaultLook, rollLook } from './cosmetics';
import { circleRectOverlap, segmentCircleHitT, type Rect } from './geometry';
import { findTarget, isValidTarget } from './perception';
import { mulberry32, type Rng } from './rng';
import { applyUpgrade, computeStats, drawUpgradeChoices } from './upgrades';
import type { Archer, Arrow, Difficulty, MatchState, Obstacle } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CreateMatchOptions {
  seed: number;
  difficulty: Difficulty;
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
    look: defaultLook('yier'),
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
    const x = 60 + rng() * (ARENA_W - 120 - w);
    const y = 60 + rng() * (ARENA_H - 120 - h);
    const candidate: Obstacle = { x, y, w, h };
    if (out.some((o) => rectsOverlapWithGap(candidate, o, 60))) continue;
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
    duration: MATCH_DURATION,
    status: 'playing',
    archers: [],
    arrows: [],
    beans: [],
    healOrbs: [],
    obstacles: [],
    upgradeQueue: [],
    events: [],
    beanTimer: 0,
    healTimer: 0,
    nextId: 1,
  };

  state.obstacles = generateObstacles(state.rng);
  state.archers.push(createArcher(0, '你', false));
  for (let i = 1; i < ARCHER_COUNT; i++) {
    const bot = createArcher(i, `AI ${i}`, true);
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
    if (!a.alive) continue;
    let ix = a.intentX;
    let iy = a.intentY;
    const len = Math.hypot(ix, iy);
    if (len === 0) continue;
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const slowMul = a.slowTimer > 0 ? 1 - a.slowRatio : 1;
    const step = a.stats.speed * slowMul * dt;
    moveAxis(state, a, ix * step, 0);
    moveAxis(state, a, 0, iy * step);
  }
}

function fireArrows(state: MatchState, a: Archer, baseAngle: number): void {
  const n = a.stats.arrowCount;
  for (let i = 0; i < n; i++) {
    if (state.arrows.length >= MAX_ARROWS) break;
    const angle = baseAngle + (i - (n - 1) / 2) * MULTISHOT_SPREAD;
    state.arrows.push({
      id: state.nextId++,
      ownerId: a.id,
      x: a.x + Math.cos(angle) * (a.radius + 4),
      y: a.y + Math.sin(angle) * (a.radius + 4),
      vx: Math.cos(angle) * ARROW_SPEED,
      vy: Math.sin(angle) * ARROW_SPEED,
      damage: a.stats.damage,
      pierce: a.stats.pierce,
      ricochet: a.stats.ricochet,
      rangeLeft: ARROW_RANGE,
      hitIds: [],
      explosive: a.stats.explosive,
      split: a.stats.split,
      slow: a.stats.slow,
      lifesteal: a.stats.lifesteal,
      isSplit: false,
    });
  }
  state.events.push({ type: 'shot', archerId: a.id, x: a.x, y: a.y, angle: baseAngle });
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
      a.aimAngle = Math.atan2(target.y - a.y, target.x - a.x);
      if (a.fireCooldown <= 0) {
        const jitter = a.isBot && a.ai ? (state.rng() * 2 - 1) * params.aimErrorRad : 0;
        fireArrows(state, a, a.aimAngle + jitter);
        a.fireCooldown = a.stats.fireInterval;
      }
    } else if (Math.hypot(a.intentX, a.intentY) > 0.01) {
      a.aimAngle = Math.atan2(a.intentY, a.intentX);
    }
  }
}

export function expToNext(level: number): number {
  return EXP_PER_LEVEL_FACTOR * level;
}

export function gainExp(state: MatchState, archer: Archer, amount: number): void {
  archer.exp += amount;
  while (archer.exp >= expToNext(archer.level)) {
    archer.exp -= expToNext(archer.level);
    archer.level += 1;
    state.events.push({
      type: 'levelUp',
      archerId: archer.id,
      level: archer.level,
      x: archer.x,
      y: archer.y,
    });
    const cards = drawUpgradeChoices(state.rng, archer.stacks);
    if (archer.isBot) {
      const pick = cards[Math.floor(state.rng() * cards.length)];
      applyUpgrade(archer, pick);
      state.events.push({ type: 'upgradeChosen', archerId: archer.id, upgrade: pick });
    } else {
      state.upgradeQueue.push(cards);
      state.status = 'choosing';
    }
  }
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

function killArcher(state: MatchState, victim: Archer, killerId: number): void {
  victim.hp = 0;
  victim.alive = false;
  victim.respawnTimer =
    RESPAWN_MIN_TIME + state.rng() * (RESPAWN_MAX_TIME - RESPAWN_MIN_TIME);
  victim.fireCooldown = 0;
  victim.intentX = 0;
  victim.intentY = 0;
  victim.targetId = null;
  victim.slowTimer = 0;
  victim.slowRatio = 0;
  victim.shield = 0;
  victim.shieldTimer = 0;
  state.events.push({ type: 'kill', killerId, victimId: victim.id, x: victim.x, y: victim.y });

  const killer = state.archers.find((a) => a.id === killerId);
  if (killer && killer.id !== victim.id) {
    killer.kills += 1;
    const stolen = Math.floor(victim.exp * KILL_EXP_STEAL);
    victim.exp -= stolen;
    const gained = KILL_BONUS_EXP + KILL_LEVEL_EXP * victim.level + stolen;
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
  for (let i = 0; i < count; i++) {
    if (state.arrows.length >= MAX_ARROWS) break;
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angle = baseAngle + (t * 2 - 1) * SPLIT_ANGLE;
    state.arrows.push({
      id: state.nextId++,
      ownerId: arrow.ownerId,
      x: hitX + Math.cos(angle) * (ARROW_RADIUS + 4),
      y: hitY + Math.sin(angle) * (ARROW_RADIUS + 4),
      vx: Math.cos(angle) * ARROW_SPEED,
      vy: Math.sin(angle) * ARROW_SPEED,
      damage: arrow.damage * SPLIT_DAMAGE_RATIO,
      pierce: 0,
      ricochet: 0,
      rangeLeft: SPLIT_RANGE,
      hitIds: [excludeId],
      explosive: 0,
      split: 0,
      slow: 0,
      lifesteal: 0,
      isSplit: true,
    });
  }
}

/** Splash damage around a directly hit archer (skips the direct target and the owner). */
function applyExplosion(state: MatchState, arrow: Arrow, direct: Archer): void {
  state.events.push({ type: 'explode', x: direct.x, y: direct.y, radius: EXPLOSIVE_RADIUS });
  const blast = arrow.damage * arrow.explosive;
  for (const b of state.archers) {
    if (!b.alive || b.protection > 0) continue;
    if (b.id === direct.id || b.id === arrow.ownerId) continue;
    if (arrow.hitIds.includes(b.id)) continue;
    if (Math.hypot(b.x - direct.x, b.y - direct.y) > EXPLOSIVE_RADIUS) continue;
    arrow.hitIds.push(b.id);
    if (b.shield > 0) {
      b.shield -= 1;
      state.events.push({ type: 'shield', archerId: b.id, x: b.x, y: b.y });
      continue;
    }
    b.hp -= blast;
    state.events.push({
      type: 'hit',
      archerId: b.id,
      by: arrow.ownerId,
      damage: blast,
      x: b.x,
      y: b.y,
    });
    if (b.hp <= 0) killArcher(state, b, arrow.ownerId);
  }
}

function stepArrow(state: MatchState, arrow: Arrow, dt: number): boolean {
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
    if (arrow.ricochet <= 0) return false;
    arrow.ricochet -= 1;
    state.events.push({ type: 'bounce', x: x2, y: y2 });
  }

  // Obstacles
  for (const o of state.obstacles) {
    if (!circleRectOverlap(x2, y2, ARROW_RADIUS, o)) continue;
    if (arrow.ricochet <= 0) return false;
    arrow.ricochet -= 1;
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
    if (target.shield > 0) {
      target.shield -= 1;
      state.events.push({ type: 'shield', archerId: target.id, x: target.x, y: target.y });
    } else {
      target.hp -= arrow.damage;
      state.events.push({
        type: 'hit',
        archerId: target.id,
        by: arrow.ownerId,
        damage: arrow.damage,
        x: target.x,
        y: target.y,
      });
      if (arrow.lifesteal > 0) {
        const owner = state.archers.find((x) => x.id === arrow.ownerId);
        if (owner && owner.alive) {
          owner.hp = Math.min(owner.stats.maxHp, owner.hp + arrow.damage * arrow.lifesteal);
        }
      }
      if (arrow.slow > 0 && target.hp > 0) {
        const existing = target.slowTimer > 0 ? target.slowRatio : 0;
        target.slowRatio = Math.max(existing, arrow.slow);
        target.slowTimer = SLOW_DURATION;
      }
      if (target.hp <= 0) killArcher(state, target, arrow.ownerId);
      if (arrow.explosive > 0) applyExplosion(state, arrow, target);
      if (arrow.split > 0 && !arrow.isSplit) {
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
  return arrow.rangeLeft > 0;
}

function stepArrows(state: MatchState, dt: number): void {
  const survivors: Arrow[] = [];
  for (const arrow of state.arrows) {
    if (stepArrow(state, arrow, dt)) survivors.push(arrow);
  }
  state.arrows = survivors;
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
  state.events.push({ type: 'respawn', archerId: a.id, x: a.x, y: a.y });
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
    if (a.slowTimer > 0) {
      a.slowTimer = Math.max(0, a.slowTimer - dt);
      if (a.slowTimer < 1e-9) {
        a.slowTimer = 0;
        a.slowRatio = 0;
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

function updateBeans(state: MatchState, dt: number): void {
  for (let i = state.beans.length - 1; i >= 0; i--) {
    const b = state.beans[i];
    let picker: Archer | null = null;
    for (const a of state.archers) {
      if (!a.alive) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) <= a.radius + BEAN_RADIUS) {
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
  for (let i = state.healOrbs.length - 1; i >= 0; i--) {
    const orb = state.healOrbs[i];
    let picker: Archer | null = null;
    for (const a of state.archers) {
      if (!a.alive) continue;
      if (a.hp >= a.stats.maxHp) continue;
      if (Math.hypot(a.x - orb.x, a.y - orb.y) <= a.radius + HEAL_RADIUS) {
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

export function stepMatch(state: MatchState, playerIntent: Vec2, dt: number = FIXED_DT): void {
  if (state.status !== 'playing') return;

  state.time += dt;
  if (state.time >= state.duration) {
    state.time = state.duration;
    state.status = 'ended';
    state.events.push({ type: 'matchEnded' });
    return;
  }

  applyIntents(state, playerIntent);
  for (const a of state.archers) {
    if (a.isBot && a.ai && a.alive) botThink(state, a, dt);
  }
  moveArchers(state, dt);
  updateArchers(state, dt);
  updateAimAndShoot(state);
  stepArrows(state, dt);
  updateBeans(state, dt);
  updateHealOrbs(state, dt);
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
