import type { Difficulty } from '../sim/types';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: '简单',
  normal: '普通',
  hard: '困难',
};

export const DIFFICULTY_DESC: Record<Difficulty, string> = {
  easy: 'AI 瞄准偏慢，很少闪避',
  normal: '标准对局，有来有回',
  hard: 'AI 精准瞄准，善于闪避',
};

export const DIFFICULTY_COLOR: Record<Difficulty, number> = {
  easy: 0x2eb85c,
  normal: 0x00b4d8,
  hard: 0xe5383b,
};

export const DIFFICULTY_TEXT_COLOR: Record<Difficulty, string> = {
  easy: '#5fe08c',
  normal: '#62dcf5',
  hard: '#ff8378',
};

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'normal', 'hard'];
