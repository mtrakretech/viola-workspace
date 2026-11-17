import { useEffect, type RefObject } from 'react';

// Calendar usePanelArrival's inner summary sequence, applied to profile card contents.
export function useProfileContentMotion(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!root.current || !('IntersectionObserver' in window)) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const seen = new WeakSet<Element>();
    const running = new Set<Animation>();
    let active = true;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      if (preference.matches) return;
      void document.fonts.ready.then(() => {
        if (!active || preference.matches || !entry.target.isConnected) return;
        entry.target.querySelectorAll('.profile-action-icon, .profile-action-copy > strong, .profile-action-copy > small, .settings-entry-icon, .settings-entry-copy > strong, .settings-entry-copy > small').forEach((part, index) => {
          const animation = part.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: 160 + index * 65, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
          running.add(animation);
          void animation.finished.catch(() => {}).then(() => running.delete(animation));
        });
      });
    }), { threshold: .08 });
    const watch = () => root.current?.querySelectorAll('.profile-action, .settings-entry').forEach(card => {
      if (seen.has(card)) return;
      seen.add(card);
      observer.observe(card);
    });
    const mutations = new MutationObserver(watch);
    watch();
    mutations.observe(root.current, { childList: true, subtree: true });
    const cancel = () => { if (preference.matches) running.forEach(animation => animation.cancel()); };
    preference.addEventListener('change', cancel);
    return () => { active = false; observer.disconnect(); mutations.disconnect(); running.forEach(animation => animation.cancel()); preference.removeEventListener('change', cancel); };
  }, [root]);
}
