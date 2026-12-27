import Phaser from 'phaser';
import './style.css';
import { GameScene } from './game/scenes/GameScene';
import { MenuScene } from './game/scenes/MenuScene';
import { ResultScene } from './game/scenes/ResultScene';
import { installOrientationRelock, installStage } from './game/stageController';

// The stage (#app) is transformed with CSS to fit the viewport, rotating 90° on
// portrait touch devices so the game stays landscape even in webviews that
// refuse to rotate (e.g. WeChat's in-app browser). Pointer input is mapped back
// through the same transform in game/input/domInput.ts.
const appEl = document.getElementById('app');
if (appEl) installStage(appEl, document.getElementById('rotate-toast'));
installOrientationRelock();

// `?renderer=canvas` forces the Canvas renderer (useful on software-GL machines / for tests).
const forceCanvas = new URLSearchParams(window.location.search).get('renderer') === 'canvas';

const game = new Phaser.Game({
  type: forceCanvas ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'app',
  width: 1600,
  height: 900,
  backgroundColor: '#0d1117',
  scale: {
    mode: Phaser.Scale.NONE,
  },
  input: {
    activePointers: 4,
  },
  scene: [MenuScene, GameScene, ResultScene],
});

if (import.meta.env.DEV) {
  (window as unknown as { __game?: Phaser.Game }).__game = game;
}
