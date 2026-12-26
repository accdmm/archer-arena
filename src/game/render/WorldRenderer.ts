import type Phaser from 'phaser';
import { ARENA_H, ARENA_W, ARCHER_RADIUS } from '../../sim/config';
import { getRanking } from '../../sim/match';
import type { MatchState, SimEvent } from '../../sim/types';
import { COLORS, UI } from '../palette';
import { drawArcher } from './archerSprite';

const POP_TIME = 0.25;
const FLASH_TIME = 0.1;
const RECOIL_TIME = 0.12;
const MAX_PARTICLES = 100;

interface Ring {
  x: number;
  y: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: number;
  width: number;
  pulse: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

/**
 * Draws one MatchState: static arena + obstacles once, then everything that
 * moves into a single Graphics cleared per frame. Purely visual; owns no sim state.
 */
export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly state: MatchState;
  private readonly playerId: number;
  private readonly dyn: Phaser.GameObjects.Graphics;
  private readonly nameTexts = new Map<number, Phaser.GameObjects.Text>();

  private rings: Ring[] = [];
  private particles: Particle[] = [];
  private readonly flash = new Map<number, number>();
  private readonly recoil = new Map<number, number>();
  private readonly pop = new Map<number, number>();

  constructor(scene: Phaser.Scene, state: MatchState) {
    this.scene = scene;
    this.state = state;
    this.playerId = state.archers.find((a) => !a.isBot)?.id ?? 0;

    const bg = scene.add.graphics().setDepth(0);
    this.drawStatic(bg);

    this.dyn = scene.add.graphics().setDepth(10);

    for (const a of state.archers) {
      const label = scene.add.text(0, 0, a.name, {
        fontFamily: UI.font,
        fontSize: '22px',
        fontStyle: 'bold',
        color: a.id === this.playerId ? UI.textAccent : UI.text,
        stroke: '#05080d',
        strokeThickness: 4,
      });
      label.setOrigin(0.5, 1);
      label.setDepth(12);
      label.setVisible(false);
      this.nameTexts.set(a.id, label);
    }
  }

  /** Spawns visual effects from a sim event. */
  handleEvent(ev: SimEvent): void {
    switch (ev.type) {
      case 'shot':
        this.recoil.set(ev.archerId, RECOIL_TIME);
        break;
      case 'hit':
        this.flash.set(ev.archerId, FLASH_TIME);
        this.addRing(ev.x, ev.y, 34, 0.16, COLORS.ringHit, 3, false);
        break;
      case 'kill': {
        const victim = this.state.archers.find((a) => a.id === ev.victimId);
        this.addRing(ev.x, ev.y, 92, 0.38, COLORS.ringDeath, 6, false);
        this.spawnDebris(ev.x, ev.y, victim && victim.id !== this.playerId ? COLORS.bot : COLORS.player);
        this.flash.delete(ev.victimId);
        this.recoil.delete(ev.victimId);
        if (ev.victimId === this.playerId) this.scene.cameras.main.shake(180, 0.008);
        else if (ev.killerId === this.playerId) this.scene.cameras.main.shake(140, 0.005);
        break;
      }
      case 'respawn':
        this.pop.set(ev.archerId, POP_TIME);
        this.flash.set(ev.archerId, FLASH_TIME);
        this.addRing(ev.x, ev.y, 70, 0.35, COLORS.ringRespawn, 4, true);
        break;
      case 'levelUp':
        this.addRing(ev.x, ev.y, 120, 0.55, COLORS.ringLevelUp, 5, false);
        break;
      default:
        break;
    }
  }

