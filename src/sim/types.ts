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
  /** 0..1 share of the target's velocity the bot compensates with aim lead. */
  leadFactor: number;
  /** Chance to spend a dash when dodging an arrow / fleeing at low HP. */
  dashChance: number;
  /** Multiplier on the dash cooldown for bots of this difficulty (>1 = less frequent). */
  dashCooldownScale: number;
}

export type WeaponId = 'bow' | 'shotgun' | 'fireball' | 'boomerang' | 'spike' | 'lightning' | 'frost' | 'laser' | 'dart' | 'javelin' | 'blowdart' | 'missile' | 'electro' | 'bomb';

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
  | 'killHeal'
  | 'poison'
  | 'burn'
  | 'stun'
  | 'knockback'
  | 'wBow'
  | 'wShotgun'
  | 'wFireball'
  | 'wBoomerang'
  | 'wSpike'
  | 'wLightning'
  | 'crit'
  | 'magnet'
  | 'armor'
  | 'chain'
  | 'wFrost'
  | 'wLaser'
  | 'wDart'
  | 'wJavelin'
  | 'wBlowdart'
  | 'wMissile'
  | 'wElectro'
  | 'wBomb'
  | 'wallPierce'
  | 'backShot'
  | 'sideShot'
  | 'homing';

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
  /** Poison stacks added per hit (0 = none). */
  poison: number;
  /** Burn stacks added per hit (0 = none). */
  burn: number;
  /** Seconds of stun applied per hit (0 = none). */
  stun: number;
  /** Distance pushed back per hit (0 = none). */
  knockback: number;
  /** Critical-hit chance 0..1 (hits deal CRIT_MULTx damage). */
  crit: number;
  /** Pickup radius bonus fraction for exp beans / heal orbs (0 = none). */
  magnet: number;
  /** Damage reduction fraction 0..1 applied to direct hits. */
  armor: number;
  /** Number of nearby enemies a hit chains to (0 = none). */
  chain: number;
  /** 1 = projectiles fly through obstacles (穿墙箭). */
  throughWall: number;
  /** Extra arrows fired backwards per shot (后方箭). */
  backShot: number;
  /** Extra arrows fired to both sides per shot (两侧箭). */
  sideShot: number;
  /** Homing steering rate in rad/s (追踪箭; 0 = none). */
  homing: number;
}

/** Cosmetic look: a 一二 / 布布 sticker variant (pure appearance, no stats). */
export type Species = 'yier' | 'bubu';

export interface ArcherLook {
  species: Species;
  /** Index into that species' sticker set (0 .. VARIANT_COUNTS[species] - 1). */
  variant: number;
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
  /** Seconds the bot has been pushing against something without moving (anti-stuck). */
  stuckTimer: number;
  /** Seconds left of a forced sidestep to escape an obstacle corner. */
  unstickTimer: number;
  unstickX: number;
  unstickY: number;
  /** Bot position at the previous tick (for stuck detection). */
  lastX: number;
  lastY: number;
  /** Set by the AI when it wants to dash this tick; consumed by the match step. */
  wantDash: boolean;
  /** Anchor position for the net-progress check (anti-stuck). */
  anchorX: number;
  anchorY: number;
  anchorTimer: number;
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
  /** Currently equipped weapon (swapped by weapon upgrade cards). */
  weapon: WeaponId;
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
  /** Poison stacks on this archer (0 = not poisoned). */
  poisonStacks: number;
  /** Seconds of poison left (>0 = taking poison damage). */
  poisonTimer: number;
  /** Archer id credited with the latest poison stack. */
  poisonBy: number;
  /** Burn stacks on this archer (0 = not burning). */
  burnStacks: number;
  /** Seconds of burn left (>0 = taking burn damage). */
  burnTimer: number;
  /** Archer id credited with the latest burn stack. */
  burnBy: number;
  /** Seconds of stun left (>0 = cannot move or shoot). */
  stunTimer: number;
  /** Cosmetic species + sticker variant, rolled from the match seed. */
  look: ArcherLook;
  /** Extra max HP accumulated from level-ups. */
  levelHpBonus: number;
  /** Seconds until the dash skill is ready again (0 = ready). */
  dashCooldown: number;
  /** Seconds of dash movement left (>0 = dashing). */
  dashTimer: number;
  /** Seconds of dash invulnerability left (>0 = hits are dodged). */
  dashInvuln: number;
  /** Dash direction (unit vector), captured when the dash starts. */
  dashX: number;
  dashY: number;
  /** Kills counted toward the current kill-streak bonus (within STREAK_WINDOW). */
  killStreak: number;
  /** Match time of the last kill (for the streak window). */
  lastKillTime: number;
  /** Seconds until the kill-streak bonus choice can trigger again. */
  streakCooldown: number;
  /** Remaining knockback displacement (slides out smoothly over KNOCKBACK_DURATION). */
  knockVx: number;
  knockVy: number;
  /** True while holding the charged-arrow button. */
  charging: boolean;
  /** Seconds charged so far (0..CHARGE_TIME). */
  chargeTime: number;
  /** Seconds until the next charged shot is allowed (0 = ready). */
  chargeCooldown: number;
  /** Remaining seconds of the current melee swing (0 = idle). */
  meleeTimer: number;
  /** Seconds until the next melee swing is allowed (0 = ready). */
  meleeCooldown: number;
  /** Aim direction locked in when the swing started. */
  meleeAngle: number;
  /** Enemies already hit by the current swing. */
  meleeHitIds: number[];
  /** Seconds until the respawn bonus upgrade choice pops (0 = none pending). */
  respawnChoiceTimer: number;
  /** True while this archer is the current boss (首领). */
  boss: boolean;
  /** Extra max HP granted by being the boss (0 = normal archer). */
  bossBonusHp: number;
  /** Seconds until the boss fires its next radial ring. */
  bossRingTimer: number;
  /** Rotates the ring pattern a bit on every volley. */
  bossRingPhase: number;
  /** True while standing in grass and not revealed. */
  hidden: boolean;
  /** Seconds left of the "revealed" state after firing / being hit (0 = not revealed). */
  revealTimer: number;
}

