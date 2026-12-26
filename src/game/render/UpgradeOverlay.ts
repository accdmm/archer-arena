import type Phaser from 'phaser';
import type { MatchState } from '../../sim/types';
import { UPGRADE_INFO } from '../../sim/upgrades';
import { COLORS, UI } from '../palette';
import { Button, type ButtonLine } from '../ui/Button';
import type { ButtonGroup, ButtonLayer } from '../ui/ButtonGroup';

const CARD_W = 380;
const CARD_H = 250;
const CARD_GAP = 28;
const CARD_Y = 462;

/** Modal upgrade picker: 3 cards at the bottom-centre while status === 'choosing'. */
export class UpgradeOverlay {
  visible = false;

  private readonly scene: Phaser.Scene;
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly layer: ButtonLayer;
  private readonly onPick: (index: number) => void;
  private cards: Button[] = [];

  constructor(scene: Phaser.Scene, group: ButtonGroup, onPick: (index: number) => void) {
    this.scene = scene;
    this.backdrop = scene.add.graphics().setDepth(60).setVisible(false);
    this.backdrop.fillStyle(0x05080d, 0.55);
    this.backdrop.fillRect(0, 0, 1600, 900);

    this.title = scene.add
      .text(800, 356, '升级！选择一项强化', {
        fontFamily: UI.font,
        fontSize: '54px',
        fontStyle: 'bold',
        color: UI.text,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(61)
      .setVisible(false);

    this.hint = scene.add
      .text(800, 416, '', {
        fontFamily: UI.font,
        fontSize: '28px',
        color: UI.textGold,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(61)
      .setVisible(false);

    this.layer = group.addLayer([]);
    this.onPick = onPick;
  }

  show(state: MatchState): void {
    const cards = state.upgradeQueue[0];
    if (!cards) return;
    this.visible = true;
    this.backdrop.setVisible(true);
    this.title.setVisible(true);
    this.hint.setVisible(true);
    const queued = state.upgradeQueue.length - 1;
    this.hint.setText(queued > 0 ? `还有 ${queued} 次强化待选择` : '');

    const player = state.archers.find((a) => !a.isBot);
    for (const c of this.cards) c.destroy();

    const totalW = cards.length * CARD_W + (cards.length - 1) * CARD_GAP;
    const startX = 800 - totalW / 2;
    this.cards = cards.map((id, i) => {
      const info = UPGRADE_INFO[id];
      const owned = player?.stacks[id] ?? 0;
      const lines: ButtonLine[] = [
        { text: info.name, fontSize: 44, color: UI.text, bold: true },
        { text: info.description, fontSize: 28, color: UI.textDim },
      ];
      if (owned > 0) lines.push({ text: `已拥有 ×${owned}`, fontSize: 24, color: UI.textGold });
      return new Button(this.scene, {
        x: startX + i * (CARD_W + CARD_GAP),
        y: CARD_Y,
        w: CARD_W,
        h: CARD_H,
        radius: 26,
        variant: 'card',
        depth: 62,
        accent: COLORS.player,
        lines,
        onClick: () => this.onPick(i),
      });
    });

    this.layer.buttons = this.cards;
    this.layer.setVisible(true);
  }

  hide(): void {
    this.visible = false;
    this.backdrop.setVisible(false);
    this.title.setVisible(false);
    this.hint.setVisible(false);
    this.layer.setVisible(false);
  }
}
