import type Phaser from 'phaser';
import { ARENA_H, ARENA_W, CHARGE_TIME, DASH_COOLDOWN } from '../../sim/config';
import { expToNext, getRank } from '../../sim/match';
import type { Archer, MatchState } from '../../sim/types';
import { UI } from '../palette';
import { blockStyleFor } from './blocks';
import { Button } from '../ui/Button';

// Poison (purple) / burn (orange) / stun (yellow) stack dots above the archer's HP bar.
const STATUS_COLORS = {
  poison: 0x9b59f2,
  burn: 0xff8c3c,
  stun: 0xffd23f,
} as const;

/** Draws a small pill of stack dots over an archer; returns the pill height (0 when none). */
export function drawStatusDots(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  archer: { poisonStacks: number; burnStacks: number; stunTimer: number },
): number {
  const rows: { color: number; count: number }[] = [];
  if (archer.poisonStacks > 0) rows.push({ color: STATUS_COLORS.poison, count: archer.poisonStacks });
  if (archer.burnStacks > 0) rows.push({ color: STATUS_COLORS.burn, count: archer.burnStacks });
  if (archer.stunTimer > 0) rows.push({ color: STATUS_COLORS.stun, count: 1 });
  if (rows.length === 0) return 0;

  const r = 3.2;
  const dot = r * 2;
  const step = dot + 2.5;
  const pillW = Math.max(...rows.map((row) => row.count)) * step + 6;
  const pillH = rows.length * (dot + 3) + 5;
  const pillY = y - pillH - 2;
  g.fillStyle(0x140e07, 0.55);
  g.fillRoundedRect(x - pillW / 2, pillY, pillW, pillH, pillH / 2);
  rows.forEach((row, i) => {
    const cy = pillY + 4 + i * (dot + 3) + r;
    const startX = x - pillW / 2 + 3 + r;
    for (let k = 0; k < row.count; k++) {
      g.fillStyle(row.color, 1);
      g.fillCircle(startX + k * step, cy, r);
    }
  });
  return pillH + 2;
}

const PILL_H = 84;
const PILL_Y = 12;
const PILL_R = 20;
const PILL_CENTER_Y = PILL_Y + PILL_H / 2;

// Minimap (top-left)
const MAP_X = 14;
const MAP_Y = 12;
const MAP_W = 200;
const MAP_H = 124;
const MAP_PAD = 10;
const MAP_S = (MAP_W - MAP_PAD * 2) / ARENA_W;

// Timer (right of the minimap)
const TIMER_X = 226;
const TIMER_W = 150;

// Level badge + exp bar (top-centre)
const LV_X = 552;
const LV_Y = 16;
const LV_W = 96;
const LV_H = 60;
const LV_CY = LV_Y + LV_H / 2;
const EXP_X = 658;
const EXP_Y = 30;
const EXP_W = 390;
const EXP_H = 32;

// Right cluster
const KILLS_X = 1060;
const KILLS_W = 170;
const RANK_X = 1242;
const RANK_W = 206;
const PAUSE_W = 124;
const PAUSE_H = 108;
const PAUSE_X = 1460;

// Right-side action buttons: white translucent attack (tap = quick shot, hold = charge) + dash
const ACTION_CX = 1512;
export const ATTACK_BTN_X = ACTION_CX;
export const ATTACK_BTN_Y = 784;
export const ATTACK_BTN_R = 76;
export const DASH_BTN_X = ACTION_CX;
export const DASH_BTN_Y = 632;
export const DASH_BTN_R = 52;

/** Top HUD after 弓箭手大作战: minimap + timer (left), LV badge + exp bar (centre), kills / rank / pause (right). */
export class Hud {
  readonly pauseButton: Button;
  /** Tiny "金手指" button under the pause button — opens the cheat upgrade picker. */
  readonly goldenButton: Button;
  private readonly scene: Phaser.Scene;
  private readonly gMap: Phaser.GameObjects.Graphics;
  private readonly gBar: Phaser.GameObjects.Graphics;
  private readonly lvText: Phaser.GameObjects.Text;
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly killsText: Phaser.GameObjects.Text;
  private readonly rankText: Phaser.GameObjects.Text;

