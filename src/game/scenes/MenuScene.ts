import Phaser from 'phaser';
import { restoreMatch } from '../../sim/save';
import type { Difficulty } from '../../sim/types';
import { isMuted, toggleMuted, unlockAudio } from '../audio/sfx';
import {
  DIFFICULTY_COLOR,
  DIFFICULTY_DESC,
  DIFFICULTY_LABEL,
  DIFFICULTY_ORDER,
  DIFFICULTY_TEXT_COLOR,
  WEAPON_LABEL,
} from '../labels';
import { COLORS, UI } from '../palette';
import { CHARACTER_ORIGIN_Y, characterTextureKey, preloadCharacterSprites } from '../render/archerSprite';
import { BLOCK_STYLES, drawBlock } from '../render/blocks';
import { loadHighScores, loadSnapshot, clearSave } from '../storage';
import { Button, type ButtonLine } from '../ui/Button';
import { closeNamePopup, openNamePopup } from '../ui/nameInput';
import { requestLandscapeOrientation } from '../stageController';
import { ButtonGroup } from '../ui/ButtonGroup';

const CARD_W = 440;
const CARD_H = 300;
const CARD_GAP = 32;
const CARD_Y = 336;

// Animated cover layout.
const MASCOT_LEFT_X = 236;
const MASCOT_RIGHT_X = 1364;
const MASCOT_FEET_Y = 238;
const MASCOT_SCALE = 1.5;
const ARROW_DUR = 0.55; // seconds for an arrow to cross between the mascots
const HIT_TIME = 0.3; // seconds of the hit pop on the target mascot
const RECOIL_TIME = 0.18;
const SHOT_INTERVAL = 1.5;

interface Cloud {
  x: number;
  y: number;
  s: number;
  v: number;
}
interface Bean {
  x: number;
  y: number;
  p: number;
  v: number;
}
interface Sparkle {
  x: number;
  y: number;
  p: number;
  f: number;
  r: number;
}

