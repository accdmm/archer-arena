import {
  ARENA_H,
  ARENA_W,
  DIFFICULTY_PARAMS,
} from './config';
import { circleRectOverlap } from './geometry';
import { findTarget, isValidTarget } from './perception';
import type { Rng } from './rng';
import type { Archer, Arrow, BotState, MatchState } from './types';

// Kept inside AIM_RANGE so bots stay within the player's visible area while fighting.
const ORBIT_RADIUS = 170;
const ORBIT_BAND = 70;
const FLEE_HP_RATIO = 0.3;
const EVADE_TIME = 0.28;
const THREAT_RADIUS = 240;
const THREAT_TIME = 0.45;

export function createBotState(rng: Rng): BotState {
  return {
    mode: 'seek',
    orbitDir: rng() < 0.5 ? 1 : -1,
    orbitFlipTimer: 1.5 + rng() * 2,
    evadeTimer: 0,
    evadeX: 0,
    evadeY: 0,
    evadeArrowId: null,
    retargetTimer: 0,
    targetId: null,
    wanderX: 80 + rng() * (ARENA_W - 160),
    wanderY: 80 + rng() * (ARENA_H - 160),
    stuckTimer: 0,
    unstickTimer: 0,
    unstickX: 0,
    unstickY: 0,
    lastX: 0,
    lastY: 0,
    wantDash: false,
    anchorX: NaN,
    anchorY: NaN,
    anchorTimer: 0.5,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function blockedAhead(state: MatchState, bot: Archer, dx: number, dy: number, dist = 40): boolean {
  const nx = bot.x + dx * dist;
  const ny = bot.y + dy * dist;
  if (nx < bot.radius || nx > ARENA_W - bot.radius) return true;
  if (ny < bot.radius || ny > ARENA_H - bot.radius) return true;
  return state.obstacles.some((o) => circleRectOverlap(nx, ny, bot.radius, o));
}

/** Tries the desired direction, then a fan of alternatives (perpendiculars, diagonals, reverse). */
function avoidObstacles(
  state: MatchState,
  bot: Archer,
  dx: number,
  dy: number,
): { x: number; y: number } {
  if (!blockedAhead(state, bot, dx, dy)) return { x: dx, y: dy };
  const base = Math.atan2(dy, dx);
  const offsets = [
    Math.PI / 2,
    -Math.PI / 2,
    Math.PI / 4,
    -Math.PI / 4,
    (3 * Math.PI) / 4,
    (-3 * Math.PI) / 4,
    Math.PI,
  ];
  for (const off of offsets) {
    const a = base + off;
    const x = Math.cos(a);
    const y = Math.sin(a);
    if (!blockedAhead(state, bot, x, y)) return { x, y };
  }
  return { x: 0, y: 0 };
}

/** How far (30/60/90/120 units) the bot can walk in a direction before hitting something. */
function clearance(state: MatchState, bot: Archer, x: number, y: number): number {
  let d = 0;
  for (const dist of [30, 60, 90, 120]) {
    if (blockedAhead(state, bot, x, y, dist)) break;
    d = dist;
  }
  return d;
}

/**
 * Picks the most open direction among 8 compass headings, nudged toward where the bot wants
 * to go — so a bot stuck in a pocket walks out the widest side instead of jittering.
 */
function pickUnstickDirection(state: MatchState, bot: Archer): { x: number; y: number } {
  const hasIntent = Math.hypot(bot.intentX, bot.intentY) > 0.05;
  let gx: number;
  let gy: number;
  if (hasIntent) {
    const l = Math.hypot(bot.intentX, bot.intentY);
    gx = bot.intentX / l;
    gy = bot.intentY / l;
  } else {
    const dx = ARENA_W / 2 - bot.x;
    const dy = ARENA_H / 2 - bot.y;
    const l = Math.hypot(dx, dy) || 1;
    gx = dx / l;
    gy = dy / l;
  }
  let best = { x: gx, y: gy };
  let bestScore = -Infinity;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x = Math.cos(a);
    const y = Math.sin(a);
    const score = clearance(state, bot, x, y) + 14 * (x * gx + y * gy);
    if (score > bestScore) {
      bestScore = score;
      best = { x, y };
    }
  }
  return best;
}

/** An incoming enemy arrow that will pass close to the bot soon. */
function findThreat(state: MatchState, bot: Archer): Arrow | null {
  let best: Arrow | null = null;
  let bestTime = Infinity;
  for (const arrow of state.arrows) {
    if (arrow.ownerId === bot.id) continue;
    const tox = bot.x - arrow.x;
    const toy = bot.y - arrow.y;
    const d = Math.hypot(tox, toy);
    if (d > THREAT_RADIUS || d === 0) continue;
    const speedSq = arrow.vx * arrow.vx + arrow.vy * arrow.vy;
    if (speedSq === 0) continue;
    const along = (tox * arrow.vx + toy * arrow.vy) / speedSq; // seconds to closest approach
    if (along <= 0 || along > THREAT_TIME) continue;
    const cross = Math.abs(arrow.vx * toy - arrow.vy * tox) / Math.sqrt(speedSq);
    if (cross > bot.radius + 7 + 6) continue;
    if (along < bestTime) {
      bestTime = along;
      best = arrow;
    }
  }
  return best;
}

function nearestBean(state: MatchState, bot: Archer): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const b of state.beans) {
    const d = Math.hypot(b.x - bot.x, b.y - bot.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function nearestChest(state: MatchState, bot: Archer): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const c of state.chests) {
    const d = Math.hypot(c.x - bot.x, c.y - bot.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function nearestHealOrb(state: MatchState, bot: Archer): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const h of state.healOrbs) {
    const d = Math.hypot(h.x - bot.x, h.y - bot.y);
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  return best;
}

/** Decides the bot's movement intent and its (reaction-delayed) target each tick. */
export function botThink(state: MatchState, bot: Archer, dt: number): void {
  const ai = bot.ai;
  if (!ai) return;
  const params = DIFFICULTY_PARAMS[state.difficulty];

  // Old saves may lack the anti-stuck fields; default them.
  if (!Number.isFinite(ai.stuckTimer)) ai.stuckTimer = 0;
  if (!Number.isFinite(ai.unstickTimer)) ai.unstickTimer = 0;
  if (!Number.isFinite(ai.unstickX)) ai.unstickX = 0;
  if (!Number.isFinite(ai.unstickY)) ai.unstickY = 0;
  if (!Number.isFinite(ai.lastX)) ai.lastX = bot.x;
  if (!Number.isFinite(ai.lastY)) ai.lastY = bot.y;
  if (typeof ai.wantDash !== 'boolean') ai.wantDash = false;
  if (!Number.isFinite(ai.anchorX) || !Number.isFinite(ai.anchorY)) {
    ai.anchorX = bot.x;
    ai.anchorY = bot.y;
    ai.anchorTimer = 0.5;
  }

  // Anti-stuck: if the bot wanted to move last tick but barely did, count it.
  const wantedPrev = Math.hypot(bot.intentX, bot.intentY);
  const moved = Math.hypot(bot.x - ai.lastX, bot.y - ai.lastY);
  ai.lastX = bot.x;
  ai.lastY = bot.y;
  const expected = Math.max(0.5, bot.stats.speed * dt);
  if (bot.stunTimer > 0) ai.stuckTimer = 0;
  else if (wantedPrev > 0.1 && moved < expected * 0.35) ai.stuckTimer += dt;
  else ai.stuckTimer = Math.max(0, ai.stuckTimer - dt * 2);

  // Net-progress check: if the bot tried to move but stayed within 6 units for half a second
  // (e.g. oscillating against an obstacle), force a longer sidestep toward open space.
  ai.anchorTimer -= dt;
  if (ai.anchorTimer <= 0) {
    const netMoved = Math.hypot(bot.x - ai.anchorX, bot.y - ai.anchorY);
    const wasTrying = Math.hypot(bot.intentX, bot.intentY) > 0.1;
    if (wasTrying && netMoved < 6 && bot.stunTimer <= 0 && ai.unstickTimer <= 0 && ai.evadeTimer <= 0) {
      const dir = pickUnstickDirection(state, bot);
      ai.unstickX = dir.x;
      ai.unstickY = dir.y;
      ai.unstickTimer = 0.55 + state.rng() * 0.3;
      ai.orbitDir = ai.orbitDir === 1 ? -1 : 1;
      ai.anchorX = bot.x;
      ai.anchorY = bot.y;
      ai.anchorTimer = 0.5;
      ai.mode = 'evade';
      bot.intentX = dir.x;
      bot.intentY = dir.y;
      return;
    }
    ai.anchorX = bot.x;
    ai.anchorY = bot.y;
    ai.anchorTimer = 0.5;
  }

  // Forced sidestep out of an obstacle corner.
  if (ai.unstickTimer > 0) {
    ai.unstickTimer -= dt;
    ai.mode = 'evade';
    bot.intentX = ai.unstickX;
    bot.intentY = ai.unstickY;
    return;
  }
  if (ai.stuckTimer > 0.3) {
    ai.stuckTimer = 0;
    const dir = pickUnstickDirection(state, bot);
    ai.unstickX = dir.x;
    ai.unstickY = dir.y;
    ai.unstickTimer = 0.45 + state.rng() * 0.25;
    ai.orbitDir = ai.orbitDir === 1 ? -1 : 1;
    ai.mode = 'evade';
    bot.intentX = dir.x;
    bot.intentY = dir.y;
    return;
  }

  // Target acquisition is re-evaluated every `reaction` seconds.
  ai.retargetTimer -= dt;
  if (ai.retargetTimer <= 0) {
    ai.retargetTimer = params.reaction;
    const t = findTarget(state, bot);
    ai.targetId = t ? t.id : null;
  }
  let target: Archer | null = null;
  if (ai.targetId !== null) {
    const cand = state.archers.find((x) => x.id === ai.targetId) ?? null;
    if (isValidTarget(state, bot, cand)) target = cand;
  }
  if (!target) ai.targetId = null;

  // 1) Mid-evade: keep sidestepping.
  if (ai.evadeTimer > 0) {
    ai.evadeTimer -= dt;
    ai.mode = 'evade';
    const av = avoidObstacles(state, bot, ai.evadeX, ai.evadeY);
    bot.intentX = av.x;
    bot.intentY = av.y;
    return;
  }

  // 2) Threat check: roll the difficulty's dodge chance once per arrow.
  const threat = findThreat(state, bot);
  if (threat && threat.id !== ai.evadeArrowId) {
    ai.evadeArrowId = threat.id;
    if (state.rng() < params.dodgeChance) {
      const speed = Math.hypot(threat.vx, threat.vy) || 1;
      const lateral = threat.vx * (bot.y - threat.y) - threat.vy * (bot.x - threat.x);
      const side = lateral === 0 ? (state.rng() < 0.5 ? 1 : -1) : Math.sign(lateral);
      ai.evadeX = (-threat.vy / speed) * side;
      ai.evadeY = (threat.vx / speed) * side;
      ai.evadeTimer = EVADE_TIME;
      ai.mode = 'evade';
      bot.intentX = ai.evadeX;
      bot.intentY = ai.evadeY;
      // Dash-dodge: chance scales with difficulty; the cooldown is longer for bots.
      if (bot.dashCooldown <= 0 && state.rng() < params.dashChance) ai.wantDash = true;
      return;
    }
  }

  // 3) Low HP: head for the nearest heal orb, else back away from the nearest visible enemy.
  if (bot.hp / bot.stats.maxHp < FLEE_HP_RATIO) {
    const orb = nearestHealOrb(state, bot);
    if (orb) {
      let dx = orb.x - bot.x;
      let dy = orb.y - bot.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      const av = avoidObstacles(state, bot, dx, dy);
      ai.mode = 'heal';
      bot.intentX = av.x;
      bot.intentY = av.y;
      return;
    }
    const enemy = findTarget(state, bot);
    if (enemy) {
      let dx = bot.x - enemy.x;
      let dy = bot.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      const av = avoidObstacles(state, bot, dx, dy);
      ai.mode = 'flee';
      bot.intentX = av.x;
      bot.intentY = av.y;
      // Low-HP escape dash: rarer than the dodge dash.
      if (bot.dashCooldown <= 0 && state.rng() < params.dashChance * 0.6) ai.wantDash = true;
      return;
    }
  }

  // 4) Fight: orbit the target, correcting toward the preferred radius.
  if (target) {
    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rx = dx / dist;
    const ry = dy / dist;
    const radial = clamp((dist - ORBIT_RADIUS) / ORBIT_BAND, -1, 1);
    let mx = -ry * ai.orbitDir + rx * radial;
    let my = rx * ai.orbitDir + ry * radial;
    let len = Math.hypot(mx, my) || 1;
    mx /= len;
    my /= len;

    ai.orbitFlipTimer -= dt;
    if (ai.orbitFlipTimer <= 0 || blockedAhead(state, bot, mx, my)) {
      ai.orbitDir = ai.orbitDir === 1 ? -1 : 1;
      ai.orbitFlipTimer = 1.5 + state.rng() * 2;
      mx = -ry * ai.orbitDir + rx * radial;
      my = rx * ai.orbitDir + ry * radial;
      len = Math.hypot(mx, my) || 1;
      mx /= len;
      my /= len;
    }
    ai.mode = 'fight';
    const av = avoidObstacles(state, bot, mx, my);
    bot.intentX = av.x;
    bot.intentY = av.y;
    return;
  }

  // 5) Seek: head for the nearest chest (highest priority), else the nearest bean, otherwise wander.
  const chest = nearestChest(state, bot);
  const bean = chest ? null : nearestBean(state, bot);
  let gx: number;
  let gy: number;
  if (chest) {
    gx = chest.x;
    gy = chest.y;
  } else if (bean) {
    gx = bean.x;
    gy = bean.y;
  } else {
    if (Math.hypot(ai.wanderX - bot.x, ai.wanderY - bot.y) < 40) {
      ai.wanderX = 80 + state.rng() * (ARENA_W - 160);
      ai.wanderY = 80 + state.rng() * (ARENA_H - 160);
    }
    gx = ai.wanderX;
    gy = ai.wanderY;
  }
  let dx = gx - bot.x;
  let dy = gy - bot.y;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  const av = avoidObstacles(state, bot, dx, dy);
  ai.mode = 'seek';
  bot.intentX = av.x;
  bot.intentY = av.y;
}
