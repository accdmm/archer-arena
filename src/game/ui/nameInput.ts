import { requestLandscapeOrientation } from '../stageController';

let currentName = '';
let confirmHandler: ((name: string) => void) | null = null;

/** Temporary nickname typed in the start popup (empty = default 你). */
export function getPlayerName(): string {
  return currentName.trim();
}

function ensureElements(): { backdrop: HTMLElement; popup: HTMLElement; input: HTMLInputElement } | null {
  const app = document.getElementById('app');
  if (!app) return null;
  let backdrop = document.getElementById('name-backdrop') as HTMLElement | null;
  let popup = document.getElementById('name-popup') as HTMLElement | null;
  if (!backdrop || !popup) {
    backdrop = document.createElement('div');
    backdrop.id = 'name-backdrop';
    popup = document.createElement('div');
    popup.id = 'name-popup';
    popup.innerHTML =
      '<h2>输入你的名字</h2>' +
      '<p>临时昵称，只在这局里显示；留空则叫「你」</p>' +
      '<input id="player-name-input" type="text" maxlength="8" autocomplete="off" placeholder="输入昵称" />' +
      '<button id="player-name-start" type="button">开始游戏</button>';
    app.appendChild(backdrop);
    app.appendChild(popup);
    // Swallow pointer events so the menu buttons underneath never receive them.
    const swallow = (e: Event): void => e.stopPropagation();
    backdrop.addEventListener('pointerdown', swallow);
    popup.addEventListener('pointerdown', swallow);
    const input = popup.querySelector('input') as HTMLInputElement;
    input.addEventListener('input', () => {
      currentName = input.value;
    });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') confirm();
    });
    const btn = popup.querySelector('button') as HTMLButtonElement;
    btn.addEventListener('click', () => confirm());
  }
  const input = popup.querySelector('input') as HTMLInputElement;
  return { backdrop, popup, input };
}

function confirm(): void {
  const handler = confirmHandler;
  closeNamePopup();
  if (handler) handler(getPlayerName());
}

/**
 * White themed popup shown in the middle of the stage when a difficulty card is tapped:
 * asks for a temporary nickname (real <input> so Chinese IME works), then starts the match.
 */
export function openNamePopup(onConfirm: (name: string) => void): void {
  const els = ensureElements();
  if (!els) {
    onConfirm(getPlayerName());
    return;
  }
  confirmHandler = onConfirm;
  els.input.value = currentName;
  els.backdrop.style.display = 'block';
  els.popup.style.display = 'block';
  // On phones make sure the OS is in landscape before the IME keyboard opens, so the
  // keyboard shows horizontally as well (best effort, requires the card tap as gesture).
  requestLandscapeOrientation();
  // Focus so desktop users can type right away (touch devices open the keyboard).
  requestLandscapeOrientation().then((locked) => {
    const popup = document.getElementById('name-popup') as HTMLElement | null;
    window.setTimeout(
      () => {
        if (popup && popup.style.display !== 'none') els.input.focus({ preventScroll: true });
      },
      locked ? 400 : 40,
    );
  });
}

export function closeNamePopup(): void {
  confirmHandler = null;
  const backdrop = document.getElementById('name-backdrop') as HTMLElement | null;
  const popup = document.getElementById('name-popup') as HTMLElement | null;
  const input = document.getElementById('player-name-input') as HTMLInputElement | null;
  if (backdrop) backdrop.style.display = 'none';
  if (popup) popup.style.display = 'none';
  if (input) input.blur();
}
