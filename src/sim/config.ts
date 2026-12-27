import type { Difficulty, DifficultyParams } from './types';

// ---- Arena & match ---------------------------------------------------------
export const ARENA_W = 2800;
export const ARENA_H = 1600;
export const ARCHER_COUNT = 8; // 1 player + 7 bots
/** Human-like bot nicknames (7 distinct ones are picked per match). */
export const BOT_NAMES: readonly string[] = [
  '欠你一次告别°',
  '对浪漫过敏゛',
  '雾起归时·',
  '风止意难平°',
  '雾散未归人·',
  '晚风捎信゛',
  '小柒要乖吖♡',
  '天真呆萌泪✿',
  '小染不哭ོ',
  '月落归舟☆',
  '山海未眠☽',
  '云深不知处·',
  '落日归山海゛',
  '晚风别回头°',
];
export const FIXED_DT = 1 / 60;

// ---- Archer ----------------------------------------------------------------
export const ARCHER_RADIUS = 20;
export const BASE_HP = 100;
export const BASE_SPEED = 210; // units / s

// ---- Archery ---------------------------------------------------------------
export const BASE_DAMAGE = 25;
export const BASE_FIRE_INTERVAL = 1.0; // seconds
export const MIN_FIRE_INTERVAL = 0.22; // seconds
export const ARROW_SPEED = 700; // units / s
/** Kept short so every target and arrow stays inside the phone's visible area (half-height ≈ 257 world units). */
export const ARROW_RANGE = 240; // units
export const ARROW_RADIUS = 7;
export const AIM_RANGE = 240; // units
export const MULTISHOT_SPREAD = (10 * Math.PI) / 180; // radians between adjacent arrows
export const MAX_ARROWS = 64;

// ---- Weapons ---------------------------------------------------------------
export const SHOTGUN_PELLETS_BONUS = 2; // pellets = arrowCount + 2
export const SHOTGUN_SPREAD = (40 * Math.PI) / 180; // total fan angle
export const SHOTGUN_DAMAGE_RATIO = 0.55;
export const SHOTGUN_RANGE_RATIO = 0.7;
export const FIREBALL_SPEED_RATIO = 0.62;
export const FIREBALL_RANGE_RATIO = 0.9;
export const FIREBALL_DAMAGE_RATIO = 1.5;
export const FIREBALL_EXPLOSIVE_BASE = 0.5; // fireballs always explode at 50% + explosive stacks
export const BOOMERANG_SPEED = 560;
export const BOOMERANG_RANGE_RATIO = 0.9;
export const BOOMERANG_DAMAGE_RATIO = 0.9;
export const BOOMERANG_RETURN_RANGE = 420; // max distance flown while returning
export const SPIKE_SPEED = 460;
export const SPIKE_RANGE_RATIO = 1.2;
export const SPIKE_DAMAGE_RATIO = 1.15;
export const SPIKE_HIT_RADIUS = 30;
export const MAX_SPIKES = 32;
export const LIGHTNING_SPEED_RATIO = 1.8; // bolts fly much faster than arrows
export const LIGHTNING_RANGE_RATIO = 1.0;
export const LIGHTNING_DAMAGE_RATIO = 1.1;
export const LIGHTNING_STUN = 0.25; // seconds of mini-stun on hit

// ---- Dash skill (player-only dodge/engage button) --------------------------
export const DASH_SPEED_MULT = 3.4; // dash burst speed relative to normal speed
export const DASH_DURATION = 0.16; // seconds of burst movement
export const DASH_INVULN = 0.22; // seconds during which incoming hits are dodged
export const DASH_COOLDOWN = 3.5; // seconds until the next dash

// ---- Charged arrow (hold-to-charge active skill) ---------------------------
export const CHARGE_TIME = 0.9; // seconds to reach full charge
export const CHARGE_MOVE_MULT = 0.8; // slower movement while charging
export const CHARGE_COOLDOWN = 1.2; // seconds after releasing a charged shot
export const CHARGE_TAP_THRESHOLD = 0.22; // releases below this raw charge count as a tap (quick shot)
export const CHARGE_TAP_T = 0.35; // charge ratio a tap shot fires at
export const CHARGED_MIN_DAMAGE_RATIO = 0.6;
export const CHARGED_MAX_DAMAGE_RATIO = 2.4;
export const CHARGED_MIN_SPEED_RATIO = 0.8;
export const CHARGED_MAX_SPEED_RATIO = 1.6;
export const CHARGED_MIN_CRIT = 0.1;
export const CHARGED_MAX_CRIT = 0.6;
export const CHARGED_FULL_PIERCE = 3; // pierce granted at full charge (>= 95%)
export const CHARGED_RANGE_RATIO = 1.15;
/** Seconds after the player respawns before the respawn bonus upgrade choice pops. */
export const RESPAWN_CHOICE_DELAY = 0.7;

