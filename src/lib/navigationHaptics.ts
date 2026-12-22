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

/** Feedback for something that happened: "light" for a touch, "success" for posted, liked, commented or a new comment. */
export function haptic(kind: 'light' | 'success' = 'light'): void {
  const host = window as HapticWindow;
  try {
    const native = host.Capacitor?.isNativePlatform?.() ? host.Capacitor.Plugins?.Haptics : undefined;
    const tap = (style: string) => {
      if (native) void native.impact({ style }).catch(() => {});
      else if (host.violaTabHaptic) void Promise.resolve(host.violaTabHaptic()).catch(() => {});
    };
    if (native || host.violaTabHaptic) {
      tap(kind === 'success' ? 'MEDIUM' : 'LIGHT');
      if (kind === 'success') window.setTimeout(() => tap('HEAVY'), 110);
    } else if (window.matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(kind === 'success' ? [18, 70, 28] : 10);
  } catch { /* Not supported here. */ }
}
