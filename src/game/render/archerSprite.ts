import type Phaser from 'phaser';
import { COLORS } from '../palette';

export interface ArcherSpriteOptions {
  /** Extra scale multiplier (1 = default size). */
  scale?: number;
  /** Draw the body in flat white (hit flash). */
  flash?: boolean;
  /** Bow pulled back by this many units (shoot recoil). */
  recoil?: number;
  /** Vertical bob offset in units (walk bob). */
  bob?: number;
  /** Bright white rim so the player's own archer pops out from bots and blocks. */
  outline?: boolean;
  primary?: number;
  dark?: number;
}

/** Visual radius multiplier over the 20-unit collision radius (close to the 弓箭手大作战 hero size). */
const VISUAL_SCALE = 1.3;

/**
 * Top-down hooded archer: shadow, pointed hood, coloured body, quiver on the
 * back, bow arc + string in front, and two eyes that show the facing direction.
 */
export function drawArcher(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  angle: number,
  isPlayer: boolean,
  opts: ArcherSpriteOptions = {},
): void {
  const s = (opts.scale ?? 1) * VISUAL_SCALE;
  const primary = opts.flash ? 0xffffff : (opts.primary ?? (isPlayer ? COLORS.player : COLORS.bot));
  const dark = opts.flash ? 0xffffff : (opts.dark ?? (isPlayer ? COLORS.playerDark : COLORS.botDark));
  const fx = Math.cos(angle);
  const fy = Math.sin(angle);
  const rx = -fy;
  const ry = fx;
  const by = y + (opts.bob ?? 0);

  // Ground shadow (not bobbed).
  g.fillStyle(0x2a1c0c, 0.28);
  g.fillEllipse(x, y + 10 * s, 50 * s, 28 * s);

  // Hood tip pointing behind the facing direction.
  g.fillStyle(dark, 1);
  g.fillTriangle(
    x - fx * 32 * s,
    by - fy * 32 * s,
    x - fx * 8 * s + rx * 11 * s,
    by - fy * 8 * s + ry * 11 * s,
    x - fx * 8 * s - rx * 11 * s,
    by - fy * 8 * s - ry * 11 * s,
  );

  // Body: dark rim + primary fill.
  g.fillStyle(dark, 1);
  g.fillCircle(x, by, 21 * s);
  g.fillStyle(primary, 1);
  g.fillCircle(x, by, 17.5 * s);

  // White outline marks the player's own archer.
  if (opts.outline && !opts.flash) {
    g.lineStyle(3.5 * s, 0xffffff, 0.95);
    g.strokeCircle(x, by, 21 * s);
  }

  // Quiver slung on the back.
  g.lineStyle(6 * s, COLORS.quiver, 1);
  g.lineBetween(
    x - fx * 4 * s - rx * 13 * s,
    by - fy * 4 * s - ry * 13 * s,
    x - fx * 18 * s - rx * 19 * s,
    by - fy * 18 * s - ry * 19 * s,
  );

  // Bow arc in front of the archer, pulled back by recoil.
  const pull = -(opts.recoil ?? 0);
  const bx = x + fx * (18 * s + pull);
  const bby = by + fy * (18 * s + pull);
  const bowR = 15 * s;
  const a0 = angle - 1.15;
  const a1 = angle + 1.15;
  g.lineStyle(4 * s, COLORS.bow, 1);
  g.beginPath();
  g.arc(bx, bby, bowR, a0, a1, false);
  g.strokePath();
  g.lineStyle(1.5 * s, COLORS.bowString, 0.9);
  g.lineBetween(
    bx + Math.cos(a0) * bowR,
    bby + Math.sin(a0) * bowR,
    bx + Math.cos(a1) * bowR,
    bby + Math.sin(a1) * bowR,
  );

  // Eyes: whites + pupils shifted slightly forward.
  const ex = x + fx * 10 * s;
  const ey = by + fy * 10 * s;
  g.fillStyle(0xffffff, 1);
  g.fillCircle(ex + rx * 6.5 * s, ey + ry * 6.5 * s, 4.2 * s);
  g.fillCircle(ex - rx * 6.5 * s, ey - ry * 6.5 * s, 4.2 * s);
  g.fillStyle(COLORS.eyePupil, 1);
  g.fillCircle(ex + fx * 1.6 * s + rx * 6.5 * s, ey + fy * 1.6 * s + ry * 6.5 * s, 2.1 * s);
  g.fillCircle(ex + fx * 1.6 * s - rx * 6.5 * s, ey + fy * 1.6 * s - ry * 6.5 * s, 2.1 * s);
}
