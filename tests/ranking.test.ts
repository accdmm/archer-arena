import { describe, expect, test } from 'vitest';
import { getRank, getRanking, scoreOf } from '../src/sim/match';
import { makeTestArcher, soloState } from './helpers';

describe('ranking', () => {
  test('orders by kills first, then level, then id', () => {
    const state = soloState();
    state.archers = [
      makeTestArcher({ id: 0, kills: 0, level: 3 }),
      makeTestArcher({ id: 1, kills: 2, level: 1 }),
      makeTestArcher({ id: 2, kills: 2, level: 4 }),
      makeTestArcher({ id: 3, kills: 1, level: 5 }),
    ];
    expect(getRanking(state).map((a) => a.id)).toEqual([2, 1, 3, 0]);
  });

  test('getRank is 1-based', () => {
    const state = soloState();
    state.archers = [
      makeTestArcher({ id: 0, kills: 0, level: 1 }),
      makeTestArcher({ id: 1, kills: 2, level: 1 }),
    ];
    expect(getRank(state, 0)).toBe(2);
    expect(getRank(state, 1)).toBe(1);
  });

  test('score is kills * 100 + level * 10', () => {
    expect(scoreOf(makeTestArcher({ kills: 3, level: 4 }))).toBe(340);
  });
});
