import Phaser from 'phaser';

type MoveKey = 'w' | 'a' | 's' | 'd' | 'up' | 'down' | 'left' | 'right';

/**
 * Desktop debug input: WASD / arrow keys to move, ESC or P to pause, 1-3 to pick upgrades.
 * One-shot keys are event-driven so a fast tap between two frames is never missed
 * (Phaser's JustDown is cleared by keyup).
 */
export class KeyboardInput {
  private readonly keys: Partial<Record<MoveKey, Phaser.Input.Keyboard.Key>> = {};
  private pauseQueued = false;
  private numberQueued: number | null = null;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    const codes = Phaser.Input.Keyboard.KeyCodes;
    const bind: [MoveKey, number][] = [
      ['w', codes.W],
      ['a', codes.A],
      ['s', codes.S],
      ['d', codes.D],
      ['up', codes.UP],
      ['down', codes.DOWN],
      ['left', codes.LEFT],
      ['right', codes.RIGHT],
    ];
    for (const [name, code] of bind) this.keys[name] = kb.addKey(code);

    const onPause = (): void => {
      this.pauseQueued = true;
    };
    kb.on('keydown-ESC', onPause);
    kb.on('keydown-P', onPause);
    kb.on('keydown-ONE', () => {
      this.numberQueued = 0;
    });
    kb.on('keydown-TWO', () => {
      this.numberQueued = 1;
    });
    kb.on('keydown-THREE', () => {
      this.numberQueued = 2;
    });
  }

  vector(): { x: number; y: number } {
    const down = (name: MoveKey): boolean => this.keys[name]?.isDown ?? false;
    const x = (down('d') || down('right') ? 1 : 0) - (down('a') || down('left') ? 1 : 0);
    const y = (down('s') || down('down') ? 1 : 0) - (down('w') || down('up') ? 1 : 0);
    return { x, y };
  }

  /** True once per ESC / P press. */
  pollPause(): boolean {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }

  /** 0-based upgrade card index pressed since last poll (1/2/3 keys), or null. */
  pollNumber(): number | null {
    const v = this.numberQueued;
    this.numberQueued = null;
    return v;
  }
}
