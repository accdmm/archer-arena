import {
  ARENA_H,
  ARENA_W,
  DIFFICULTY_PARAMS,
} from './config';
import { circleRectOverlap } from './geometry';
import { findTarget, isValidTarget } from './perception';
import type { Rng } from './rng';
import type { Archer, Arrow, BotState, MatchState } from './types';

const ORBIT_RADIUS = 300;
const ORBIT_BAND = 90;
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
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function blockedAhead(state: MatchState, bot: Archer, dx: number, dy: number): boolean {
  const nx = bot.x + dx * 40;
  const ny = bot.y + dy * 40;
  if (nx < bot.radius || nx > ARENA_W - bot.radius) return true;
  if (ny < bot.radius || ny > ARENA_H - bot.radius) return true;
  return state.obstacles.some((o) => circleRectOverlap(nx, ny, bot.radius, o));
}

/** Tries the desired direction, then its two perpendiculars. */
function avoidObstacles(
  state: MatchState,
  bot: Archer,
  dx: number,
  dy: number,
): { x: number; y: number } {
  if (!blockedAhead(state, bot, dx, dy)) return { x: dx, y: dy };
  if (!blockedAhead(state, bot, -dy, dx)) return { x: -dy, y: dx };
  if (!blockedAhead(state, bot, dy, -dx)) return { x: dy, y: -dx };
  return { x: 0, y: 0 };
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
    bot.intentX = ai.evadeX;
    bot.intentY = ai.evadeY;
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
    bot.intentX = mx;
    bot.intentY = my;
    return;
  }

  // 5) Seek: head for the nearest bean, otherwise wander.
  const bean = nearestBean(state, bot);
  let gx: number;
  let gy: number;
  if (bean) {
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
