import type Phaser from 'phaser';
import { ARENA_H, ARENA_W } from '../../sim/config';
import { expToNext, getRank } from '../../sim/match';
import type { MatchState } from '../../sim/types';
import { UI } from '../palette';
import { blockStyleFor } from './blocks';
import { Button } from '../ui/Button';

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

/** Top HUD after 弓箭手大作战: minimap + timer (left), LV badge + exp bar (centre), kills / rank / pause (right). */
export class Hud {
  readonly pauseButton: Button;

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

  constructor(scene: Phaser.Scene, onPause: () => void) {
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

    this.timeText = scene.add.text(TIMER_X + TIMER_W / 2, PILL_CENTER_Y, '03:00', textStyle(40, UI.text));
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
  }

  update(state: MatchState): void {
    const player = state.archers.find((a) => !a.isBot);
    if (!player) return;

    const lv = `LV ${player.level}`;
    if (lv !== this.lastLevel) {
      this.lastLevel = lv;
      this.lvText.setText(lv);
    }

    const remaining = Math.max(0, state.duration - state.time);
    const secs = Math.ceil(remaining);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    const tt = `${mm}:${ss}`;
    if (tt !== this.lastTime) {
      this.lastTime = tt;
      this.timeText.setText(tt);
      this.timeText.setColor(remaining <= 10 ? UI.textDanger : UI.text);
    }

    const kills = `击杀 ${player.kills}`;
    if (kills !== this.lastKills) {
      this.lastKills = kills;
      this.killsText.setText(kills);
    }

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

  private drawMinimap(state: MatchState, playerId: number): void {
    const g = this.gMap;
    g.clear();
    const ax = MAP_X + MAP_PAD;
    const ay = MAP_Y + (MAP_H - ARENA_H * MAP_S) / 2;

    // Arena floor.
    g.fillStyle(0xc2a06c, 0.9);
    g.fillRect(ax, ay, ARENA_W * MAP_S, ARENA_H * MAP_S);

    // Blocks in their world colours.
    for (let i = 0; i < state.obstacles.length; i++) {
      const o = state.obstacles[i];
      g.fillStyle(blockStyleFor(i).top, 0.95);
      g.fillRect(ax + o.x * MAP_S, ay + o.y * MAP_S, o.w * MAP_S, o.h * MAP_S);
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
