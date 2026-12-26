import type Phaser from 'phaser';
import type { MatchState, UpgradeId } from '../../sim/types';
import { UPGRADE_INFO, isRareUpgrade } from '../../sim/upgrades';
import { UI } from '../palette';
import { Button, type ButtonLine } from '../ui/Button';
import type { ButtonGroup, ButtonLayer } from '../ui/ButtonGroup';

const CARD_W = 380;
const CARD_H = 276;
const CARD_GAP = 28;
const CARD_Y = 462;
const CARD_CONTENT_TOP = 112;
const RARE_ACCENT = 0xf0b429;

const ICON_COLOR: Record<UpgradeId, number> = {
  damage: 0xff6b5e,
  fireRate: 0xf5a623,
  multishot: 0x3d9df6,
  pierce: 0x9b6bf2,
  ricochet: 0x1fc1d6,
  speed: 0x2eb85c,
  maxHp: 0xef4b6c,
  regen: 0x46c26b,
  explosive: 0xf2643c,
  split: 0x2f9fe8,
  slow: 0x53c7e8,
  lifesteal: 0xe0477a,
  shield: 0x5b8def,
  killHeal: 0x2fb673,
};

/** Coloured rounded-square badge + white vector glyph, in card-local coordinates. */
function drawUpgradeIcon(g: Phaser.GameObjects.Graphics, w: number, id: UpgradeId, rare: boolean): void {
  const cx = w / 2;
  const cy = 60;
  const size = 76;

  if (rare) {
    g.lineStyle(4, RARE_ACCENT, 1);
    g.strokeRoundedRect(cx - size / 2 - 4, 18, size + 8, size + 8, 23);
  }
  g.fillStyle(ICON_COLOR[id], 1);
  g.fillRoundedRect(cx - size / 2, 22, size, size, 20);
  g.fillStyle(0xffffff, 0.2);
  g.fillRoundedRect(cx - size / 2 + 6, 27, size - 12, 12, 6);

  g.fillStyle(0xffffff, 1);
  g.lineStyle(5, 0xffffff, 1);
  switch (id) {
    case 'damage':
      g.fillTriangle(cx, cy - 21, cx - 16, cy + 2, cx + 16, cy + 2);
      g.fillRect(cx - 6, cy + 2, 12, 17);
      break;
    case 'fireRate':
      g.fillTriangle(cx + 9, cy - 22, cx - 13, cy + 3, cx + 1, cy + 3);
      g.fillTriangle(cx - 9, cy + 22, cx + 13, cy - 3, cx - 1, cy - 3);
      break;
    case 'multishot': {
      const ox = cx;
      const oy = cy + 18;
      for (const a of [-0.45, 0, 0.45]) {
        const dx = Math.sin(a);
        const dy = -Math.cos(a);
        const px = -dy;
        const py = dx;
        const tipX = ox + dx * 40;
        const tipY = oy + dy * 40;
        const baseX = tipX - dx * 11;
        const baseY = tipY - dy * 11;
        g.lineBetween(ox, oy, baseX, baseY);
        g.fillTriangle(tipX, tipY, baseX + px * 6, baseY + py * 6, baseX - px * 6, baseY - py * 6);
      }
      break;
    }
    case 'pierce':
      g.lineStyle(4.5, 0xffffff, 1);
      g.strokeCircle(cx, cy, 13);
      g.lineStyle(5, 0xffffff, 1);
      g.lineBetween(cx - 24, cy, cx + 20, cy);
      g.fillTriangle(cx + 30, cy, cx + 19, cy - 6.5, cx + 19, cy + 6.5);
      break;
    case 'ricochet': {
      g.beginPath();
      g.moveTo(cx - 22, cy + 14);
      g.lineTo(cx - 4, cy - 13);
      g.lineTo(cx + 8, cy + 9);
      g.lineTo(cx + 22, cy - 13);
      g.strokePath();
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 26.8, cy - 19.4, cx + 25.6, cy - 7.8, cx + 16, cy - 15);
      break;
    }
    case 'speed':
      g.lineStyle(6, 0xffffff, 1);
      for (const dx of [-11, 5]) {
        g.beginPath();
        g.moveTo(cx + dx - 9, cy - 15);
        g.lineTo(cx + dx + 9, cy);
        g.lineTo(cx + dx - 9, cy + 15);
        g.strokePath();
      }
      break;
    case 'maxHp':
      g.fillCircle(cx - 9.5, cy - 6, 10);
      g.fillCircle(cx + 9.5, cy - 6, 10);
      g.fillTriangle(cx - 18.2, cy - 1, cx + 18.2, cy - 1, cx, cy + 20);
      break;
    case 'regen':
      g.fillRoundedRect(cx - 6.5, cy - 21, 13, 42, 3);
      g.fillRoundedRect(cx - 21, cy - 6.5, 42, 13, 3);
      break;
    case 'explosive': {
      g.fillCircle(cx, cy, 9);
      g.lineStyle(5, 0xffffff, 1);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + Math.PI / 8;
        g.lineBetween(
          cx + Math.cos(a) * 15,
          cy + Math.sin(a) * 15,
          cx + Math.cos(a) * 25,
          cy + Math.sin(a) * 25,
        );
      }
      break;
    }
    case 'split': {
      const ox = cx;
      const oy = cy + 22;
      for (const a of [-0.6, 0, 0.6]) {
        const dx = Math.sin(a);
        const dy = -Math.cos(a);
        const px = -dy;
        const py = dx;
        const tipX = ox + dx * 42;
        const tipY = oy + dy * 42;
        const baseX = tipX - dx * 11;
        const baseY = tipY - dy * 11;
        g.lineBetween(ox, oy, baseX, baseY);
        g.fillTriangle(tipX, tipY, baseX + px * 6, baseY + py * 6, baseX - px * 6, baseY - py * 6);
      }
      break;
    }
    case 'slow':
      g.lineStyle(5, 0xffffff, 1);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 2;
        g.lineBetween(cx - Math.cos(a) * 23, cy - Math.sin(a) * 23, cx + Math.cos(a) * 23, cy + Math.sin(a) * 23);
      }
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx, cy, 5);
      break;
    case 'lifesteal':
      g.fillCircle(cx, cy + 7, 11);
      g.fillTriangle(cx, cy - 23, cx - 11, cy + 3, cx + 11, cy + 3);
      break;
    case 'shield': {
      g.beginPath();
      g.moveTo(cx - 19, cy - 19);
      g.lineTo(cx + 19, cy - 19);
      g.lineTo(cx + 19, cy - 1);
      g.lineTo(cx, cy + 23);
      g.lineTo(cx - 19, cy - 1);
      g.closePath();
      g.fillPath();
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRoundedRect(cx - 2.2, cy - 12, 4.4, 18, 2);
      g.fillRoundedRect(cx - 9, cy - 5.2, 18, 4.4, 2);
      break;
    }
    case 'killHeal':
      g.fillCircle(cx - 8.5, cy - 4, 9.5);
      g.fillCircle(cx + 8.5, cy - 4, 9.5);
      g.fillTriangle(cx - 17.2, cy + 1, cx + 17.2, cy + 1, cx, cy + 21);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRoundedRect(cx - 2, cy - 9, 4, 14, 1.5);
      g.fillRoundedRect(cx - 7, cy - 4, 14, 4, 1.5);
      break;
  }
}