// ---- Melee / parry swing (tap skill: arc hit + reflects enemy bullets) ------
export const MELEE_RANGE = 80;
export const MELEE_ARC_DEG = 150;
export const MELEE_DURATION = 0.35; // whole swing: windup -> active -> recovery
export const MELEE_ACTIVE_START = 0.08;
export const MELEE_ACTIVE_END = 0.18;
export const MELEE_COOLDOWN = 0.45;
export const MELEE_DAMAGE_RATIO = 1.5;
export const MELEE_REFLECT_SPEED_MULT = 1;
export const MELEE_REFLECT_DAMAGE_MULT = 1;

// ---- Boss waves (首领狂潮): a giant bot with a radial bullet ring every few seconds ----
export const BOSS_INTERVAL = 45; // seconds between boss waves
export const BOSS_BASE_HP = 500;
export const BOSS_HP_PER_WAVE = 300; // extra boss HP per wave
export const BOSS_RADIUS = 34;
export const BOSS_RING_COOLDOWN = 2.6;
export const BOSS_RING_COUNT = 10;
export const BOSS_RING_SPEED_RATIO = 0.72;
export const BOSS_RING_RANGE_RATIO = 1.05;
export const BOSS_RING_DAMAGE_RATIO = 0.5;
export const BOSS_KILL_EXP_BASE = 150;
export const BOSS_KILL_EXP_PER_WAVE = 60;
export const BOSS_DROP_CHESTS = 2;

// ---- Extra upgrade-choice sources (besides level-ups) ----------------------
export const TIMED_REWARD_INTERVAL = 45; // seconds; the player gets a bonus choice
export const STREAK_WINDOW = 5; // seconds between kills to keep the kill streak alive
export const STREAK_KILLS = 3; // kills within the window for a bonus choice
export const STREAK_COOLDOWN = 15; // seconds before the streak bonus can trigger again
export const BOUNTY_INTERVAL = 40; // seconds between bounty targets
export const CHEST_INTERVAL = 30; // seconds between golden chest spawns
export const CHEST_MAX = 2; // chests on the field at once
export const CHEST_RADIUS = 18;
export const CHEST_EXP = 30;
export const BOUNTY_EXP_MULT = 2; // kill exp multiplier when claiming the bounty

// ---- New mechanic upgrades: crit / magnet / armor / chain ------------------
export const CRIT_BASE_CHANCE = 0.15;
export const CRIT_PER_STACK = 0.1;
export const CRIT_MAX = 0.75;
export const CRIT_MULT = 2;
export const MAGNET_PER_STACK = 0.4;
export const MAGNET_PULL_RADIUS = 110; // world units of pull radius per magnet stack
export const MAGNET_PULL_SPEED = 320; // units/s orbs drift toward the magnet archer
export const ARMOR_PER_STACK = 0.15;
export const ARMOR_MAX = 0.6;
export const CHAIN_RANGE = 180;
export const CHAIN_DAMAGE_RATIO = 0.4;

// ---- New weapons: frost staff & laser --------------------------------------
export const FROST_SPEED_RATIO = 0.75;
export const FROST_DAMAGE_RATIO = 1.1;
export const FROST_SLOW = 0.4;
export const FROST_SLOW_DURATION = 2;
export const LASER_RANGE_RATIO = 1.2;
export const LASER_DAMAGE_RATIO = 0.9;
export const LASER_COOLDOWN = 1.6;
export const LASER_HALF_WIDTH = 10;

// ---- More weapons (referencing 弓箭手大作战): dart / javelin / blowdart / missile / electro / bomb ----
export const DART_SPEED_RATIO = 1.25;
export const DART_RANGE_RATIO = 1.3;
export const DART_DAMAGE_RATIO = 0.9;
export const DART_BASE_PIERCE = 1;
export const JAVELIN_SPEED_RATIO = 0.95;
export const JAVELIN_RANGE_RATIO = 1.1;
export const JAVELIN_DAMAGE_RATIO = 1.4;
export const JAVELIN_BASE_PIERCE = 2;
export const BLOWDART_SPEED_RATIO = 1.35;
export const BLOWDART_RANGE_RATIO = 0.85;
export const BLOWDART_DAMAGE_RATIO = 0.6;
export const BLOWDART_INTERVAL_RATIO = 0.45; // fires much faster than the base interval
export const MISSILE_SPEED_RATIO = 0.8;
export const MISSILE_RANGE_RATIO = 1.2;
export const MISSILE_DAMAGE_RATIO = 1.0;
export const MISSILE_HOMING = 2.2; // rad/s base steering toward the nearest enemy
export const ELECTRO_SPEED_RATIO = 0.45;
export const ELECTRO_RANGE_RATIO = 0.85;
export const ELECTRO_DAMAGE_RATIO = 1.8;
export const ELECTRO_EXPLOSIVE_BASE = 0.6;
export const BOMB_SPEED_RATIO = 0.7;
export const BOMB_RANGE_RATIO = 1.0;
export const BOMB_DAMAGE_RATIO = 1.2;
export const BOMB_EXPLOSIVE_BASE = 0.8;
export const HOMING_PER_STACK = 1.6; // rad/s steering per 追踪箭 stack

