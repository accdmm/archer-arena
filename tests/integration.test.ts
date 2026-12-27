import { describe, expect, test } from 'vitest';
import { chooseUpgrade, createMatch, endMatch, getRanking, stepMatch } from '../src/sim/match';
import { ZERO } from './helpers';

describe('endless full match simulation', () => {
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    test(`a ${difficulty} match keeps running past 3 minutes and only ends via endMatch`, () => {
      const state = createMatch({ seed: 7, difficulty });
      let steps = 0;
      while (steps < 60 * 180) {
        if (state.status === 'choosing') {
          chooseUpgrade(state, 0);
          continue;
        }
        stepMatch(state, ZERO);
        steps++;
        if (state.status === 'ended') break;
      }

      // Endless mode: no time limit, the match is still live after 3 minutes.
      expect(state.status).not.toBe('ended');
      expect(steps).toBe(60 * 180);
      expect(state.time).toBeCloseTo(180, 5);
      expect(state.events.some((e) => e.type === 'matchEnded')).toBe(false);
      while (state.status === 'choosing') chooseUpgrade(state, 0);
      expect(state.status).toBe('playing');

      const ranking = getRanking(state);
      expect(ranking).toHaveLength(8);
      expect(ranking[0].kills).toBeGreaterThan(0);
      expect(ranking[0].level).toBeGreaterThan(1);

      endMatch(state);
      expect(state.status).toBe('ended');
      expect(state.events.some((e) => e.type === 'matchEnded')).toBe(true);
    }, 30000);
  }
});
