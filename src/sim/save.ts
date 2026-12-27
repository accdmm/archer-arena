import { mulberry32 } from './rng';
import { computeStats } from './upgrades';
import { BOUNTY_INTERVAL, BOSS_INTERVAL, HP_PER_LEVEL } from './config';
import type {
  Archer,
  Arrow,
  Bean,
  Chest,
  Difficulty,
  Grass,
  HealOrb,
  MatchState,
  Obstacle,
  SpikeWave,
  UpgradeId,
} from './types';

export const SNAPSHOT_VERSION = 1;

const DIFFICULTIES: readonly string[] = ['easy', 'normal', 'hard'];

/** JSON-safe snapshot of a running match (used by the save & continue feature). */
export interface MatchSnapshot {
  version: number;
  seed: number;
  difficulty: Difficulty;
  time: number;
  nextId: number;
  rngState: number;
  beanTimer: number;
  healTimer: number;
  upgradeQueue: UpgradeId[][];
  obstacles: Obstacle[];
  archers: Archer[];
  arrows: Arrow[];
  spikes: SpikeWave[];
  beans: Bean[];
  healOrbs: HealOrb[];
  /** Optional on older saves (added with the chest / bounty / timed-reward sources). */
  chests?: Chest[];
  grass?: Grass[];
  chestTimer?: number;
  timedRewardTimer?: number;
  bountyId?: number | null;
  bountyTimer?: number;
  bossTimer?: number;
  bossWave?: number;
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function snapshotMatch(state: MatchState): MatchSnapshot {
  return cloneJson({
    version: SNAPSHOT_VERSION,
    seed: state.seed,
    difficulty: state.difficulty,
    time: state.time,
    nextId: state.nextId,
    rngState: state.rng.getState(),
    beanTimer: state.beanTimer,
    healTimer: state.healTimer,
    upgradeQueue: state.upgradeQueue,
    obstacles: state.obstacles,
    archers: state.archers,
    arrows: state.arrows,
    spikes: state.spikes,
    beans: state.beans,
    healOrbs: state.healOrbs,
    chests: state.chests,
    grass: state.grass,
    chestTimer: state.chestTimer,
    timedRewardTimer: state.timedRewardTimer,
    bountyId: state.bountyId,
    bountyTimer: state.bountyTimer,
    bossTimer: state.bossTimer,
    bossWave: state.bossWave,
  });
}

/** Rebuilds a MatchState from a snapshot; continues as 'choosing' while upgrade choices are pending. */
export function restoreMatch(snapshot: MatchSnapshot): MatchState {
  const data = cloneJson(snapshot);
  const rng = mulberry32(data.seed);
  rng.setState(data.rngState);
  const upgradeQueue = data.upgradeQueue.map((cards) => [...cards]);
  // Migrate saves written before the +1-max-HP-per-level rule: derive the missing
  // bonus from the level and recompute stats so max HP never becomes NaN.
  for (const a of data.archers) {
    const level = Number.isFinite(a.level) ? Math.max(1, Math.floor(a.level)) : 1;
    if (typeof a.levelHpBonus !== 'number' || !Number.isFinite(a.levelHpBonus)) {
      a.levelHpBonus = Math.max(0, level - 1) * HP_PER_LEVEL;
    }
    a.levelHpBonus = Math.max(0, Math.floor(a.levelHpBonus));
    a.stacks = a.stacks ?? {};
    // Saves written before the dash skill lack these fields.
    if (!Number.isFinite(a.dashCooldown)) a.dashCooldown = 0;
    if (!Number.isFinite(a.dashTimer)) a.dashTimer = 0;
    if (!Number.isFinite(a.dashInvuln)) a.dashInvuln = 0;
    if (!Number.isFinite(a.dashX)) a.dashX = 0;
    if (!Number.isFinite(a.dashY)) a.dashY = 0;
    // Saves written before the kill-streak bonus lack these fields.
    if (!Number.isFinite(a.killStreak)) a.killStreak = 0;
    if (!Number.isFinite(a.lastKillTime)) a.lastKillTime = -999;
    if (!Number.isFinite(a.streakCooldown)) a.streakCooldown = 0;
    if (!Number.isFinite(a.knockVx)) a.knockVx = 0;
    if (!Number.isFinite(a.knockVy)) a.knockVy = 0;
    // Saves written before the charge / melee skills lack these fields.
    if (typeof a.charging !== 'boolean') a.charging = false;
    if (!Number.isFinite(a.chargeTime)) a.chargeTime = 0;
    if (!Number.isFinite(a.chargeCooldown)) a.chargeCooldown = 0;
    if (!Number.isFinite(a.meleeTimer)) a.meleeTimer = 0;
    if (!Number.isFinite(a.meleeCooldown)) a.meleeCooldown = 0;
    if (!Number.isFinite(a.meleeAngle)) a.meleeAngle = 0;
    if (!Array.isArray(a.meleeHitIds)) a.meleeHitIds = [];
    if (!Number.isFinite(a.respawnChoiceTimer)) a.respawnChoiceTimer = 0;
    if (typeof a.hidden !== 'boolean') a.hidden = false;
    if (!Number.isFinite(a.revealTimer)) a.revealTimer = 0;
    if (typeof a.boss !== 'boolean') a.boss = false;
    if (!Number.isFinite(a.bossBonusHp)) a.bossBonusHp = 0;
    if (!Number.isFinite(a.bossRingTimer)) a.bossRingTimer = 0;
    if (!Number.isFinite(a.bossRingPhase)) a.bossRingPhase = 0;
    a.stats = computeStats(a.stacks, a.levelHpBonus, a.bossBonusHp);
    if (!Number.isFinite(a.hp)) a.hp = a.stats.maxHp;
    a.hp = Math.min(a.hp, a.stats.maxHp);
  }
  return {
    seed: data.seed,
    rng,
    difficulty: data.difficulty,
    time: data.time,
    status: upgradeQueue.length > 0 ? 'choosing' : 'playing',
    archers: data.archers,
    arrows: data.arrows,
    spikes: data.spikes,
    beans: data.beans,
    healOrbs: data.healOrbs,
    chests: Array.isArray(data.chests) ? data.chests : [],
    grass: Array.isArray(data.grass) ? data.grass : [],
    obstacles: data.obstacles,
    upgradeQueue,
    events: [],
    beanTimer: data.beanTimer,
    healTimer: data.healTimer,
    chestTimer: Number.isFinite(data.chestTimer) ? (data.chestTimer as number) : 0,
    timedRewardTimer: Number.isFinite(data.timedRewardTimer) ? (data.timedRewardTimer as number) : 0,
    bountyId: typeof data.bountyId === 'number' ? data.bountyId : null,
    bountyTimer: Number.isFinite(data.bountyTimer) ? (data.bountyTimer as number) : BOUNTY_INTERVAL,
    bossTimer: Number.isFinite(data.bossTimer) ? (data.bossTimer as number) : BOSS_INTERVAL,
    bossWave: Number.isFinite(data.bossWave) ? (data.bossWave as number) : 0,
    nextId: data.nextId,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isArcher(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return (
    isFiniteNumber(v.id) &&
    typeof v.isBot === 'boolean' &&
    isFiniteNumber(v.x) &&
    isFiniteNumber(v.y) &&
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.level) &&
    typeof v.weapon === 'string' &&
    isRecord(v.stats) &&
    isFiniteNumber(v.stats.maxHp) &&
    isRecord(v.stacks) &&
    isRecord(v.look)
  );
}

/** Structural validation so a corrupt or outdated save never crashes the game. */
export function isMatchSnapshot(value: unknown): value is MatchSnapshot {
  if (!isRecord(value)) return false;
  if (value.version !== SNAPSHOT_VERSION) return false;
  if (!isFiniteNumber(value.seed) || !isFiniteNumber(value.rngState)) return false;
  if (!isFiniteNumber(value.time) || value.time < 0) return false;
  if (!isFiniteNumber(value.nextId)) return false;
  if (!isFiniteNumber(value.beanTimer) || !isFiniteNumber(value.healTimer)) return false;
  if (typeof value.difficulty !== 'string' || !DIFFICULTIES.includes(value.difficulty)) return false;
  for (const key of ['obstacles', 'archers', 'arrows', 'spikes', 'beans', 'healOrbs', 'upgradeQueue']) {
    if (!Array.isArray(value[key])) return false;
  }
  const archers = value.archers as unknown[];
  if (archers.length === 0 || !archers.every(isArcher)) return false;
  if (!archers.some((a) => (a as Record<string, unknown>).isBot === false)) return false;
  for (const cards of value.upgradeQueue as unknown[]) {
    if (!Array.isArray(cards) || !cards.every((c) => typeof c === 'string')) return false;
  }
  return true;
}
