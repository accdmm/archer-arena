import type Phaser from 'phaser';
import { UI } from '../palette';
import { Button, type ButtonLine } from '../ui/Button';
import type { ButtonGroup, ButtonLayer } from '../ui/ButtonGroup';

export interface PauseHandlers {
  onResume: () => void;
  onRestart: () => void;
  /** Endless mode: finish this match now and show results. */
  onEnd: () => void;
  onTitle: () => void;
  onToggleSound: () => void;
}

const BTN_W = 480;
const BTN_H = 96;
const BTN_GAP = 18;
const BTN_X = 800 - BTN_W / 2;
const BTN_Y0 = 300;

/** Pause menu: 继续 / 重新开始 / 返回标题 / 音效开关. */
export class PauseOverlay {
  visible = false;

  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly summary: Phaser.GameObjects.Text;
  private readonly layer: ButtonLayer;
  private readonly soundButton: Button;

  constructor(scene: Phaser.Scene, group: ButtonGroup, handlers: PauseHandlers) {
    this.backdrop = scene.add.graphics().setDepth(70).setVisible(false);
    this.backdrop.fillStyle(0x140e07, 0.62);
    this.backdrop.fillRect(0, 0, 1600, 900);

    this.title = scene.add
      .text(800, 198, '已暂停', {
        fontFamily: UI.font,
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: UI.textStroke,
        strokeThickness: 12,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(71)
      .setVisible(false);

    this.summary = scene.add
      .text(800, 258, '', {
        fontFamily: UI.font,
        fontSize: '26px',
        fontStyle: 'bold',
        color: UI.textAccent,
        stroke: UI.textStroke,
        strokeThickness: 5,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(71)
      .setVisible(false);

    const make = (
      index: number,
      label: string,
      variant: 'primary' | 'light',
      color: string,
      onClick: () => void,
    ): Button =>
      new Button(scene, {
        x: BTN_X,
        y: BTN_Y0 + index * (BTN_H + BTN_GAP),
        w: BTN_W,
        h: BTN_H,
        radius: 24,
        variant,
        depth: 72,
        lines: [{ text: label, fontSize: 40, color, bold: true }],
        onClick,
      });

    const resume = make(0, '继续', 'primary', UI.text, handlers.onResume);
    const restart = make(1, '重新开始', 'light', UI.ink, handlers.onRestart);
    const end = make(2, '结束本局', 'light', UI.ink, handlers.onEnd);
    const title = make(3, '返回标题', 'light', UI.ink, handlers.onTitle);
    this.soundButton = make(4, '音效：开', 'light', UI.ink, handlers.onToggleSound);

    this.layer = group.addLayer([resume, restart, end, title, this.soundButton]);
    this.layer.setVisible(false);
  }

  setSoundLabel(muted: boolean): void {
    const lines: ButtonLine[] = [
      { text: muted ? '音效：关' : '音效：开', fontSize: 40, color: UI.ink, bold: true },
    ];
    this.soundButton.setLines(lines);
  }

  /** One-line run summary under the title (level, kills, elapsed time, weapon). */
  setSummary(text: string): void {
    this.summary.setText(text);
  }

  show(): void {
    this.visible = true;
    this.backdrop.setVisible(true);
    this.title.setVisible(true);
    this.summary.setVisible(true);
    this.layer.setVisible(true);
  }

  hide(): void {
    this.visible = false;
    this.backdrop.setVisible(false);
    this.title.setVisible(false);
    this.summary.setVisible(false);
    this.layer.setVisible(false);
  }
}
