import type { Rect } from './geometry';
import type { Rng } from './rng';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyParams {
  /** Uniform aim error applied to each bot shot, in radians (±). */
  aimErrorRad: number;
  /** Seconds between bot target re-evaluations (reaction delay). */
  reaction: number;
  /** Probability to sidestep a threatening arrow. */
  dodgeChance: number;
}

export type UpgradeId =
  | 'damage'
  | 'fireRate'
  | 'multishot'
  | 'pierce'
  | 'ricochet'
  | 'speed'
  | 'maxHp'
  | 'regen';

export type UpgradeStacks = Partial<Record<UpgradeId, number>>;

export interface ArcherStats {
  damage: number;
  fireInterval: number;
  arrowCount: number;
  pierce: number;
  ricochet: number;
  speed: number;
  maxHp: number;
  regen: number;
}

export type BotMode = 'seek' | 'fight' | 'flee' | 'evade';

export interface BotState {
  mode: BotMode;
  orbitDir: 1 | -1;
  orbitFlipTimer: number;
  evadeTimer: number;
  evadeX: number;
  evadeY: number;
  evadeArrowId: number | null;
  retargetTimer: number;
  targetId: number | null;
  wanderX: number;
  wanderY: number;
}

export interface Archer {
  id: number;
  name: string;
  isBot: boolean;
  x: number;
  y: number;
  radius: number;
  hp: number;
  /** Radians; facing / last aim direction. */
  aimAngle: number;
  level: number;
  exp: number;
  kills: number;
  stacks: UpgradeStacks;
  stats: ArcherStats;
  alive: boolean;
  /** Seconds left until respawn while dead. */
  respawnTimer: number;
  /** Seconds of spawn protection left (>0 = immune, not targetable). */
  protection: number;
  /** Seconds until the next shot is allowed. */
  fireCooldown: number;
  /** Normalized movement intent for this tick (written by input / AI). */
  intentX: number;
  intentY: number;
  /** Current auto-aim target (null when none in range / line of sight). */
  targetId: number | null;
  ai: BotState | null;
}

export interface Arrow {
  id: number;
  ownerId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  pierce: number;
  ricochet: number;
  rangeLeft: number;
  hitIds: number[];
}

export interface Bean {
  id: number;
  x: number;
  y: number;
  value: number;
}

export type Obstacle = Rect;

export type SimEvent =
  | { type: 'shot'; archerId: number; x: number; y: number; angle: number }
  | { type: 'hit'; archerId: number; by: number; damage: number; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'kill'; killerId: number; victimId: number; x: number; y: number }
  | { type: 'respawn'; archerId: number; x: number; y: number }
  | { type: 'levelUp'; archerId: number; level: number; x: number; y: number }
  | { type: 'upgradeChosen'; archerId: number; upgrade: UpgradeId }
  | { type: 'pickup'; archerId: number; value: number; x: number; y: number }
  | { type: 'matchEnded' };

export interface MatchState {
  seed: number;
  rng: Rng;
  difficulty: Difficulty;
  /** Elapsed match seconds. */
  time: number;
  duration: number;
  status: 'playing' | 'choosing' | 'ended';
  archers: Archer[];
  arrows: Arrow[];
  beans: Bean[];
  obstacles: Obstacle[];
  /** Pending upgrade choices for the player; [0] is the active choice while status === 'choosing'. */
  upgradeQueue: UpgradeId[][];
  events: SimEvent[];
  beanTimer: number;
  nextId: number;
}
