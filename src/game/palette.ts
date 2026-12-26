/** World colours (0xRRGGBB) — warm tan floor + chunky colourful 3D-style blocks, after 弓箭手大作战. */
export const COLORS = {
  // Ground
  ground: 0xc2a06c,
  groundGrid: 0x000000,
  arenaBorder: 0x7d6341,

  // Exp beans (blue orbs)
  beanCore: 0x6fd0ff,
  beanGlow: 0x2f9bff,
  beanHighlight: 0xe8f8ff,

  // Heal orbs (green orbs with a white cross)
  healCore: 0x5fe08a,
  healGlow: 0x2fbf5f,
  healHighlight: 0xeafff0,

  // Shield / frost overlays
  shieldRing: 0x7fe9ff,
  frost: 0x9fe6ff,
  ringExplode: 0xffa53d,
  ringShield: 0x7fe9ff,

  // Player (gold) vs bots (red)
  player: 0xffd23f,
  playerDark: 0xb37c0c,
  bot: 0xe5383b,
  botDark: 0x8f2226,

  arrowPlayer: 0x1e78e8,
  arrowBot: 0xd32f2f,
  bow: 0x8a5a2b,
  bowString: 0xf2ead8,
  quiver: 0x6e4b2a,
  eyePupil: 0x2a2118,

  crown: 0xffd23f,
  protect: 0x7fe9ff,

  hpBack: 0x2a1f14,
  hpPlayer: 0x45d96a,
  hpBot: 0xe5383b,

  ringDeath: 0xff5252,
  ringLevelUp: 0x35c2f0,
  ringHit: 0xffffff,
  ringRespawn: 0x7fe9ff,

  white: 0xffffff,
  debrisDark: 0x2a1c0c,
} as const;

/** UI colours (panels, buttons, text). Text colours are CSS strings. */
export const UI = {
  panel: 0x1b2634,
  panelAlpha: 0.8,
  panelStroke: 0xffffff,
  panelStrokeAlpha: 0.14,

  accent: 0x35c2f0,
  accentLight: 0x7fe3ff,
  gold: 0xffd23f,

  // Text on dark / world
  text: '#ffffff',
  textDim: '#d5dee8',
  textFaint: '#9fb0c2',
  textGold: '#ffd23f',
  textAccent: '#8fe8ff',
  textDanger: '#ff6b6b',
  textPlayer: '#6cf58a',
  textHeal: '#7df59b',
  textExp: '#ffe27a',
  textOrb: '#a8ecff',
  textStroke: '#3a2a16',

  // Text on light (white cards / tan backgrounds)
  ink: '#1c2633',
  inkDim: '#5b6b7c',
  inkFaint: '#8b99a8',
  inkGold: '#c98a00',
  inkAccent: '#0b6f8c',
  inkDanger: '#d9382f',
  inkNote: '#4a3a24',

  silver: '#7f8ea0',
  bronze: '#b06a33',

  font: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif',
} as const;

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}
