import { lazy, Suspense, type ComponentType } from 'react';

/** Loads a named export on first use, so rarely opened screens stay out of the first download. */
export function lazyNamed<P extends object>(load: () => Promise<Record<string, unknown>>, name: string, fallback: React.ReactNode = null) {
  const Inner = lazy(() => load().then(module => ({ default: module[name] as ComponentType<P> })));
  return function LazyNamed(props: P) {
    return <Suspense fallback={fallback}><Inner {...(props as P & React.JSX.IntrinsicAttributes)} /></Suspense>;
  };
}
