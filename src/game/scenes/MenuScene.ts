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
import { CHARACTER_ORIGIN_Y, characterTextureKey, preloadCharacterSprites } from '../render/archerSprite';
import { BLOCK_STYLES, drawBlock } from '../render/blocks';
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

  preload(): void {
    preloadCharacterSprites(this);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#c2a06c');
    this.input.once('pointerdown', unlockAudio);

    this.drawBackdrop();

    const title = this.add
      .text(800, 140, '弓箭手竞技场', {
        fontFamily: UI.font,
        fontSize: '128px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    title.setStroke(UI.textStroke, 16);
    title.setShadow(0, 10, 'rgba(42,28,12,0.45)', 0, true, true);

    this.add
      .text(800, 262, '单机 · 8 人混战 · 3 分钟一局', {
        fontFamily: UI.font,
        fontSize: '34px',
        fontStyle: 'bold',
        color: UI.inkNote,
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
        { text: DIFFICULTY_DESC[difficulty], fontSize: 26, color: UI.inkDim },
        { text: `最高分 ${scores[difficulty]}`, fontSize: 30, color: UI.inkGold, bold: true },
      ];
      return new Button(this, {
        x: startX + i * (CARD_W + CARD_GAP),
        y: CARD_Y,
        w: CARD_W,
        h: CARD_H,
        radius: 26,
        variant: 'card',
        depth: 5,
        accent: DIFFICULTY_COLOR[difficulty],
        lines,
        onClick: () => this.scene.start('Game', { difficulty }),
      });
    });

    const soundLines = (muted: boolean): ButtonLine[] => [
      { text: muted ? '音效：关' : '音效：开', fontSize: 32, color: UI.ink, bold: true },
    ];
    const soundButton = new Button(this, {
      x: 1600 - 16 - 240,
      y: 900 - 16 - 96,
      w: 240,
      h: 96,
      radius: 20,
      variant: 'light',
      depth: 10,
      lines: soundLines(isMuted()),
      onClick: () => soundButton.setLines(soundLines(toggleMuted())),
    });
    // Same layer as the difficulty cards so both stay clickable.
    group.addLayer([...cards, soundButton]);

    this.add
      .text(800, 710, '拖动左下角摇杆移动 · 自动瞄准并射击 · 拾取经验球升级与回血球回血', {
        fontFamily: UI.font,
        fontSize: '30px',
        fontStyle: 'bold',
        color: UI.inkNote,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    this.add
      .text(800, 758, '电脑端：WASD / 方向键移动 · ESC 暂停 · 1-3 选择强化', {
        fontFamily: UI.font,
        fontSize: '24px',
        color: '#6f5b3d',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
  }

  private drawBackdrop(): void {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(0, 0, 1600, 900);

    g.lineStyle(2, COLORS.groundGrid, 0.06);
    for (let x = 80; x < 1600; x += 80) g.lineBetween(x, 0, x, 900);
    for (let y = 80; y < 900; y += 80) g.lineBetween(0, y, 1600, y);

    g.lineStyle(14, COLORS.arenaBorder, 1);
    g.strokeRect(7, 7, 1586, 886);
    g.lineStyle(3, 0xffffff, 0.12);
    g.strokeRect(16, 16, 1568, 868);

    // Chunky decorative blocks around the edges.
    drawBlock(g, 30, 34, 108, 108, BLOCK_STYLES[0]); // cyan X
    drawBlock(g, 1462, 34, 104, 104, BLOCK_STYLES[2]); // pink slab
    drawBlock(g, 24, 420, 66, 150, BLOCK_STYLES[1]); // hedge
    drawBlock(g, 1512, 400, 66, 150, BLOCK_STYLES[1]);
    drawBlock(g, 44, 792, 240, 58, BLOCK_STYLES[1]); // hedge

    // Exp orbs + a heal orb.
    const orbs: [number, number][] = [
      [300, 300],
      [1290, 300],
      [150, 676],
      [1470, 680],
    ];
    for (const [bx, by] of orbs) {
      g.fillStyle(COLORS.beanGlow, 0.25);
      g.fillCircle(bx, by, 16);
      g.fillStyle(COLORS.beanCore, 1);
      g.fillCircle(bx, by, 8);
      g.fillStyle(COLORS.beanHighlight, 1);
      g.fillCircle(bx - 2.6, by - 2.6, 2.6);
    }
    const hx = 1300;
    const hy = 372;
    g.fillStyle(COLORS.healGlow, 0.3);
    g.fillCircle(hx, hy, 20);
    g.fillStyle(COLORS.healCore, 1);
    g.fillCircle(hx, hy, 10.5);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(hx - 5.2, hy - 1.8, 10.4, 3.6, 1.6);
    g.fillRoundedRect(hx - 1.8, hy - 5.2, 3.6, 10.4, 1.6);

    // Mascots: one 一二 on the left, one 布布 on the right, as real sticker sprites.
    const mascotScale = 1.5;
    const mascotFeetY = 238;
    const shadow = (x: number, w: number): void => {
      g.fillStyle(0x2a1c0c, 0.22);
      g.fillEllipse(x, mascotFeetY, w, 24);
    };
    shadow(236, 130);
    shadow(1364, 130);
    this.add
      .image(236, mascotFeetY, characterTextureKey({ species: 'yier', variant: 1 }))
      .setOrigin(0.5, CHARACTER_ORIGIN_Y)
      .setScale(mascotScale)
      .setDepth(1);
    this.add
      .image(1364, mascotFeetY, characterTextureKey({ species: 'bubu', variant: 0 }))
      .setOrigin(0.5, CHARACTER_ORIGIN_Y)
      .setScale(mascotScale)
      .setFlipX(true)
      .setDepth(1);
  }
}
