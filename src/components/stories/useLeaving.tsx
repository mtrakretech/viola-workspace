import { useEffect, useState } from 'react';
import { calm } from './stories';

const TIME = 190;
/** Keeps a page that was just closed on screen for a moment, so it can move away instead of vanishing. */
export function useLeaving<T>(value: T | null | false | undefined): [T | null, boolean] {
  const now = value || null;
  const [state, setState] = useState<{ value: T | null; old: T | null }>({ value: now, old: null });
  if (state.value !== now) setState({ value: now, old: now || calm() ? null : state.value });
  useEffect(() => {
    if (!state.old) return;
    const timer = window.setTimeout(() => setState(current => ({ ...current, old: null })), TIME);
    return () => window.clearTimeout(timer);
  }, [state.old]);
  return [now ?? (state.value === now ? state.old : null), !now];
}
export function Leaving({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <div className={`st-pages${on ? ' is-leaving' : ''}`} inert={on}>{children}</div>;
}
