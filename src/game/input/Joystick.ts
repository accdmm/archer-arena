import type Phaser from 'phaser';
import { onInput, type InputPoint } from './domInput';

export const JOYSTICK_BASE_X = 172;
export const JOYSTICK_BASE_Y = 712;
const BASE_R = 96;
const KNOB_R = 44;
const MAX_TRAVEL = 72;
const DEADZONE = 10;
/** Touch zone: the whole bottom-left region, much larger than the visible base. */
const ZONE_MAX_X = 760;
const ZONE_MIN_Y = 330;

/**
 * Fixed bottom-left virtual joystick. Any touch in the bottom-left zone
 * activates it; the knob follows the finger clamped to MAX_TRAVEL.
 */
export class Joystick {
  private readonly g: Phaser.GameObjects.Graphics;
  private pointerId: number | null = null;
  private vx = 0;
  private vy = 0;
  private knobX = JOYSTICK_BASE_X;
  private knobY = JOYSTICK_BASE_Y;
  private enabled = true;
  private active = false;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(40);
    onInput(scene, (phase, p) => {
      if (phase === 'down') this.onDown(p);
      else if (phase === 'move') this.onMove(p);
      else this.onUp(p);
    });
  }

  setEnabled(v: boolean): void {
    this.enabled = v;
    if (!v) this.release();
  }

  vector(): { x: number; y: number } {
    return { x: this.vx, y: this.vy };
  }

  draw(_timeMs: number, visible: boolean): void {
    const g = this.g;
    g.clear();
    if (!visible) return;

    // Translucent double ring, after the reference game's virtual stick.
    g.fillStyle(0xffffff, this.active ? 0.14 : 0.1);
    g.fillCircle(JOYSTICK_BASE_X, JOYSTICK_BASE_Y, BASE_R);
    g.lineStyle(6, 0xffffff, this.active ? 0.5 : 0.38);
    g.strokeCircle(JOYSTICK_BASE_X, JOYSTICK_BASE_Y, BASE_R);
    g.lineStyle(3, 0xffffff, 0.22);
    g.strokeCircle(JOYSTICK_BASE_X, JOYSTICK_BASE_Y, BASE_R * 0.62);

    // Four outward chevrons on the rim.
    g.lineStyle(5, 0xffffff, this.active ? 0.55 : 0.4);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const tipX = JOYSTICK_BASE_X + c * (BASE_R - 15);
      const tipY = JOYSTICK_BASE_Y + s * (BASE_R - 15);
      const w1x = JOYSTICK_BASE_X + c * (BASE_R - 33) - s * 10;
      const w1y = JOYSTICK_BASE_Y + s * (BASE_R - 33) + c * 10;
      const w2x = JOYSTICK_BASE_X + c * (BASE_R - 33) + s * 10;
      const w2y = JOYSTICK_BASE_Y + s * (BASE_R - 33) - c * 10;
      g.beginPath();
      g.moveTo(w1x, w1y);
      g.lineTo(tipX, tipY);
      g.lineTo(w2x, w2y);
      g.strokePath();
    }

    // Knob.
    g.fillStyle(0x1b2634, 0.35);
    g.fillCircle(this.knobX, this.knobY + 4, KNOB_R + 2);
    g.fillStyle(0xffffff, this.active ? 0.92 : 0.68);
    g.fillCircle(this.knobX, this.knobY, KNOB_R);
    g.lineStyle(3, 0xffffff, 0.95);
    g.strokeCircle(this.knobX, this.knobY, KNOB_R);
  }

  private release(): void {
    this.pointerId = null;
    this.vx = 0;
    this.vy = 0;
    this.active = false;
    this.knobX = JOYSTICK_BASE_X;
    this.knobY = JOYSTICK_BASE_Y;
  }

  private onDown(p: InputPoint): void {
    if (!this.enabled || this.pointerId !== null) return;
    if (p.x > ZONE_MAX_X || p.y < ZONE_MIN_Y) return;
    this.pointerId = p.id;
    this.active = true;
    this.updateFromPoint(p);
  }

  private onMove(p: InputPoint): void {
    if (p.id !== this.pointerId) return;
    this.updateFromPoint(p);
  }

  private onUp(p: InputPoint): void {
    if (p.id !== this.pointerId) return;
    this.release();
  }

  private updateFromPoint(p: InputPoint): void {
    let dx = p.x - JOYSTICK_BASE_X;
    let dy = p.y - JOYSTICK_BASE_Y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_TRAVEL) {
      dx = (dx / dist) * MAX_TRAVEL;
      dy = (dy / dist) * MAX_TRAVEL;
    }
    this.knobX = JOYSTICK_BASE_X + dx;
    this.knobY = JOYSTICK_BASE_Y + dy;
    if (dist < DEADZONE) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    this.vx = dx / MAX_TRAVEL;
    this.vy = dy / MAX_TRAVEL;
  }
}
