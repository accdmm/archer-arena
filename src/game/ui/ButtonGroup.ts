import type Phaser from 'phaser';
import { onInput, type InputPoint } from '../input/domInput';
import type { Button } from './Button';

export interface ButtonLayer {
  buttons: Button[];
  setVisible(v: boolean): void;
}

/**
 * Routes pointer input to the topmost visible layer of buttons.
 * A layer is "visible" while any of its buttons is visible, so a modal overlay
 * (upgrade cards, pause menu) blocks buttons underneath it.
 */
export class ButtonGroup {
  private readonly layers: ButtonLayer[] = [];
  private hovered: Button | null = null;
  private pressed: { id: number; button: Button } | null = null;

  constructor(scene: Phaser.Scene) {
    onInput(scene, (phase, p) => {
      if (phase === 'down') this.onDown(p);
      else if (phase === 'move') this.onMove(p);
      else this.onUp(p);
    });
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

  private onDown(p: InputPoint): void {
    const b = this.hitTest(p.x, p.y);
    if (!b || this.pressed) return;
    this.pressed = { id: p.id, button: b };
    b.setPressed(true);
  }

  private onMove(p: InputPoint): void {
    const b = this.hitTest(p.x, p.y);
    if (this.hovered === b) return;
    this.hovered?.setHover(false);
    this.hovered = b;
    b?.setHover(true);
  }

  private onUp(p: InputPoint): void {
    const pressed = this.pressed;
    if (!pressed || pressed.id !== p.id) return;
    this.pressed = null;
    pressed.button.setPressed(false);
    if (pressed.button.contains(p.x, p.y)) pressed.button.onClick();
  }
}
