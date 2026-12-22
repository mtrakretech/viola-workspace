/** Viola Workspace says when someone saved a change to the briefs; runs the loader of whatever is on screen. */
export function onLive(run: () => void): () => void {
  const receive = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'viola:live') return;
    if (Array.isArray(event.data.areas) && event.data.areas.includes('logo')) run();
  };
  window.addEventListener('message', receive);
  return () => window.removeEventListener('message', receive);
}
