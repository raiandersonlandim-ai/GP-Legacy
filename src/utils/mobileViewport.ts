export interface ViewportInfo {
  width: number;
  height: number;
  isPortrait: boolean;
  isMobileDevice: boolean;
  isMobileLandscape: boolean;
}

const MOBILE_UA_REGEX =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

/**
 * Detects touch phones/tablets without triggering on desktop or notebook PCs
 * (even if a desktop window is resized narrow or on a touchscreen laptop with a fine mouse).
 */
export function isMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const uaMobile = MOBILE_UA_REGEX.test(navigator.userAgent || '');
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const finePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;
  const minDim = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );
  const maxDim = Math.max(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight
  );

  // Desktop/notebook PCs with mouse/trackpad have finePointer and non-mobile UA
  if (finePointer && !uaMobile && maxDim >= 1024) {
    return false;
  }

  if (uaMobile) return true;
  if (coarsePointer && navigator.maxTouchPoints > 0 && minDim <= 900) return true;
  return false;
}

export function getViewportInfo(): ViewportInfo {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      isPortrait: false,
      isMobileDevice: false,
      isMobileLandscape: false,
    };
  }

  const width = window.visualViewport?.width || window.innerWidth;
  const height = window.visualViewport?.height || window.innerHeight;
  const isMobileDevice = isMobileTouchDevice();
  const isPortrait = height > width;
  const isMobileLandscape =
    !isPortrait && (height <= 540 || (isMobileDevice && width < 1024));

  return {
    width,
    height,
    isPortrait,
    isMobileDevice,
    isMobileLandscape,
  };
}

export async function tryLockLandscapeOrientation(
  requestFullscreenFirst = false
): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  try {
    if (requestFullscreenFirst) {
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (!document.fullscreenElement) {
        if (typeof root.requestFullscreen === 'function') {
          await root.requestFullscreen().catch(() => {});
        } else if (typeof root.webkitRequestFullscreen === 'function') {
          await Promise.resolve(root.webkitRequestFullscreen());
        }
      }
    }

    const orientationApi = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;

    if (orientationApi && typeof orientationApi.lock === 'function') {
      await orientationApi.lock('landscape');
      return true;
    }
  } catch {
    // Browsers restrict programmatic orientation lock unless fullscreen or standalone PWA
  }

  return false;
}
