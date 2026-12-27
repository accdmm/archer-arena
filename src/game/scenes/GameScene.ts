import Phaser from 'phaser';
import { FIXED_DT } from '../../sim/config';
import {
  cancelCharge,
  chooseUpgrade,
  createMatch,
  releaseCharge,
  scoreOf,
  startCharge,
  stepMatch,
  tryDash,
} from '../../sim/match';
import { snapshotMatch } from '../../sim/save';
import type { Difficulty, MatchState, SimEvent } from '../../sim/types';
import { UPGRADE_IDS, UPGRADE_INFO, applyUpgrade, isRareUpgrade, isWeaponUpgrade, weaponOfUpgrade } from '../../sim/upgrades';
import { isMuted, sfx, toggleMuted, unlockAudio } from '../audio/sfx';
import { KeyboardInput } from '../input/KeyboardInput';
import { Joystick } from '../input/Joystick';
import { onInput } from '../input/domInput';
import { WEAPON_LABEL } from '../labels';
import { preloadCharacterSprites } from '../render/archerSprite';
import { preloadWeaponSprites } from '../render/weaponSprites';
import { CheatOverlay } from '../render/CheatOverlay';
import { ATTACK_BTN_R, ATTACK_BTN_X, ATTACK_BTN_Y, DASH_BTN_R, DASH_BTN_X, DASH_BTN_Y, Hud } from '../render/Hud';
import { PauseOverlay } from '../render/PauseOverlay';
import { UpgradeOverlay, drawUpgradeBadge } from '../render/UpgradeOverlay';
import { WorldRenderer } from '../render/WorldRenderer';
import { UI } from '../palette';
import { Button } from '../ui/Button';
import { saveHighScore, saveSnapshot, clearSave } from '../storage';
import { ButtonGroup } from '../ui/ButtonGroup';
import type { ResultSceneData } from './ResultScene';

const STEP_MS = 1000 * FIXED_DT;
const MAX_FRAME_MS = 100;
/** Golden-finger picker: three tabs of large icon cards. */
type CheatTab = 'stat' | 'mech' | 'weapon';
const CHEAT_TABS: { key: CheatTab; label: string }[] = [
  { key: 'stat', label: '属性' },
  { key: 'mech', label: '机制' },
  { key: 'weapon', label: '武器' },
];
const CHEAT_TAB_W = 220;
const CHEAT_TAB_H = 54;
const CHEAT_TAB_Y = 116;
const CHEAT_TAB_GAP = 18;
const CHEAT_COLS = 3;
const CHEAT_W = 460;
const CHEAT_H = 96;
const CHEAT_GAP_X = 24;
const CHEAT_GAP_Y = 10;
const CHEAT_TOP = 196;
const CHEAT_BTN_Y = 756;

export interface GameSceneData {
  difficulty?: Difficulty;
  /** Restored match from a "continue" save; overrides difficulty. */
  restoredState?: MatchState;
  /** Temporary player nickname from the title screen (defaults to 你). */
  playerName?: string;
}

export class GameScene extends Phaser.Scene {
  private difficulty: Difficulty = 'normal';
  private playerName: string | undefined;
  private state!: MatchState;
  private playerId = 0;
  private acc = 0;
  private paused = false;
  private finished = false;

