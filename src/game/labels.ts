import type { Difficulty, WeaponId } from '../sim/types';

export const WEAPON_LABEL: Record<WeaponId, string> = {
  bow: '长弓',
  shotgun: '散弹',
  fireball: '火球',
  boomerang: '回旋镖',
  spike: '地刺',
  lightning: '雷电',
  frost: '冰霜法杖',
  laser: '激光',
  dart: '飞镖',
  javelin: '标枪',
  blowdart: '吹箭',
  missile: '导弹箭',
  electro: '电磁球',
  bomb: '炸弹',
};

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

/** Title colours on the white difficulty cards. */
export const DIFFICULTY_TEXT_COLOR: Record<Difficulty, string> = {
  easy: '#1f9e4a',
  normal: '#1489c9',
  hard: '#e0352f',
};

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'normal', 'hard'];
