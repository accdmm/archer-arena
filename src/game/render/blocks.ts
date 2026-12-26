import type Phaser from 'phaser';

export type BlockKind = 'x' | 'hedge' | 'slab';

export interface BlockStyle {
  kind: BlockKind;
  /** Top face colour. */
  top: number;
  /** Extruded front face colour. */
  side: number;
  /** Pattern colour (X mark / checker squares / inner panel). */
  pattern: number;
}

export const BLOCK_DEPTH = 14;

export const BLOCK_STYLES: readonly BlockStyle[] = [
  { kind: 'x', top: 0x4fd5e8, side: 0x1e94ab, pattern: 0xffffff },
  { kind: 'hedge', top: 0x79cc4e, side: 0x4a8f2e, pattern: 0x55a836 },
  { kind: 'slab', top: 0xf06a86, side: 0xb4405c, pattern: 0xffc9d5 },
];

export function blockStyleFor(index: number): BlockStyle {
  return BLOCK_STYLES[index % BLOCK_STYLES.length];
}

/**
 * Chunky extruded top-down block, after 弓箭手大作战: drop shadow, darker front
 * face, bright top with a per-style pattern (white X, green checker hedge, pink slab).
 */
export function drawBlock(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  style: BlockStyle,
): void {
  const d = BLOCK_DEPTH;

  // Drop shadow on the ground.
  g.fillStyle(0x2a1c0c, 0.22);
  g.fillRoundedRect(x + 5, y + d + 6, w, h, 8);

  // Front face (extrusion) — the visible strip is the bottom `d` pixels.
  g.fillStyle(style.side, 1);
  g.fillRoundedRect(x, y + d, w, h, 8);

  // Top face.
  g.fillStyle(style.top, 1);
  g.fillRoundedRect(x, y, w, h, 8);

  // Soft highlight near the top edge.
  g.fillStyle(0xffffff, 0.16);
  g.fillRoundedRect(x + 5, y + 5, w - 10, Math.min(12, Math.max(6, h * 0.16)), 5);

  if (style.kind === 'x') {
    const inset = Math.min(w, h) * 0.28;
    if (Math.min(w, h) >= 72) {
      g.lineStyle(11, style.pattern, 0.92);
      g.lineBetween(x + inset, y + inset, x + w - inset, y + h - inset);
      g.lineBetween(x + w - inset, y + inset, x + inset, y + h - inset);
    }
  } else if (style.kind === 'hedge') {
    const cell = 26;
    const cols = Math.floor((w - 14) / cell);
    const rows = Math.floor((h - 14) / cell);
    const offX = x + (w - cols * cell) / 2;
    const offY = y + (h - rows * cell) / 2;
    g.fillStyle(style.pattern, 0.6);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r + c) % 2 === 0) g.fillRect(offX + c * cell, offY + r * cell, cell, cell);
      }
    }
  } else {
    g.lineStyle(3, style.pattern, 0.4);
    g.strokeRoundedRect(x + 9, y + 9, w - 18, h - 18, 6);
  }
}