/** How a projectile is simulated and drawn. */
export type ArrowLook = 'arrow' | 'pellet' | 'fireball' | 'boom' | 'bolt' | 'frost' | 'dart' | 'javelin' | 'blowdart' | 'missile' | 'electro' | 'bomb' | 'charged';

/** Per-hit payload copied from the owner's stats when a projectile is fired. */
export interface HitPayload {
  explosive: number;
  slow: number;
  lifesteal: number;
  poison: number;
  burn: number;
  stun: number;
  knockback: number;
  /** Critical-hit chance of this projectile (0..1). */
  crit: number;
  /** Chain-lightning links this projectile carries (0 = none). */
  chain: number;
  /** 1 = this projectile flies through obstacles. */
  throughWall: number;
  /** Homing steering rate in rad/s (0 = straight flight). */
  homing: number;
  /** Projectile look (set on arrows; lets the renderer pick weapon-specific hit effects). */
  look?: ArrowLook;
  /** Overrides the slow duration when set (frost staff). */
  slowTime?: number;
}

export interface Arrow extends HitPayload {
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
  /** Split arrows spawned on the first hit (0 = none). */
  split: number;
  /** True for split offshoots (they never split again). */
  isSplit: boolean;
  look: ArrowLook;
  /** Boomerang phase: 'out' until the range is spent, then 'back' homing to the owner. */
  boomPhase: 'out' | 'back';
  /** Targets already hit while the boomerang is returning. */
  hitIdsBack: number[];
}

/** A row of ground spikes travelling straight ahead, ignoring obstacles. */
export interface SpikeWave extends HitPayload {
  id: number;
  ownerId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rangeLeft: number;
  damage: number;
  radius: number;
  hitIds: number[];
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

/** A golden chest: first archer to touch it gains exp and a bonus upgrade choice. */
export interface Chest {
  id: number;
  x: number;
  y: number;
}

export type BonusSource = 'streak' | 'bounty' | 'timed' | 'chest' | 'respawn' | 'boss';

export type Obstacle = Rect;

/** A grass patch: archers standing inside are hidden from auto-aim until they fire or are hit. */
export interface Grass extends Rect {
  id: number;
}

export type SimEvent =
  | { type: 'shot'; archerId: number; x: number; y: number; angle: number }
  | { type: 'chargedShot'; archerId: number; x: number; y: number; angle: number; charge: number }
  | { type: 'melee'; archerId: number; x: number; y: number; angle: number }
  | { type: 'parry'; x: number; y: number; reflected: boolean }
  | { type: 'bossSpawn'; archerId: number; wave: number; x: number; y: number }
  | { type: 'bossRing'; archerId: number; x: number; y: number }
  | { type: 'bossKilled'; archerId: number; wave: number; x: number; y: number }
  | { type: 'dash'; archerId: number; x: number; y: number; angle: number }
  | { type: 'hit'; archerId: number; by: number; damage: number; x: number; y: number; crit?: boolean; look?: ArrowLook }
  | { type: 'chain'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'laser'; archerId: number; x1: number; y1: number; x2: number; y2: number }
  | { type: 'chestPickup'; archerId: number; x: number; y: number }
  | { type: 'bounty'; archerId: number }
  | { type: 'bountyClaimed'; archerId: number; x: number; y: number }
  | { type: 'bonusChoice'; archerId: number; source: BonusSource; x: number; y: number }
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
  /** Elapsed match seconds (endless mode: keeps counting up). */
  time: number;
  status: 'playing' | 'choosing' | 'ended';
  archers: Archer[];
  arrows: Arrow[];
  spikes: SpikeWave[];
  beans: Bean[];
  healOrbs: HealOrb[];
  chests: Chest[];
  grass: Grass[];
  obstacles: Obstacle[];
  /** Pending upgrade choices for the player; [0] is the active choice while status === 'choosing'. */
  upgradeQueue: UpgradeId[][];
  events: SimEvent[];
  beanTimer: number;
  healTimer: number;
  chestTimer: number;
  /** Seconds until the next timed bonus choice (player only). */
  timedRewardTimer: number;
  /** Archer id currently marked as the bounty target (null = none). */
  bountyId: number | null;
  /** Seconds until the next bounty target is picked. */
  bountyTimer: number;
  /** Seconds until the next boss wave spawns (pauses while a boss is alive). */
  bossTimer: number;
  /** Number of boss waves spawned so far. */
  bossWave: number;
  nextId: number;
}
