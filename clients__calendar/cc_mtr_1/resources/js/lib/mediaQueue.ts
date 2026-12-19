// Shared hosting limits database connections, and every thumbnail request needs one.
// LIMIT caps how many load at once. The host also refuses more than 20 new connections per second
// for the whole account, and quick images finish fast enough to pass that, so starts are paced too.
const LIMIT = 3;
const BURST = 6;
const REFILL_MS = 150;
let active = 0;
let tokens = BURST;
let refilledAt = Date.now();
let timer: ReturnType<typeof setTimeout> | undefined;
const waiting: Array<() => void> = [];

function pump() {
    const now = Date.now();
    const earned = Math.max(0, Math.floor((now - refilledAt) / REFILL_MS));
    tokens = Math.min(BURST, tokens + earned);
    refilledAt = tokens === BURST ? now : refilledAt + earned * REFILL_MS;
    while (active < LIMIT && tokens > 0 && waiting.length) {
        tokens--;
        waiting.shift()!();
    }
    if (active < LIMIT && waiting.length && timer === undefined) {
        timer = setTimeout(() => { timer = undefined; pump(); }, Math.max(1, refilledAt + REFILL_MS - now));
    }
}

export function acquireMediaSlot(): Promise<() => void> {
    return new Promise(resolve => {
        waiting.push(() => {
            active++;
            let released = false;
            resolve(() => {
                if (released) return;
                released = true;
                active--;
                pump();
            });
        });
        pump();
    });
}
