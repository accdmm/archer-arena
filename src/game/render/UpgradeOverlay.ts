import Phaser from 'phaser';
import type { MatchState, UpgradeId } from '../../sim/types';
import { UPGRADE_INFO, isRareUpgrade, isWeaponUpgrade, weaponOfUpgrade } from '../../sim/upgrades';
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
  poison: 0x9b59f2,
  burn: 0xff8c3c,
  stun: 0xffd23f,
  knockback: 0x8f9dff,
  wBow: 0xa8793c,
  wShotgun: 0xe07a2e,
  wFireball: 0xf25c3c,
  wBoomerang: 0x38b26c,
  wSpike: 0x6f7f8f,
  wLightning: 0xf5d312,
  crit: 0xff5a36,
  magnet: 0xd94f6a,
  armor: 0x64788f,
  chain: 0x5cc9ff,
  wFrost: 0x53b8e8,
  wLaser: 0xff4f8a,
  wDart: 0x2e8fb8,
  wJavelin: 0x9a7b4f,
  wBlowdart: 0x7fb84a,
  wMissile: 0xd65a3a,
  wElectro: 0x5a7df0,
  wBomb: 0x2c2f36,
  wallPierce: 0x8a6fd6,
  backShot: 0xe07a9a,
  sideShot: 0x39b5a5,
  homing: 0xff8a3c,
};

