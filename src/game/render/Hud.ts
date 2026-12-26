import type Phaser from 'phaser';
import { expToNext, getRank } from '../../sim/match';
import type { MatchState } from '../../sim/types';
import { UI } from '../palette';
import { Button } from '../ui/Button';

const PILL_H = 84;
const PILL_Y = 12;
const PILL_R = 20;
const PILL_CENTER_Y = PILL_Y + PILL_H / 2;

const LEFT_X = 16;
const LEFT_W = 600;
const EXP_BAR_X = 166;
const EXP_BAR_Y = PILL_CENTER_Y - 8;
const EXP_BAR_W = 300;
const EXP_BAR_H = 16;
const EXP_TEXT_X = 484;

const TIMER_W = 210;
const KILLS_W = 196;
const RANK_W = 216;
const PAUSE_W = 124;
const PAUSE_H = 108;

/** Top HUD: level + exp bar (left), countdown (centre), kills / rank / pause (right). */
export class Hud {
  readonly pauseButton: Button;

  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly expText: Phaser.GameObjects.Text;
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly killsText: Phaser.GameObjects.Text;
  private readonly rankText: Phaser.GameObjects.Text;

  private lastLevel = '';
  private lastExp = '';
  private lastTime = '';
  private lastKills = '';
  private lastRank = '';
  private lastBarKey = '';

  constructor(scene: Phaser.Scene, onPause: () => void) {
    const g = scene.add.graphics().setDepth(50);

    const pauseX = 1600 - 16 - PAUSE_W;
    const rankX = pauseX - 12 - RANK_W;
    const killsX = rankX - 12 - KILLS_W;
    const timerX = 800 - TIMER_W / 2;

    this.pill(g, LEFT_X, LEFT_W);
    this.pill(g, timerX, TIMER_W);
    this.pill(g, killsX, KILLS_W);
    this.pill(g, rankX, RANK_W);

    this.bar = scene.add.graphics().setDepth(52);

    const textStyle = (fontSize: number, color: string, bold: boolean) => ({
      fontFamily: UI.font,
      fontSize: `${fontSize}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });

    this.levelText = scene.add.text(LEFT_X + 24, PILL_CENTER_Y, 'Lv.1', textStyle(38, UI.text, true));
    this.levelText.setOrigin(0, 0.5).setDepth(52);

    this.expText = scene.add.text(EXP_TEXT_X, PILL_CENTER_Y, '0/50', textStyle(26, UI.textDim, false));
    this.expText.setOrigin(0, 0.5).setDepth(52);

    this.timeText = scene.add.text(800, PILL_CENTER_Y, '03:00', textStyle(44, UI.text, true));
    this.timeText.setOrigin(0.5, 0.5).setDepth(52);

    this.killsText = scene.add.text(killsX + KILLS_W / 2, PILL_CENTER_Y, '击杀 0', textStyle(34, UI.text, true));
    this.killsText.setOrigin(0.5, 0.5).setDepth(52);

    this.rankText = scene.add.text(rankX + RANK_W / 2, PILL_CENTER_Y, '名次 1/8', textStyle(32, UI.text, true));
    this.rankText.setOrigin(0.5, 0.5).setDepth(52);

    this.pauseButton = new Button(scene, {
      x: pauseX,
      y: PILL_Y,
      w: PAUSE_W,
      h: PAUSE_H,
      radius: PILL_R,
      variant: 'normal',
      depth: 52,
      render: (bg) => {
        bg.fillStyle(0xe6edf3, 0.95);
        bg.fillRoundedRect(PAUSE_W / 2 - 16, PAUSE_H / 2 - 18, 12, 36, 3);
        bg.fillRoundedRect(PAUSE_W / 2 + 4, PAUSE_H / 2 - 18, 12, 36, 3);
      },
      onClick: onPause,
    });
  }

  update(state: MatchState): void {
    const player = state.archers.find((a) => !a.isBot);
    if (!player) return;

    const lv = `Lv.${player.level}`;
    if (lv !== this.lastLevel) {
      this.lastLevel = lv;
      this.levelText.setText(lv);
    }

    const need = expToNext(player.level);
    const exp = `${Math.floor(player.exp)}/${need}`;
    if (exp !== this.lastExp) {
      this.lastExp = exp;
      this.expText.setText(exp);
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

    const barKey = `${Math.floor(player.exp)}|${need}`;
    if (barKey !== this.lastBarKey) {
      this.lastBarKey = barKey;
      const g = this.bar;
      g.clear();
      g.fillStyle(0xffffff, 0.12);
      g.fillRoundedRect(EXP_BAR_X, EXP_BAR_Y, EXP_BAR_W, EXP_BAR_H, 8);
      const ratio = Math.max(0, Math.min(1, player.exp / need));
      if (ratio > 0) {
        g.fillStyle(UI.accent, 1);
        g.fillRoundedRect(EXP_BAR_X, EXP_BAR_Y, Math.max(EXP_BAR_H, EXP_BAR_W * ratio), EXP_BAR_H, 8);
      }
    }
  }

  private pill(g: Phaser.GameObjects.Graphics, x: number, w: number): void {
    g.fillStyle(UI.panel, UI.panelAlpha);
    g.fillRoundedRect(x, PILL_Y, w, PILL_H, PILL_R);
    g.lineStyle(2, UI.panelStroke, UI.panelStrokeAlpha);
    g.strokeRoundedRect(x, PILL_Y, w, PILL_H, PILL_R);
  }
}
