import { describe, expect, test } from 'vitest';
import { MATCH_DURATION } from '../src/sim/config';
import { chooseUpgrade, createMatch, getRanking, stepMatch } from '../src/sim/match';
import { ZERO } from './helpers';

describe('full match simulation', () => {
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    test(`a ${difficulty} match runs 3 minutes to completion`, () => {
      const state = createMatch({ seed: 7, difficulty });
      let steps = 0;
      while (state.status !== 'ended' && steps < 30000) {
        if (state.status === 'choosing') {
          chooseUpgrade(state, 0);
          continue;
        }
        stepMatch(state, ZERO);
        steps++;
      }

      expect(state.status).toBe('ended');
      expect(state.time).toBe(MATCH_DURATION);
      expect(steps).toBe(60 * MATCH_DURATION);
      expect(state.events.some((e) => e.type === 'matchEnded')).toBe(true);

      const ranking = getRanking(state);
      expect(ranking).toHaveLength(8);
      expect(ranking[0].kills).toBeGreaterThan(0);
      expect(ranking[0].level).toBeGreaterThan(1);
    });
  }
});
