
// Escape cancels the topmost dismissible surface through its existing handler.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const visible = (el: HTMLElement) => el.getClientRects().length > 0;
  const surfaces = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"],.modal,.calendar-day-sheet,#ai-chat-settings')).filter(visible);
  const surface = surfaces.at(-1);
  if (!surface) return;
  const buttons = Array.from(surface.querySelectorAll<HTMLButtonElement>('button')).filter(visible);
  const close = buttons.find(button => /^(close|cancel|dismiss)(\b|$)/i.test(button.getAttribute('aria-label') || button.textContent?.trim() || ''));
  if (close) { event.preventDefault(); close.click(); }
});
