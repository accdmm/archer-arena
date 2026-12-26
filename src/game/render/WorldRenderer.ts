import Phaser from 'phaser';
import { ARENA_H, ARENA_W, ARCHER_RADIUS } from '../../sim/config';
import { getRanking } from '../../sim/match';
import type { MatchState, SimEvent } from '../../sim/types';
import { GAME_H, GAME_W } from '../stage';
import { COLORS, UI } from '../palette';
import {
  CHARACTER_FEET_OFFSET,
  CHARACTER_ORIGIN_Y,
  CHARACTER_TEXTURE_SIZE,
  CHARACTER_WORLD_SIZE,
  characterTextureKey,
} from './archerSprite';
import { blockStyleFor, drawBlock } from './blocks';
import { cameraClampBounds, clampCamera, type CameraBounds } from './camera';

/** Camera zoom over the fixed 2400x1350 arena: bigger characters and blocks, camera follows the player. */
export const WORLD_ZOOM = 1.75;
/** How far (world units) the camera may look past the arena border so the player stays clear of the HUD. */
export const CAMERA_EDGE_MARGIN = 160;
/** Extra ground drawn around the arena to cover what the camera can see past the border. */
const BG_OVERSCAN = 200;

const POP_TIME = 0.25;
const FLASH_TIME = 0.1;
const RECOIL_TIME = 0.12;
const MAX_PARTICLES = 100;

const HP_SEGMENTS = 5;
const HP_BAR_W = 60;
const HP_BAR_H = 10;
const HP_BAR_GAP = 2.5;
/** HP bar sits this far above the archer's collision centre (above the sprite's head). */
const HP_BAR_OFFSET_Y = 78;
/** Rings (protection / shield) circle the sprite body, slightly above the feet. */
const RING_OFFSET_Y = -8;
const RING_BASE_RADIUS = 46;
const SPRITE_BASE_SCALE = CHARACTER_WORLD_SIZE / CHARACTER_TEXTURE_SIZE;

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

interface Floater {
  text: Phaser.GameObjects.Text;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  scale: number;
}

const FLOATER_LIFE = 0.9;
const FLOATER_RISE = 36; // world units / s

/** 0 = normal, 1 = hit flash (white silhouette), 2 = slowed (frost tint). */
type SpriteMode = 0 | 1 | 2;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Draws one MatchState inside a zoomed, player-following world container:
 * static ground + 3D blocks once; each frame the low Graphics layer (orbs, rings,
 * particles, shadows) is drawn under the character sticker images, and the high
 * Graphics layer (HP bars, crowns, bows, arrows) plus name labels on top.
 * Purely visual; owns no sim state.
 */
