import Phaser from 'phaser';
import {
  AIM_RANGE,
  ARCHER_RADIUS,
  ARENA_H,
  ARENA_W,
  MELEE_ARC_DEG,
  MELEE_DURATION,
  MELEE_RANGE,
} from '../../sim/config';
import { getRanking } from '../../sim/match';
import type { Archer, MatchState, SimEvent } from '../../sim/types';
import { weaponOfUpgrade } from '../../sim/upgrades';
import { WEAPON_LABEL } from '../labels';
import { WEAPON_SPRITES } from './weaponSprites';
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
import { drawStatusDots } from './Hud';
import { cameraClampBounds, clampCamera, type CameraBounds } from './camera';

/** Camera zoom over the fixed arena: bigger characters and blocks, camera follows the player. */
export const WORLD_ZOOM = 1.75;
/** How far (world units) the camera may look past the arena border so the player stays clear of the HUD. */
export const CAMERA_EDGE_MARGIN = 160;
/** Extra ground drawn around the arena to cover what the camera can see past the border. */
const BG_OVERSCAN = 200;

const POP_TIME = 0.25;
const FLASH_TIME = 0.1;
const RECOIL_TIME = 0.12;
const MAX_PARTICLES = 100;

const HP_BAR_H = 10;
/** One HP segment = 20 HP, so base HP = 5 segments and each level-up adds exactly one more. */
const HP_SEG_HP = 20;
const HP_SEG_W = 9.5;
const HP_SEG_GAP = 2.5;
/** HP bar sits this far above the archer's collision centre (above the sprite's head). */
const HP_BAR_OFFSET_Y = 78;
/** Rings (protection / shield) circle the sprite body, slightly above the feet. */
const RING_OFFSET_Y = -26;
const RING_BASE_RADIUS = 50;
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

