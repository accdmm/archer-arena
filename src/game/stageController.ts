import { computeStageLayout, type StageLayout } from './stage';

let current: StageLayout = computeStageLayout(1600, 900, false);

export function getStageLayout(): StageLayout {
  return current;
}

function canRotate(): boolean {
  try {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const noHoverTouch = window.matchMedia('(hover: none)').matches && navigator.maxTouchPoints > 0;
    return coarse || noHoverTouch;
  } catch {
    return false;
  }
}

const TOAST_SHOW_MS = 4000;

/**
 * Fits the 1600x900 #app stage into the viewport (scaling + centring, and
 * rotating 90° on portrait touch devices). Call once before creating the game.
 */
export function installStage(app: HTMLElement, toast: HTMLElement | null): void {
  let toastTimer = 0;

  const apply = (): void => {
    const vw = window.innerWidth || document.documentElement.clientWidth || 1;
    const vh = window.innerHeight || document.documentElement.clientHeight || 1;
    const layout = computeStageLayout(vw, vh, canRotate());
    current = layout;
    app.style.transform =
      `translate(${layout.tx}px, ${layout.ty}px) rotate(${layout.rotationDeg}deg) scale(${layout.scale})`;

    if (toast) {
      window.clearTimeout(toastTimer);
      if (layout.rotationDeg === 90) {
        toast.classList.remove('hidden');
        toastTimer = window.setTimeout(() => toast.classList.add('hidden'), TOAST_SHOW_MS);
      } else {
        toast.classList.add('hidden');
      }
    }
  };

  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  window.addEventListener('pageshow', apply);
  window.visualViewport?.addEventListener('resize', apply);
  // Some in-app webviews report the new viewport size a little late after rotating.
  window.setTimeout(apply, 300);
  window.setTimeout(apply, 1200);
}

/**
 * Tries to make the device actually landscape (so the soft keyboard pops up horizontally too).
 * Android Chrome only allows orientation locking in fullscreen, so we request fullscreen first
 * on touch devices; resolves true when the orientation lock succeeded. Best-effort only:
 * unsupported browsers (e.g. iOS Safari) resolve false and nothing changes.
 */
export function requestLandscapeOrientation(): Promise<boolean> {
  if (!canRotate()) return Promise.resolve(false);
  const go = (): Promise<boolean> => {
    const so = screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined;
    if (!so || typeof so.lock !== 'function') return Promise.resolve(false);
    try {
      return so.lock('landscape').then(
        () => true,
        () => false,
      );
    } catch {
      return Promise.resolve(false);
    }
  };
  const doc = document as Document & { fullscreenElement?: Element | null; webkitFullscreenElement?: Element | null };
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return go();
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const req = el.requestFullscreen ?? el.webkitRequestFullscreen;
  if (!req) return go();
  try {
    const res = req.call(el) as Promise<void> | undefined;
    if (res && typeof res.then === 'function') {
      return res.then(
        () => go(),
        () => go(),
      );
    }
    return new Promise((resolve) => {
      window.setTimeout(() => {
        void go().then(resolve);
      }, 250);
    });
  } catch {
    return go();
  }
}

/** Locks landscape again whenever fullscreen changes (some browsers drop the lock on transitions). */
export function installOrientationRelock(): void {
  const relock = (): void => {
    const doc = document as Document & { fullscreenElement?: Element | null };
    if (!doc.fullscreenElement) return;
    const so = screen.orientation as unknown as { lock?: (o: string) => Promise<void> } | undefined;
    try {
      const res = so?.lock?.('landscape');
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // ignore
    }
  };
  document.addEventListener('fullscreenchange', relock);
  document.addEventListener('webkitfullscreenchange', relock);
}
