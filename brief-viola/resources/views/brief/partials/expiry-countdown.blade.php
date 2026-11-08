<aside class="mx-auto my-4 flex w-full min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-[#fffdf7] to-[#f8f1d9] px-3 py-3 shadow-sm sm:px-5"
    data-expiry-countdown-root data-expires-at="{{ $expiresAtIso }}">
    <div class="min-w-0">
        <p class="text-xs font-bold uppercase tracking-[0.14em] text-amber-800">This link expires</p>
        <p class="mt-1 text-sm font-semibold text-zinc-800" data-expiry-date>{{ $expiryLabel }}</p>
    </div>
    <div class="flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-zinc-900 ring-1 ring-amber-200/80" aria-label="Time remaining">
        <span class="text-xs font-bold uppercase tracking-wide text-zinc-500">Time left</span>
        <span class="font-mono text-sm font-black tabular-nums sm:text-base" data-expiry-remaining aria-live="off">—</span>
    </div>
    <p class="basis-full text-xs text-zinc-500">All times use Asia/Baghdad.</p>
</aside>
<script>
    (() => {
        const root = document.currentScript.previousElementSibling;
        if (!root) return;
        const expiresAt = Date.parse(root.dataset.expiresAt || '');
        const remaining = root.querySelector('[data-expiry-remaining]');
        const date = root.querySelector('[data-expiry-date]');
        if (!Number.isFinite(expiresAt) || !remaining || !date) return;

        try {
            date.textContent = new Intl.DateTimeFormat('en', {
                timeZone: 'Asia/Baghdad', month: 'short', day: 'numeric', year: 'numeric',
                hour: 'numeric', minute: '2-digit'
            }).format(new Date(expiresAt)) + ' · Iraq time';
        } catch (_) {}

        const render = () => {
            const secondsLeft = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
            if (secondsLeft === 0) {
                remaining.textContent = 'Expired';
                root.dataset.expired = 'true';
                return;
            }
            const days = Math.floor(secondsLeft / 86400);
            const hours = Math.floor((secondsLeft % 86400) / 3600);
            const minutes = Math.floor((secondsLeft % 3600) / 60);
            const seconds = secondsLeft % 60;
            remaining.textContent = days > 0
                ? `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
                : `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
        };
        render();
        const timer = window.setInterval(() => {
            render();
            if (remaining.textContent === 'Expired') window.clearInterval(timer);
        }, 1000);
    })();
</script>
