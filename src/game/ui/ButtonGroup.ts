import type Phaser from 'phaser';
import type { Button } from './Button';

export interface ButtonLayer {
  buttons: Button[];
  setVisible(v: boolean): void;
}

/**
 * Routes pointer events to the topmost visible layer of buttons.
 * A layer is "visible" while any of its buttons is visible, so a modal overlay
 * (upgrade cards, pause menu) blocks buttons underneath it.
 */
export class ButtonGroup {
  private readonly layers: ButtonLayer[] = [];
  private hovered: Button | null = null;
  private pressed: Button | null = null;

  constructor(scene: Phaser.Scene) {
    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
  }

  addLayer(buttons: Button[]): ButtonLayer {
    const layer: ButtonLayer = {
      buttons,
      setVisible: (v: boolean) => {
        for (const b of layer.buttons) b.setVisible(v);
      },
    };
    this.layers.push(layer);
    return layer;
  }

  private activeLayer(): ButtonLayer | null {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      if (this.layers[i].buttons.some((b) => b.visible)) return this.layers[i];
    }
    return null;
  }

  private hitTest(px: number, py: number): Button | null {
    const layer = this.activeLayer();
    if (!layer) return null;
    for (let i = layer.buttons.length - 1; i >= 0; i--) {
      if (layer.buttons[i].contains(px, py)) return layer.buttons[i];
    }
    return null;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    const b = this.hitTest(pointer.x, pointer.y);
    if (!b) return;
    this.pressed = b;
    b.setPressed(true);
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const b = this.hitTest(pointer.x, pointer.y);
    if (this.hovered === b) return;
    this.hovered?.setHover(false);
    this.hovered = b;
    b?.setHover(true);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const pressed = this.pressed;
    this.pressed = null;
    if (!pressed) return;
    pressed.setPressed(false);
    if (pressed.contains(pointer.x, pointer.y)) pressed.onClick();
  }
}
