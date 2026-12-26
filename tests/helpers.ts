import { defaultLook } from '../src/sim/cosmetics';
import { createMatch, stepMatch } from '../src/sim/match';
import type { Archer, MatchState } from '../src/sim/types';
import { computeStats } from '../src/sim/upgrades';

export interface Vec {
  x: number;
  y: number;
}

export const ZERO: Vec = { x: 0, y: 0 };

export function makeTestArcher(overrides: Partial<Archer> = {}): Archer {
  const stacks = overrides.stacks ?? {};
  return {
    id: 0,
    name: '你',
    isBot: false,
    x: 800,
    y: 450,
    radius: 20,
    hp: 100,
    aimAngle: 0,
    level: 1,
    exp: 0,
    kills: 0,
    stacks,
    stats: computeStats(stacks),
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
    ...overrides,
  };
}

/** A match containing only the player, an empty arena and no pickups. */
export function soloState(): MatchState {
  const state = createMatch({ seed: 1, difficulty: 'normal' });
  state.archers.length = 1;
  state.archers[0] = makeTestArcher({ x: 800, y: 450 });
  state.obstacles.length = 0;
  state.beans.length = 0;
  state.healOrbs.length = 0;
  state.healTimer = 0;
  return state;
}

export function stepN(state: MatchState, intent: Vec, n: number, dt = 1 / 60): void {
  for (let i = 0; i < n; i++) stepMatch(state, intent, dt);
}