  /** Advances effect timers by dtSec (0 freezes them) and redraws the dynamic layer. */
  render(timeMs: number, dtSec: number): void {
    this.tickMap(this.flash, dtSec);
    this.tickMap(this.recoil, dtSec);
    this.tickMap(this.pop, dtSec);

    for (const r of this.rings) r.life -= dtSec;
    this.rings = this.rings.filter((r) => r.life > 0);

    const drag = Math.exp(-3 * dtSec);
    for (const p of this.particles) {
      p.life -= dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= drag;
      p.vy *= drag;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    const g = this.dyn;
    g.clear();

    // --- Beans ---------------------------------------------------------------
    for (const b of this.state.beans) {
      const pulse = 1 + 0.16 * Math.sin(timeMs * 0.006 + b.id * 1.7);
      g.fillStyle(COLORS.bean, 0.2);
      g.fillCircle(b.x, b.y, 16 * pulse);
      g.fillStyle(COLORS.bean, 1);
      g.fillCircle(b.x, b.y, 7.5);
      g.fillStyle(COLORS.beanHighlight, 1);
      g.fillCircle(b.x - 2.4, b.y - 2.4, 2.6);
    }

    // --- Expanding rings (below units) ---------------------------------------
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = r.maxR * (0.18 + 0.82 * ease);
      const pulse = r.pulse ? 0.65 + 0.35 * Math.sin(timeMs * 0.02) : 1;
      g.lineStyle(r.width, r.color, Math.max(0, (1 - t) * pulse));
      g.strokeCircle(r.x, r.y, radius);
    }

    // --- Debris particles ----------------------------------------------------
    for (const p of this.particles) {
      const a = p.life / p.maxLife;
      g.fillStyle(p.color, a);
      g.fillCircle(p.x, p.y, p.size * (0.5 + 0.5 * a));
    }

    // --- Archers -------------------------------------------------------------
    const ranking = getRanking(this.state);
    const top = ranking[0];
    const leaderId = top && (top.kills > 0 || top.level > 1) ? top.id : -1;
    const playing = this.state.status === 'playing';

    for (const a of this.state.archers) {
      const label = this.nameTexts.get(a.id);
      if (!a.alive) {
        label?.setVisible(false);
        continue;
      }

      const moving = playing && Math.hypot(a.intentX, a.intentY) > 0.05;
      const bob = moving ? Math.sin(timeMs * 0.012 + a.id * 1.3) * 2 : 0;
      const popT = this.pop.get(a.id) ?? 0;
      const popScale = popT > 0 ? 0.4 + 0.6 * (1 - Math.pow(popT / POP_TIME, 3)) : 1;
      const recT = this.recoil.get(a.id) ?? 0;
      const recoil = recT > 0 ? recT / RECOIL_TIME : 0;
      const flash = (this.flash.get(a.id) ?? 0) > 0;

      drawArcher(g, a.x, a.y, a.aimAngle, a.id === this.playerId, {
        scale: (a.radius / ARCHER_RADIUS) * popScale,
        flash,
        recoil: recoil * 5,
        bob: bob * popScale,
      });

      // Gold pulsing spawn-protection ring.
      if (a.protection > 0) {
        const pulse = Math.sin(timeMs * 0.02);
        g.lineStyle(4, COLORS.protect, 0.65 + 0.35 * pulse);
        g.strokeCircle(a.x, a.y, 31 * popScale + pulse * 2.5);
      }

      // HP bar.
      const ratio = Math.max(0, Math.min(1, a.hp / a.stats.maxHp));
      const bw = 46;
      const bh = 7;
      const bx = a.x - bw / 2;
      const barY = a.y - a.radius - 24;
      g.fillStyle(COLORS.hpBack, 0.75);
      g.fillRoundedRect(bx - 1.5, barY - 1.5, bw + 3, bh + 3, 4);
      if (ratio > 0) {
        g.fillStyle(a.id === this.playerId ? COLORS.hpPlayer : COLORS.hpBot, 1);
        g.fillRoundedRect(bx, barY, Math.max(bh, bw * ratio), bh, 3.5);
      }

      // Rotating gold crown for the current leader.
      if (a.id === leaderId) {
        const rot = timeMs * 0.002;
        g.fillStyle(COLORS.crown, 1);
        for (let k = 0; k < 3; k++) {
          const ang = rot + (k * Math.PI * 2) / 3;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          g.fillTriangle(
            a.x + c * 43,
            a.y + s * 43,
            a.x + c * 31 - s * 6.5,
            a.y + s * 31 + c * 6.5,
            a.x + c * 31 + s * 6.5,
            a.y + s * 31 - c * 6.5,
          );
        }
      }

      // Name + level label.
      if (label) {
        label.setVisible(true);
        label.setPosition(a.x, barY - 6);
        const text = `${a.name} Lv.${a.level}`;
        if (label.text !== text) label.setText(text);
      }
    }

    // --- Arrows (above units) ------------------------------------------------
    for (const arrow of this.state.arrows) {
      const len = Math.hypot(arrow.vx, arrow.vy) || 1;
      const dx = arrow.vx / len;
      const dy = arrow.vy / len;
      const tailX = arrow.x - dx * 20;
      const tailY = arrow.y - dy * 20;
      const tipX = arrow.x + dx * 8;
      const tipY = arrow.y + dy * 8;
      const color = arrow.ownerId === this.playerId ? COLORS.arrowPlayer : COLORS.arrowBot;
      g.lineStyle(4, color, 0.95);
      g.lineBetween(tailX, tailY, tipX, tipY);
      g.fillStyle(color, 1);
      g.fillTriangle(
        tipX + dx * 5,
        tipY + dy * 5,
        tipX - dy * 5,
        tipY + dx * 5,
        tipX + dy * 5,
        tipY - dx * 5,
      );
    }
  }

  private tickMap(map: Map<number, number>, dtSec: number): void {
    for (const [id, t] of map) {
      const next = t - dtSec;
      if (next <= 0) map.delete(id);
      else map.set(id, next);
    }
  }

  private addRing(
    x: number,
    y: number,
    maxR: number,
    life: number,
    color: number,
    width: number,
    pulse: boolean,
  ): void {
    this.rings.push({ x, y, maxR, life, maxLife: life, color, width, pulse });
  }

  private spawnDebris(x: number, y: number, color: number): void {
    for (let i = 0; i < 12; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const a = Math.random() * Math.PI * 2;
      const speed = 130 + Math.random() * 230;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4,
        maxLife: 0.4,
        size: 3 + Math.random() * 4,
        color,
      });
    }
  }

  private drawStatic(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(COLORS.floor, 1);
    g.fillRect(0, 0, ARENA_W, ARENA_H);

    g.lineStyle(1, COLORS.grid, 1);
    for (let x = 80; x < ARENA_W; x += 80) g.lineBetween(x, 0, x, ARENA_H);
    for (let y = 80; y < ARENA_H; y += 80) g.lineBetween(0, y, ARENA_W, y);

    g.lineStyle(2, COLORS.grid, 1);
    g.strokeCircle(ARENA_W / 2, ARENA_H / 2, 130);

    g.lineStyle(4, COLORS.arenaBorder, 1);
    g.strokeRect(2, 2, ARENA_W - 4, ARENA_H - 4);

    for (const o of this.state.obstacles) {
      g.fillStyle(0x000000, 0.3);
      g.fillRoundedRect(o.x + 4, o.y + 7, o.w, o.h, 10);
      g.fillStyle(COLORS.obstacleFill, 1);
      g.fillRoundedRect(o.x, o.y, o.w, o.h, 10);
      g.fillStyle(0xffffff, 0.06);
      g.fillRoundedRect(o.x + 5, o.y + 5, o.w - 10, Math.min(14, o.h * 0.25), 6);
      g.lineStyle(3, COLORS.obstacleStroke, 1);
      g.strokeRoundedRect(o.x, o.y, o.w, o.h, 10);
    }
  }
}
