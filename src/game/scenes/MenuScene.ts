import Phaser from 'phaser';
import type { Difficulty } from '../../sim/types';
import { isMuted, toggleMuted, unlockAudio } from '../audio/sfx';
import {
  DIFFICULTY_COLOR,
  DIFFICULTY_DESC,
  DIFFICULTY_LABEL,
  DIFFICULTY_ORDER,
  DIFFICULTY_TEXT_COLOR,
} from '../labels';
import { COLORS, UI } from '../palette';
import { drawArcher } from '../render/archerSprite';
import { loadHighScores } from '../storage';
import { Button, type ButtonLine } from '../ui/Button';
import { ButtonGroup } from '../ui/ButtonGroup';

const CARD_W = 440;
const CARD_H = 300;
const CARD_GAP = 32;
const CARD_Y = 336;

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.input.once('pointerdown', unlockAudio);

    this.drawBackdrop();

    const title = this.add
      .text(800, 140, '弓箭手竞技场', {
        fontFamily: UI.font,
        fontSize: '128px',
        fontStyle: 'bold',
        color: '#f4f9fd',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    title.setStroke('#0b4a5e', 12);
    title.setShadow(0, 10, '#03060a', 0, true, true);

    this.add
      .text(800, 262, '单机 · 8 人混战 · 3 分钟一局', {
        fontFamily: UI.font,
        fontSize: '34px',
        color: UI.textDim,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);

    const group = new ButtonGroup(this);
    const scores = loadHighScores();

    const totalW = DIFFICULTY_ORDER.length * CARD_W + (DIFFICULTY_ORDER.length - 1) * CARD_GAP;
    const startX = (1600 - totalW) / 2;
    const cards = DIFFICULTY_ORDER.map((difficulty: Difficulty, i: number) => {
      const lines: ButtonLine[] = [
        { text: DIFFICULTY_LABEL[difficulty], fontSize: 58, color: DIFFICULTY_TEXT_COLOR[difficulty], bold: true },
        { text: DIFFICULTY_DESC[difficulty], fontSize: 26, color: UI.textDim },
        { text: `最高分 ${scores[difficulty]}`, fontSize: 30, color: UI.textGold, bold: true },
      ];
      return new Button(this, {
        x: startX + i * (CARD_W + CARD_GAP),
        y: CARD_Y,
        w: CARD_W,
        h: CARD_H,
        radius: 28,
        variant: 'card',
        depth: 5,
        accent: DIFFICULTY_COLOR[difficulty],
        lines,
        onClick: () => this.scene.start('Game', { difficulty }),
      });
    });
    const soundLines = (muted: boolean): ButtonLine[] => [
      { text: muted ? '音效：关' : '音效：开', fontSize: 32, color: UI.text, bold: true },
    ];
    const soundButton = new Button(this, {
      x: 1600 - 16 - 240,
      y: 900 - 16 - 96,
      w: 240,
      h: 96,
      radius: 20,
      variant: 'normal',
      depth: 10,
      lines: soundLines(isMuted()),
      onClick: () => soundButton.setLines(soundLines(toggleMuted())),
    });
    // Same layer as the difficulty cards so both stay clickable.
    group.addLayer([...cards, soundButton]);

    this.add
      .text(800, 710, '拖动左下角摇杆移动 · 自动瞄准并射击 · 拾取经验豆升级', {
        fontFamily: UI.font,
        fontSize: '30px',
        color: UI.textDim,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    this.add
      .text(800, 758, '电脑端：WASD / 方向键移动 · ESC 暂停 · 1-3 选择强化', {
        fontFamily: UI.font,
        fontSize: '24px',
        color: UI.textFaint,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
  }

  private drawBackdrop(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(COLORS.bg, 1);
    g.fillRect(0, 0, 1600, 900);

    g.fillStyle(COLORS.player, 0.05);
    g.fillCircle(240, 140, 300);
    g.fillStyle(COLORS.player, 0.04);
    g.fillCircle(240, 140, 190);
    g.fillStyle(COLORS.bot, 0.05);
    g.fillCircle(1360, 760, 300);
    g.fillStyle(COLORS.bot, 0.04);
    g.fillCircle(1360, 760, 190);

    g.lineStyle(1, COLORS.grid, 0.7);
    for (let x = 80; x < 1600; x += 80) g.lineBetween(x, 0, x, 900);
    for (let y = 80; y < 900; y += 80) g.lineBetween(0, y, 1600, y);

    g.lineStyle(4, COLORS.arenaBorder, 1);
    g.strokeRect(2, 2, 1596, 896);

    // A few decorative beans.
    const beans: [number, number][] = [
      [470, 294],
      [1130, 294],
      [330, 684],
      [1290, 294],
    ];
    for (const [bx, by] of beans) {
      g.fillStyle(COLORS.bean, 0.16);
      g.fillCircle(bx, by, 15);
      g.fillStyle(COLORS.bean, 0.9);
      g.fillCircle(bx, by, 6.5);
    }

    drawArcher(g, 236, 136, 0.12, true, { scale: 2.6 });
    drawArcher(g, 1364, 136, Math.PI - 0.12, false, { scale: 2.6 });
  }
}
