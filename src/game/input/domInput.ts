import Phaser from 'phaser';
import { clientToGame } from '../stage';
import { getStageLayout } from '../stageController';

export interface InputPoint {
  id: number;
  /** Logical game coordinates (0..1600, 0..900), already un-rotated / un-scaled. */
  x: number;
  y: number;
}

export type InputPhase = 'down' | 'move' | 'up';
export type InputListener = (phase: InputPhase, point: InputPoint) => void;

const listeners = new Set<InputListener>();
const active = new Map<number, InputPoint>();
let installed = false;

function emit(phase: InputPhase, id: number, clientX: number, clientY: number): void {
  const g = clientToGame(getStageLayout(), clientX, clientY);
  const point: InputPoint = { id, x: g.x, y: g.y };
  if (phase === 'down') active.set(id, point);
  else if (phase === 'move') {
    if (active.has(id)) active.set(id, point);
  } else active.delete(id);
  for (const l of listeners) l(phase, point);
}

function releaseAll(): void {
  const pressed = [...active.values()];
  active.clear();
  for (const p of pressed) {
    for (const l of listeners) l('up', p);
  }
}

function install(): void {
  if (installed) return;
  installed = true;

  if (typeof PointerEvent !== 'undefined') {
    window.addEventListener('pointerdown', (e) => emit('down', e.pointerId, e.clientX, e.clientY));
    window.addEventListener('pointermove', (e) => emit('move', e.pointerId, e.clientX, e.clientY));
    const onUp = (e: PointerEvent): void => emit('up', e.pointerId, e.clientX, e.clientY);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  } else {
    // Older webviews without Pointer Events: touch + mouse fallback.
    let lastTouchAt = -Infinity;
    const each = (list: TouchList, phase: InputPhase): void => {
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        emit(phase, t.identifier, t.clientX, t.clientY);
      }
    };
    window.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        lastTouchAt = performance.now();
        each(e.changedTouches, 'down');
      },
      { passive: false },
    );
    window.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        each(e.changedTouches, 'move');
      },
      { passive: false },
    );
    const onTouchEnd = (e: TouchEvent): void => each(e.changedTouches, 'up');
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);

    const MOUSE_ID = -1;
    window.addEventListener('mousedown', (e) => {
      if (performance.now() - lastTouchAt < 1000) return;
      emit('down', MOUSE_ID, e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (performance.now() - lastTouchAt < 1000) return;
      emit('move', MOUSE_ID, e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', (e) => {
      if (performance.now() - lastTouchAt < 1000) return;
      emit('up', MOUSE_ID, e.clientX, e.clientY);
    });
  }

  // Pointer Events path also gets compatibility mouse events after touch on some
  // webviews; those are ignored because we only listen to pointer* events there.

  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

/**
 * Subscribes to stage-mapped pointer input (touch/mouse, multi-touch aware).
 * Automatically unsubscribes when the scene shuts down.
 */
export function onInput(scene: Phaser.Scene, listener: InputListener): void {
  install();
  listeners.add(listener);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    listeners.delete(listener);
  });
}