  private world!: WorldRenderer;
  private hud!: Hud;
  private joystick!: Joystick;
  private keyboardInput!: KeyboardInput;
  private upgradeOverlay!: UpgradeOverlay;
  private pauseOverlay!: PauseOverlay;
  private cheatOverlay!: CheatOverlay;
  private cheatTab: CheatTab = 'stat';
  private chargePointerId: number | null = null;
  private chargeSource: 'pointer' | 'key' | null = null;
  /** Brief freeze frame (seconds) after kills / crits for punchier feedback. */
  private hitStop = 0;
  private killCombo = 0;
  private lastKillTime = -99;
  private respawnText!: Phaser.GameObjects.Text;
  private controlHint!: Phaser.GameObjects.Text;
  private pendingRestore: MatchState | null = null;

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    this.difficulty = data.restoredState?.difficulty ?? data.difficulty ?? 'normal';
    this.playerName = data.playerName;
    this.pendingRestore = data.restoredState ?? null;
    this.acc = 0;
    this.paused = false;
    this.finished = false;
  }

  preload(): void {
    preloadCharacterSprites(this);
    preloadWeaponSprites(this);
  }

  create(): void {
    // Same as the ground colour so the overscan edge past the arena border blends in.
    this.cameras.main.setBackgroundColor('#c2a06c');
    const restored = this.pendingRestore;
    if (restored) {
      this.state = restored;
    } else {
      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      this.state = createMatch({ seed, difficulty: this.difficulty, playerName: this.playerName });
    }
    this.pendingRestore = null;
    this.playerId = this.state.archers.find((a) => !a.isBot)?.id ?? 0;
    this.acc = 0;

    this.world = new WorldRenderer(this, this.state);
    const group = new ButtonGroup(this);
    this.hud = new Hud(this, () => this.setPaused(true));
    group.addLayer([this.hud.pauseButton, this.hud.goldenButton]);
    this.joystick = new Joystick(this);
    this.keyboardInput = new KeyboardInput(this);
    this.upgradeOverlay = new UpgradeOverlay(this, group, (index) => this.pickUpgrade(index));
    this.pauseOverlay = new PauseOverlay(this, group, {
      onResume: () => this.setPaused(false),
      onRestart: () => {
        clearSave();
        const name = this.state.archers.find((a) => !a.isBot)?.name;
        this.scene.start('Game', { difficulty: this.difficulty, playerName: name });
      },
      onEnd: () => {
        clearSave();
        this.endMatch();
      },
      onTitle: () => {
        this.saveGame();
        this.scene.start('Menu');
      },
      onToggleSound: () => this.pauseOverlay.setSoundLabel(toggleMuted()),
    });
    this.pauseOverlay.setSoundLabel(isMuted());

    this.cheatOverlay = new CheatOverlay(this, group);
    this.hud.goldenButton.setOnClick(() => this.openCheat());
    onInput(this, (phase, p) => this.onActionInput(phase, p));

    this.respawnText = this.add
      .text(800, 462, '', {
        fontFamily: UI.font,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: UI.textStroke,
        strokeThickness: 10,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(55)
      .setVisible(false);
    this.controlHint = this.add
      .text(800, 852, '拖动左下角摇杆移动 · 自动攻击 · 右下角：攻击键（点按速射 / 按住蓄力）/ 冲刺', {
        fontFamily: UI.font,
        fontSize: '26px',
        fontStyle: 'bold',
        color: UI.text,
        stroke: UI.textStroke,
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(55);

    this.input.once('pointerdown', unlockAudio);
    this.input.keyboard?.once('keydown', unlockAudio);

    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur, this);
    });
  }

  update(time: number, delta: number): void {
    if (this.finished) return;

    // Keyboard shortcuts first so they take effect before any stepping.
    if (this.keyboardInput.pollPause()) {
      if (this.paused) this.setPaused(false);
      else this.setPaused(true);
    }
    if (this.keyboardInput.pollDash()) this.doDash();
    this.pollChargeKey();
    if (this.state.status !== 'playing' && this.chargeSource !== null) this.abortCharge();
    if (this.state.status === 'choosing') {
      const pick = this.keyboardInput.pollNumber();
      if (pick !== null) this.pickUpgrade(pick);
    } else {
      this.keyboardInput.pollNumber(); // discard 1-3 presses made outside the picker
    }

    const frameMs = Math.min(delta, MAX_FRAME_MS);
    let frozen = false;
    if (!this.paused && this.state.status === 'playing') {
      if (this.hitStop > 0) {
        // Hit-stop: brief freeze frame for punchy kills / crits.
        this.hitStop = Math.max(0, this.hitStop - delta / 1000);
        frozen = true;
        this.acc = 0;
      } else {
        const intent = this.readIntent();
        this.acc += frameMs;
        while (this.acc >= STEP_MS && this.state.status === 'playing') {
          stepMatch(this.state, intent);
          this.acc -= STEP_MS;
        }
      }
    } else {
      this.acc = 0;
      this.hitStop = 0;
    }
    this.drainEvents();

    if (this.state.status === 'choosing' && !this.upgradeOverlay.visible) {
      this.joystick.setEnabled(false);
      this.upgradeOverlay.show(this.state);
    }

    const running = !this.paused && this.state.status === 'playing';
    this.world.render(time, running && !frozen ? frameMs / 1000 : 0);
    this.hud.update(this.state);
    this.joystick.draw(time, running);

    // Respawn countdown while the player is down.
    const me = this.state.archers.find((a) => a.id === this.playerId);
    if (me && !me.alive && this.state.status !== 'ended') {
      this.respawnText.setVisible(true);
      this.respawnText.setText(`复活中 ${Math.max(0, me.respawnTimer).toFixed(1)}s`);
    } else {
      this.respawnText.setVisible(false);
    }
    // Short control hint at the start of a match, fading out after a few seconds.
    const hintAlpha = this.state.time < 4 ? 1 : this.state.time < 6 ? 1 - (this.state.time - 4) / 2 : 0;
    this.controlHint.setVisible(hintAlpha > 0 && running);
    this.controlHint.setAlpha(Math.max(0, hintAlpha));

    if (this.state.status === 'ended') this.finish();
  }

  private readIntent(): { x: number; y: number } {
    const j = this.joystick.vector();
    if (j.x !== 0 || j.y !== 0) return j;
    return this.keyboardInput.vector();
  }

  private onBlur(): void {
    if (!this.finished && !this.paused && this.state.status === 'playing') this.setPaused(true);
  }

  private setPaused(p: boolean): void {
    if (this.finished || this.paused === p) return;
    if (p && this.state.status !== 'playing') return;
    if (this.cheatOverlay.visible) return;
    this.paused = p;
    this.acc = 0;
    this.joystick.setEnabled(!p);
    if (p) {
      this.abortCharge();
      this.pauseOverlay.setSoundLabel(isMuted());
      const player = this.state.archers.find((a) => !a.isBot);
      if (player) {
        const secs = Math.floor(this.state.time);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        this.pauseOverlay.setSummary(
          `Lv.${player.level} · 击杀 ${player.kills} · ${mm}:${ss} · 武器：${WEAPON_LABEL[player.weapon] ?? '长弓'}`,
        );
      }
      this.pauseOverlay.show();
    } else {
      this.pauseOverlay.hide();
    }
  }

  private pickUpgrade(index: number): void {
    if (this.state.status !== 'choosing') return;
    chooseUpgrade(this.state, index);
    if (this.state.status === 'choosing') {
      this.upgradeOverlay.show(this.state);
    } else {
      this.upgradeOverlay.hide();
      this.joystick.setEnabled(true);
      this.acc = 0;
    }
  }

  /** Dash skill: short invulnerable burst in the movement (or aim) direction. */
  private doDash(): void {
    if (this.finished || this.paused || this.state.status !== 'playing') return;
    const player = this.state.archers.find((a) => !a.isBot);
    if (player && tryDash(this.state, player)) sfx.dash();
  }

  private player(): MatchState['archers'][number] | undefined {
    return this.state.archers.find((a) => !a.isBot);
  }

  private canUseSkills(): boolean {
    return !this.finished && !this.paused && this.state.status === 'playing' && !this.cheatOverlay.visible;
  }

  /** Pointer input for the two circular action buttons: dash tap + attack (tap = quick shot, hold = charge). */
  private onActionInput(phase: 'down' | 'move' | 'up', p: { id: number; x: number; y: number }): void {
    if (phase === 'down') {
      if (!this.canUseSkills()) return;
      if (Math.hypot(p.x - DASH_BTN_X, p.y - DASH_BTN_Y) <= DASH_BTN_R + 10) {
        this.doDash();
        return;
      }
      if (this.chargeSource !== null) return;
      if (Math.hypot(p.x - ATTACK_BTN_X, p.y - ATTACK_BTN_Y) > ATTACK_BTN_R + 10) return;
      const player = this.player();
      if (player && startCharge(player)) {
        this.chargePointerId = p.id;
        this.chargeSource = 'pointer';
      }
    } else if (phase === 'move') {
      if (p.id !== this.chargePointerId) return;
      // Finger slid off the attack button: cancel without firing.
      if (Math.hypot(p.x - ATTACK_BTN_X, p.y - ATTACK_BTN_Y) > ATTACK_BTN_R + 24) this.abortCharge();
    } else if (p.id === this.chargePointerId) {
      this.chargePointerId = null;
      if (this.chargeSource === 'pointer') {
        this.chargeSource = null;
        const player = this.player();
        if (player && player.charging) releaseCharge(this.state, player);
      }
    }
  }

  /** Held C key = charging; releasing it fires the charged arrow. */
  private pollChargeKey(): void {
    const held = this.keyboardInput.chargeHeld();
    if (held) {
      if (this.chargeSource === null && this.canUseSkills()) {
        const player = this.player();
        if (player && startCharge(player)) this.chargeSource = 'key';
      }
    } else if (this.chargeSource === 'key') {
      this.chargeSource = null;
      const player = this.player();
      if (player && player.charging) releaseCharge(this.state, player);
    }
  }

  /** Cancels an in-progress charge (paused / overlay opened / finger slid off). */
  private abortCharge(): void {
    this.chargePointerId = null;
    this.chargeSource = null;
    const player = this.player();
    if (player && player.charging) cancelCharge(player);
  }

  /** Golden-finger modal: tap a card to grant that upgrade instantly, repeatable. */
  private openCheat(): void {
    if (this.finished || this.state.status === 'ended') return;
    this.abortCharge();
    this.paused = true;
    this.acc = 0;
    this.joystick.setEnabled(false);
    this.cheatOverlay.show(() => this.buildCheatButtons());
  }

  private buildCheatButtons(): Button[] {
    const player = this.state.archers.find((a) => !a.isBot);
    const out: Button[] = [];

    // Tab bar: 属性 / 机制 / 武器.
    const tabTotal = CHEAT_TABS.length * CHEAT_TAB_W + (CHEAT_TABS.length - 1) * CHEAT_TAB_GAP;
    const tabStart = (1600 - tabTotal) / 2;
    CHEAT_TABS.forEach((tab, i) => {
      const active = this.cheatTab === tab.key;
      out.push(
        new Button(this, {
          x: tabStart + i * (CHEAT_TAB_W + CHEAT_TAB_GAP),
          y: CHEAT_TAB_Y,
          w: CHEAT_TAB_W,
          h: CHEAT_TAB_H,
          radius: 16,
          variant: active ? 'primary' : 'light',
          depth: 67,
          lines: [{ text: tab.label, fontSize: 26, color: active ? UI.text : UI.ink, bold: true }],
          onClick: () => {
            this.cheatTab = tab.key;
            this.cheatOverlay.show(() => this.buildCheatButtons());
          },
        }),
      );
    });

    // Cards for the active tab: big tappable cards with the upgrade icon on the left.
    const ids = UPGRADE_IDS.filter((id) => {
      if (this.cheatTab === 'weapon') return isWeaponUpgrade(id);
      if (this.cheatTab === 'stat') return !isWeaponUpgrade(id) && !isRareUpgrade(id);
      return !isWeaponUpgrade(id) && isRareUpgrade(id);
    });
    const gridW = CHEAT_COLS * CHEAT_W + (CHEAT_COLS - 1) * CHEAT_GAP_X;
    const startX = (1600 - gridW) / 2;
    // Tabs with many cards switch to shorter cards so every row still fits above the bottom buttons.
    const compact = ids.length > 12;
    const cardH = compact ? 84 : CHEAT_H;
    const gapY = compact ? 8 : CHEAT_GAP_Y;
    const top = compact ? 190 : CHEAT_TOP;
    ids.forEach((id, i) => {
      const col = i % CHEAT_COLS;
      const row = Math.floor(i / CHEAT_COLS);
      const x = startX + col * (CHEAT_W + CHEAT_GAP_X);
      const y = top + row * (cardH + gapY);
      const owned = player?.stacks[id] ?? 0;
      const weapon = isWeaponUpgrade(id);
      const rare = isRareUpgrade(id);
      const detail = weapon
        ? owned > 0 && player?.weapon === weaponOfUpgrade(id)
          ? '当前已装备，点按可重复切换'
          : '点按切换为该武器'
        : owned > 0
          ? `已有 ${owned} 层，点按 +1`
          : UPGRADE_INFO[id].description.split('\n')[0];
      out.push(
        new Button(this, {
          x,
          y,
          w: CHEAT_W,
          h: cardH,
          radius: 18,
          variant: 'card',
          depth: 67,
          accent: rare ? 0xf0b429 : undefined,
          contentLeft: 100,
          contentRight: 12,
          lines: [
            { text: UPGRADE_INFO[id].name, fontSize: compact ? 22 : 25, color: UI.ink, bold: true },
            { text: detail, fontSize: compact ? 15 : 16, color: UI.inkDim },
          ],
          render: (g, _w, h) => drawUpgradeBadge(g, 50, h / 2, 76, id, rare),
          onClick: () => {
            if (player) {
              applyUpgrade(player, id);
              this.state.events.push({ type: 'upgradeChosen', archerId: player.id, upgrade: id });
            }
            this.cheatOverlay.show(() => this.buildCheatButtons());
          },
        }),
      );
    });

    // Bottom actions.
    out.push(
      new Button(this, {
        x: 800 - 430,
        y: CHEAT_BTN_Y,
        w: 420,
        h: 62,
        radius: 18,
        variant: 'primary',
        depth: 67,
        lines: [{ text: '回满血', fontSize: 26, color: UI.text, bold: true }],
        onClick: () => {
          if (player) {
            const healed = player.stats.maxHp - player.hp;
            player.hp = player.stats.maxHp;
            if (healed > 0.5) {
              this.state.events.push({
                type: 'heal',
                archerId: player.id,
                amount: Math.round(healed),
                x: player.x,
                y: player.y,
              });
            }
          }
          this.closeCheat();
        },
      }),
    );
    out.push(
      new Button(this, {
        x: 800 + 10,
        y: CHEAT_BTN_Y,
        w: 420,
        h: 62,
        radius: 18,
        variant: 'light',
        depth: 67,
        lines: [{ text: '关闭', fontSize: 26, color: UI.ink, bold: true }],
        onClick: () => this.closeCheat(),
      }),
    );
    return out;
  }

  private closeCheat(): void {
    this.cheatOverlay.hide();
    if (this.state.status === 'playing') {
      this.paused = false;
      this.joystick.setEnabled(true);
    }
  }

  private drainEvents(): void {
    const events = this.state.events;
    if (events.length === 0) return;
    for (const ev of events) this.handleEvent(ev);
    events.length = 0;
  }

  private handleEvent(ev: SimEvent): void {
    this.world.handleEvent(ev);
    switch (ev.type) {
      case 'shot': {
        const shooter = this.state.archers.find((a) => a.id === ev.archerId);
        sfx.shoot(ev.archerId === this.playerId, shooter?.weapon ?? 'bow');
        break;
      }
      case 'hit':
        if (ev.archerId === this.playerId) sfx.hurt();
        else if (ev.by === this.playerId) {
          sfx.hit(true, ev.crit === true);
          if (ev.crit === true) this.hitStop = Math.max(this.hitStop, 0.025);
        }
        break;
      case 'kill':
        if (ev.killerId === this.playerId) {
          // Combo pitch rises with rapid kills; each kill adds a tiny hit-stop.
          if (this.state.time - this.lastKillTime <= 3) this.killCombo += 1;
          else this.killCombo = 1;
          this.lastKillTime = this.state.time;
          sfx.kill(1 + Math.min(this.killCombo - 1, 12) * 0.05);
          this.hitStop = Math.max(this.hitStop, 0.05);
        } else {
          sfx.kill();
        }
        if (ev.victimId === this.playerId) sfx.die();
        break;
      case 'bounce':
        sfx.bounce();
        break;
      case 'bossSpawn':
        sfx.bossSpawn();
        this.cameras.main.shake(200, 0.006);
        break;
      case 'bossRing':
        sfx.bossRing();
        break;
      case 'bossKilled':
        sfx.bossDown();
        if (ev.archerId === this.playerId) this.hitStop = Math.max(this.hitStop, 0.12);
        break;
      case 'levelUp':
        if (ev.archerId === this.playerId) sfx.levelUp();
        break;
      case 'pickup':
        if (ev.archerId === this.playerId) sfx.pickup();
        break;
      case 'chargedShot':
        if (ev.archerId === this.playerId) {
          const shooter = this.state.archers.find((a) => a.id === ev.archerId);
          sfx.charged(ev.charge, shooter?.weapon ?? 'bow');
        }
        break;
      case 'melee':
        sfx.melee();
        break;
      case 'parry':
        if (ev.reflected) sfx.parry();
        else sfx.parryBreak();
        break;
      case 'heal':
        if (ev.archerId === this.playerId) sfx.heal();
        break;
      default:
        break;
    }
  }

  private endMatch(): void {
    if (this.state.status === 'ended') return;
    this.state.status = 'ended';
    this.state.events.push({ type: 'matchEnded' });
  }

  private saveGame(): void {
    if (this.finished || this.state.status === 'ended') return;
    try {
      saveSnapshot(snapshotMatch(this.state));
    } catch {
      // Storage full / blocked: continuing is simply unavailable next time.
    }
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    clearSave();
    const player = this.state.archers.find((a) => !a.isBot);
    const score = player ? scoreOf(player) : 0;
    const { best, isNewRecord } = saveHighScore(this.difficulty, score);
    const data: ResultSceneData = {
      difficulty: this.difficulty,
      state: this.state,
      score,
      best,
      isNewRecord,
    };
    this.scene.start('Result', data);
  }
}
