// Shared hosting limits simultaneous database connections, and every image request needs one.
// Loading a few images at a time keeps big galleries from failing with 500s.
const LIMIT = 4;
let active = 0;
const waiting: Array<() => void> = [];

export function acquireImageSlot(): Promise<() => void> {
  return new Promise(resolve => {
    const grant = () => {
      active++;
      let released = false;
      resolve(() => {
        if (released) return;
        released = true;
        active--;
        waiting.shift()?.();
      });
    };
    if (active < LIMIT) grant(); else waiting.push(grant);
  });
}
