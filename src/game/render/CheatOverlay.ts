import type Phaser from 'phaser';
import type { UpgradeId } from '../../sim/types';
import { UI } from '../palette';
import { Button, type ButtonLine } from '../ui/Button';
import type { ButtonGroup, ButtonLayer } from '../ui/ButtonGroup';

export interface CheatHandlers {
  /** Grant an upgrade (or weapon) to the player, repeatable. */
  onGrant: (id: UpgradeId) => void;
  /** Refill the player's HP and close. */
  onHeal: () => void;
}

/** Golden-finger modal: a grid of one-tap upgrade cards + full-heal / close buttons. */
export class CheatOverlay {
  visible = false;

  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly layer: ButtonLayer;
  private buttons: Button[] = [];

  constructor(scene: Phaser.Scene, group: ButtonGroup) {
    this.backdrop = scene.add.graphics().setDepth(65).setVisible(false);
    this.backdrop.fillStyle(0x1a1206, 0.55);
    this.backdrop.fillRect(0, 0, 1600, 900);

    this.title = scene.add
      .text(800, 82, '金手指：点卡片立即生效（可重复点）', {
        fontFamily: UI.font,
        fontSize: '30px',
        fontStyle: 'bold',
        color: UI.textGold,
        stroke: UI.textStroke,
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(66)
      .setVisible(false);

    this.layer = group.addLayer([]);
  }

  show(build: () => Button[]): void {
    this.visible = true;
    this.backdrop.setVisible(true);
    this.title.setVisible(true);
    for (const b of this.buttons) b.destroy();
    this.buttons = build();
    this.layer.buttons = this.buttons;
    this.layer.setVisible(true);
  }

  hide(): void {
    this.visible = false;
    this.backdrop.setVisible(false);
    this.title.setVisible(false);
    this.layer.setVisible(false);
  }
}

/** Shared line builder for cheat cards. */
export function cheatLines(label: string, detail: string): ButtonLine[] {
  return [
    { text: label, fontSize: 24, color: UI.ink, bold: true },
    { text: detail, fontSize: 15, color: UI.inkDim },
  ];
}