// ---- Status effects --------------------------------------------------------
export const POISON_DURATION = 3; // seconds
export const POISON_DPS_PER_STACK = 4;
export const POISON_MAX_STACKS = 8;
export const BURN_DURATION = 2.5; // seconds
export const BURN_DPS_PER_STACK = 6;
export const BURN_MAX_STACKS = 8;
export const STUN_PER_STACK = 0.4; // seconds
export const STUN_MAX = 0.9; // seconds
export const KNOCKBACK_PER_STACK = 30; // units pushed per hit
export const KNOCKBACK_DURATION = 0.18; // seconds of the smooth ease-out slide

// ---- Exp beans -------------------------------------------------------------
export const BEAN_VALUE = 10;
export const BEAN_RADIUS = 9;
export const BEAN_MAX = 36;
export const BEAN_SPAWN_INTERVAL = 1.5; // seconds per bean while below cap

// ---- Heal orbs -------------------------------------------------------------
export const HEAL_VALUE = 30;
export const HEAL_RADIUS = 11;
export const HEAL_MAX = 3;
export const HEAL_SPAWN_INTERVAL = 6; // seconds per orb while below cap
export const HEAL_INITIAL = 2;

// ---- Grass bushes: standing inside hides an archer from auto-aim --------------
export const GRASS_PATCH_COUNT = 9;
export const GRASS_MIN_W = 170;
export const GRASS_W_RANGE = 100;
export const GRASS_MIN_H = 120;
export const GRASS_H_RANGE = 60;
/** Seconds an archer stays visible after firing or being hit (reveals them in grass). */
export const REVEAL_TIME = 1.2;

// ---- Obstacles -------------------------------------------------------------
export const OBSTACLE_COUNT = 18;
/** Minimum distance between obstacles (and from the arena border) so nobody gets wedged. */
export const OBSTACLE_GAP = 130;
export const OBSTACLE_EDGE_MARGIN = 110;

// ---- Progression -----------------------------------------------------------
export const EXP_PER_LEVEL_FACTOR = 50; // exp needed for level L -> L+1 is 50 * L
/** Max HP granted on every level-up: exactly one 20-HP HP-bar segment (so each level shows as +1格). */
export const HP_PER_LEVEL = 20;
export const KILL_BONUS_EXP = 30;
export const KILL_LEVEL_EXP = 15; // extra kill exp per victim level
export const KILL_EXP_STEAL = 1 / 3;

// ---- Death & respawn -------------------------------------------------------
export const RESPAWN_MIN_TIME = 2;
export const RESPAWN_MAX_TIME = 3;
export const INITIAL_SPAWN_PROTECTION = 2; // seconds of protection at match start
export const SPAWN_PROTECTION = 1.5; // seconds of protection after a respawn
export const INITIAL_SPAWN_MIN_DIST = 400; // desired spacing between spawns
export const RESPAWN_SAFE_DISTANCE = 350; // minimum distance to any living archer

// ---- Mechanic upgrades -----------------------------------------------------
export const EXPLOSIVE_RADIUS = 100;
export const EXPLOSIVE_RATIO_PER_STACK = 0.5;
export const SPLIT_ANGLE = (45 * Math.PI) / 180; // fan half-angle of split arrows
export const SPLIT_DAMAGE_RATIO = 0.5;
export const SPLIT_RANGE = 160;
export const SLOW_PER_STACK = 0.3;
export const SLOW_MAX = 0.6;
export const SLOW_DURATION = 1.5; // seconds
export const LIFESTEAL_PER_STACK = 0.15;
export const SHIELD_RECHARGE = 10; // seconds per shield layer
export const KILL_HEAL_PER_STACK = 25;

// ---- AI --------------------------------------------------------------------
export const DIFFICULTY_PARAMS: Record<Difficulty, DifficultyParams> = {
  easy: { aimErrorRad: (15 * Math.PI) / 180, reaction: 0.5, dodgeChance: 0.3, leadFactor: 0, dashChance: 0.1, dashCooldownScale: 3 },
  normal: { aimErrorRad: (8 * Math.PI) / 180, reaction: 0.3, dodgeChance: 0.6, leadFactor: 0.5, dashChance: 0.3, dashCooldownScale: 2 },
  hard: { aimErrorRad: (3 * Math.PI) / 180, reaction: 0.15, dodgeChance: 0.9, leadFactor: 0.85, dashChance: 0.6, dashCooldownScale: 1.5 },
};
