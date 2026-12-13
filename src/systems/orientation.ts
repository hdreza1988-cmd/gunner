export type OrientationLockStatus = 'locked' | 'unsupported' | 'denied';

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      StatusBar?: {
        hide?: () => Promise<void>;
        setOverlaysWebView?: (opts: { overlay: boolean }) => Promise<void>;
      };
      NavigationBar?: {
        hide?: () => Promise<void>;
      };
      AndroidFullScreen?: {
        immersiveMode?: () => Promise<void>;
      };
    };
  };
}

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

export async function hideNativeSystemBars(): Promise<void> {
  if (typeof window === 'undefined') return;
  const cap = (window as CapacitorWindow).Capacitor;
  const plugins = cap?.Plugins;
  if (!plugins) return;
  try {
    await plugins.StatusBar?.setOverlaysWebView?.({ overlay: true });
    await plugins.StatusBar?.hide?.();
  } catch {
    // Ignore when native plugin is unavailable
  }
  try {
    await plugins.NavigationBar?.hide?.();
  } catch {
    // Ignore
  }
  try {
    await plugins.AndroidFullScreen?.immersiveMode?.();
  } catch {
    // Ignore
  }
}

export async function tryEnterImmersiveFullscreen(): Promise<OrientationLockStatus> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return 'unsupported';
  }
  await hideNativeSystemBars();

  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions).catch(() => {});
    } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen().catch(() => {});
    }
  } catch {
    // Fullscreen optional; continue with orientation lock attempt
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

export async function tryLockLandscape(): Promise<OrientationLockStatus> {
  return tryEnterImmersiveFullscreen();
}