  private lastLevel = '';
  private lastTime = '';
  private lastKills = '';
  private lastRank = '';
  private lastBarKey = '';
  private lastAttackSub = '';
  private lastDashSub = '';
  private readonly gActions: Phaser.GameObjects.Graphics;
  private readonly attackLabel: Phaser.GameObjects.Text;
  private readonly attackSub: Phaser.GameObjects.Text;
  private readonly dashLabel: Phaser.GameObjects.Text;
  private readonly dashSub: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, onPause: () => void) {
    this.scene = scene;
    const g = scene.add.graphics().setDepth(50);

    // Minimap panel + pills.
    this.pill(g, MAP_X, MAP_Y, MAP_W, MAP_H, 22);
    this.pill(g, TIMER_X, PILL_Y, TIMER_W, PILL_H);
    this.pill(g, KILLS_X, PILL_Y, KILLS_W, PILL_H);
    this.pill(g, RANK_X, PILL_Y, RANK_W, PILL_H);

    // LV badge (cyan, like the reference's LV chip).
    g.fillStyle(0x2fb7e8, 1);
    g.fillRoundedRect(LV_X, LV_Y, LV_W, LV_H, 14);
    g.fillStyle(0xffffff, 0.18);
    g.fillRoundedRect(LV_X + 5, LV_Y + 5, LV_W - 10, 12, 6);
    g.lineStyle(2.5, 0xffffff, 0.4);
    g.strokeRoundedRect(LV_X, LV_Y, LV_W, LV_H, 14);

    this.gMap = scene.add.graphics().setDepth(51);
    this.gBar = scene.add.graphics().setDepth(52);

    const textStyle = (fontSize: number, color: string) => ({
      fontFamily: UI.font,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
    });

    this.lvText = scene.add.text(LV_X + LV_W / 2, LV_CY, 'LV 1', textStyle(28, UI.text));
    this.lvText.setOrigin(0.5, 0.5).setDepth(53);

    this.timeText = scene.add.text(TIMER_X + TIMER_W / 2, PILL_CENTER_Y, '00:00', textStyle(40, UI.text));
    this.timeText.setOrigin(0.5, 0.5).setDepth(52);

    this.killsText = scene.add.text(KILLS_X + KILLS_W / 2, PILL_CENTER_Y, '击杀 0', textStyle(32, UI.text));
    this.killsText.setOrigin(0.5, 0.5).setDepth(52);

    this.rankText = scene.add.text(RANK_X + RANK_W / 2, PILL_CENTER_Y, '名次 1/8', textStyle(30, UI.text));
    this.rankText.setOrigin(0.5, 0.5).setDepth(52);

    this.pauseButton = new Button(scene, {
      x: PAUSE_X,
      y: PILL_Y,
      w: PAUSE_W,
      h: PAUSE_H,
      radius: PILL_R,
      variant: 'hud',
      depth: 52,
      render: (bg) => {
        bg.fillStyle(0xffffff, 0.95);
        bg.fillRoundedRect(PAUSE_W / 2 - 16, PAUSE_H / 2 - 18, 12, 36, 3);
        bg.fillRoundedRect(PAUSE_W / 2 + 4, PAUSE_H / 2 - 18, 12, 36, 3);
      },
      onClick: onPause,
    });

    const CHEAT_W = 124;
    const CHEAT_H = 44;
    this.goldenButton = new Button(scene, {
      x: PAUSE_X,
      y: PILL_Y + PAUSE_H + 10,
      w: CHEAT_W,
      h: CHEAT_H,
      radius: 14,
      variant: 'hud',
      depth: 52,
      lines: [{ text: '金手指', fontSize: 20, color: UI.textGold, bold: true }],
      onClick: () => {},
    });

    // White translucent circular action buttons: attack (tap / hold to charge) and dash.
    this.gActions = scene.add.graphics().setDepth(52);
    this.attackLabel = scene.add
      .text(ATTACK_BTN_X, ATTACK_BTN_Y - 8, '攻击', textStyle(34, UI.text))
      .setOrigin(0.5, 0.5)
      .setStroke(UI.textStroke, 6)
      .setDepth(53);
    this.attackSub = scene.add
      .text(ATTACK_BTN_X, ATTACK_BTN_Y + 28, '点按 / 蓄力', textStyle(17, UI.text))
      .setOrigin(0.5, 0.5)
      .setStroke(UI.textStroke, 4)
      .setDepth(53);
    this.dashLabel = scene.add
      .text(DASH_BTN_X, DASH_BTN_Y - 4, '冲刺', textStyle(26, UI.text))
      .setOrigin(0.5, 0.5)
      .setStroke(UI.textStroke, 6)
      .setDepth(53);
    this.dashSub = scene.add
      .text(DASH_BTN_X, DASH_BTN_Y + 22, '就绪', textStyle(15, UI.text))
      .setOrigin(0.5, 0.5)
      .setStroke(UI.textStroke, 4)
      .setDepth(53);
  }

  update(state: MatchState): void {
    const player = state.archers.find((a) => !a.isBot);
    if (!player) return;

    const lv = `LV ${player.level}`;
    if (lv !== this.lastLevel) {
      this.lastLevel = lv;
      this.lvText.setText(lv);
    }

    const elapsed = Math.max(0, state.time);
    const secs = Math.floor(elapsed);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    const tt = `${mm}:${ss}`;
    if (tt !== this.lastTime) {
      this.lastTime = tt;
      this.timeText.setText(tt);
      this.timeText.setColor(UI.text);
    }

    const kills = `击杀 ${player.kills}`;
    if (kills !== this.lastKills) {
      const hadKills = this.lastKills !== '';
      this.lastKills = kills;
      this.killsText.setText(kills);
      if (hadKills) {
        this.killsText.setScale(1.35);
        this.scene.tweens.add({ targets: this.killsText, scale: 1, duration: 240, ease: 'Quad.out' });
      }
    }

    this.drawActionButtons(player, state.time);

    const rank = `名次 ${getRank(state, player.id)}/${state.archers.length}`;
    if (rank !== this.lastRank) {
      this.lastRank = rank;
      this.rankText.setText(rank);
    }

    const need = expToNext(player.level);
    const barKey = `${Math.floor(player.exp)}|${need}`;
    if (barKey !== this.lastBarKey) {
      this.lastBarKey = barKey;
      const g = this.gBar;
      g.clear();
      g.fillStyle(UI.panel, 0.72);
      g.fillRoundedRect(EXP_X, EXP_Y, EXP_W, EXP_H, EXP_H / 2);
      g.lineStyle(2, UI.panelStroke, 0.22);
      g.strokeRoundedRect(EXP_X, EXP_Y, EXP_W, EXP_H, EXP_H / 2);
      const ratio = Math.max(0, Math.min(1, player.exp / need));
      if (ratio > 0) {
        g.fillStyle(UI.accent, 1);
        g.fillRoundedRect(EXP_X, EXP_Y, Math.max(EXP_H, EXP_W * ratio), EXP_H, EXP_H / 2);
      }
    }

    this.drawMinimap(state, player.id);
  }

  /** White translucent circular action buttons: attack (tap / charge ring) and dash (cooldown). */
  private drawActionButtons(player: Archer, time: number): void {
    const g = this.gActions;
    g.clear();

    // ---- Attack button: tap = quick shot, hold = charge; ring shows charge, cooldown dims it ----
    const ax = ATTACK_BTN_X;
    const ay = ATTACK_BTN_Y;
    const ar = ATTACK_BTN_R;
    const t = Math.min(1, player.chargeTime / CHARGE_TIME);
    const charging = player.charging;
    const full = charging && t >= 0.95;
    const cooling = player.chargeCooldown > 0.05;
    g.fillStyle(0xffffff, charging ? 0.24 : 0.15);
    g.fillCircle(ax, ay, ar);
    g.lineStyle(4, 0xffffff, 0.6);
    g.strokeCircle(ax, ay, ar);
    g.lineStyle(7, 0xffffff, 0.22);
    g.strokeCircle(ax, ay, ar - 11);
    if (charging && t > 0) {
      g.lineStyle(8, 0xffffff, full ? 1 : 0.9);
      g.beginPath();
      g.arc(ax, ay, ar - 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t, false);
      g.strokePath();
    }
    if (full) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 20);
      g.lineStyle(4, 0xffffff, 0.35 + 0.55 * pulse);
      g.strokeCircle(ax, ay, ar + 4 + pulse * 4);
    }
    const attackSub = charging
      ? full
        ? '松开发射'
        : `${Math.round(t * 100)}%`
      : cooling
        ? `${player.chargeCooldown.toFixed(1)}s`
        : '点按 / 蓄力';
    if (attackSub !== this.lastAttackSub) {
      this.lastAttackSub = attackSub;
      this.attackSub.setText(attackSub);
    }
    this.attackLabel.setAlpha(cooling && !charging ? 0.5 : 1);
    this.attackSub.setAlpha(cooling && !charging ? 0.6 : 1);

    // ---- Dash button ----
    const dx = DASH_BTN_X;
    const dy = DASH_BTN_Y;
    const dr = DASH_BTN_R;
    const dashCooling = player.dashCooldown > 0.05;
    g.fillStyle(0xffffff, 0.13);
    g.fillCircle(dx, dy, dr);
    g.lineStyle(4, 0xffffff, dashCooling ? 0.32 : 0.6);
    g.strokeCircle(dx, dy, dr);
    if (dashCooling) {
      const frac = Math.min(1, player.dashCooldown / DASH_COOLDOWN);
      g.lineStyle(6, 0xffffff, 0.7);
      g.beginPath();
      g.arc(dx, dy, dr - 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - frac), false);
      g.strokePath();
    }
    const dashSub = dashCooling ? `${player.dashCooldown.toFixed(1)}s` : '就绪';
    if (dashSub !== this.lastDashSub) {
      this.lastDashSub = dashSub;
      this.dashSub.setText(dashSub);
    }
    this.dashLabel.setAlpha(dashCooling ? 0.55 : 1);
  }

  private drawMinimap(state: MatchState, playerId: number): void {
    const g = this.gMap;
    g.clear();
    const ax = MAP_X + MAP_PAD;
    const ay = MAP_Y + (MAP_H - ARENA_H * MAP_S) / 2;

    // Arena floor.
    g.fillStyle(0xc2a06c, 0.9);
    g.fillRect(ax, ay, ARENA_W * MAP_S, ARENA_H * MAP_S);

    // Grass patches: translucent green blocks.
    for (const gp of state.grass) {
      g.fillStyle(0x3fa34d, 0.6);
      g.fillRoundedRect(ax + gp.x * MAP_S, ay + gp.y * MAP_S, gp.w * MAP_S, gp.h * MAP_S, 3);
    }

    // Blocks in their world colours.
    for (let i = 0; i < state.obstacles.length; i++) {
      const o = state.obstacles[i];
      g.fillStyle(blockStyleFor(i).top, 0.95);
      g.fillRect(ax + o.x * MAP_S, ay + o.y * MAP_S, o.w * MAP_S, o.h * MAP_S);
    }

    // Chests: gold squares.
    for (const c of state.chests) {
      g.fillStyle(0xffd23f, 1);
      g.fillRect(ax + c.x * MAP_S - 4, ay + c.y * MAP_S - 4, 8, 8);
      g.lineStyle(1.5, 0xffffff, 0.9);
      g.strokeRect(ax + c.x * MAP_S - 4, ay + c.y * MAP_S - 4, 8, 8);
    }

    // Heal orbs: small green dots.
    for (const h of state.healOrbs) {
      g.fillStyle(0x45d96a, 1);
      g.fillCircle(ax + h.x * MAP_S, ay + h.y * MAP_S, 3.4);
    }

    // Archers: bots red dots, you a bigger gold dot with white rim.
    for (const a of state.archers) {
      if (!a.alive || a.id === playerId) continue;
      g.fillStyle(0xe5383b, 1);
      g.fillCircle(ax + a.x * MAP_S, ay + a.y * MAP_S, 3.6);
    }
    // Bounty target: gold ring around its dot.
    if (state.bountyId !== null) {
      const b = state.archers.find((a) => a.id === state.bountyId);
      if (b && b.alive) {
        g.lineStyle(2.5, 0xffd23f, 1);
        g.strokeCircle(ax + b.x * MAP_S, ay + b.y * MAP_S, 9.5);
      }
    }
    const pl = state.archers.find((a) => a.id === playerId);
    if (pl && pl.alive) {
      const px = ax + pl.x * MAP_S;
      const py = ay + pl.y * MAP_S;
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(px, py, 5.6);
      g.fillStyle(0xffd23f, 1);
      g.fillCircle(px, py, 4.2);
    }
  }

  private pill(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number = PILL_R): void {
    g.fillStyle(UI.panel, UI.panelAlpha);
    g.fillRoundedRect(x, y, w, h, r);
    g.lineStyle(2, UI.panelStroke, UI.panelStrokeAlpha);
    g.strokeRoundedRect(x, y, w, h, r);
  }
}
