import type { Difficulty } from '../sim/types';
import type { MatchSnapshot } from '../sim/save';
import { isMatchSnapshot } from '../sim/save';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const SCORES_KEY = 'archer-arena.highscores.v1';
const MUTED_KEY = 'archer-arena.muted.v1';
const SAVE_KEY = 'archer-arena.save.v1';
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export type HighScores = Record<Difficulty, number>;

export function loadHighScores(storage: StorageLike | null = defaultStorage()): HighScores {
  const scores: HighScores = { easy: 0, normal: 0, hard: 0 };
  if (!storage) return scores;
  try {
    const raw = storage.getItem(SCORES_KEY);
    if (!raw) return scores;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return scores;
    const obj = parsed as Record<string, unknown>;
    for (const key of DIFFICULTIES) {
      const value = obj[key];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        scores[key] = Math.floor(value);
      }
    }
  } catch {
    // Corrupt or inaccessible storage: fall back to defaults.
  }
  return scores;
}

export function saveHighScore(
  difficulty: Difficulty,
  score: number,
  storage: StorageLike | null = defaultStorage(),
): { best: number; isNewRecord: boolean } {
  const scores = loadHighScores(storage);
  const prev = scores[difficulty];
  const floored = Math.max(0, Math.floor(score));
  if (floored > prev) {
    scores[difficulty] = floored;
    if (storage) {
      try {
        storage.setItem(SCORES_KEY, JSON.stringify(scores));
      } catch {
        // Storage full / blocked: the in-memory result is still returned.
      }
    }
    return { best: floored, isNewRecord: true };
  }
  return { best: prev, isNewRecord: false };
}

export function loadMuted(storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Ignore blocked storage.
  }
}

// ---- Continue save ---------------------------------------------------------

export function saveSnapshot(snapshot: MatchSnapshot, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage full / blocked: the in-memory game keeps working.
  }
}

export function loadSnapshot(storage: StorageLike | null = defaultStorage()): MatchSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isMatchSnapshot(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}
