// Matches Calendar usePanelArrival, calendar-overlays.css and closeOverlay.ts.
export const calendarEase = [0.16, 1, 0.3, 1] as const;
export const calendarPanel = {
  initial: { opacity: 0, y: 12, scale: .97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 12, scale: .97, transition: { duration: .09 } },
  transition: { duration: .15, ease: [0.22, 1, 0.36, 1] as const },
};
export const calendarRow = {
  initial: { opacity: 0, x: -8 }, animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -8, transition: { duration: .09 } },
  transition: { duration: .15, ease: 'easeOut' as const },
};
