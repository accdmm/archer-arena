import { AIM_RANGE } from './config';
import { segmentRectHitT } from './geometry';
import type { Archer, MatchState } from './types';

export function hasLineOfSight(
  state: MatchState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  for (const o of state.obstacles) {
    if (segmentRectHitT(x1, y1, x2, y2, o) !== null) return false;
  }
  return true;
}

/** Nearest alive, unprotected, unobstructed enemy within AIM_RANGE. */
export function findTarget(state: MatchState, a: Archer): Archer | null {
  let best: Archer | null = null;
  let bestD = Infinity;
  for (const b of state.archers) {
    if (b === a || !b.alive || b.protection > 0 || b.hidden) continue;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d > AIM_RANGE || d >= bestD) continue;
    // 穿墙箭: projectiles ignore obstacles, so the archer can target enemies behind walls too.
    if (!(a.stats.throughWall > 0) && !hasLineOfSight(state, a.x, a.y, b.x, b.y)) continue;
    best = b;
    bestD = d;
  }
  return best;
}

export function isValidTarget(
  state: MatchState,
  a: Archer,
  t: Archer | null,
): t is Archer {
  if (!t || t === a || !t.alive || t.protection > 0 || t.hidden) return false;
  if (Math.hypot(t.x - a.x, t.y - a.y) > AIM_RANGE) return false;
  if (a.stats.throughWall > 0) return true;
  return hasLineOfSight(state, a.x, a.y, t.x, t.y);
}
