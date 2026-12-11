export type OrientationLockStatus = 'locked' | 'unsupported' | 'denied';

export function isMobileLikeViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const smallSide = Math.min(window.innerWidth, window.innerHeight);
  return hasTouch || smallSide <= 620;
}

export function isPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.visualViewport?.height ?? window.innerHeight;
  const w = window.visualViewport?.width ?? window.innerWidth;
  return h > w && w < 900;
}

export async function tryLockLandscape(): Promise<OrientationLockStatus> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return 'unsupported';
  }
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen().catch(() => {});
    } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen().catch(() => {});
    }
  } catch {
    // Fullscreen optional; still attempt orientation.lock if PWA/Android allows
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape' | 'landscape-primary') => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      return 'locked';
    }
    return 'unsupported';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    return 'unsupported';
  }
}
