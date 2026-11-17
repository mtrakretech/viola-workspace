import { useEffect, useRef, type ReactNode } from 'react';
import { usePresence } from 'motion/react';
import { observeArrival } from '../../lib/observeArrival';

// Calendar overlay open/close and panel-content arrival, retaining DOM through exit.
export function ToolMotionLayer({ children, panelSelector }: { children: ReactNode; panelSelector?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [present, remove] = usePresence();
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const panel = (panelSelector ? element.querySelector(panelSelector) : null) || element.querySelector('dialog, [role="dialog"], section, .fixed > div:first-child') || element.firstElementChild;
    if (!panel) { if (!present) remove?.(); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (!present) remove?.(); return; }
    const animation = panel.animate(present ? [{ opacity: 0, translate: '0 12px', scale: '.97' }, { opacity: 1, translate: '0 0', scale: '1' }] : [{ opacity: 1, translate: '0 0', scale: '1' }, { opacity: 0, translate: '0 12px', scale: '.97' }], { duration: present ? 150 : 90, easing: 'cubic-bezier(.22,1,.36,1)', fill: present ? 'backwards' : 'forwards' });
    const animations = [animation];
    const backdrop = panel.closest('.fixed, .crop-overlay');
    if (backdrop && backdrop !== panel) animations.push(backdrop.animate(present ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: present ? 120 : 90, fill: present ? 'backwards' : 'forwards' }));
    if (!present) void Promise.all(animations.map(item => item.finished.catch(() => {}))).then(() => remove?.());
    return () => animations.forEach(item => item.cancel());
  }, [present, remove, panelSelector]);
  useEffect(() => root.current ? observeArrival(root.current, 'form > label, form > div, header > h2, tbody > tr, .over-task-image') : undefined, []);
  return <div ref={root} className="tool-motion-layer" style={{ display: 'contents' }}>{children}</div>;
}
