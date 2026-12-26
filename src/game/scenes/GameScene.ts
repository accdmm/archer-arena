import Phaser from 'phaser';
import { FIXED_DT } from '../../sim/config';
import { chooseUpgrade, createMatch, scoreOf, stepMatch } from '../../sim/match';
import type { Difficulty, MatchState, SimEvent } from '../../sim/types';
import { isMuted, sfx, toggleMuted, unlockAudio } from '../audio/sfx';
import { KeyboardInput } from '../input/KeyboardInput';
import { Joystick } from '../input/Joystick';
import { preloadCharacterSprites } from '../render/archerSprite';
import { Hud } from '../render/Hud';
import { PauseOverlay } from '../render/PauseOverlay';
import { UpgradeOverlay } from '../render/UpgradeOverlay';
import { WorldRenderer } from '../render/WorldRenderer';
import { saveHighScore } from '../storage';
import { ButtonGroup } from '../ui/ButtonGroup';
import type { ResultSceneData } from './ResultScene';

const STEP_MS = 1000 * FIXED_DT;
const MAX_FRAME_MS = 100;

export interface GameSceneData {
  difficulty?: Difficulty;
}

export class GameScene extends Phaser.Scene {
  private difficulty: Difficulty = 'normal';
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

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    this.difficulty = data.difficulty ?? 'normal';
    this.acc = 0;
    this.paused = false;
    this.finished = false;
  }

  preload(): void {
    preloadCharacterSprites(this);
  }

  create(): void {
    // Same as the ground colour so the overscan edge past the arena border blends in.
    this.cameras.main.setBackgroundColor('#c2a06c');
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.state = createMatch({ seed, difficulty: this.difficulty });
    this.playerId = this.state.archers.find((a) => !a.isBot)?.id ?? 0;
    this.acc = 0;

    this.world = new WorldRenderer(this, this.state);
    const group = new ButtonGroup(this);
    this.hud = new Hud(this, () => this.setPaused(true));
    group.addLayer([this.hud.pauseButton]);
    this.joystick = new Joystick(this);
    this.keyboardInput = new KeyboardInput(this);
    this.upgradeOverlay = new UpgradeOverlay(this, group, (index) => this.pickUpgrade(index));
    this.pauseOverlay = new PauseOverlay(this, group, {
      onResume: () => this.setPaused(false),
      onRestart: () => this.scene.start('Game', { difficulty: this.difficulty }),
      onTitle: () => this.scene.start('Menu'),
      onToggleSound: () => this.pauseOverlay.setSoundLabel(toggleMuted()),
    });
    this.pauseOverlay.setSoundLabel(isMuted());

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
    if (this.state.status === 'choosing') {
      const pick = this.keyboardInput.pollNumber();
      if (pick !== null) this.pickUpgrade(pick);
    } else {
      this.keyboardInput.pollNumber(); // discard 1-3 presses made outside the picker
    }

    const frameMs = Math.min(delta, MAX_FRAME_MS);
    if (!this.paused && this.state.status === 'playing') {
      const intent = this.readIntent();
      this.acc += frameMs;
      while (this.acc >= STEP_MS && this.state.status === 'playing') {
        stepMatch(this.state, intent);
        this.acc -= STEP_MS;
      }
    } else {
      this.acc = 0;
    }
    this.drainEvents();

    if (this.state.status === 'choosing' && !this.upgradeOverlay.visible) {
      this.joystick.setEnabled(false);
      this.upgradeOverlay.show(this.state);
    }

    const running = !this.paused && this.state.status === 'playing';
    this.world.render(time, running ? frameMs / 1000 : 0);
    this.hud.update(this.state);
    this.joystick.draw(time, running);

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
    this.paused = p;
    this.acc = 0;
    this.joystick.setEnabled(!p);
    if (p) {
      this.pauseOverlay.setSoundLabel(isMuted());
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

  private drainEvents(): void {
    const events = this.state.events;
    if (events.length === 0) return;
    for (const ev of events) this.handleEvent(ev);
    events.length = 0;
  }

  private handleEvent(ev: SimEvent): void {
    this.world.handleEvent(ev);
    switch (ev.type) {
      case 'shot':
        sfx.shoot(ev.archerId === this.playerId);
        break;
      case 'hit':
        if (ev.archerId === this.playerId || ev.by === this.playerId) sfx.hit();
        break;
      case 'kill':
        sfx.kill();
        if (ev.victimId === this.playerId) sfx.die();
        break;
      case 'levelUp':
        if (ev.archerId === this.playerId) sfx.levelUp();
        break;
      default:
        break;
    }
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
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