export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly state: MatchState;
  private readonly playerId: number;
  private readonly container: Phaser.GameObjects.Container;
  private readonly dynLow: Phaser.GameObjects.Graphics;
  private readonly dynHigh: Phaser.GameObjects.Graphics;
  private readonly nameTexts = new Map<number, Phaser.GameObjects.Text>();
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly spriteModes = new Map<number, SpriteMode>();
  private readonly camBounds: CameraBounds = cameraClampBounds(
    ARENA_W,
    ARENA_H,
    GAME_W,
    GAME_H,
    WORLD_ZOOM,
    CAMERA_EDGE_MARGIN,
  );

  private camX = ARENA_W / 2;
  private camY = ARENA_H / 2;
  private lastFocusX = ARENA_W / 2;
  private lastFocusY = ARENA_H / 2;
  private hasFocus = false;

  private rings: Ring[] = [];
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private readonly flash = new Map<number, number>();
  private readonly recoil = new Map<number, number>();
  private readonly pop = new Map<number, number>();

  constructor(scene: Phaser.Scene, state: MatchState) {
    this.scene = scene;
    this.state = state;
    this.playerId = state.archers.find((a) => !a.isBot)?.id ?? 0;

    this.container = scene.add.container(0, 0).setDepth(0);
    this.container.setScale(WORLD_ZOOM);

    const bg = scene.add.graphics();
    this.drawStatic(bg);
    this.dynLow = scene.add.graphics();
    this.container.add([bg, this.dynLow]);

    // Character sticker images sit between the low and high Graphics layers.
    for (const a of state.archers) {
      const img = scene.add.image(0, 0, characterTextureKey(a.look));
      img.setOrigin(0.5, CHARACTER_ORIGIN_Y);
      img.setScale(SPRITE_BASE_SCALE);
      img.setVisible(false);
      this.container.add(img);
      this.sprites.set(a.id, img);
    }

    this.dynHigh = scene.add.graphics();
    this.container.add(this.dynHigh);

    for (const a of state.archers) {
      const isPlayer = a.id === this.playerId;
      const label = scene.add.text(0, 0, a.name, {
        fontFamily: UI.font,
        fontSize: isPlayer ? '28px' : '23px',
        fontStyle: 'bold',
        color: isPlayer ? UI.textPlayer : UI.text,
        stroke: UI.textStroke,
        strokeThickness: isPlayer ? 6 : 4,
      });
      label.setOrigin(0.5, 1);
      label.setVisible(false);
      this.container.add(label);
      this.nameTexts.set(a.id, label);
    }

    const player = state.archers.find((a) => !a.isBot);
    if (player) {
      this.camX = this.clampX(player.x);
      this.camY = this.clampY(player.y);
      this.lastFocusX = this.camX;
      this.lastFocusY = this.camY;
      this.hasFocus = true;
    }
    this.applyCamera();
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
      case 'explode':
        this.addRing(ev.x, ev.y, ev.radius, 0.3, COLORS.ringExplode, 6, false);
        this.addRing(ev.x, ev.y, ev.radius * 0.6, 0.22, 0xfff1c9, 4, false);
        this.spawnDebris(ev.x, ev.y, 0xffa53d);
        break;
      case 'shield':
        this.addRing(ev.x, ev.y, 48, 0.26, COLORS.ringShield, 4, false);
        break;
      case 'shieldGain':
        this.addRing(ev.x, ev.y, 42, 0.34, COLORS.ringShield, 3, false);
        break;
      case 'expGain':
        if (ev.archerId === this.playerId) {
          this.addFloater(ev.x, ev.y - 34, `+${ev.amount} 经验`, UI.textExp, 24);
        }
        break;
      case 'pickup':
        if (ev.archerId === this.playerId) {
          this.addFloater(ev.x, ev.y - 28, `+${ev.value}`, UI.textOrb, 22);
        }
        break;
      case 'heal':
        if (ev.archerId === this.playerId) {
          this.addFloater(ev.x, ev.y - 34, `+${ev.amount}`, UI.textHeal, 26);
        }
        break;
      default:
        break;
    }
  }

  /** Advances effect timers by dtSec (0 freezes them), follows the player and redraws. */
  render(timeMs: number, dtSec: number): void {
    this.updateCamera(dtSec);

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

    for (const f of this.floaters) {
      f.life -= dtSec;
      f.y -= FLOATER_RISE * dtSec;
      const a = clamp(f.life / (f.maxLife * 0.45), 0, 1);
      f.text.setPosition(f.x, f.y);
      f.text.setAlpha(a);
      f.text.setScale(f.scale * (1.12 - 0.12 * clamp(f.life / f.maxLife, 0, 1)));
    }
    const expired = this.floaters.filter((f) => f.life <= 0);
    if (expired.length > 0) {
      for (const f of expired) f.text.destroy();
      this.floaters = this.floaters.filter((f) => f.life > 0);
    }

    const gLow = this.dynLow;
    const gHigh = this.dynHigh;
    gLow.clear();
    gHigh.clear();

    // --- Exp beans (blue orbs) ------------------------------------------------
    for (const b of this.state.beans) {
      const pulse = 1 + 0.15 * Math.sin(timeMs * 0.006 + b.id * 1.7);
      gLow.fillStyle(COLORS.beanGlow, 0.22);
      gLow.fillCircle(b.x, b.y, 17 * pulse);
      gLow.fillStyle(COLORS.beanCore, 1);
      gLow.fillCircle(b.x, b.y, 8.5);
      gLow.fillStyle(COLORS.beanHighlight, 1);
      gLow.fillCircle(b.x - 2.8, b.y - 2.8, 2.8);
    }

    // --- Heal orbs (green orbs with a white cross) -----------------------------
    for (const h of this.state.healOrbs) {
      const pulse = 1 + 0.16 * Math.sin(timeMs * 0.006 + h.id * 1.3);
      gLow.fillStyle(COLORS.healGlow, 0.26);
      gLow.fillCircle(h.x, h.y, 19 * pulse);
      gLow.fillStyle(COLORS.healCore, 1);
      gLow.fillCircle(h.x, h.y, 10);
      gLow.fillStyle(COLORS.healHighlight, 0.95);
      gLow.fillCircle(h.x - 3, h.y - 3, 2.6);
      gLow.fillStyle(0xffffff, 1);
      gLow.fillRoundedRect(h.x - 5, h.y - 1.7, 10, 3.4, 1.5);
      gLow.fillRoundedRect(h.x - 1.7, h.y - 5, 3.4, 10, 1.5);
    }

    // --- Expanding rings (below units) ---------------------------------------
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = r.maxR * (0.18 + 0.82 * ease);
      const pulse = r.pulse ? 0.65 + 0.35 * Math.sin(timeMs * 0.02) : 1;
      gLow.lineStyle(r.width, r.color, Math.max(0, (1 - t) * pulse));
      gLow.strokeCircle(r.x, r.y, radius);
    }

    // --- Debris particles ----------------------------------------------------
    for (const p of this.particles) {
      const a = p.life / p.maxLife;
      gLow.fillStyle(p.color, a);
      gLow.fillCircle(p.x, p.y, p.size * (0.5 + 0.5 * a));
    }

    // --- Archers -------------------------------------------------------------
    const ranking = getRanking(this.state);
    const top = ranking[0];
    const leaderId = top && (top.kills > 0 || top.level > 1) ? top.id : -1;
    const playing = this.state.status === 'playing';

    for (const a of this.state.archers) {
      const img = this.sprites.get(a.id);
      const label = this.nameTexts.get(a.id);
      if (!a.alive) {
        img?.setVisible(false);
        label?.setVisible(false);
        continue;
      }
      const isPlayer = a.id === this.playerId;

      const moving = playing && Math.hypot(a.intentX, a.intentY) > 0.05;
      const bob = moving ? Math.sin(timeMs * 0.012 + a.id * 1.3) * 2 : 0;
      const popT = this.pop.get(a.id) ?? 0;
      const popScale = popT > 0 ? 0.4 + 0.6 * (1 - Math.pow(popT / POP_TIME, 3)) : 1;
      const recT = this.recoil.get(a.id) ?? 0;
      const recoil = recT > 0 ? recT / RECOIL_TIME : 0;
      const flash = (this.flash.get(a.id) ?? 0) > 0;

      // Ground shadow (low layer, under the sticker image).
      gLow.fillStyle(0x2a1c0c, 0.24);
      gLow.fillEllipse(a.x, a.y + 21, 54 * popScale, 22 * popScale);

      // Sticker sprite: faces left/right with the aim direction.
      if (img) {
        img.setVisible(true);
        img.setPosition(a.x, a.y + CHARACTER_FEET_OFFSET + bob * popScale);
        img.setScale(SPRITE_BASE_SCALE * (a.radius / ARCHER_RADIUS) * popScale);
        const facing = Math.cos(a.aimAngle);
        if (Math.abs(facing) > 0.12) img.setFlipX(facing < 0);
        const mode: SpriteMode = flash ? 1 : a.slowTimer > 0 ? 2 : 0;
        if (this.spriteModes.get(a.id) !== mode) {
          this.spriteModes.set(a.id, mode);
          if (mode === 1) {
            img.setTint(0xffffff);
            img.setTintMode(Phaser.TintModes.FILL);
          } else if (mode === 2) {
            img.setTint(COLORS.frost);
            img.setTintMode(Phaser.TintModes.MULTIPLY);
          } else {
            img.clearTint();
            img.setTintMode(Phaser.TintModes.MULTIPLY);
          }
        }
      }

      const ringY = a.y + RING_OFFSET_Y;

      // Pulsing spawn-protection ring.
      if (a.protection > 0) {
        const pulse = Math.sin(timeMs * 0.02);
        gHigh.lineStyle(4, COLORS.protect, 0.65 + 0.35 * pulse);
        gHigh.strokeCircle(a.x, ringY, RING_BASE_RADIUS * popScale + pulse * 2.5);
      }

      // Shield layers: one cyan ring per layer.
      for (let i = 0; i < a.shield; i++) {
        gHigh.lineStyle(3.6, COLORS.shieldRing, 0.82 - i * 0.16);
        gHigh.strokeCircle(a.x, ringY, (RING_BASE_RADIUS - 2) * popScale + i * 6.5);
      }

      // Bow held toward the aim direction (pulls back on recoil).
      const aimC = Math.cos(a.aimAngle);
      const aimS = Math.sin(a.aimAngle);
      const bowDist = 34 - recoil * 5;
      const bx = a.x + aimC * bowDist;
      const by = a.y - 6 + aimS * bowDist;
      const bowR = 13;
      const a0 = a.aimAngle - 1.15;
      const a1 = a.aimAngle + 1.15;
      gHigh.lineStyle(3.5, COLORS.bow, 1);
      gHigh.beginPath();
      gHigh.arc(bx, by, bowR, a0, a1, false);
      gHigh.strokePath();
      gHigh.lineStyle(1.4, COLORS.bowString, 0.85);
      gHigh.lineBetween(
        bx + Math.cos(a0) * bowR,
        by + Math.sin(a0) * bowR,
        bx + Math.cos(a1) * bowR,
        by + Math.sin(a1) * bowR,
      );

      // Segmented HP bar (5 chunks) — green for you, red for bots.
      const ratio = clamp(a.hp / a.stats.maxHp, 0, 1);
      const barY = a.y - HP_BAR_OFFSET_Y;
      const bx0 = a.x - HP_BAR_W / 2;
      gHigh.fillStyle(COLORS.hpBack, 0.62);
      gHigh.fillRoundedRect(bx0 - 2.5, barY - 2.5, HP_BAR_W + 5, HP_BAR_H + 5, 5);
      const segW = (HP_BAR_W - HP_BAR_GAP * (HP_SEGMENTS - 1)) / HP_SEGMENTS;
      const filled = ratio * HP_SEGMENTS;
      const barColor = isPlayer ? COLORS.hpPlayer : COLORS.hpBot;
      for (let i = 0; i < HP_SEGMENTS; i++) {
        const f = clamp(filled - i, 0, 1);
        if (f <= 0) continue;
        const w = segW * f;
        gHigh.fillStyle(barColor, 1);
        gHigh.fillRoundedRect(bx0 + i * (segW + HP_BAR_GAP), barY, Math.max(2, w), HP_BAR_H, Math.min(3, w / 2));
      }

      // Rotating gold crown around the leader's head.
      if (a.id === leaderId) {
        const rot = timeMs * 0.002;
        const cy = a.y - 36;
        gHigh.fillStyle(COLORS.crown, 1);
        for (let k = 0; k < 3; k++) {
          const ang = rot + (k * Math.PI * 2) / 3;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          gHigh.fillTriangle(
            a.x + c * 44,
            cy + s * 44,
            a.x + c * 32 - s * 7,
            cy + s * 32 + c * 7,
            a.x + c * 32 + s * 7,
            cy + s * 32 - c * 7,
          );
        }
      }

      // Name label ("你" in green, bots in white).
      if (label) {
        label.setVisible(true);
        label.setPosition(a.x, barY - 8);
      }
    }

    // --- Arrows (above units) ------------------------------------------------
    for (const arrow of this.state.arrows) {
      const len = Math.hypot(arrow.vx, arrow.vy) || 1;
      const dx = arrow.vx / len;
      const dy = arrow.vy / len;
      const small = arrow.isSplit;
      const tailLen = small ? 14 : 22;
      const tipLen = small ? 7 : 9;
      const tailX = arrow.x - dx * tailLen;
      const tailY = arrow.y - dy * tailLen;
      const tipX = arrow.x + dx * tipLen;
      const tipY = arrow.y + dy * tipLen;
      const color = arrow.ownerId === this.playerId ? COLORS.arrowPlayer : COLORS.arrowBot;
      gHigh.lineStyle(small ? 3.5 : 5, color, 1);
      gHigh.lineBetween(tailX, tailY, tipX, tipY);
      gHigh.fillStyle(color, 1);
      const head = small ? 4.5 : 6;
      gHigh.fillTriangle(
        tipX + dx * head,
        tipY + dy * head,
        tipX - dy * (head - 0.5),
        tipY + dx * (head - 0.5),
        tipX + dy * (head - 0.5),
        tipY - dx * (head - 0.5),
      );
      // Mechanic markers near the tip: orange for explosive, cyan for slow.
      if (arrow.explosive > 0) {
        gHigh.fillStyle(COLORS.ringExplode, 1);
        gHigh.fillCircle(tailX + dx * 10, tailY + dy * 10, 4);
      }
      if (arrow.slow > 0) {
        gHigh.fillStyle(COLORS.frost, 1);
        gHigh.fillCircle(
          tailX + dx * (arrow.explosive > 0 ? 19 : 10),
          tailY + dy * (arrow.explosive > 0 ? 19 : 10),
          3.6,
        );
      }
    }
  }

  private clampX(x: number): number {
    return clampCamera(x, this.camY, this.camBounds).x;
  }

  private clampY(y: number): number {
    return clampCamera(this.camX, y, this.camBounds).y;
  }

  private applyCamera(): void {
    this.container.setPosition(GAME_W / 2 - this.camX * WORLD_ZOOM, GAME_H / 2 - this.camY * WORLD_ZOOM);
  }

  private updateCamera(dtSec: number): void {
    const player = this.state.archers.find((a) => !a.isBot);
    if (player && player.alive) {
      this.lastFocusX = this.clampX(player.x);
      this.lastFocusY = this.clampY(player.y);
      this.hasFocus = true;
    }
    if (!this.hasFocus) return;
    const k = dtSec > 0 ? 1 - Math.exp(-dtSec * 9) : 0;
    this.camX += (this.lastFocusX - this.camX) * k;
    this.camY += (this.lastFocusY - this.camY) * k;
    this.applyCamera();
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

  /** Floating world-space text (e.g. "+45 经验", "+30") that rises and fades. */
  private addFloater(x: number, y: number, label: string, color: string, fontSize: number): void {
    if (this.floaters.length >= 24) return;
    const text = this.scene.add.text(x, y, label, {
      fontFamily: UI.font,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: UI.textStroke,
      strokeThickness: 5,
    });
    text.setOrigin(0.5, 0.5);
    this.container.add(text);
    this.floaters.push({ text, x, y, life: FLOATER_LIFE, maxLife: FLOATER_LIFE, scale: 1 });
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
    // Tan floor + faint grid, with an overscan margin so the camera may peek past the arena border.
    const ox = -BG_OVERSCAN;
    const oy = -BG_OVERSCAN;
    const ow = ARENA_W + BG_OVERSCAN * 2;
    const oh = ARENA_H + BG_OVERSCAN * 2;
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(ox, oy, ow, oh);
    g.lineStyle(2, COLORS.groundGrid, 0.06);
    for (let x = -BG_OVERSCAN + 40; x <= ARENA_W + BG_OVERSCAN; x += 80) {
      g.lineBetween(x, oy, x, oy + oh);
    }
    for (let y = -BG_OVERSCAN + 40; y <= ARENA_H + BG_OVERSCAN; y += 80) {
      g.lineBetween(ox, y, ox + ow, y);
    }

    // Centre ring + arena frame.
    g.lineStyle(5, 0xffffff, 0.14);
    g.strokeCircle(ARENA_W / 2, ARENA_H / 2, 140);
    g.lineStyle(14, COLORS.arenaBorder, 1);
    g.strokeRect(7, 7, ARENA_W - 14, ARENA_H - 14);
    g.lineStyle(3, 0xffffff, 0.12);
    g.strokeRect(16, 16, ARENA_W - 32, ARENA_H - 32);

    // Chunky blocks (cyan X / green checker hedge / pink slab).
    for (let i = 0; i < this.state.obstacles.length; i++) {
      const o = this.state.obstacles[i];
      drawBlock(g, o.x, o.y, o.w, o.h, blockStyleFor(i));
    }
  }
}