const HIT_WOBBLE_TIME = 0.22;
const COMBO_WINDOW = 3;
interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: number;
  width: number;
  jagged: boolean;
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
  private readonly weaponImgs = new Map<number, Phaser.GameObjects.Image>();
  private readonly levelLabels = new Map<number, Phaser.GameObjects.Text>();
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
  private beams: Beam[] = [];
  private readonly hitWobble = new Map<number, number>();
  private readonly flash = new Map<number, number>();
  private readonly recoil = new Map<number, number>();
  private readonly pop = new Map<number, number>();
  /** Screen-space red edge vignette (low HP pulse + hit flash). */
  private readonly vignette: Phaser.GameObjects.Graphics;
  private hitFlash = 0;
  private killFlash = 0;
  private killStreak = 0;
  private lastKillTime = -999;
  /** Big screen-space kill / multi-kill banner under the HUD. */
  private readonly killBanner: Phaser.GameObjects.Text;
  private bannerLife = 0;
  private bannerMax = 1;
  private playerWasHidden = false;
  private combo = 0;
  private comboTimer = 0;
  private comboPop = 0;
  private readonly comboText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, state: MatchState) {
    this.scene = scene;
    this.state = state;
    this.playerId = state.archers.find((a) => !a.isBot)?.id ?? 0;

    this.container = scene.add.container(0, 0).setDepth(0);
    this.container.setScale(WORLD_ZOOM);
    this.vignette = scene.add.graphics().setDepth(45);
    this.killBanner = scene.add
      .text(800, 176, '', {
        fontFamily: UI.font,
        fontSize: '64px',
        fontStyle: 'bold',
        color: UI.textGold,
        stroke: UI.textStroke,
        strokeThickness: 14,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(56)
      .setVisible(false);

    this.comboText = scene.add
      .text(1340, 250, '', {
        fontFamily: UI.font,
        fontSize: '44px',
        fontStyle: 'bold',
        color: UI.textGold,
        stroke: UI.textStroke,
        strokeThickness: 10,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(57)
      .setVisible(false);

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

    // External weapon sprites (image textures) sit right above the character sticker.
    const firstWeaponSprite = Object.values(WEAPON_SPRITES)[0];
    if (firstWeaponSprite) {
      for (const a of state.archers) {
        const wimg = scene.add.image(0, 0, firstWeaponSprite.key);
        wimg.setVisible(false);
        this.container.add(wimg);
        this.weaponImgs.set(a.id, wimg);
      }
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
      case 'shot': {
        this.recoil.set(ev.archerId, RECOIL_TIME);
        if (ev.archerId === this.playerId) {
          // Weapon-specific muzzle flash at the tip of the held weapon.
          const shooter = this.state.archers.find((a) => a.id === ev.archerId);
          const w = shooter?.weapon ?? 'bow';
          const fx = ev.x + Math.cos(ev.angle) * 44;
          const fy = ev.y + Math.sin(ev.angle) * 44;
          if (w === 'fireball') {
            this.addRing(fx, fy, 42, 0.14, 0xff7a1a, 7, false);
            this.spawnDebris(fx, fy, 0xff9a2e, 5, 0.9);
          } else if (w === 'shotgun') {
            this.addRing(fx, fy, 44, 0.12, 0xffb04a, 8, false);
            this.spawnDebris(fx, fy, 0xffd24a, 6, 1.0);
          } else if (w === 'laser') {
            this.addRing(fx, fy, 48, 0.16, 0xff4f8a, 8, false);
          } else if (w === 'spike') {
            this.addRing(fx, fy, 30, 0.14, 0xc9a26b, 5, false);
            this.spawnDebris(fx, fy, 0x8a6a42, 5, 0.8);
          } else {
            this.addRing(fx, fy, 26, 0.1, w === 'frost' ? 0x9fe6ff : w === 'lightning' ? 0xf5d312 : 0xffe27a, 5, false);
            if (w === 'frost') this.spawnDebris(fx, fy, 0x9fe6ff, 4, 0.7);
            if (w === 'lightning') this.spawnDebris(fx, fy, 0xf5d312, 4, 0.9);
            if (w === 'boomerang') this.spawnDebris(fx, fy, 0x8fe0a8, 4, 0.7);
          }
        }
        break;
      }
      case 'upgradeChosen': {
        // Weapon swap: burst of gold rings, sparks and the new weapon's name.
        if (ev.archerId !== this.playerId) break;
        const w = weaponOfUpgrade(ev.upgrade);
        const pl = this.state.archers.find((a) => a.id === this.playerId);
        if (!w || !pl) break;
        this.addRing(pl.x, pl.y, 124, 0.5, 0xffd23f, 7, false);
        this.addRing(pl.x, pl.y, 72, 0.35, 0xffffff, 4, false);
        this.spawnDebris(pl.x, pl.y, 0xffd23f, 18, 1.3);
        this.addFloater(pl.x, pl.y - 76, `装备 ${WEAPON_LABEL[w]}`, UI.textGold, 32);
        this.hitWobble.set(pl.id, HIT_WOBBLE_TIME);
        break;
      }
      case 'dash':
        this.addRing(ev.x, ev.y, 64, 0.28, 0x7fe9ff, 6, false);
        this.spawnDebris(ev.x, ev.y, 0x9fe6ff, 8, 0.7);
        break;
      case 'hit': {
        this.flash.set(ev.archerId, FLASH_TIME);
        this.hitWobble.set(ev.archerId, HIT_WOBBLE_TIME);
        const mine = ev.by === this.playerId;
        const onMe = ev.archerId === this.playerId;
        const crit = ev.crit === true;
        // Weapon-specific hit burst on top of the standard ring.
        if (ev.look === 'frost') {
          this.addRing(ev.x, ev.y, 62, 0.32, 0x9fe6ff, 6, false);
          this.addRing(ev.x, ev.y, 38, 0.24, 0xd6f6ff, 4, false);
          this.spawnDebris(ev.x, ev.y, 0xd6f6ff, 10, 0.9);
        } else if (ev.look === 'fireball') {
          this.addRing(ev.x, ev.y, 64, 0.3, 0xff9a3c, 6, false);
          this.spawnDebris(ev.x, ev.y, 0xffb04a, 10, 1.1);
        } else if (ev.look === 'bolt') {
          this.addRing(ev.x, ev.y, 54, 0.26, 0xf5d312, 5, false);
          this.spawnDebris(ev.x, ev.y, 0xf5d312, 8, 1.1);
        } else if (ev.look === 'boom') {
          this.addRing(ev.x, ev.y, 48, 0.24, 0x59d28c, 5, false);
        }
        const ringColor =
          ev.look === 'frost'
            ? 0x9fe6ff
            : ev.look === 'fireball'
              ? 0xff9a3c
              : ev.look === 'bolt'
                ? 0xf5d312
                : crit
                  ? 0xff7a1a
                  : mine
                    ? 0xffd23f
                    : COLORS.ringHit;
        this.addRing(ev.x, ev.y, crit ? 66 : onMe || mine ? 46 : 34, crit ? 0.24 : 0.18, ringColor, crit || mine ? 5 : 3, false);
        // Hit sparks in the attacker's colour (gold for you, red when you are hit).
        this.spawnDebris(
          ev.x,
          ev.y,
          mine ? 0xffd23f : onMe ? 0xff5252 : 0xffffff,
          crit ? 12 : onMe || mine ? 7 : 3,
          crit ? 1.3 : 0.9,
        );
        const label = `${crit ? '暴击 ' : ''}-${Math.round(ev.damage)}`;
        // Damage numbers: hits you take are red, hits you deal are gold.
        if (onMe) {
          this.hitFlash = Math.max(this.hitFlash, 0.22);
          this.addFloater(ev.x, ev.y - 52, label, UI.textDanger, crit ? 34 : 28);
        } else if (mine) {
          this.addFloater(ev.x, ev.y - 52, label, crit ? '#ff7a1a' : UI.textGold, crit ? 34 : 28);
        }
        break;
      }
      case 'kill': {
        const victim = this.state.archers.find((a) => a.id === ev.victimId);
        this.addRing(ev.x, ev.y, 92, 0.38, COLORS.ringDeath, 6, false);
        this.spawnDebris(ev.x, ev.y, victim && victim.id !== this.playerId ? COLORS.bot : COLORS.player, 18, 1.2);
        this.flash.delete(ev.victimId);
        this.recoil.delete(ev.victimId);
        if (ev.victimId === this.playerId) {
          this.scene.cameras.main.shake(180, 0.008);
          this.killStreak = 0;
        } else if (ev.killerId === this.playerId) {
          // Combo counter: rapid kills stack a visible multiplier.
          if (this.comboTimer > 0) this.combo += 1;
          else this.combo = 1;
          this.comboTimer = COMBO_WINDOW;
          this.comboPop = 0.2;
          this.scene.cameras.main.shake(160, 0.007);
          this.killFlash = Math.max(this.killFlash, 0.3);
          this.addRing(ev.x, ev.y, 130, 0.42, 0xffd23f, 6, false);
          this.spawnDebris(ev.x, ev.y, 0xffd23f, 14, 1.4);
          // Kill streak callouts when kills come quickly one after another.
          if (this.state.time - this.lastKillTime <= 5) this.killStreak += 1;
          else this.killStreak = 1;
          this.lastKillTime = this.state.time;
          const banner =
            this.killStreak === 1
              ? '击杀！'
              : this.killStreak === 2
                ? '双杀！'
                : this.killStreak === 3
                  ? '三杀！'
                  : this.killStreak === 4
                    ? '四杀！'
                    : this.killStreak === 5
                      ? '五杀！！'
                      : '超神！！';
          this.killBanner.setText(this.killStreak >= 2 ? `${banner}  ×${this.killStreak}` : banner);
          this.killBanner.setColor(this.killStreak >= 2 ? '#ff8a5c' : UI.textGold);
          this.bannerLife = this.killStreak >= 2 ? 1.3 : 1.0;
          this.bannerMax = this.bannerLife;
        }
        break;
      }
      case 'respawn':
        this.pop.set(ev.archerId, POP_TIME);
        this.flash.set(ev.archerId, FLASH_TIME);
        this.addRing(ev.x, ev.y, 70, 0.35, COLORS.ringRespawn, 4, true);
        if (ev.archerId === this.playerId) this.killStreak = 0;
        break;
      case 'levelUp':
        this.addRing(ev.x, ev.y, 120, 0.55, COLORS.ringLevelUp, 5, false);
        if (ev.archerId === this.playerId) {
          this.addFloater(ev.x, ev.y - 70, `升级！Lv.${ev.level}`, UI.textAccent, 30);
        }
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
      case 'laser': {
        const color = ev.archerId === this.playerId ? 0xff4f8a : 0xff8a8a;
        this.beams.push({
          x1: ev.x1,
          y1: ev.y1,
          x2: ev.x2,
          y2: ev.y2,
          life: 0.22,
          maxLife: 0.22,
          color,
          width: ev.archerId === this.playerId ? 14 : 8,
          jagged: false,
        });
        this.addRing(ev.x2, ev.y2, 30, 0.2, color, 4, false);
        break;
      }
      case 'chain':
        this.beams.push({
          x1: ev.x1,
          y1: ev.y1,
          x2: ev.x2,
          y2: ev.y2,
          life: 0.2,
          maxLife: 0.2,
          color: 0x7fd7ff,
          width: 5,
          jagged: true,
        });
        break;
      case 'chestPickup':
        this.addRing(ev.x, ev.y, 70, 0.4, 0xffd23f, 5, false);
        this.spawnDebris(ev.x, ev.y, 0xffd23f, 14, 1.2);
        break;
      case 'bounty': {
        const target = this.state.archers.find((a) => a.id === ev.archerId);
        if (target) {
          this.addRing(target.x, target.y, 80, 0.5, 0xffd23f, 5, false);
          this.addFloater(target.x, target.y - 76, '悬赏！', UI.textGold, 30);
        }
        break;
      }
      case 'bountyClaimed':
        if (ev.archerId === this.playerId) {
          this.killFlash = Math.max(this.killFlash, 0.3);
          this.killBanner.setText('悬赏达成！');
          this.killBanner.setColor(UI.textGold);
          this.bannerLife = 1.2;
          this.bannerMax = 1.2;
          this.spawnDebris(ev.x, ev.y, 0xffd23f, 16, 1.4);
        }
        break;
      case 'bounce':
        this.addRing(ev.x, ev.y, 20, 0.2, 0xffe27a, 3, false);
        this.spawnDebris(ev.x, ev.y, 0xffe27a, 4, 0.8);
        break;
      case 'bossSpawn':
        this.killBanner.setText(`首领降临！第 ${ev.wave} 波`);
        this.killBanner.setColor('#ff8a5c');
        this.bannerLife = 1.6;
        this.bannerMax = 1.6;
        this.addRing(ev.x, ev.y, 180, 0.6, 0xff8a5c, 8, false);
        this.addRing(ev.x, ev.y, 110, 0.45, 0xffd23f, 5, false);
        this.spawnDebris(ev.x, ev.y, 0xff8a5c, 20, 1.3);
        break;
      case 'bossRing':
        this.addRing(ev.x, ev.y, 110, 0.3, 0xff7a1a, 5, false);
        this.spawnDebris(ev.x, ev.y, 0xffb04a, 6, 0.9);
        break;
      case 'bossKilled':
        this.killBanner.setText(`首领击破！第 ${ev.wave} 波`);
        this.killBanner.setColor(UI.textGold);
        this.bannerLife = 1.5;
        this.bannerMax = 1.5;
        this.addRing(ev.x, ev.y, 210, 0.6, 0xffd23f, 9, false);
        this.addRing(ev.x, ev.y, 140, 0.45, 0xffffff, 5, false);
        this.spawnDebris(ev.x, ev.y, 0xffd23f, 28, 1.5);
        if (ev.archerId === this.playerId) {
          this.killFlash = Math.max(this.killFlash, 0.45);
          this.scene.cameras.main.shake(260, 0.011);
        }
        break;
      case 'chargedShot': {
        // Heavy muzzle burst for the charged arrow + a little camera kick.
        const fx = ev.x + Math.cos(ev.angle) * 42;
        const fy = ev.y + Math.sin(ev.angle) * 42;
        this.addRing(fx, fy, 46 + 30 * ev.charge, 0.2, 0xffd23f, 7, false);
        this.addRing(fx, fy, 26, 0.12, 0xffffff, 4, false);
        this.spawnDebris(fx, fy, 0xffd23f, 8 + Math.round(6 * ev.charge), 1.1);
        if (ev.archerId === this.playerId) this.scene.cameras.main.shake(90, 0.004);
        break;
      }
      case 'melee':
        this.addRing(ev.x, ev.y, 60, 0.2, 0xffe27a, 4, false);
        break;
      case 'parry':
        this.addRing(ev.x, ev.y, ev.reflected ? 46 : 34, 0.22, ev.reflected ? 0xffd23f : 0xffffff, ev.reflected ? 5 : 3, false);
        this.spawnDebris(ev.x, ev.y, ev.reflected ? 0xffd23f : 0xd5dbe8, ev.reflected ? 8 : 5, 1.0);
        break;
      case 'bonusChoice':
        if (ev.archerId === this.playerId) {
          const text =
            ev.source === 'streak'
              ? '连杀奖励！'
              : ev.source === 'timed'
                ? '定时奖励！'
                : ev.source === 'bounty'
                  ? '悬赏奖励！'
                  : ev.source === 'chest'
                    ? '宝箱奖励！'
                    : ev.source === 'boss'
                      ? '首领奖励！'
                      : '复活奖励！';
          this.addFloater(ev.x, ev.y - 96, text, '#ff8a5c', 32);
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
    this.tickMap(this.hitWobble, dtSec);

    // Kill combo counter: ticks down, hides when expired.
    if (this.comboTimer > 0) {
      this.comboTimer -= dtSec;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.combo = 0;
      }
    }
    this.comboPop = Math.max(0, this.comboPop - dtSec);
    if (this.combo >= 2) {
      this.comboText.setVisible(true);
      this.comboText.setText(`连杀 ×${this.combo}`);
      this.comboText.setColor(this.combo >= 8 ? '#ff5a36' : this.combo >= 5 ? '#ff8a3c' : UI.textGold);
      this.comboText.setScale(1 + (this.comboPop / 0.2) * 0.45);
      this.comboText.setAlpha(clamp(this.comboTimer / 0.6, 0, 1));
    } else {
      this.comboText.setVisible(false);
    }

    for (const r of this.rings) r.life -= dtSec;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const bm of this.beams) bm.life -= dtSec;
    this.beams = this.beams.filter((bm) => bm.life > 0);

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

    // Kill banner: pops in big, settles, then fades out.
    if (this.bannerLife > 0) {
      this.bannerLife -= dtSec;
      if (this.bannerLife <= 0) {
        this.killBanner.setVisible(false);
      } else {
        const t = 1 - this.bannerLife / this.bannerMax;
        const pop = t < 0.15 ? 1.5 - (t / 0.15) * 0.5 : 1.0;
        const alpha = clamp(this.bannerLife / (this.bannerMax * 0.35), 0, 1);
        this.killBanner.setVisible(true);
        this.killBanner.setScale(pop);
        this.killBanner.setAlpha(alpha);
      }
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

    // --- Grass patches: soft ground layer under the archers -------------------
    for (const g of this.state.grass) {
      gLow.fillStyle(0x2a1c0c, 0.16);
      gLow.fillRoundedRect(g.x - 2, g.y + 4, g.w + 8, g.h + 8, 34);
      gLow.fillStyle(0x1f6b33, 1);
      gLow.fillRoundedRect(g.x - 4, g.y - 4, g.w + 8, g.h + 8, 34);
      gLow.fillStyle(0x2f8f46, 1);
      gLow.fillRoundedRect(g.x, g.y, g.w, g.h, 30);
      // Leaf clumps with soft highlights.
      for (let k = 0; k < 16; k++) {
        const r1 = Math.abs(Math.sin(g.id * 12.9898 + k * 78.233) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(g.id * 39.346 + k * 11.135) * 24634.6345) % 1;
        const r3 = Math.abs(Math.sin(g.id * 4.898 + k * 53.21) * 13579.2468) % 1;
        const lx = g.x + 24 + r1 * (g.w - 48);
        const ly = g.y + 22 + r2 * (g.h - 42);
        const lr = 13 + r3 * 15;
        gLow.fillStyle(k % 3 === 0 ? 0x3fae58 : k % 3 === 1 ? 0x37a04f : 0x46b862, 1);
        gLow.fillCircle(lx, ly, lr);
        gLow.fillStyle(0x8fe39c, 0.35);
        gLow.fillCircle(lx - lr * 0.3, ly - lr * 0.35, lr * 0.32);
      }
      // Sun-lit top edge.
      gLow.fillStyle(0xb6f0b8, 0.22);
      gLow.fillRoundedRect(g.x + 14, g.y + 6, g.w - 28, 10, 6);
    }

    // --- Golden chests (bonus choice pickups) ---------------------------------
    for (const c of this.state.chests) {
      const pulse = 1 + 0.12 * Math.sin(timeMs * 0.006 + c.id);
      gLow.fillStyle(0xffd23f, 0.22);
      gLow.fillCircle(c.x, c.y, 28 * pulse);
      gLow.lineStyle(3, 0xffe27a, 0.75);
      gLow.strokeCircle(c.x, c.y, 20);
      gLow.fillStyle(0x8a5a2b, 1);
      gLow.fillRoundedRect(c.x - 15, c.y - 10, 30, 22, 5);
      gLow.fillStyle(0xc98a00, 1);
      gLow.fillRoundedRect(c.x - 15, c.y - 10, 30, 8, 4);
      gLow.fillStyle(0xffd23f, 1);
      gLow.fillRoundedRect(c.x - 3.5, c.y - 4, 7, 9, 2);
      gLow.fillStyle(0xffffff, 0.75);
      gLow.fillCircle(c.x - 8, c.y - 6, 2.5);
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
    const levelTexts: { id: number; x: number; y: number; text: string }[] = [];

    for (const a of this.state.archers) {
      const img = this.sprites.get(a.id);
      const label = this.nameTexts.get(a.id);
      if (!a.alive) {
        img?.setVisible(false);
        label?.setVisible(false);
        this.weaponImgs.get(a.id)?.setVisible(false);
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

      // Faint attack-range ring around the player, so the auto-aim reach is visible.
      if (isPlayer && playing) {
        gLow.lineStyle(2.5, 0xffffff, 0.16);
        gLow.strokeCircle(a.x, a.y, AIM_RANGE);
      }

      // Dash afterimages behind a dashing archer.
      if (a.dashTimer > 0) {
        for (let k = 0; k < 3; k++) {
          const back = 16 * (k + 1);
          gLow.fillStyle(0x9fe6ff, 0.3 - k * 0.08);
          gLow.fillCircle(a.x - a.dashX * back, a.y - a.dashY * back, a.radius * (1 - k * 0.18));
        }
      }

      // Ground shadow (low layer, under the sticker image).
      gLow.fillStyle(0x2a1c0c, 0.24);
      gLow.fillEllipse(a.x, a.y + 21, 54 * popScale, 22 * popScale);

      // Hidden archers (standing in grass) are drawn faded.
      const hideUi = a.hidden && !isPlayer;
      if (img) img.setAlpha(a.hidden ? 0.55 : 1);

      // Sticker sprite: faces left/right with the aim direction.
      if (img) {
        img.setVisible(true);
        img.setPosition(a.x, a.y + CHARACTER_FEET_OFFSET + bob * popScale);
        // Hit reaction: quick squash punch + wobble tilt.
        const wobT = this.hitWobble.get(a.id) ?? 0;
        const wobP = wobT > 0 ? wobT / HIT_WOBBLE_TIME : 0;
        img.setScale(SPRITE_BASE_SCALE * (a.radius / ARCHER_RADIUS) * popScale * (1 + 0.14 * wobP));
        img.setRotation(wobP > 0 ? Math.sin((1 - wobP) * Math.PI * 5) * 0.22 * wobP : 0);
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

      // External weapon sprite (e.g. the CC0 frost staff): rotate to the aim direction.
      const wimg = this.weaponImgs.get(a.id);
      if (wimg) {
        const winfo = WEAPON_SPRITES[a.weapon];
        if (winfo) {
          if (wimg.texture.key !== winfo.key) wimg.setTexture(winfo.key);
          wimg.setVisible(true);
          wimg.setOrigin(0.5, winfo.gripY);
          const ws = (winfo.length / wimg.height) * (a.radius / ARCHER_RADIUS) * popScale;
          wimg.setScale(ws);
          wimg.setPosition(
            a.x + Math.cos(a.aimAngle) * winfo.holdDistance * popScale,
            a.y - 6 + Math.sin(a.aimAngle) * winfo.holdDistance * popScale + bob * popScale,
          );
          wimg.setRotation(a.aimAngle + Math.PI / 2);
        } else {
          wimg.setVisible(false);
        }
      }

      const ringY = a.y + RING_OFFSET_Y;

      // Pulsing spawn-protection ring.
      if (a.protection > 0) {
        const pulse = Math.sin(timeMs * 0.02);
        gHigh.lineStyle(4, COLORS.protect, 0.65 + 0.35 * pulse);
        gHigh.strokeCircle(a.x, ringY, RING_BASE_RADIUS * popScale + pulse * 2.5);
      }

      // Dash invulnerability shimmer.
      if (a.dashInvuln > 0) {
        gHigh.lineStyle(4, 0x9fe6ff, 0.85);
        gHigh.strokeCircle(a.x, ringY, RING_BASE_RADIUS * popScale + 5);
      }

      // Shield layers: a translucent cyan bubble that fully wraps the character, one per layer.
      for (let i = 0; i < a.shield; i++) {
        const sr = (RING_BASE_RADIUS - 2) * popScale + i * 6.5;
        gHigh.fillStyle(COLORS.shieldRing, 0.1);
        gHigh.fillCircle(a.x, ringY, sr);
        gHigh.lineStyle(4.2, COLORS.shieldRing, 0.85 - i * 0.14);
        gHigh.strokeCircle(a.x, ringY, sr);
        gHigh.lineStyle(2.4, 0xffffff, 0.55 - i * 0.1);
        gHigh.beginPath();
        gHigh.arc(a.x, ringY, sr - 5, Math.PI * 1.05, Math.PI * 1.45, false);
        gHigh.strokePath();
      }

      // Equipped weapon held toward the aim direction (pulls back on recoil).
      this.drawHeldWeapon(gHigh, a, recoil, timeMs);

      // Melee swing: widening golden slash arc that fades out during the recovery.
      if (a.meleeTimer > 0) {
        const el = MELEE_DURATION - a.meleeTimer;
        const mp = Math.min(1, el / MELEE_DURATION);
        const half = ((MELEE_ARC_DEG * Math.PI) / 180) / 2;
        const mr = 26 + MELEE_RANGE * 0.85 * Math.min(1, mp * 2.5);
        const alpha = Math.max(0, 1 - Math.max(0, mp - 0.35) / 0.65);
        if (alpha > 0.01) {
          gHigh.lineStyle(13, 0xffe27a, 0.45 * alpha);
          gHigh.beginPath();
          gHigh.arc(a.x, a.y - 6, mr, a.meleeAngle - half, a.meleeAngle + half, false);
          gHigh.strokePath();
          gHigh.lineStyle(5, 0xffffff, 0.9 * alpha);
          gHigh.beginPath();
          gHigh.arc(a.x, a.y - 6, mr, a.meleeAngle - half * 0.92, a.meleeAngle + half * 0.92, false);
          gHigh.strokePath();
        }
      }

      // Hidden opponents show no bar / badges / name while in the grass.
      if (hideUi) {
        label?.setVisible(false);
        continue;
      }

      // HP bar: the boss gets one big angry bar with a crown; everyone else gets 20-HP segments.
      const maxHp = Number.isFinite(a.stats.maxHp) && a.stats.maxHp > 0 ? a.stats.maxHp : 100;
      const barY = a.y - HP_BAR_OFFSET_Y - (a.boss ? 30 : 0);
      if (a.boss) {
        const bw = 150;
        const bh = 16;
        const bx = a.x - bw / 2;
        gHigh.fillStyle(COLORS.hpBack, 0.82);
        gHigh.fillRoundedRect(bx - 4, barY - 4, bw + 8, bh + 8, 10);
        const ratio = clamp(a.hp / maxHp, 0, 1);
        gHigh.fillStyle(0xff5a36, 1);
        gHigh.fillRoundedRect(bx, barY, Math.max(6, bw * ratio), bh, 8);
        gHigh.fillStyle(0xffd24a, 0.55);
        gHigh.fillRoundedRect(bx + 4, barY + 2.5, Math.max(0, bw * ratio - 8), 4, 2);
        gHigh.lineStyle(2.5, 0xffd23f, 0.95);
        gHigh.strokeRoundedRect(bx - 4, barY - 4, bw + 8, bh + 8, 10);
        // Crown above the boss bar.
        const cy = barY - 16;
        gHigh.fillStyle(0xffd23f, 1);
        gHigh.fillTriangle(a.x - 16, cy + 8, a.x - 10, cy - 6, a.x - 3, cy + 4);
        gHigh.fillTriangle(a.x, cy + 8, a.x, cy - 10, a.x + 8, cy + 4);
        gHigh.fillTriangle(a.x + 16, cy + 8, a.x + 10, cy - 6, a.x + 3, cy + 4);
        gHigh.fillRect(a.x - 16, cy + 5, 32, 5);
      } else {
        const segCount = Math.max(1, Math.ceil(maxHp / HP_SEG_HP));
        const barW = segCount * HP_SEG_W + (segCount - 1) * HP_SEG_GAP;
        const bx0 = a.x - barW / 2;
        gHigh.fillStyle(COLORS.hpBack, 0.66);
        gHigh.fillRoundedRect(bx0 - 2.5, barY - 2.5, barW + 5, HP_BAR_H + 5, 6);
        const barColor = isPlayer ? COLORS.hpPlayer : COLORS.hpBot;
        const filled = clamp(a.hp / HP_SEG_HP, 0, segCount);
        for (let i = 0; i < segCount; i++) {
          const f = clamp(filled - i, 0, 1);
          if (f <= 0) break;
          const w = HP_SEG_W * f;
          gHigh.fillStyle(barColor, 1);
          gHigh.fillRoundedRect(bx0 + i * (HP_SEG_W + HP_SEG_GAP), barY, Math.max(2, w), HP_BAR_H, Math.min(3.5, w / 2));
        }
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

      // Poison / burn / stun stack dots above the HP bar.
      drawStatusDots(gHigh, a.x, barY - 4, a);

      // Level badge pinned under the archer's feet ("Lv.3" follows the body).
      const badgeY = a.y + 34;
      gHigh.fillStyle(0x2fb7e8, 0.92);
      gHigh.fillRoundedRect(a.x - 17, badgeY, 34, 15, 7);
      gHigh.lineStyle(1.5, 0xffffff, 0.5);
      gHigh.strokeRoundedRect(a.x - 17, badgeY, 34, 15, 7);
      levelTexts.push({ id: a.id, x: a.x, y: badgeY + 7.5, text: `Lv.${a.level}` });

      // Bounty marker: gold ring around the body + spinning gold star above the head.
      if (this.state.bountyId === a.id) {
        const bp = 0.5 + 0.5 * Math.sin(timeMs * 0.008);
        gHigh.lineStyle(4, 0xffd23f, 0.55 + 0.35 * bp);
        gHigh.strokeCircle(a.x, a.y + 6, 40 + bp * 4);
        const sx = a.x;
        const sy = barY - 44;
        const srot = timeMs * 0.004;
        gHigh.fillStyle(0xffd23f, 1);
        for (let k = 0; k < 2; k++) {
          const ang = srot + k * (Math.PI / 2);
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          gHigh.fillTriangle(sx + c * 14, sy + sn * 14, sx - sn * 5, sy + c * 5, sx + sn * 5, sy - c * 5);
          gHigh.fillTriangle(sx - c * 14, sy - sn * 14, sx - sn * 5, sy + c * 5, sx + sn * 5, sy - c * 5);
        }
      }

      // Name label ("你" in green, bots in white; updates when a bot becomes / stops being the boss).
      if (label) {
        label.setVisible(true);
        if (label.text !== a.name) label.setText(a.name);
        label.setPosition(a.x, barY - (a.boss ? 38 : 20));
      }
    }

    // --- Grass front fringe: swaying blades over the archers' feet -----------
    for (const g of this.state.grass) {
      const bladeCount = Math.max(8, Math.round(g.w / 16));
      for (let k = 0; k < bladeCount; k++) {
        const t = (k + 0.5) / bladeCount;
        const bx = g.x + 10 + t * (g.w - 20);
        const edge = Math.min(t, 1 - t) * 2; // 0 at the corners, 1 in the middle
        const baseY = g.y + g.h - 4 - edge * 10;
        const len = 18 + edge * 22;
        const sway = Math.sin(timeMs * 0.0022 + k * 0.8 + g.id * 1.7) * (5 + edge * 3);
        const tipX = bx + sway;
        const tipY = baseY - len;
        const col = k % 3 === 0 ? 0x56c26b : k % 3 === 1 ? 0x3fae58 : 0x2f8f46;
        gHigh.lineStyle(6, col, 0.95);
        gHigh.beginPath();
        gHigh.moveTo(bx, baseY);
        gHigh.lineTo((bx + tipX) / 2 + sway * 0.3, (baseY + tipY) / 2);
        gHigh.lineTo(tipX, tipY);
        gHigh.strokePath();
        gHigh.fillStyle(col, 0.95);
        gHigh.fillCircle(tipX, tipY, 4);
      }
      // Short blades peeking from the top edge for depth.
      for (let k = 0; k < 6; k++) {
        const bx = g.x + 24 + ((k + 0.5) / 6) * (g.w - 48);
        const sway = Math.sin(timeMs * 0.002 + k * 1.1 + g.id) * 4;
        gHigh.lineStyle(4, 0x46b862, 0.85);
        gHigh.lineBetween(bx, g.y + 12, bx + sway, g.y - 2 - (k % 2) * 4);
      }
    }

    // Hidden player hint: one floater when entering grass.
    {
      const pl = this.state.archers.find((a) => a.id === this.playerId);
      const hid = !!pl && pl.alive && pl.hidden;
      if (hid && !this.playerWasHidden && pl) this.addFloater(pl.x, pl.y - 96, '隐蔽中', UI.textHeal, 24);
      this.playerWasHidden = hid;
    }

    // Auto-aim reticle on the player's current target (rotating arc segments).
    if (playing) {
      const pl = this.state.archers.find((a) => a.id === this.playerId);
      const target =
        pl && pl.alive && pl.targetId !== null
          ? (this.state.archers.find((a) => a.id === pl.targetId) ?? null)
          : null;
      if (target && target.alive) {
        const rot = timeMs * 0.003;
        gHigh.lineStyle(3, 0xffe066, 0.85);
        for (let k = 0; k < 4; k++) {
          const start = rot + (k * Math.PI) / 2;
          gHigh.beginPath();
          gHigh.arc(target.x, target.y - 8, 42, start, start + 0.75, false);
          gHigh.strokePath();
        }
      }
    }

    // Level texts (Text objects, batch-updated after the Graphics pass).
    // They live inside the world container so they follow the archer at the same zoom.
    if (this.levelLabels.size === 0) {
      for (const a of this.state.archers) {
        const t = this.scene.add
          .text(0, 0, '', {
            fontFamily: UI.font,
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2a2118',
            strokeThickness: 2.5,
          })
          .setOrigin(0.5, 0.5);
        this.container.add(t);
        this.levelLabels.set(a.id, t);
      }
    }
    for (const [id, t] of this.levelLabels) {
      const entry = levelTexts.find((e) => e.id === id);
      if (entry) {
        t.setVisible(true);
        if (t.text !== entry.text) t.setText(entry.text);
        t.setPosition(entry.x, entry.y);
      } else {
        t.setVisible(false);
      }
    }

    // --- Arrows (above units) ------------------------------------------------
    for (const arrow of this.state.arrows) {
      const len = Math.hypot(arrow.vx, arrow.vy) || 1;
      const dx = arrow.vx / len;
      const dy = arrow.vy / len;
      const px = -dy;
      const py = dx;
      const small = arrow.isSplit;
      const isMine = arrow.ownerId === this.playerId;

      if (arrow.look === 'frost') {
        // Frost orb: rotating snowflake crystal inside a glowing ice ball with a drifting mist trail.
        const color = isMine ? 0x6fd0ff : 0x9fb8ff;
        const pulse = 1 + 0.12 * Math.sin(timeMs * 0.015 + arrow.id);
        const rot = timeMs * 0.006 * (isMine ? 1 : -1);
        for (let k = 0; k < 3; k++) {
          const d = (timeMs * 0.004 + k * 0.33 + arrow.id) % 1;
          const mx = arrow.x - dx * (14 + d * 46) + px * Math.sin(k * 2 + timeMs * 0.004) * 8;
          const my = arrow.y - dy * (14 + d * 46) + py * Math.sin(k * 2 + timeMs * 0.004) * 8;
          gHigh.fillStyle(0xbfefff, 0.3 * (1 - d));
          gHigh.fillCircle(mx, my, 9 * (1 - d * 0.6));
        }
        gHigh.fillStyle(0x6fd0ff, 0.22);
        gHigh.fillCircle(arrow.x, arrow.y, 22 * pulse);
        gHigh.fillStyle(color, 0.95);
        gHigh.fillCircle(arrow.x, arrow.y, 13 * pulse);
        gHigh.fillStyle(0xeafcff, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 8 * pulse);
        gHigh.lineStyle(2.6, 0xffffff, 0.95);
        for (let k = 0; k < 3; k++) {
          const a = rot + (k * Math.PI) / 3;
          const c = Math.cos(a);
          const s2 = Math.sin(a);
          gHigh.lineBetween(arrow.x - c * 11, arrow.y - s2 * 11, arrow.x + c * 11, arrow.y + s2 * 11);
        }
        continue;
      }
      if (arrow.look === 'bolt') {
        // Lightning bolt: layered jagged polyline (glow, colour, white core) with a spark tail.
        const tailX = arrow.x - dx * 34;
        const tailY = arrow.y - dy * 34;
        const color = isMine ? 0xf5d312 : 0xb9a5ff;
        const seed = arrow.id * 1.7;
        const zig = (s: number, t: number): number =>
          (s % 2 === 0 ? 1 : -1) * (7 + 2 * Math.sin(timeMs * 0.04 + seed + s)) * (s === 4 ? 0.3 : 1) * t;
        gHigh.lineStyle(3, color, 0.3);
        gHigh.lineBetween(tailX - dx * 26, tailY - dy * 26, tailX, tailY);
        const layers: [number, number, number][] = [
          [13, color, 0.22],
          [7, color, 1],
          [2.6, 0xffffff, 1],
        ];
        for (const [w, c2, alpha] of layers) {
          gHigh.lineStyle(w, c2, alpha);
          gHigh.beginPath();
          gHigh.moveTo(tailX, tailY);
          for (let s = 1; s <= 4; s++) {
            const t = s / 4;
            const off = zig(s, 1);
            gHigh.lineTo(tailX + dx * 34 * t - dy * off, tailY + dy * 34 * t + dx * off);
          }
          gHigh.strokePath();
        }
        gHigh.fillStyle(color, 0.35);
        gHigh.fillCircle(arrow.x + dx * 8, arrow.y + dy * 8, 12);
        gHigh.fillStyle(0xffffff, 0.95);
        gHigh.fillCircle(arrow.x + dx * 8, arrow.y + dy * 8, 4.5);
        continue;
      }
      if (arrow.look === 'boom') {
        // Spinning boomerang crescent.
        const color = isMine ? 0x38b26c : 0xd94848;
        const spin = timeMs * 0.022 * (arrow.boomPhase === 'out' ? 1 : -1) + arrow.id;
        const r = 15;
        gHigh.fillStyle(color, 0.18);
        gHigh.fillCircle(arrow.x, arrow.y, r + 9);
        gHigh.lineStyle(7, color, 1);
        gHigh.beginPath();
        gHigh.arc(arrow.x, arrow.y, r, spin, spin + Math.PI * 1.05, false);
        gHigh.strokePath();
        gHigh.lineStyle(2.5, 0xfff3c4, 0.95);
        gHigh.beginPath();
        gHigh.arc(arrow.x, arrow.y, r, spin + 0.16, spin + Math.PI * 1.05 - 0.16, false);
        gHigh.strokePath();
        if (arrow.explosive > 0) {
          gHigh.fillStyle(COLORS.ringExplode, 1);
          gHigh.fillCircle(arrow.x + dx * 14, arrow.y + dy * 14, 4.5);
        }
        if (arrow.slow > 0) {
          gHigh.fillStyle(COLORS.frost, 1);
          gHigh.fillCircle(arrow.x - dx * 14, arrow.y - dy * 14, 3.6);
        }
        continue;
      }
      if (arrow.look === 'fireball') {
        // Flaming orb: glow halo, flickering tail flames and a hot white core.
        const flick = Math.sin(timeMs * 0.03 + arrow.id * 1.7);
        const r = 13;
        gHigh.fillStyle(0xff5a1a, 0.28);
        gHigh.fillCircle(arrow.x, arrow.y, r + 6 + flick * 1.5);
        gHigh.fillStyle(0xff7a1a, 0.55);
        gHigh.fillCircle(arrow.x - dx * 15, arrow.y - dy * 15, 8);
        gHigh.fillStyle(0xffa53d, 0.75);
        gHigh.fillCircle(arrow.x - dx * 9, arrow.y - dy * 9, 7.5 + flick);
        gHigh.fillStyle(0xff6a1a, 1);
        gHigh.fillCircle(arrow.x, arrow.y, r);
        gHigh.fillStyle(0xffd24a, 1);
        gHigh.fillCircle(arrow.x - dx * 1.5, arrow.y - dy * 1.5, r * 0.62);
        gHigh.fillStyle(0xfff6d0, 1);
        gHigh.fillCircle(arrow.x - dx * 2.5, arrow.y - dy * 2.5, r * 0.3);
        if (arrow.slow > 0) {
          gHigh.fillStyle(COLORS.frost, 1);
          gHigh.fillCircle(arrow.x + 12, arrow.y - 12, 3.6);
        }
        continue;
      }
      if (arrow.look === 'pellet') {
        // Small shot pellet: hot core with a short grey smoke trail.
        gHigh.lineStyle(4, 0x9aa0a8, 0.35);
        gHigh.lineBetween(arrow.x - dx * 28, arrow.y - dy * 28, arrow.x - dx * 8, arrow.y - dy * 8);
        gHigh.fillStyle(isMine ? 0xffb04a : 0xff8a8a, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 5.5);
        gHigh.fillStyle(0xfff3c4, 1);
        gHigh.fillCircle(arrow.x - dx * 1.5, arrow.y - dy * 1.5, 2.6);
        continue;
      }

      if (arrow.look === 'dart') {
        // Dart: slim cyan blade with a short speed streak.
        const color = isMine ? 0x35c2f0 : 0xff7a7a;
        gHigh.lineStyle(3, color, 0.3);
        gHigh.lineBetween(arrow.x - dx * 34, arrow.y - dy * 34, arrow.x - dx * 10, arrow.y - dy * 10);
        gHigh.lineStyle(5, 0x1c2633, 0.9);
        gHigh.lineBetween(arrow.x - dx * 14, arrow.y - dy * 14, arrow.x + dx * 6, arrow.y + dy * 6);
        gHigh.lineStyle(3, color, 1);
        gHigh.lineBetween(arrow.x - dx * 14, arrow.y - dy * 14, arrow.x + dx * 6, arrow.y + dy * 6);
        gHigh.fillStyle(0xffffff, 1);
        gHigh.fillTriangle(arrow.x + dx * 16, arrow.y + dy * 16, arrow.x - px * 6 + dx * 2, arrow.y - py * 6 + dy * 2, arrow.x + px * 6 + dx * 2, arrow.y + py * 6 + dy * 2);
        continue;
      }
      if (arrow.look === 'javelin') {
        // Javelin: long wooden spear, steel leaf head and a red tassel.
        const wood = isMine ? 0xd9a15e : 0xe8a8a8;
        gHigh.lineStyle(5, 0x1c2633, 0.9);
        gHigh.lineBetween(arrow.x - dx * 34, arrow.y - dy * 34, arrow.x + dx * 12, arrow.y + dy * 12);
        gHigh.lineStyle(3.2, wood, 1);
        gHigh.lineBetween(arrow.x - dx * 34, arrow.y - dy * 34, arrow.x + dx * 12, arrow.y + dy * 12);
        gHigh.fillStyle(0xe5383b, 0.95);
        gHigh.fillTriangle(arrow.x - dx * 30, arrow.y - dy * 30, arrow.x - dx * 30 - px * 8, arrow.y - dy * 30 - py * 8, arrow.x - dx * 36, arrow.y - dy * 36);
        gHigh.fillTriangle(arrow.x - dx * 30, arrow.y - dy * 30, arrow.x - dx * 30 + px * 8, arrow.y - dy * 30 + py * 8, arrow.x - dx * 36, arrow.y - dy * 36);
        gHigh.fillStyle(0xe8edf2, 1);
        gHigh.fillTriangle(arrow.x + dx * 26, arrow.y + dy * 26, arrow.x - px * 8 + dx * 10, arrow.y - py * 8 + dy * 10, arrow.x + px * 8 + dx * 10, arrow.y + py * 8 + dy * 10);
        continue;
      }
      if (arrow.look === 'blowdart') {
        // Blowdart: tiny fast needle with a faint green streak.
        const color = isMine ? 0x7fd84a : 0xffa0a0;
        gHigh.lineStyle(2.5, color, 0.35);
        gHigh.lineBetween(arrow.x - dx * 34, arrow.y - dy * 34, arrow.x - dx * 8, arrow.y - dy * 8);
        gHigh.lineStyle(3, color, 1);
        gHigh.lineBetween(arrow.x - dx * 10, arrow.y - dy * 10, arrow.x + dx * 6, arrow.y + dy * 6);
        gHigh.fillStyle(0xffffff, 1);
        gHigh.fillCircle(arrow.x + dx * 7, arrow.y + dy * 7, 3);
        continue;
      }
      if (arrow.look === 'missile') {
        // Homing missile: rocket body oriented along its velocity with a flickering flame.
        const body = 0x3a4254;
        const nose = isMine ? 0xff5a36 : 0xff8a8a;
        const flick = 0.7 + 0.3 * Math.sin(timeMs * 0.05 + arrow.id);
        // exhaust flame
        gHigh.fillStyle(0xff9a2e, 0.85);
        gHigh.fillTriangle(
          arrow.x - dx * 12,
          arrow.y - dy * 12,
          arrow.x - dx * (26 + 8 * flick) - px * 5,
          arrow.y - dy * (26 + 8 * flick) - py * 5,
          arrow.x - dx * (26 + 8 * flick) + px * 5,
          arrow.y - dy * (26 + 8 * flick) + py * 5,
        );
        gHigh.fillStyle(0xffe27a, 0.95);
        gHigh.fillCircle(arrow.x - dx * 14, arrow.y - dy * 14, 3.4 * flick);
        // body
        gHigh.fillStyle(0x1c2633, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 10);
        gHigh.fillStyle(body, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 8);
        // nose cone
        gHigh.fillStyle(nose, 1);
        gHigh.fillTriangle(arrow.x + dx * 18, arrow.y + dy * 18, arrow.x - px * 8 + dx * 2, arrow.y - py * 8 + dy * 2, arrow.x + px * 8 + dx * 2, arrow.y + py * 8 + dy * 2);
        // fins
        gHigh.fillStyle(nose, 0.9);
        gHigh.fillTriangle(arrow.x - dx * 8, arrow.y - dy * 8, arrow.x - dx * 16 - px * 11, arrow.y - dy * 16 - py * 11, arrow.x - dx * 4 - px * 7, arrow.y - dy * 4 - py * 7);
        gHigh.fillTriangle(arrow.x - dx * 8, arrow.y - dy * 8, arrow.x - dx * 16 + px * 11, arrow.y - dy * 16 + py * 11, arrow.x - dx * 4 + px * 7, arrow.y - dy * 4 + py * 7);
        continue;
      }
      if (arrow.look === 'electro') {
        // Electro orb: slow pulsing blue-violet ball with crackling arcs.
        const color = isMine ? 0x5a8cff : 0xc48cff;
        const pul = 1 + 0.14 * Math.sin(timeMs * 0.02 + arrow.id);
        gHigh.fillStyle(color, 0.22);
        gHigh.fillCircle(arrow.x, arrow.y, 24 * pul);
        gHigh.fillStyle(color, 0.95);
        gHigh.fillCircle(arrow.x, arrow.y, 14 * pul);
        gHigh.fillStyle(0xdce8ff, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 7 * pul);
        gHigh.lineStyle(2.4, 0xeaf2ff, 0.95);
        const fl = Math.sin(timeMs * 0.05 + arrow.id) > 0 ? 1 : -1;
        gHigh.beginPath();
        gHigh.moveTo(arrow.x - px * 12, arrow.y - py * 12);
        gHigh.lineTo(arrow.x + px * 3 * fl, arrow.y + py * 3 * fl);
        gHigh.lineTo(arrow.x + px * 12 * fl - dx * 4, arrow.y + py * 12 * fl - dy * 4);
        gHigh.strokePath();
        gHigh.beginPath();
        gHigh.moveTo(arrow.x + px * 12, arrow.y + py * 12);
        gHigh.lineTo(arrow.x - px * 2 * fl, arrow.y - py * 2 * fl);
        gHigh.lineTo(arrow.x - px * 10 * fl + dx * 4, arrow.y - py * 10 * fl + dy * 4);
        gHigh.strokePath();
        continue;
      }
      if (arrow.look === 'bomb') {
        // Bomb: round black shell with a highlight and a sparkling fuse.
        const pul = 0.75 + 0.25 * Math.sin(timeMs * 0.04 + arrow.id);
        gHigh.fillStyle(0xff9a2e, 0.25 * pul);
        gHigh.fillCircle(arrow.x, arrow.y, 20);
        gHigh.fillStyle(0x1c2633, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 12);
        gHigh.fillStyle(0x3a4254, 1);
        gHigh.fillCircle(arrow.x, arrow.y, 10);
        gHigh.fillStyle(0xffffff, 0.55);
        gHigh.fillCircle(arrow.x - 3.5, arrow.y - 3.5, 3);
        // fuse with sparking tip
        gHigh.lineStyle(2.5, 0xd9a15e, 1);
        gHigh.lineBetween(arrow.x + dx * 8, arrow.y + dy * 8, arrow.x + dx * 18, arrow.y + dy * 18);
        gHigh.fillStyle(0xffd23f, pul);
        gHigh.fillCircle(arrow.x + dx * 19, arrow.y + dy * 19, 3.6);
        gHigh.fillStyle(0xff5a1a, 0.9);
        gHigh.fillCircle(arrow.x + dx * 20, arrow.y + dy * 20, 1.8);
        continue;
      }

      if (arrow.look === 'charged') {
        // Charged arrow: large golden bolt with a white-hot core and a radiant halo.
        const halo = 16 + 4 * Math.sin(timeMs * 0.03 + arrow.id);
        gHigh.lineStyle(7, 0xffd23f, 0.25);
        gHigh.lineBetween(arrow.x - dx * 74, arrow.y - dy * 74, arrow.x - dx * 22, arrow.y - dy * 22);
        gHigh.fillStyle(0xffd23f, 0.28);
        gHigh.fillCircle(arrow.x, arrow.y, halo);
        gHigh.lineStyle(11, 0x1c2633, 0.95);
        gHigh.lineBetween(arrow.x - dx * 30, arrow.y - dy * 30, arrow.x + dx * 12, arrow.y + dy * 12);
        gHigh.lineStyle(7, 0xffd23f, 1);
        gHigh.lineBetween(arrow.x - dx * 30, arrow.y - dy * 30, arrow.x + dx * 12, arrow.y + dy * 12);
        gHigh.lineStyle(2.6, 0xffffff, 0.95);
        gHigh.lineBetween(arrow.x - dx * 28, arrow.y - dy * 28, arrow.x + dx * 8, arrow.y + dy * 8);
        gHigh.fillStyle(0xffffff, 1);
        gHigh.fillTriangle(
          arrow.x + dx * 26,
          arrow.y + dy * 26,
          arrow.x - px * 11 + dx * 8,
          arrow.y - py * 11 + dy * 8,
          arrow.x + px * 11 + dx * 8,
          arrow.y + py * 11 + dy * 8,
        );
        gHigh.fillStyle(0xffd23f, 1);
        gHigh.fillTriangle(
          arrow.x + dx * 20,
          arrow.y + dy * 20,
          arrow.x - px * 6 + dx * 8,
          arrow.y - py * 6 + dy * 8,
          arrow.x + px * 6 + dx * 8,
          arrow.y + py * 6 + dy * 8,
        );
        continue;
      }

      // --- Standard arrow: dark-outlined shaft, white fletching, steel head ----
      const tailLen = small ? 14 : 24;
      const tipLen = small ? 7 : 10;
      const tailX = arrow.x - dx * tailLen;
      const tailY = arrow.y - dy * tailLen;
      const tipX = arrow.x + dx * tipLen;
      const tipY = arrow.y + dy * tipLen;
      const color = isMine ? COLORS.arrowPlayer : COLORS.arrowBot;
      // Fading speed trail behind the arrow.
      gHigh.lineStyle(small ? 4 : 7, color, 0.22);
      gHigh.lineBetween(tailX - dx * (small ? 14 : 30), tailY - dy * (small ? 14 : 30), tailX, tailY);
      // Shaft: dark outline, coloured body, white highlight.
      gHigh.lineStyle(small ? 5 : 7, 0x1c2633, 0.95);
      gHigh.lineBetween(tailX, tailY, tipX, tipY);
      gHigh.lineStyle(small ? 3 : 4.2, color, 1);
      gHigh.lineBetween(tailX, tailY, tipX, tipY);
      gHigh.lineStyle(small ? 1.2 : 1.8, 0xffffff, 0.6);
      gHigh.lineBetween(tailX + dx * 2, tailY + dy * 2, tipX - dx * 2, tipY - dy * 2);
      // Fletching: two white feathers at the tail.
      const fl = small ? 5 : 8;
      gHigh.fillStyle(0xf4f6f8, 0.95);
      gHigh.fillTriangle(
        tailX,
        tailY,
        tailX - dx * fl - px * fl * 0.72,
        tailY - dy * fl - py * fl * 0.72,
        tailX - dx * fl * 0.2,
        tailY - dy * fl * 0.2,
      );
      gHigh.fillTriangle(
        tailX,
        tailY,
        tailX - dx * fl + px * fl * 0.72,
        tailY - dy * fl + py * fl * 0.72,
        tailX - dx * fl * 0.2,
        tailY - dy * fl * 0.2,
      );
      // Steel arrowhead with a coloured glow behind it.
      const head = small ? 6 : 9;
      gHigh.fillStyle(color, 0.3);
      gHigh.fillCircle(tipX + dx * head * 0.4, tipY + dy * head * 0.4, head * 1.5);
      gHigh.fillStyle(0xe8edf2, 1);
      gHigh.fillTriangle(
        tipX + dx * head,
        tipY + dy * head,
        tipX - dx * 2 - px * head * 0.62,
        tipY - dy * 2 - py * head * 0.62,
        tipX - dx * 2 + px * head * 0.62,
        tipY - dy * 2 + py * head * 0.62,
      );
      gHigh.fillStyle(color, 1);
      gHigh.fillTriangle(
        tipX + dx * head * 0.55,
        tipY + dy * head * 0.55,
        tipX - dx * 1 - px * head * 0.3,
        tipY - dy * 1 - py * head * 0.3,
        tipX - dx * 1 + px * head * 0.3,
        tipY - dy * 1 + py * head * 0.3,
      );
      // Mechanic markers near the tail: orange for explosive, cyan for slow.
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

    // --- Spikes (ground pierce waves) ---------------------------------------
    for (const spike of this.state.spikes) {
      const len = Math.hypot(spike.vx, spike.vy) || 1;
      const dx = spike.vx / len;
      const dy = spike.vy / len;
      const px = spike.x;
      const py = spike.y;
      const isMine = spike.ownerId === this.playerId;
      const color = isMine ? COLORS.arrowPlayer : COLORS.arrowBot;
      // Cracked earth shadow under the wave front.
      gHigh.fillStyle(0x2a1c0c, 0.22);
      gHigh.fillEllipse(px, py + 8, 70, 26);
      // Three heavy stone spikes along the wave front: dark base, coloured body, hot core.
      for (const off of [-18, 0, 18]) {
        const cx = px - dy * off;
        const cy = py + dx * off;
        const big = off === 0 ? 1.2 : 0.95;
        const tipX = cx + dx * 24 * big;
        const tipY = cy + dy * 24 * big;
        const baseL = [cx - dy * 10 * big - dx * 6 * big, cy + dx * 10 * big - dy * 6 * big];
        const baseR = [cx + dy * 10 * big - dx * 6 * big, cy - dx * 10 * big - dy * 6 * big];
        // dark outline
        gHigh.fillStyle(0x1c2633, 0.9);
        gHigh.fillTriangle(tipX + dx * 2, tipY + dy * 2, baseL[0] - dx * 2, baseL[1] - dy * 2, baseR[0] - dx * 2, baseR[1] - dy * 2);
        // coloured body
        gHigh.fillStyle(color, 1);
        gHigh.fillTriangle(tipX, tipY, baseL[0], baseL[1], baseR[0], baseR[1]);
        // hot core highlight
        gHigh.fillStyle(0xffffff, 0.85);
        gHigh.fillTriangle(
          tipX + dx * 3,
          tipY + dy * 3,
          cx - dy * 4 * big - dx * 9 * big,
          cy + dx * 4 * big - dy * 9 * big,
          cx + dy * 4 * big - dx * 9 * big,
          cy - dx * 4 * big - dy * 9 * big,
        );
      }
      // Trailing dust wake with flickering grit.
      gHigh.lineStyle(6, 0x7d6341, 0.28);
      gHigh.lineBetween(px - dx * 70, py - dy * 70, px, py);
      gHigh.lineStyle(3, 0xc9a26b, 0.35);
      gHigh.lineBetween(px - dx * 46, py - dy * 46, px, py);
      for (let k = 0; k < 4; k++) {
        const d = (timeMs * 0.012 + k * 0.25 + spike.id) % 1;
        const gx = px - dx * (10 + d * 66) + (-dy) * Math.sin(k * 2.4 + spike.id) * 12;
        const gy = py - dy * (10 + d * 66) + dx * Math.sin(k * 2.4 + spike.id) * 12;
        gHigh.fillStyle(0x8a6a42, 0.6 * (1 - d));
        gHigh.fillCircle(gx, gy, 3.2 * (1 - d * 0.5));
      }
    }

    // --- Beams: laser (layered straight beam) and chain lightning (jagged) ---
    for (const bm of this.beams) {
      const alpha = clamp(bm.life / bm.maxLife, 0, 1);
      const bdx = bm.x2 - bm.x1;
      const bdy = bm.y2 - bm.y1;
      const blen = Math.hypot(bdx, bdy) || 1;
      const nx = -bdy / blen;
      const ny = bdx / blen;
      if (bm.jagged) {
        gHigh.lineStyle(bm.width, bm.color, alpha);
        gHigh.beginPath();
        gHigh.moveTo(bm.x1, bm.y1);
        const segs = 5;
        for (let s2 = 1; s2 < segs; s2++) {
          const tt = s2 / segs;
          const off = (s2 % 2 === 0 ? 1 : -1) * Math.min(14, blen * 0.08);
          gHigh.lineTo(bm.x1 + bdx * tt + nx * off, bm.y1 + bdy * tt + ny * off);
        }
        gHigh.lineTo(bm.x2, bm.y2);
        gHigh.strokePath();
        gHigh.fillStyle(0xffffff, alpha);
        gHigh.fillCircle(bm.x2, bm.y2, 5);
      } else {
        gHigh.lineStyle(bm.width, bm.color, 0.35 * alpha);
        gHigh.lineBetween(bm.x1, bm.y1, bm.x2, bm.y2);
        gHigh.lineStyle(bm.width * 0.5, bm.color, 0.9 * alpha);
        gHigh.lineBetween(bm.x1, bm.y1, bm.x2, bm.y2);
        gHigh.lineStyle(bm.width * 0.22, 0xffffff, alpha);
        gHigh.lineBetween(bm.x1, bm.y1, bm.x2, bm.y2);
        gHigh.fillStyle(0xffffff, alpha);
        gHigh.fillCircle(bm.x2, bm.y2, bm.width * 0.55);
      }
    }

    // --- Screen-space red edge vignette: low-HP pulse + hit flash -------------
    const vg = this.vignette;
    vg.clear();
    if (this.combo >= 2) {
      const cw = 150;
      const cx0 = this.comboText.x - cw / 2;
      vg.fillStyle(0x2a1f14, 0.6);
      vg.fillRoundedRect(cx0 - 2, 281, cw + 4, 10, 5);
      vg.fillStyle(0xffd23f, 0.95);
      vg.fillRoundedRect(cx0, 283, Math.max(2, cw * clamp(this.comboTimer / COMBO_WINDOW, 0, 1)), 6, 3);
    }
    const me = this.state.archers.find((a) => a.id === this.playerId);
    if (me && me.alive) {
      const edge = 64;
      const hpRatio = me.stats.maxHp > 0 ? me.hp / me.stats.maxHp : 1;
      const lowPulse = hpRatio < 0.3 ? 0.16 + 0.1 * Math.sin(timeMs * 0.012) : 0;
      const alpha = Math.max(lowPulse, this.hitFlash * 2.2);
      if (alpha > 0.01) {
        for (let i = 0; i < 6; i++) {
          const a = alpha * (1 - i / 6);
          const t = edge / 6;
          vg.fillStyle(0xff2a2a, a);
          vg.fillRect(0, i * t, GAME_W, t);
          vg.fillRect(0, GAME_H - (i + 1) * t, GAME_W, t);
          vg.fillRect(i * t, 0, t, GAME_H);
          vg.fillRect(GAME_W - (i + 1) * t, 0, t, GAME_H);
        }
      }
      // Gold edge flash when you score a kill.
      const gold = this.killFlash * 1.2;
      if (gold > 0.01) {
        for (let i = 0; i < 6; i++) {
          const a = gold * (1 - i / 6);
          const t = edge / 6;
          vg.fillStyle(0xffd23f, a);
          vg.fillRect(0, i * t, GAME_W, t);
          vg.fillRect(0, GAME_H - (i + 1) * t, GAME_W, t);
          vg.fillRect(i * t, 0, t, GAME_H);
          vg.fillRect(GAME_W - (i + 1) * t, 0, t, GAME_H);
        }
      }
    }
    this.hitFlash = Math.max(0, this.hitFlash - dtSec);
    this.killFlash = Math.max(0, this.killFlash - dtSec * 1.6);
  }

  /** Draws the archer's currently equipped weapon held toward the aim direction (outlined, layered vector art). */
  private drawHeldWeapon(g: Phaser.GameObjects.Graphics, a: Archer, recoil: number, timeMs: number): void {
    if (WEAPON_SPRITES[a.weapon]) return; // drawn as an image texture instead
    const ax = a.x;
    const ay = a.y - 6;
    const ang = a.aimAngle;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    const px = -cy;
    const py = cx;
    const back = recoil * 6;
    const hx = ax + cx * (32 - back);
    const hy = ay + cy * (32 - back);
    const line = (w: number, color: number, alpha: number, x1: number, y1: number, x2: number, y2: number): void => {
      g.lineStyle(w, color, alpha);
      g.lineBetween(x1, y1, x2, y2);
    };
    switch (a.weapon) {
      case 'shotgun': {
        // Wooden stock + twin steel barrels with a gold muzzle band.
        line(14, 0x2a1a0c, 1, ax + cx * 6, ay + cy * 6, ax + cx * 22, ay + cy * 22);
        line(10, 0x8a5a2b, 1, ax + cx * 7, ay + cy * 7, ax + cx * 22, ay + cy * 22);
        line(3, 0xc98a4a, 0.9, ax + cx * 9, ay + cy * 9, ax + cx * 20, ay + cy * 20);
        for (const side of [-1, 1]) {
          const ox = px * 4 * side;
          const oy = py * 4 * side;
          line(8, 0x1c2633, 1, ax + cx * 22 + ox, ay + cy * 22 + oy, hx + cx * 16 + ox, hy + cy * 16 + oy);
          line(5, 0xb8c2cc, 1, ax + cx * 22 + ox, ay + cy * 22 + oy, hx + cx * 16 + ox, hy + cy * 16 + oy);
          line(1.6, 0xffffff, 0.7, ax + cx * 24 + ox, ay + cy * 24 + oy, hx + cx * 15 + ox, hy + cy * 15 + oy);
        }
        line(6, 0xd9a441, 1, hx + cx * 12 - px * 5, hy + cy * 12 - py * 5, hx + cx * 12 + px * 5, hy + cy * 12 + py * 5);
        break;
      }
      case 'fireball': {
        // Gnarled staff with a blazing ember orb and flickering flame tongues.
        line(9, 0x2a1a0c, 1, ax + cx * 12, ay + cy * 12, hx + cx * 12, hy + cy * 12);
        line(5, 0x9a6428, 1, ax + cx * 12, ay + cy * 12, hx + cx * 12, hy + cy * 12);
        const orbX = hx + cx * 18;
        const orbY = hy + cy * 18;
        const flick = 0.75 + 0.25 * Math.sin(timeMs * 0.02 + a.id);
        g.fillStyle(0xff5a1a, 0.28 * flick);
        g.fillCircle(orbX, orbY, 18);
        // flame tongues
        g.fillStyle(0xff8c1a, 0.95);
        const tip1 = 12 + 4 * flick;
        g.fillTriangle(
          orbX + cx * tip1 + px * 4,
          orbY + cy * tip1 + py * 4,
          orbX - px * 4,
          orbY - py * 4,
          orbX + px * 4,
          orbY + py * 4,
        );
        g.fillStyle(0xffb347, 0.9);
        g.fillTriangle(
          orbX + cx * (tip1 - 5) - px * 6,
          orbY + cy * (tip1 - 5) - py * 6,
          orbX - px * 3,
          orbY - py * 3,
          orbX + px * 3,
          orbY + py * 3,
        );
        g.fillStyle(0xff7a1a, 1);
        g.fillCircle(orbX, orbY, 11);
        g.fillStyle(0xffd24a, 1);
        g.fillCircle(orbX, orbY, 7);
        g.fillStyle(0xfff6d0, 1);
        g.fillCircle(orbX - 1.5, orbY - 1.5, 3.4);
        break;
      }
      case 'boomerang': {
        // Heavy bent throwing blade with dark outline, green body and bright edge.
        const bx = hx + cx * 14;
        const by = hy + cy * 14;
        const r = 15;
        g.lineStyle(10, 0x1c2633, 1);
        g.beginPath();
        g.arc(bx, by, r, ang - 1.25, ang + 1.25, false);
        g.strokePath();
        g.lineStyle(6.5, 0x2fa35f, 1);
        g.beginPath();
        g.arc(bx, by, r, ang - 1.2, ang + 1.2, false);
        g.strokePath();
        g.lineStyle(2.2, 0xd9f7e3, 0.95);
        g.beginPath();
        g.arc(bx, by, r, ang - 0.95, ang + 0.95, false);
        g.strokePath();
        g.fillStyle(0xffd23f, 1);
        g.fillCircle(bx, by, 3.2);
        break;
      }
      case 'spike': {
        // Three outlined stone spikes set in the ground ahead.
        g.fillStyle(0x2a1c0c, 0.25);
        g.fillEllipse(ax + cx * 38, ay + cy * 38 + 8, 54, 16);
        for (const off of [-14, 0, 14]) {
          const big = off === 0 ? 1.25 : 1;
          const sx = ax + cx * (38 + Math.abs(off) * 0.15) + px * off;
          const sy = ay + cy * (38 + Math.abs(off) * 0.15) + py * off;
          g.fillStyle(0x1c2633, 1);
          g.fillTriangle(sx - 8 * big, sy + 8, sx + 8 * big, sy + 8, sx, sy - 22 * big);
          g.fillStyle(0x8f9aa8, 1);
          g.fillTriangle(sx - 6 * big, sy + 6, sx + 6 * big, sy + 6, sx, sy - 19 * big);
          g.fillStyle(0xd5dbe3, 0.95);
          g.fillTriangle(sx, sy - 19 * big, sx - 1.8 * big, sy + 4, sx + 1.6 * big, sy + 4);
        }
        break;
      }
      case 'lightning': {
        // Gold-banded rod topped with a crackling electric orb.
        line(9, 0x2a1a0c, 1, ax + cx * 12, ay + cy * 12, hx + cx * 10, hy + cy * 10);
        line(5, 0xb8860b, 1, ax + cx * 12, ay + cy * 12, hx + cx * 10, hy + cy * 10);
        for (let k = 0; k < 3; k++) {
          const d = 16 + k * 5;
          line(4, 0xffe27a, 1, ax + cx * d - px * 5, ay + cy * d - py * 5, ax + cx * d + px * 5, ay + cy * d + py * 5);
        }
        const orbX = hx + cx * 24;
        const orbY = hy + cy * 24;
        const pul = 0.8 + 0.2 * Math.sin(timeMs * 0.03 + a.id);
        g.fillStyle(0xfff3a0, 0.3 * pul);
        g.fillCircle(orbX, orbY, 17);
        g.fillStyle(0xf5d312, 1);
        g.fillCircle(orbX, orbY, 9.5);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(orbX - 1.5, orbY - 1.5, 4);
        const fl = Math.sin(timeMs * 0.05 + a.id * 3) > 0 ? 1 : -1;
        g.lineStyle(2.4, 0xfff6b0, 0.95);
        g.beginPath();
        g.moveTo(orbX, orbY);
        g.lineTo(orbX + px * 10 * fl + cx * 6, orbY + py * 10 * fl + cy * 6);
        g.lineTo(orbX + px * 4 * fl + cx * 15, orbY + py * 4 * fl + cy * 15);
        g.strokePath();
        g.beginPath();
        g.moveTo(orbX, orbY);
        g.lineTo(orbX - px * 9 * fl + cx * 7, orbY - py * 9 * fl + cy * 7);
        g.strokePath();
        break;
      }
      case 'laser': {
        // Sci-fi blaster: dark body, neon energy strip and a glowing pink emitter.
        line(14, 0x1c2633, 1, ax + cx * 12, ay + cy * 12, hx + cx * 10, hy + cy * 10);
        line(9, 0x4a4f66, 1, ax + cx * 13, ay + cy * 13, hx + cx * 10, hy + cy * 10);
        line(2, 0x9aa3c7, 0.8, ax + cx * 15, ay + cy * 15, hx + cx * 8, hy + cy * 8);
        line(3.2, 0xff4f8a, 1, ax + cx * 20, ay + cy * 20, hx + cx * 10, hy + cy * 10);
        line(5, 0x1c2633, 1, ax + cx * 20, ay + cy * 20, ax + cx * 16 + px * 8, ay + cy * 16 + py * 8);
        const emX = hx + cx * 16;
        const emY = hy + cy * 16;
        const pul = 0.6 + 0.4 * Math.sin(timeMs * 0.02 + a.id);
        g.fillStyle(0xff4f8a, 0.4 * pul);
        g.fillCircle(emX, emY, 10);
        g.fillStyle(0xff4f8a, 1);
        g.fillCircle(emX, emY, 5.5);
        g.fillStyle(0xffd0e2, 1);
        g.fillCircle(emX, emY, 2.6);
        break;
      }
      case 'dart': {
        // Slim dagger held forward with a red tassel.
        line(8, 0x1c2633, 1, ax + cx * 16, ay + cy * 16, hx + cx * 14, hy + cy * 14);
        line(4.5, 0xc9d4de, 1, ax + cx * 18, ay + cy * 18, hx + cx * 14, hy + cy * 14);
        g.fillStyle(0xe8edf2, 1);
        g.fillTriangle(hx + cx * 24, hy + cy * 24, hx + cx * 12 - px * 6, hy + cy * 12 - py * 6, hx + cx * 12 + px * 6, hy + cy * 12 + py * 6);
        g.fillStyle(0xe5383b, 0.95);
        g.fillCircle(ax + cx * 16, ay + cy * 16, 3.2);
        break;
      }
      case 'javelin': {
        // Long spear resting forward with a leaf blade.
        line(8, 0x1c2633, 1, ax + cx * 8, ay + cy * 8, hx + cx * 22, hy + cy * 22);
        line(4.5, 0xc98a4a, 1, ax + cx * 8, ay + cy * 8, hx + cx * 22, hy + cy * 22);
        g.fillStyle(0xe8edf2, 1);
        g.fillTriangle(hx + cx * 38, hy + cy * 38, hx + cx * 20 - px * 7, hy + cy * 20 - py * 7, hx + cx * 20 + px * 7, hy + cy * 20 + py * 7);
        g.fillStyle(0xe5383b, 0.95);
        g.fillTriangle(hx + cx * 18, hy + cy * 18, hx + cx * 10 - px * 6, hy + cy * 10 - py * 6, hx + cx * 12, hy + cy * 12);
        break;
      }
      case 'blowdart': {
        // Long green blowgun tube with a dark mouthpiece.
        line(8, 0x1c2633, 1, ax + cx * 10, ay + cy * 10, hx + cx * 22, hy + cy * 22);
        line(4.5, 0x7fb84a, 1, ax + cx * 10, ay + cy * 10, hx + cx * 22, hy + cy * 22);
        line(2, 0xd6f0b0, 0.8, ax + cx * 12, ay + cy * 12, hx + cx * 20, hy + cy * 20);
        g.fillStyle(0x2a1a0c, 1);
        g.fillCircle(hx + cx * 23, hy + cy * 23, 3.4);
        break;
      }
      case 'missile': {
        // Shoulder launcher: dark tube with a red band and yellow open end.
        line(14, 0x1c2633, 1, ax + cx * 8, ay + cy * 8, hx + cx * 14, hy + cy * 14);
        line(9, 0x4a4f66, 1, ax + cx * 9, ay + cy * 9, hx + cx * 14, hy + cy * 14);
        line(6, 0xd65a3a, 1, hx + cx * 6, hy + cy * 6, hx + cx * 11, hy + cy * 11);
        g.fillStyle(0xffd23f, 1);
        g.fillCircle(hx + cx * 16, hy + cy * 16, 4.4);
        break;
      }
      case 'electro': {
        // Crackling blue orb cradled at the hand.
        const orbX = hx + cx * 14;
        const orbY = hy + cy * 14;
        const pul = 0.75 + 0.25 * Math.sin(timeMs * 0.025 + a.id);
        g.fillStyle(0x5a8cff, 0.3 * pul);
        g.fillCircle(orbX, orbY, 16);
        g.fillStyle(0x5a8cff, 1);
        g.fillCircle(orbX, orbY, 9);
        g.fillStyle(0xdce8ff, 1);
        g.fillCircle(orbX - 2, orbY - 2, 4);
        g.lineStyle(2.2, 0xeaf2ff, 0.9);
        g.beginPath();
        g.moveTo(orbX - 12, orbY - 2);
        g.lineTo(orbX - 5, orbY + 3);
        g.lineTo(orbX - 1, orbY - 4);
        g.strokePath();
        break;
      }
      case 'bomb': {
        // Held black bomb with a lit fuse.
        const bx = hx + cx * 12;
        const by = hy + cy * 12;
        g.fillStyle(0x1c2633, 1);
        g.fillCircle(bx, by, 12);
        g.fillStyle(0x3a4254, 1);
        g.fillCircle(bx, by, 9.5);
        g.fillStyle(0xffffff, 0.5);
        g.fillCircle(bx - 3, by - 3, 2.6);
        const pul = 0.7 + 0.3 * Math.sin(timeMs * 0.04 + a.id);
        g.fillStyle(0xffd23f, pul);
        g.fillCircle(bx + cx * 9 - px * 3, by + cy * 9 - py * 3, 3.4);
        break;
      }
      case 'bow':
      default: {
        // Wooden longbow: dark outline, wood limb, highlight, gold grip, pulled string and a nocked arrow.
        const bowDist = 34 - recoil * 5;
        const bx = ax + cx * bowDist;
        const by = ay + cy * bowDist;
        const bowR = 15;
        const a0 = ang - 1.15;
        const a1 = ang + 1.15;
        g.lineStyle(8.5, 0x2f1d0c, 1);
        g.beginPath();
        g.arc(bx, by, bowR, a0, a1, false);
        g.strokePath();
        g.lineStyle(5.5, 0x8a5a2b, 1);
        g.beginPath();
        g.arc(bx, by, bowR, a0, a1, false);
        g.strokePath();
        g.lineStyle(2, 0xd9a15e, 0.95);
        g.beginPath();
        g.arc(bx, by, bowR, a0 + 0.25, a1 - 0.25, false);
        g.strokePath();
        g.fillStyle(0xffd23f, 1);
        g.fillCircle(bx + cx * bowR, by + cy * bowR, 3.6);
        const sx1 = bx + Math.cos(a0) * bowR;
        const sy1 = by + Math.sin(a0) * bowR;
        const sx2 = bx + Math.cos(a1) * bowR;
        const sy2 = by + Math.sin(a1) * bowR;
        const pull = 6 * (1 - recoil);
        g.lineStyle(2, COLORS.bowString, 0.95);
        g.lineBetween(sx1, sy1, bx - cx * pull, by - cy * pull);
        g.lineBetween(bx - cx * pull, by - cy * pull, sx2, sy2);
        if (a.fireCooldown < 0.12 || recoil > 0.4) {
          g.lineStyle(4, 0x1c2633, 0.9);
          g.lineBetween(bx - cx * 8, by - cy * 8, bx + cx * 18, by + cy * 18);
          g.lineStyle(2.2, 0xe8d8b0, 1);
          g.lineBetween(bx - cx * 8, by - cy * 8, bx + cx * 18, by + cy * 18);
          g.fillStyle(0xffffff, 1);
          g.fillTriangle(
            bx + cx * 26,
            by + cy * 26,
            bx + cx * 17 - px * 5,
            by + cy * 17 - py * 5,
            bx + cx * 17 + px * 5,
            by + cy * 17 + py * 5,
          );
        }
        break;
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

  private spawnDebris(x: number, y: number, color: number, count = 12, speedScale = 1): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const a = Math.random() * Math.PI * 2;
      const speed = (130 + Math.random() * 230) * speedScale;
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
