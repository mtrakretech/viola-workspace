import { useLayoutEffect, useState, type ComponentType } from 'react';

/**
 * Loads a named export on first use, so rarely opened screens stay out of the first download.
 * Not React.lazy on purpose: React keeps a waiting screen for at least 300 ms, even when the file is already here.
 * After preload() the first opening is as quick as every other one.
 */
export function lazyNamed<P extends object>(load: () => Promise<Record<string, unknown>>, name: string, fallback: React.ReactNode = null) {
  let ready: ComponentType<P> | undefined;
  const get = () => load().then(module => { ready = module[name] as ComponentType<P>; });
  function LazyNamed(props: P) {
    const [, arrived] = useState(false);
    const [failed, setFailed] = useState<{ reason: unknown } | null>(null);
    useLayoutEffect(() => {
      if (ready) return;
      let here = true;
      get().then(() => { if (here) arrived(true); }, reason => { if (here) setFailed({ reason }); });
      return () => { here = false; };
    }, []);
    if (failed) throw failed.reason; // For the error screen around it.
    const View = ready;
    return View ? <View {...props} /> : <>{fallback}</>;
  }
  /** Fetches it ahead, without showing anything. */
  LazyNamed.preload = () => { if (!ready) void get().catch(() => {}); };
  return LazyNamed;
}