/** Modal upgrade picker: 3 white icon cards at the bottom-centre while status === 'choosing'. */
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
    this.backdrop.fillStyle(0x1a1206, 0.5);
    this.backdrop.fillRect(0, 0, 1600, 900);

    this.title = scene.add
      .text(800, 356, '升级！选择一项强化', {
        fontFamily: UI.font,
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: UI.textStroke,
        strokeThickness: 10,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(61)
      .setVisible(false);

    this.hint = scene.add
      .text(800, 418, '', {
        fontFamily: UI.font,
        fontSize: '28px',
        fontStyle: 'bold',
        color: UI.textGold,
        stroke: UI.textStroke,
        strokeThickness: 6,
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
      const rare = isRareUpgrade(id);
      const rarity = rare ? '稀有' : '普通';
      const status = owned > 0 ? `${rarity} · 已有 Lv.${owned} → Lv.${owned + 1}` : `${rarity} · 新增`;
      const lines: ButtonLine[] = [
        { text: info.name, fontSize: 38, color: UI.ink, bold: true },
        { text: info.description, fontSize: 22, color: UI.inkDim },
        { text: status, fontSize: 22, color: rare ? UI.inkGold : UI.inkAccent, bold: true },
      ];
      return new Button(this.scene, {
        x: startX + i * (CARD_W + CARD_GAP),
        y: CARD_Y,
        w: CARD_W,
        h: CARD_H,
        radius: 22,
        variant: 'card',
        depth: 62,
        contentTop: CARD_CONTENT_TOP,
        accent: rare ? RARE_ACCENT : undefined,
        lines,
        render: (g, w) => drawUpgradeIcon(g, w, id, rare),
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
