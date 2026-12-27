import type Phaser from 'phaser';
import { UI } from '../palette';

export interface ButtonLine {
  text: string;
  fontSize: number;
  color: string;
  bold?: boolean;
}

export type ButtonVariant = 'primary' | 'light' | 'card' | 'hud';

interface ButtonStyle {
  fill: number;
  fillAlpha: number;
  fillHover: number;
  fillPressed: number;
  stroke: number;
  strokeAlpha: number;
  strokeHoverAlpha: number;
  strokeWidth: number;
}

const STYLES: Record<ButtonVariant, ButtonStyle> = {
  primary: {
    fill: 0x2fb7e8,
    fillAlpha: 0.96,
    fillHover: 0x4cc6f0,
    fillPressed: 0x1f92bd,
    stroke: 0xffffff,
    strokeAlpha: 0.7,
    strokeHoverAlpha: 1,
    strokeWidth: 3,
  },
  light: {
    fill: 0xf4f6f8,
    fillAlpha: 0.98,
    fillHover: 0xffffff,
    fillPressed: 0xe3e9ef,
    stroke: 0xb9c6d4,
    strokeAlpha: 1,
    strokeHoverAlpha: 1,
    strokeWidth: 3,
  },
  card: {
    fill: 0xf5f7fa,
    fillAlpha: 0.98,
    fillHover: 0xffffff,
    fillPressed: 0xe8edf2,
    stroke: 0xc4cfdb,
    strokeAlpha: 1,
    strokeHoverAlpha: 1,
    strokeWidth: 3,
  },
  hud: {
    fill: 0x1b2634,
    fillAlpha: 0.82,
    fillHover: 0x24344a,
    fillPressed: 0x131c27,
    stroke: 0xffffff,
    strokeAlpha: 0.14,
    strokeHoverAlpha: 0.32,
    strokeWidth: 2,
  },
};

export interface ButtonOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  lines?: ButtonLine[];
  variant?: ButtonVariant;
  radius?: number;
  depth?: number;
  /** Top padding reserved for custom content (icon badge); text lines centre in the remaining area. */
  contentTop?: number;
  /** Left/right padding reserved for custom content (icon badge); text centres in what remains. */
  contentLeft?: number;
  contentRight?: number;
  /** Border colour; defaults to the variant's stroke. */
  accent?: number;
  /** Draws custom content in local coordinates (0..w, 0..h) on top of the background. */
  render?: (g: Phaser.GameObjects.Graphics, w: number, h: number, hovered: boolean) => void;
  onClick: () => void;
}

/**
 * Rectangular tap target drawn with Graphics + centred Text lines.
 * Scenes route pointer events through ButtonGroup, which calls contains()/setHover()/setPressed().
 */
export class Button {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  private clickHandler: () => void;

  /** Click handler (rebindable via setOnClick). */
  get onClick(): () => void {
    return this.clickHandler;
  }

  visible = true;

  private readonly scene: Phaser.Scene;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly style: ButtonStyle;
  private readonly radius: number;
  private readonly depthValue: number;
  private readonly contentTop: number;
  private readonly contentLeft: number;
  private readonly contentRight: number;
  private readonly accent: number | undefined;
  private readonly renderContent: ButtonOptions['render'];
  private texts: Phaser.GameObjects.Text[] = [];
  private hovered = false;
  private pressed = false;

  constructor(scene: Phaser.Scene, opts: ButtonOptions) {
    this.scene = scene;
    this.x = opts.x;
    this.y = opts.y;
    this.w = opts.w;
    this.h = opts.h;
    this.clickHandler = opts.onClick;
    this.style = STYLES[opts.variant ?? 'light'];
    this.radius = opts.radius ?? 22;
    this.depthValue = opts.depth ?? 0;
    this.contentTop = opts.contentTop ?? 0;
    this.contentLeft = opts.contentLeft ?? 0;
    this.contentRight = opts.contentRight ?? 0;
    this.accent = opts.accent;
    this.renderContent = opts.render;
    this.bg = scene.add.graphics({ x: this.x, y: this.y });
    this.bg.setDepth(this.depthValue);
    this.setLines(opts.lines ?? []);
    this.draw();
  }

  setLines(lines: ButtonLine[]): void {
    for (const t of this.texts) t.destroy();
    this.texts = [];
    const gap = 8;
    const heights = lines.map(
      (l) => Math.round(l.fontSize * 1.3 * l.text.split('\n').length),
    );
    const total = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, lines.length - 1);
    const areaH = this.h - this.contentTop;
    let y = this.y + this.contentTop + (areaH - total) / 2;
    lines.forEach((line, i) => {
      const textX = this.x + this.contentLeft + (this.w - this.contentLeft - this.contentRight) / 2;
      const t = this.scene.add.text(textX, y + heights[i] / 2, line.text, {
        fontFamily: UI.font,
        fontSize: `${line.fontSize}px`,
        fontStyle: line.bold ? 'bold' : 'normal',
        color: line.color,
        align: 'center',
      });
      t.setOrigin(0.5, 0.5);
      t.setDepth(this.depthValue + 1);
      t.setVisible(this.visible);
      this.texts.push(t);
      y += heights[i] + gap;
    });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.bg.setVisible(v);
    for (const t of this.texts) t.setVisible(v);
    if (!v) {
      this.hovered = false;
      this.pressed = false;
    }
    this.draw();
  }

  /** Rebinds the click handler. */
  setOnClick(handler: () => void): void {
    this.clickHandler = handler;
  }

  contains(px: number, py: number): boolean {
    return (
      this.visible && px >= this.x && px <= this.x + this.w && py >= this.y && py <= this.y + this.h
    );
  }

  setHover(h: boolean): void {
    if (this.hovered === h) return;
    this.hovered = h;
    this.draw();
  }

  setPressed(p: boolean): void {
    if (this.pressed === p) return;
    this.pressed = p;
    this.draw();
  }

  destroy(): void {
    this.bg.destroy();
    for (const t of this.texts) t.destroy();
    this.texts = [];
  }

  private draw(): void {
    const g = this.bg;
    g.clear();
    if (!this.visible) return;
    const s = this.style;
    const fill = this.pressed ? s.fillPressed : this.hovered ? s.fillHover : s.fill;
    g.fillStyle(fill, s.fillAlpha);
    g.fillRoundedRect(0, 0, this.w, this.h, this.radius);
    if (this.accent !== undefined) {
      g.lineStyle(s.strokeWidth, this.accent, this.hovered ? 1 : 0.6);
    } else {
      g.lineStyle(s.strokeWidth, s.stroke, this.hovered ? s.strokeHoverAlpha : s.strokeAlpha);
    }
    g.strokeRoundedRect(0, 0, this.w, this.h, this.radius);
    if (this.renderContent) this.renderContent(g, this.w, this.h, this.hovered);
  }
}
