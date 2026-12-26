/** Colours shared by all scenes. Numbers are 0xRRGGBB for Phaser Graphics. */
export const COLORS = {
  bg: 0x0d1117,
  floor: 0x11161f,
  grid: 0x1b2533,
  arenaBorder: 0x2b3a50,
  obstacleFill: 0x313d51,
  obstacleStroke: 0x4f6180,
  bean: 0xffd166,
  beanHighlight: 0xfff1c9,
  player: 0x00b4d8,
  playerDark: 0x08718c,
  bot: 0xe5383b,
  botDark: 0x8f2226,
  arrowPlayer: 0x8fe8ff,
  arrowBot: 0xff8f7c,
  bow: 0xb07a45,
  bowString: 0xe8e2d0,
  quiver: 0x6e4b2a,
  eyePupil: 0x1a1f29,
  crown: 0xffd166,
  protect: 0xffd166,
  hpBack: 0x0a0e14,
  hpPlayer: 0x00b4d8,
  hpBot: 0xe5383b,
  ringDeath: 0xff595e,
  ringLevelUp: 0x3a86ff,
  ringHit: 0xffffff,
  ringRespawn: 0xffd166,
  white: 0xffffff,
} as const;

/** UI colours (panels, buttons, text). Text colours are CSS strings. */
export const UI = {
  panel: 0x0d1117,
  panelAlpha: 0.66,
  panelStroke: 0xffffff,
  panelStrokeAlpha: 0.08,
  accent: 0x00b4d8,
  accentLight: 0x53d8f2,
  gold: 0xffd166,
  goldLight: 0x9be8ff,
  silver: '#c3ccd8',
  bronze: '#cd8a52',
  text: '#e6edf3',
  textDim: '#8b98a9',
  textFaint: '#5f6f82',
  textGold: '#ffd166',
  textAccent: '#8fe8ff',
  textDanger: '#ff7b72',
  font: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif',
} as const;

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
