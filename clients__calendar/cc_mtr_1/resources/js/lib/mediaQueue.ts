// Each thumbnail request needs a database connection, and shared hosting allows only a few at once.
const LIMIT = 3;
let active = 0;
const waiting: Array<() => void> = [];

export function acquireMediaSlot(): Promise<() => void> {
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