/** Coloured rounded-square badge + white vector glyph centred on (cx, cy); size 76 is the designed size. */
export function drawUpgradeBadge(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  size: number,
  id: UpgradeId,
  rare: boolean,
): void {
  if (rare) {
    g.lineStyle(4, RARE_ACCENT, 1);
    g.strokeRoundedRect(cx - size / 2 - 4, cy - size / 2 - 4, size + 8, size + 8, 23);
  }
  g.fillStyle(ICON_COLOR[id], 1);
  g.fillRoundedRect(cx - size / 2, cy - size / 2, size, size, 20);
  g.fillStyle(0xffffff, 0.2);
  g.fillRoundedRect(cx - size / 2 + 6, cy - size / 2 + 5, size - 12, 12, 6);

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
    case 'poison':
      g.fillCircle(cx - 3, cy - 8, 8);
      g.fillCircle(cx + 6, cy - 2, 7);
      g.fillCircle(cx - 1, cy + 8, 8);
      g.fillTriangle(cx + 10, cy - 18, cx + 20, cy - 6, cx + 2, cy - 4);
      break;
    case 'burn':
      g.fillCircle(cx, cy + 10, 12);
      g.fillTriangle(cx + 4, cy - 24, cx + 15, cy - 4, cx - 6, cy - 2);
      g.fillTriangle(cx - 9, cy - 16, cx - 16, cy + 2, cx + 1, cy - 1);
      break;
    case 'stun':
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        g.fillCircle(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 4);
      }
      g.fillCircle(cx, cy, 7);
      break;
    case 'knockback':
      g.lineStyle(6, 0xffffff, 1);
      g.lineBetween(cx - 22, cy, cx + 8, cy);
      g.fillTriangle(cx + 22, cy, cx + 8, cy - 9, cx + 8, cy + 9);
      g.fillCircle(cx - 24, cy - 14, 5);
      g.fillCircle(cx - 24, cy + 14, 5);
      break;
    case 'wBow':
      g.lineStyle(5, 0xffffff, 1);
      g.beginPath();
      g.arc(cx - 8, cy, 20, -Math.PI / 2.4, Math.PI / 2.4, false);
      g.strokePath();
      g.lineStyle(2, 0xffffff, 0.9);
      g.lineBetween(cx - 3, cy - 18, cx - 3, cy + 18);
      g.lineBetween(cx - 3, cy, cx + 24, cy);
      g.fillTriangle(cx + 28, cy, cx + 20, cy - 5, cx + 20, cy + 5);
      break;
    case 'wShotgun':
      g.lineStyle(0, 0, 0);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - 24, cy - 5, 34, 10, 4);
      g.fillRoundedRect(cx - 26, cy + 1, 20, 8, 3);
      for (const [ox, oy] of [[16, -12], [24, -6], [26, 6], [16, 12]] as const) {
        g.fillCircle(cx + ox, cy + oy, 4);
      }
      break;
    case 'wFireball':
      g.fillCircle(cx, cy, 15);
      g.fillTriangle(cx + 6, cy - 26, cx + 18, cy - 8, cx - 2, cy - 8);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillCircle(cx + 4, cy + 2, 7);
      break;
    case 'wBoomerang': {
      g.lineStyle(9, 0xffffff, 1);
      g.beginPath();
      g.arc(cx, cy, 16, Math.PI * 0.9, Math.PI * 1.9, false);
      g.strokePath();
      break;
    }
    case 'wSpike':
      for (const [ox, , h] of [[-18, 0, 1], [0, 0, 1.25], [18, 0, 1]] as const) {
        g.fillTriangle(
          cx + ox + 9,
          cy + 14,
          cx + ox - 9,
          cy + 14,
          cx + ox,
          cy + 14 - 26 * h,
        );
      }
      g.fillRect(cx - 24, cy + 14, 48, 5);
      break;
    case 'wLightning': {
      // Classic lightning bolt polygon.
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          [6, -26],
          [-15, 3],
          [-2, 3],
          [-9, 26],
          [16, -7],
          [3, -7],
        ].map(([ox, oy]) => new Phaser.Math.Vector2(cx + ox, cy + oy)),
        true,
      );
      break;
    }
    case 'crit': {
      // Explosive burst star with a bright core.
      g.fillStyle(0xffffff, 1);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const r = k % 2 === 0 ? 24 : 17;
        const a2 = a + Math.PI / 8;
        g.fillTriangle(
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r,
          cx + Math.cos(a2) * 9,
          cy + Math.sin(a2) * 9,
          cx + Math.cos(a - Math.PI / 8) * 9,
          cy + Math.sin(a - Math.PI / 8) * 9,
        );
      }
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillCircle(cx, cy, 6.5);
      break;
    }
    case 'magnet': {
      // Horseshoe magnet: thick arc with two pole tips.
      g.lineStyle(11, 0xffffff, 1);
      g.beginPath();
      g.arc(cx, cy - 2, 17, Math.PI, 0, true);
      g.strokePath();
      g.fillStyle(0xffffff, 1);
      g.fillRect(cx - 22.5, cy - 4, 11, 18);
      g.fillRect(cx + 11.5, cy - 4, 11, 18);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRect(cx - 22.5, cy + 6, 11, 8);
      g.fillRect(cx + 11.5, cy + 6, 11, 8);
      break;
    }
    case 'armor': {
      // Chest plate: torso with shoulders.
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - 15, cy - 18, 30, 38, 8);
      g.fillCircle(cx - 19, cy - 12, 8);
      g.fillCircle(cx + 19, cy - 12, 8);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRect(cx - 2.2, cy - 14, 4.4, 26);
      g.fillTriangle(cx - 15, cy - 2, cx + 15, cy - 2, cx, cy + 18);
      break;
    }
    case 'chain': {
      // Two zigzag arcs with a node between them.
      g.lineStyle(5, 0xffffff, 1);
      g.beginPath();
      g.moveTo(cx - 24, cy - 14);
      g.lineTo(cx - 10, cy - 4);
      g.lineTo(cx - 16, cy + 6);
      g.strokePath();
      g.beginPath();
      g.moveTo(cx + 24, cy + 14);
      g.lineTo(cx + 10, cy + 4);
      g.lineTo(cx + 16, cy - 6);
      g.strokePath();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx - 24, cy - 14, 5);
      g.fillCircle(cx, cy, 7);
      g.fillCircle(cx + 24, cy + 14, 5);
      break;
    }
    case 'wFrost': {
      // Snowflake: three crossing spokes with small branch ticks.
      g.lineStyle(5, 0xffffff, 1);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        g.lineBetween(cx - c * 23, cy - s * 23, cx + c * 23, cy + s * 23);
        for (const side of [-1, 1]) {
          const bx = cx + side * c * 15;
          const by = cy + side * s * 15;
          g.lineBetween(bx, by, bx + (c * 0.5 - s * 0.9) * side * 8, by + (s * 0.5 + c * 0.9) * side * 8);
          g.lineBetween(bx, by, bx + (c * 0.5 + s * 0.9) * side * 8, by + (s * 0.5 - c * 0.9) * side * 8);
        }
      }
      break;
    }
    case 'wLaser': {
      // Beam with a bright core and impact star.
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - 26, cy - 4, 44, 8, 4);
      g.fillTriangle(cx + 26, cy, cx + 16, cy - 8, cx + 16, cy + 8);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRoundedRect(cx - 24, cy - 1.6, 40, 3.2, 1.6);
      g.fillStyle(0xffffff, 1);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        g.lineStyle(3.5, 0xffffff, 1);
        g.lineBetween(cx + 18 + Math.cos(a) * 6, cy + Math.sin(a) * 6, cx + 18 + Math.cos(a) * 13, cy + Math.sin(a) * 13);
      }
      break;
    }
    case 'wDart': {
      // Small fast dart: diamond head + fletching.
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 26, cy, cx + 4, cy - 10, cx + 4, cy + 10);
      g.fillRect(cx - 20, cy - 2.5, 24, 5);
      g.fillTriangle(cx - 20, cy, cx - 26, cy - 9, cx - 12, cy - 2.5);
      g.fillTriangle(cx - 20, cy, cx - 26, cy + 9, cx - 12, cy + 2.5);
      break;
    }
    case 'wJavelin': {
      // Long spear with a broad leaf head.
      g.lineStyle(5, 0xffffff, 1);
      g.lineBetween(cx - 26, cy + 14, cx + 12, cy - 8);
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 24, cy - 15, cx + 4, cy - 14, cx + 12, cy + 1);
      g.fillRect(cx - 28, cy + 8, 8, 8);
      break;
    }
    case 'wBlowdart': {
      // Blowgun tube with a tiny dart.
      g.lineStyle(9, 0xffffff, 1);
      g.lineBetween(cx - 26, cy + 10, cx + 8, cy - 4);
      g.fillStyle(ICON_COLOR[id], 1);
      g.lineStyle(5, ICON_COLOR[id], 1);
      g.lineBetween(cx - 24, cy + 9, cx + 6, cy - 3);
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 28, cy - 12, cx + 10, cy - 6, cx + 14, cy + 4);
      break;
    }
    case 'wMissile': {
      // Rocket: nose cone, body, fins and flame.
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 26, cy, cx + 8, cy - 10, cx + 8, cy + 10);
      g.fillRoundedRect(cx - 14, cy - 8, 24, 16, 4);
      g.fillTriangle(cx - 10, cy - 8, cx - 20, cy - 18, cx - 4, cy - 8);
      g.fillTriangle(cx - 10, cy + 8, cx - 20, cy + 18, cx - 4, cy + 8);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillTriangle(cx - 14, cy, cx - 26, cy - 6, cx - 26, cy + 6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx + 4, cy, 3.6);
      break;
    }
    case 'wElectro': {
      // Crackling energy orb with a ring.
      g.lineStyle(4, 0xffffff, 1);
      g.strokeCircle(cx, cy, 18);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx, cy, 9);
      g.lineStyle(3.5, 0xffffff, 1);
      g.beginPath();
      g.moveTo(cx - 24, cy + 4);
      g.lineTo(cx - 12, cy - 6);
      g.lineTo(cx - 4, cy + 6);
      g.strokePath();
      g.beginPath();
      g.moveTo(cx + 24, cy - 4);
      g.lineTo(cx + 12, cy + 6);
      g.lineTo(cx + 4, cy - 6);
      g.strokePath();
      break;
    }
    case 'wBomb': {
      // Round bomb with a lit fuse.
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx - 2, cy + 4, 17);
      g.fillRoundedRect(cx - 7, cy - 17, 10, 8, 2);
      g.lineStyle(3.5, 0xffffff, 1);
      g.beginPath();
      g.moveTo(cx + 2, cy - 17);
      g.lineTo(cx + 10, cy - 22);
      g.lineTo(cx + 16, cy - 26);
      g.strokePath();
      g.fillStyle(0xffd23f, 1);
      g.fillCircle(cx + 19, cy - 27, 4);
      break;
    }
    case 'wallPierce': {
      // Brick wall with an arrow passing through it.
      g.fillStyle(0xffffff, 1);
      g.fillRect(cx - 6, cy - 22, 12, 10);
      g.fillRect(cx - 6, cy - 10, 12, 10);
      g.fillRect(cx - 6, cy + 2, 12, 10);
      g.fillRect(cx - 6, cy + 14, 12, 8);
      g.fillStyle(ICON_COLOR[id], 1);
      g.fillRect(cx - 1, cy - 22, 2, 44);
      g.fillStyle(0xffffff, 1);
      g.fillRect(cx - 28, cy - 2, 30, 4);
      g.fillTriangle(cx + 22, cy, cx + 10, cy - 8, cx + 10, cy + 8);
      break;
    }
    case 'backShot': {
      // Two arrows pointing opposite ways.
      g.fillStyle(0xffffff, 1);
      g.fillRect(cx - 20, cy - 2.5, 40, 5);
      g.fillTriangle(cx + 26, cy, cx + 14, cy - 9, cx + 14, cy + 9);
      g.fillTriangle(cx - 26, cy, cx - 14, cy - 9, cx - 14, cy + 9);
      break;
    }
    case 'sideShot': {
      // Three arrows fanning up / right / down.
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 26, cy, cx + 14, cy - 6, cx + 14, cy + 6);
      g.fillRect(cx - 24, cy - 2.5, 36, 5);
      g.fillTriangle(cx, cy - 26, cx - 7, cy - 13, cx + 7, cy - 13);
      g.fillRect(cx - 2.5, cy - 14, 5, 22);
      g.fillTriangle(cx, cy + 26, cx - 7, cy + 13, cx + 7, cy + 13);
      g.fillRect(cx - 2.5, cy - 8, 5, 22);
      break;
    }
    case 'homing': {
      // Curved chasing arrow toward a target dot.
      g.lineStyle(5, 0xffffff, 1);
      g.beginPath();
      g.moveTo(cx - 22, cy + 14);
      g.lineTo(cx - 10, cy - 6);
      g.lineTo(cx + 6, cy - 8);
      g.strokePath();
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 22, cy - 8, cx + 6, cy - 18, cx + 8, cy + 2);
      g.fillCircle(cx - 22, cy + 14, 4);
      break;
    }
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
    this.title.setText(`升级！LV.${player?.level ?? 1}，选择一项强化`);
    for (const c of this.cards) c.destroy();

    const totalW = cards.length * CARD_W + (cards.length - 1) * CARD_GAP;
    const startX = 800 - totalW / 2;
    this.cards = cards.map((id, i) => {
      const info = UPGRADE_INFO[id];
      const owned = player?.stacks[id] ?? 0;
      const rare = isRareUpgrade(id);
      const rarity = rare ? '稀有' : '普通';
      const equipped = isWeaponUpgrade(id) && player?.weapon === weaponOfUpgrade(id);
      const status = equipped
        ? `${rarity}，当前武器`
        : owned > 0
          ? `${rarity}，已有 Lv.${owned} → Lv.${owned + 1}`
          : `${rarity}，新增`;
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
        render: (g, w) => drawUpgradeBadge(g, w / 2, 60, 76, id, rare),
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
