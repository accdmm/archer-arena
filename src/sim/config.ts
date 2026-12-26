import type { Difficulty, DifficultyParams } from './types';

// ---- Arena & match ---------------------------------------------------------
export const ARENA_W = 2400;
export const ARENA_H = 1350;
export const MATCH_DURATION = 180; // seconds
export const ARCHER_COUNT = 8; // 1 player + 7 bots
export const FIXED_DT = 1 / 60;

// ---- Archer ----------------------------------------------------------------
export const ARCHER_RADIUS = 20;
export const BASE_HP = 100;
export const BASE_SPEED = 210; // units / s

// ---- Archery ---------------------------------------------------------------
export const BASE_DAMAGE = 25;
export const BASE_FIRE_INTERVAL = 0.7; // seconds
export const MIN_FIRE_INTERVAL = 0.22; // seconds
export const ARROW_SPEED = 700; // units / s
export const ARROW_RANGE = 520; // units
export const ARROW_RADIUS = 7;
export const AIM_RANGE = 520; // units
export const MULTISHOT_SPREAD = (10 * Math.PI) / 180; // radians between adjacent arrows
export const MAX_ARROWS = 64;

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

// ---- Obstacles -------------------------------------------------------------
export const OBSTACLE_COUNT = 16;

// ---- Progression -----------------------------------------------------------
export const EXP_PER_LEVEL_FACTOR = 50; // exp needed for level L -> L+1 is 50 * L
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
export const SPLIT_RANGE = 260;
export const SLOW_PER_STACK = 0.3;
export const SLOW_MAX = 0.6;
export const SLOW_DURATION = 1.5; // seconds
export const LIFESTEAL_PER_STACK = 0.15;
export const SHIELD_RECHARGE = 10; // seconds per shield layer
export const KILL_HEAL_PER_STACK = 25;

// ---- AI --------------------------------------------------------------------
export const DIFFICULTY_PARAMS: Record<Difficulty, DifficultyParams> = {
  easy: { aimErrorRad: (15 * Math.PI) / 180, reaction: 0.5, dodgeChance: 0.3 },
  normal: { aimErrorRad: (8 * Math.PI) / 180, reaction: 0.3, dodgeChance: 0.6 },
  hard: { aimErrorRad: (3 * Math.PI) / 180, reaction: 0.15, dodgeChance: 0.9 },
};
