type HapticWindow = Window & {
  violaTabHaptic?: () => Promise<unknown> | void;
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: { Haptics?: { impact: (options: { style: string }) => Promise<unknown> } };
  };
};

let lastTap = -Infinity;

/** Optional feedback must never delay or interrupt navigation. */
export function navigationHaptic(): void {
  const now = performance.now();
  if (now - lastTap < 80) return;
  lastTap = now;
  const host = window as HapticWindow;
  try {
    if (host.violaTabHaptic) {
      void Promise.resolve(host.violaTabHaptic()).catch(() => {});
    } else if (host.Capacitor?.isNativePlatform?.() && host.Capacitor.Plugins?.Haptics) {
      // Also works with installed Viola builds that predate the named bridge.
      void host.Capacitor.Plugins.Haptics.impact({ style: 'LIGHT' }).catch(() => {});
    } else if (window.matchMedia('(pointer: coarse)').matches) {
      navigator.vibrate?.(10);
    }
  } catch {
    // Unsupported hardware, browser settings, or a disconnected native bridge.
  }
}
