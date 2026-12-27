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
    ...overrides,
  };
}

/** A match containing only the player, an empty arena and no pickups. */
export function soloState(): MatchState {
  const state = createMatch({ seed: 1, difficulty: 'normal' });
  state.archers.length = 1;
  state.archers[0] = makeTestArcher({ x: 800, y: 450 });
  state.obstacles.length = 0;
  state.grass = [];
  state.beans.length = 0;
  state.healOrbs.length = 0;
  state.arrows.length = 0;
  state.spikes.length = 0;
  state.healTimer = 0;
  return state;
}

export function stepN(state: MatchState, intent: Vec, n: number, dt = 1 / 60): void {
  for (let i = 0; i < n; i++) stepMatch(state, intent, dt);
}
