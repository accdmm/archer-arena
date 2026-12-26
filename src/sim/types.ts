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
  | 'regen'
  | 'explosive'
  | 'split'
  | 'slow'
  | 'lifesteal'
  | 'shield'
  | 'killHeal';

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
  /** Explosion damage as a fraction of the arrow's damage (0 = no explosion). */
  explosive: number;
  /** Number of split arrows spawned on hit (0 = no split). */
  split: number;
  /** Movement slow applied on hit, 0..1 (0 = none). */
  slow: number;
  /** Fraction of dealt damage healed back to the owner (0 = none). */
  lifesteal: number;
  /** Maximum shield layers (0 = no shield). */
  shieldMax: number;
  /** HP healed to the killer on a kill (0 = none). */
  killHeal: number;
}

/** Cosmetic look: a 一二 / 布布 species plus a hat and an accessory. */
export type Species = 'yier' | 'bubu';

export type HatId =
  | 'none'
  | 'topHat'
  | 'partyHat'
  | 'strawHat'
  | 'mushroomCap'
  | 'bow'
  | 'bunnyEars'
  | 'catEars'
  | 'beanie'
  | 'gradCap'
  | 'cowboyHat'
  | 'flowerCrown';

export type AccessoryId =
  | 'none'
  | 'glasses'
  | 'sunglasses'
  | 'scarf'
  | 'flower'
  | 'headphones'
  | 'mask'
  | 'bowTie'
  | 'eyepatch'
  | 'bandaid'
  | 'monocle'
  | 'starHairpin'
  | 'wings';

export interface ArcherLook {
  species: Species;
  hat: HatId;
  accessory: AccessoryId;
}

export type BotMode = 'seek' | 'fight' | 'flee' | 'heal' | 'evade';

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
  /** Seconds of slow left (>0 = slowed). */
  slowTimer: number;
  /** Slow strength while slowTimer > 0, 0..1. */
  slowRatio: number;
  /** Current shield layers (each blocks one hit). */
  shield: number;
  /** Seconds accumulated toward the next shield layer. */
  shieldTimer: number;
  /** Cosmetic species + hat + accessory, rolled from the match seed. */
  look: ArcherLook;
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
  /** Explosion damage fraction (0 = none). */
  explosive: number;
  /** Split arrows spawned on the first hit (0 = none). */
  split: number;
  /** Slow applied on hit, 0..1 (0 = none). */
  slow: number;
  /** Lifesteal fraction for the owner (0 = none). */
  lifesteal: number;
  /** True for split offshoots (they never split again). */
  isSplit: boolean;
}

export interface Bean {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface HealOrb {
  id: number;
  x: number;
  y: number;
  amount: number;
}

export type Obstacle = Rect;

export type SimEvent =
  | { type: 'shot'; archerId: number; x: number; y: number; angle: number }
  | { type: 'hit'; archerId: number; by: number; damage: number; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'explode'; x: number; y: number; radius: number }
  | { type: 'shield'; archerId: number; x: number; y: number }
  | { type: 'shieldGain'; archerId: number; x: number; y: number }
  | { type: 'kill'; killerId: number; victimId: number; x: number; y: number }
  | { type: 'respawn'; archerId: number; x: number; y: number }
  | { type: 'levelUp'; archerId: number; level: number; x: number; y: number }
  | { type: 'upgradeChosen'; archerId: number; upgrade: UpgradeId }
  | { type: 'pickup'; archerId: number; value: number; x: number; y: number }
  | { type: 'heal'; archerId: number; amount: number; x: number; y: number }
  | { type: 'expGain'; archerId: number; amount: number; x: number; y: number }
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
  healOrbs: HealOrb[];
  obstacles: Obstacle[];
  /** Pending upgrade choices for the player; [0] is the active choice while status === 'choosing'. */
  upgradeQueue: UpgradeId[][];
  events: SimEvent[];
  beanTimer: number;
  healTimer: number;
  nextId: number;
}
