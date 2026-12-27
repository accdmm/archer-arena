import { describe, expect, test } from 'vitest';
import {
  loadHighScores,
  loadMuted,
  saveHighScore,
  saveMuted,
  type StorageLike,
} from '../src/game/storage';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe('storage', () => {
  test('missing storage and corrupt data fall back to empty scores', () => {
    expect(loadHighScores(null)).toEqual({ easy: 0, normal: 0, hard: 0 });
    const s = memoryStorage();
    s.data.set('archer-arena.highscores.v1', '{not json');
    expect(loadHighScores(s)).toEqual({ easy: 0, normal: 0, hard: 0 });
    s.data.set('archer-arena.highscores.v1', JSON.stringify({ easy: 'x', normal: -5, hard: 120 }));
    expect(loadHighScores(s)).toEqual({ easy: 0, normal: 0, hard: 120 });
  });

  test('saving a higher score updates only that difficulty and flags a new record', () => {
    const s = memoryStorage();
    expect(saveHighScore('normal', 340, s)).toEqual({ best: 340, isNewRecord: true });
    expect(saveHighScore('normal', 200, s)).toEqual({ best: 340, isNewRecord: false });
    expect(saveHighScore('normal', 340, s)).toEqual({ best: 340, isNewRecord: false });
    expect(saveHighScore('hard', 150, s)).toEqual({ best: 150, isNewRecord: true });
    expect(loadHighScores(s)).toEqual({ easy: 0, normal: 340, hard: 150 });
  });

  test('a zero score is never stored as a record', () => {
    const s = memoryStorage();
    expect(saveHighScore('easy', 0, s)).toEqual({ best: 0, isNewRecord: false });
    expect(s.data.size).toBe(0);
  });

  test('muted flag round-trips and defaults to false', () => {
    const s = memoryStorage();
    expect(loadMuted(s)).toBe(false);
    saveMuted(true, s);
    expect(loadMuted(s)).toBe(true);
    saveMuted(false, s);
    expect(loadMuted(s)).toBe(false);
    expect(loadMuted(null)).toBe(false);
  });
});
