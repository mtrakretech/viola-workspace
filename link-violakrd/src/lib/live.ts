/** Viola Workspace says when someone saved a bio page. */
export function onLive(run: () => void): () => void {
  const receive = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== "viola:live") return;
    if (Array.isArray(event.data.areas) && event.data.areas.includes("bio")) run();
  };
  window.addEventListener("message", receive);
  return () => window.removeEventListener("message", receive);
}