/** Deterministic pseudo-random in [0, 1) for fixed decorative positions. */
function hashRand(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class MenuScene extends Phaser.Scene {
  private animT = 0;
  private bgAnim!: Phaser.GameObjects.Graphics;
  private fgAnim!: Phaser.GameObjects.Graphics;
  private mascotL!: Phaser.GameObjects.Image;
  private mascotR!: Phaser.GameObjects.Image;
  private titleText!: Phaser.GameObjects.Text;
  private arrowT = -1;
  private arrowFromLeft = true;
  private shotTimer = 0.7;
  private hitL = 0;
  private hitR = 0;
  private recoilL = 0;
  private recoilR = 0;
  private clouds: Cloud[] = [];
  private beans: Bean[] = [];
  private sparkles: Sparkle[] = [];

  constructor() {
    super('Menu');
  }

  preload(): void {
    preloadCharacterSprites(this);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f2d3a2');
    this.input.once('pointerdown', () => {
      unlockAudio();
      // First tap on the menu is a good moment to grab landscape fullscreen early.
      void requestLandscapeOrientation();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => closeNamePopup());

    // Reset animation state (the scene instance is reused on restart).
    this.animT = 0;
    this.arrowT = -1;
    this.arrowFromLeft = true;
    this.shotTimer = 0.7;
    this.hitL = 0;
    this.hitR = 0;
    this.recoilL = 0;
    this.recoilR = 0;
    this.clouds = [
      { x: 100, y: 78, s: 1.0, v: 22 },
      { x: 520, y: 48, s: 0.7, v: 14 },
      { x: 940, y: 90, s: 1.15, v: 18 },
      { x: 1300, y: 58, s: 0.85, v: 16 },
      { x: 740, y: 30, s: 0.6, v: 11 },
    ];
    this.beans = [
      { x: 232, y: 226, p: 0.1, v: 0.9 },
      { x: 96, y: 470, p: 0.5, v: 1.1 },
      { x: 62, y: 690, p: 0.8, v: 0.8 },
      { x: 1520, y: 420, p: 0.25, v: 1.0 },
      { x: 1548, y: 640, p: 0.65, v: 1.2 },
      { x: 1336, y: 210, p: 0.4, v: 0.9 },
      { x: 400, y: 780, p: 0.15, v: 0.85 },
      { x: 470, y: 860, p: 0.55, v: 1.05 },
      { x: 1150, y: 790, p: 0.3, v: 0.95 },
      { x: 1230, y: 860, p: 0.7, v: 0.8 },
    ];
    this.sparkles = [];
    for (let i = 0; i < 18; i++) {
      this.sparkles.push({
        x: 360 + hashRand(i) * 880,
        y: 44 + hashRand(i + 40) * 190,
        p: hashRand(i + 80) * Math.PI * 2,
        f: 2.2 + hashRand(i + 120) * 2.6,
        r: 2.2 + hashRand(i + 160) * 2.8,
      });
    }

    this.drawBackdrop();

    // Animated layers: bgAnim behind the mascots (rays, clouds, floating orbs),
    // fgAnim above them (arrows, hit bursts, crown, sparkles).
    this.bgAnim = this.add.graphics().setDepth(0.5);
    this.mascotL = this.add
      .image(MASCOT_LEFT_X, MASCOT_FEET_Y, characterTextureKey({ species: 'yier', variant: 1 }))
      .setOrigin(0.5, CHARACTER_ORIGIN_Y)
      .setScale(MASCOT_SCALE)
      .setDepth(1);
    this.mascotR = this.add
      .image(MASCOT_RIGHT_X, MASCOT_FEET_Y, characterTextureKey({ species: 'bubu', variant: 0 }))
      .setOrigin(0.5, CHARACTER_ORIGIN_Y)
      .setScale(MASCOT_SCALE)
      .setFlipX(true)
      .setDepth(1);
    this.fgAnim = this.add.graphics().setDepth(2);

    const title = this.add
      .text(800, 140, '一二布布大战', {
        fontFamily: UI.font,
        fontSize: '128px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    title.setStroke(UI.textStroke, 16);
    title.setShadow(0, 10, 'rgba(42,28,12,0.45)', 0, true, true);
    this.titleText = title;

    this.add
      .text(800, 262, '单机 · 8 人混战 · 无尽模式', {
        fontFamily: UI.font,
        fontSize: '34px',
        fontStyle: 'bold',
        color: UI.inkNote,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);

    const group = new ButtonGroup(this);
    const scores = loadHighScores();
    const saved = loadSnapshot();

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
        onClick: () => {
          clearSave(); // starting fresh abandons the previous save
          openNamePopup((playerName) => this.scene.start('Game', { difficulty, playerName }));
        },
      });
    });

    const buttons: Button[] = [...cards];

    // 继续游戏: shown when a valid save exists; resumes the stored match.
    if (saved) {
      const mins = Math.floor(saved.time / 60);
      const secs = String(Math.floor(saved.time) % 60).padStart(2, '0');
      const player = saved.archers.find((a) => !a.isBot);
      buttons.push(
        new Button(this, {
          x: 800 - 230,
          y: 762,
          w: 460,
          h: 96,
          radius: 20,
          variant: 'primary',
          depth: 10,
          lines: [
            { text: '继续游戏', fontSize: 34, color: UI.text, bold: true },
            {
              text: `${DIFFICULTY_LABEL[saved.difficulty]} · ${mins}:${secs} · Lv.${player?.level ?? 1} · 击杀 ${player?.kills ?? 0} · ${WEAPON_LABEL[player?.weapon ?? 'bow'] ?? '长弓'}`,
              fontSize: 20,
              color: UI.text,
            },
          ],
          onClick: () => this.scene.start('Game', { restoredState: restoreMatch(saved) }),
        }),
      );
    }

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
    buttons.push(soundButton);
    // Same layer so everything stays clickable.
    group.addLayer(buttons);

    const hintY = saved ? 656 : 710;
    this.add
      .text(800, hintY, '拖动左下角摇杆移动 · 自动瞄准并射击 · 拾取经验球升级与回血球回血', {
        fontFamily: UI.font,
        fontSize: '30px',
        fontStyle: 'bold',
        color: UI.inkNote,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    this.add
      .text(800, hintY + 44, '无尽模式 · 暂停菜单返回标题会自动存档，从「继续游戏」接着玩', {
        fontFamily: UI.font,
        fontSize: '24px',
        color: '#6f5b3d',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5);
  }

  /** Drives the animated cover: mascots bobbing / shooting each other, title float, drifting clouds. */
  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animT += dt;
    const t = this.animT;

    // Shot / arrow / hit timers: the two mascots trade arrows forever.
    this.shotTimer -= dt;
    if (this.shotTimer <= 0 && this.arrowT < 0) {
      this.arrowFromLeft = !this.arrowFromLeft;
      this.arrowT = 0;
      this.shotTimer = SHOT_INTERVAL;
      if (this.arrowFromLeft) this.recoilL = RECOIL_TIME;
      else this.recoilR = RECOIL_TIME;
    }
    if (this.arrowT >= 0) {
      this.arrowT += dt / ARROW_DUR;
      if (this.arrowT >= 1) {
        this.arrowT = -1;
        if (this.arrowFromLeft) this.hitR = HIT_TIME;
        else this.hitL = HIT_TIME;
      }
    }
    this.hitL = Math.max(0, this.hitL - dt);
    this.hitR = Math.max(0, this.hitR - dt);
    this.recoilL = Math.max(0, this.recoilL - dt);
    this.recoilR = Math.max(0, this.recoilR - dt);

    // Mascot poses: idle bob + squash & stretch, jump + wobble when hit, lean on recoil.
    const bobL = Math.sin(t * 3.2) * 7;
    const bobR = Math.sin(t * 3.2 + 1.9) * 7;
    const jumpL = this.hitL > 0 ? Math.sin(Math.PI * (1 - this.hitL / HIT_TIME)) * 28 : 0;
    const jumpR = this.hitR > 0 ? Math.sin(Math.PI * (1 - this.hitR / HIT_TIME)) * 28 : 0;
    const sqL = 1 + Math.sin(t * 3.2) * 0.035;
    const sqR = 1 + Math.sin(t * 3.2 + 1.9) * 0.035;
    this.mascotL.setPosition(MASCOT_LEFT_X, MASCOT_FEET_Y + bobL - jumpL);
    this.mascotR.setPosition(MASCOT_RIGHT_X, MASCOT_FEET_Y + bobR - jumpR);
    this.mascotL.setScale(MASCOT_SCALE * sqL, MASCOT_SCALE / sqL);
    this.mascotR.setScale(MASCOT_SCALE * sqR, MASCOT_SCALE / sqR);
    const wobL = this.hitL > 0 ? Math.sin((1 - this.hitL / HIT_TIME) * Math.PI * 4) * 0.09 : 0;
    const wobR = this.hitR > 0 ? Math.sin((1 - this.hitR / HIT_TIME) * Math.PI * 4) * 0.09 : 0;
    this.mascotL.setRotation(-0.14 * (this.recoilL / RECOIL_TIME) + wobL);
    this.mascotR.setRotation(0.14 * (this.recoilR / RECOIL_TIME) + wobR);

    // Title gentle float + breathe.
    this.titleText.setY(140 + Math.sin(t * 2.0) * 4);
    this.titleText.setScale(1 + Math.sin(t * 2.6) * 0.012);

    this.drawBackdropAnim(t);
    this.drawForegroundAnim(t);
  }

  /** Rays, clouds and floating exp beans behind the mascots. */
  private drawBackdropAnim(t: number): void {
    const g = this.bgAnim;
    g.clear();

    // Slowly rotating sun rays behind the title.
    const rot = t * 0.12;
    for (let k = 0; k < 18; k++) {
      const a = rot + (k * Math.PI * 2) / 18;
      const half = 0.075;
      g.fillStyle(0xfff3c4, k % 2 === 0 ? 0.1 : 0.05);
      g.fillTriangle(
        800,
        150,
        800 + Math.cos(a - half) * 780,
        150 + Math.sin(a - half) * 780,
        800 + Math.cos(a + half) * 780,
        150 + Math.sin(a + half) * 780,
      );
    }

    // Drifting clouds.
    for (const c of this.clouds) {
      const x = ((c.x + t * c.v) % 1900) - 150;
      g.fillStyle(0xffffff, 0.3);
      g.fillCircle(x, c.y, 34 * c.s);
      g.fillCircle(x - 42 * c.s, c.y + 9 * c.s, 24 * c.s);
      g.fillCircle(x + 44 * c.s, c.y + 10 * c.s, 26 * c.s);
      g.fillCircle(x + 14 * c.s, c.y - 15 * c.s, 22 * c.s);
    }

    // Floating exp beans (rise, twinkle, fade in/out).
    for (const b of this.beans) {
      const rise = (t * 16 * b.v + b.p * 90) % 90;
      const y = b.y - rise;
      const fade = Math.min(1, rise / 18) * Math.min(1, (90 - rise) / 18);
      const tw = fade * (0.7 + 0.3 * Math.sin(t * 5 * b.v + b.p * 12));
      g.fillStyle(COLORS.beanGlow, 0.22 * tw);
      g.fillCircle(b.x, y, 17);
      g.fillStyle(COLORS.beanCore, 0.95 * tw);
      g.fillCircle(b.x, y, 8);
      g.fillStyle(COLORS.beanHighlight, tw);
      g.fillCircle(b.x - 2.5, y - 2.5, 2.5);
    }

    // One pulsing heal orb near the left mascot.
    const hp = 0.5 + 0.5 * Math.sin(t * 3.4);
    g.fillStyle(COLORS.healGlow, 0.22 + 0.14 * hp);
    g.fillCircle(340, 300, 17 + 3 * hp);
    g.fillStyle(COLORS.healCore, 1);
    g.fillCircle(340, 300, 10);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(335, 298.4, 10, 3.2, 1.5);
    g.fillRoundedRect(338.4, 295, 3.2, 10, 1.5);
  }

  /** Arrows in flight, hit bursts, sparkles and the spinning crown above the mascots. */
  private drawForegroundAnim(t: number): void {
    const g = this.fgAnim;
    g.clear();

    // Twinkling 4-point sparkles around the title.
    for (const s of this.sparkles) {
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * s.f + s.p));
      const r = s.r * (0.6 + 0.4 * tw);
      g.fillStyle(0xfff8d0, tw);
      g.fillTriangle(s.x, s.y - r * 2.2, s.x - r * 0.55, s.y, s.x + r * 0.55, s.y);
      g.fillTriangle(s.x, s.y + r * 2.2, s.x - r * 0.55, s.y, s.x + r * 0.55, s.y);
      g.fillTriangle(s.x - r * 2.2, s.y, s.x, s.y - r * 0.55, s.x, s.y + r * 0.55);
      g.fillTriangle(s.x + r * 2.2, s.y, s.x, s.y - r * 0.55, s.x, s.y + r * 0.55);
    }

    // Swaying gold crown above the left mascot's head.
    const sway = Math.sin(t * 2.6) * 0.16;
    const cxc = MASCOT_LEFT_X;
    const cyc = 38;
    const cs = Math.cos(sway);
    const sn = Math.sin(sway);
    const crownPts = [
      [-30, 16],
      [-34, -14],
      [-16, 0],
      [0, -20],
      [16, 0],
      [34, -14],
      [30, 16],
    ].map(([px, py]) => new Phaser.Math.Vector2(cxc + px * cs - py * sn, cyc + px * sn + py * cs));
    g.fillStyle(0xffd23f, 1);
    g.fillPoints(crownPts, true);
    g.lineStyle(3, 0xb37c0c, 1);
    g.strokePoints(crownPts, true);
    // Red gem in the middle of the crown.
    g.fillStyle(0xe5383b, 1);
    g.fillCircle(cxc + 0 * cs - 6 * sn, cyc + 6 * cs, 4.5);

    // Arrow in flight (arcs between the two mascots, behind the title).
    if (this.arrowT >= 0) {
      const p = Math.min(1, this.arrowT);
      const x0 = this.arrowFromLeft ? MASCOT_LEFT_X + 70 : MASCOT_RIGHT_X - 58;
      const x1 = this.arrowFromLeft ? MASCOT_RIGHT_X - 58 : MASCOT_LEFT_X + 70;
      const px = (q: number): number => x0 + (x1 - x0) * q;
      // Low arc through the gap between the title and the subtitle, so the arrow stays visible.
      const py = (q: number): number => 184 + Math.sin(Math.PI * q) * 52;
      const x = px(p);
      const y = py(p);
      const q2 = Math.min(1, p + 0.02);
      let tx = px(q2) - x;
      let ty = py(q2) - y;
      if (Math.abs(tx) + Math.abs(ty) < 1e-4) {
        tx = x1 - x0;
        ty = 0;
      }
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const color = this.arrowFromLeft ? COLORS.arrowPlayer : COLORS.arrowBot;
      g.lineStyle(6, color, 0.3);
      g.lineBetween(x - tx * 52, y - ty * 52, x - tx * 14, y - ty * 14);
      g.lineStyle(6, color, 1);
      g.lineBetween(x - tx * 24, y - ty * 24, x + tx * 8, y + ty * 8);
      g.fillStyle(color, 1);
      g.fillTriangle(x + tx * 18, y + ty * 18, x - ty * 8 - tx * 2, y + tx * 8 - ty * 2, x + ty * 8 - tx * 2, y - tx * 8 - ty * 2);
    }

    // Hit bursts where the arrows land.
    this.drawBurst(g, MASCOT_LEFT_X, 120, this.hitL);
    this.drawBurst(g, MASCOT_RIGHT_X, 120, this.hitR);
  }

  private drawBurst(g: Phaser.GameObjects.Graphics, x: number, y: number, timer: number): void {
    if (timer <= 0) return;
    const p = 1 - timer / HIT_TIME;
    const alpha = 1 - p;
    g.lineStyle(5, 0xffe066, alpha);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + 0.35;
      const r0 = 26 + p * 30;
      const r1 = 44 + p * 44;
      g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    }
    g.fillStyle(0xffffff, alpha * 0.85);
    g.fillCircle(x, y, 14 + p * 10);
  }

  private drawBackdrop(): void {
    const g = this.add.graphics().setDepth(0);
    // Warm vertical gradient (peach sky → sand floor).
    const top = { r: 0xff, g: 0xe8, b: 0xc2 };
    const bot = { r: 0xcb, g: 0xa4, b: 0x70 };
    const bands = 18;
    const bandH = 900 / bands;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const r = Math.round(top.r + (bot.r - top.r) * k);
      const gg = Math.round(top.g + (bot.g - top.g) * k);
      const b = Math.round(top.b + (bot.b - top.b) * k);
      g.fillStyle((r << 16) | (gg << 8) | b, 1);
      g.fillRect(0, i * bandH, 1600, bandH + 1);
    }

    g.lineStyle(2, COLORS.groundGrid, 0.05);
    for (let x = 80; x < 1600; x += 80) g.lineBetween(x, 0, x, 900);
    for (let y = 80; y < 900; y += 80) g.lineBetween(0, y, 1600, y);

    g.lineStyle(14, COLORS.arenaBorder, 1);
    g.strokeRect(7, 7, 1586, 886);
    g.lineStyle(3, 0xffffff, 0.14);
    g.strokeRect(16, 16, 1568, 868);

    // Chunky decorative blocks around the edges.
    drawBlock(g, 30, 34, 108, 108, BLOCK_STYLES[0]); // cyan X
    drawBlock(g, 1462, 34, 104, 104, BLOCK_STYLES[2]); // pink slab
    drawBlock(g, 24, 420, 66, 150, BLOCK_STYLES[1]); // hedge
    drawBlock(g, 1512, 400, 66, 150, BLOCK_STYLES[1]);
    drawBlock(g, 44, 792, 240, 58, BLOCK_STYLES[1]); // hedge

    // Static ground shadows under the two mascots.
    g.fillStyle(0x2a1c0c, 0.22);
    g.fillEllipse(MASCOT_LEFT_X, MASCOT_FEET_Y + 2, 130, 24);
    g.fillEllipse(MASCOT_RIGHT_X, MASCOT_FEET_Y + 2, 130, 24);
  }
}
