<?php

namespace App\Support;

use Generator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;

/**
 * The files of the chats in the outside store. Nothing else knows about it. A small program talks to it (put, get, check, drop);
 * this server is the shelf: a file lies here while it is new, and leaves only when its copy was looked at within the last day.
 */
final class ChatVault
{
    private const MB = 1048576;
    private const GB = 1073741824;
    /** So many programs at once may fetch. The host allows few. */
    private const GETS = 4;
    /** Files above this wait while the shelf is full. */
    public const LARGE = 100 * self::MB;
    private const PAUSE = 'chat-files:pause'; private const FULL = 'chat-files:full';
    private const TOLD_TO_WAIT = 4;
    private const GOOD = ['tries' => 0, 'try_at' => null, 'failing_since' => null, 'alerted' => false, 'last_error' => null];

    private static function set(string $name): mixed { return config("services.chat_files.$name"); }

    public static function isReady(): bool
    {
        return is_string(self::set('program')) && is_executable(self::set('program')) && is_string(self::set('home')) && is_dir(self::set('home'));
    }

    /** What the program finds around it: its folder, and few threads, as the host counts them too. */
    private static function surroundings(): array { return ['VAULT_HOME' => self::set('home'), 'GOMAXPROCS' => '2']; }

    /** Locks and half fetched files. */
    public static function path(string $name): string
    {
        $disk = Storage::disk('local');
        if (!$disk->exists('chat-vault')) $disk->makeDirectory('chat-vault');
        return $disk->path('chat-vault/'.$name);
    }

    private static function place(object $row): string { return Storage::disk('local')->path("chats/{$row->folder}/{$row->file}"); }
    private static function rows(): \Illuminate\Database\Query\Builder { return DB::table('workspace_chat_vault'); }
    private static function due(): \Illuminate\Database\Query\Builder { return self::rows()->where(fn ($query) => $query->whereNull('try_at')->orWhere('try_at', '<=', now())); }

    // MARK: What the chats tell it

    /** New files wait here for the worker. @param iterable<array|object> $files rows of workspace_chat_files */
    public static function keep(iterable $files): void
    {
        if (self::isReady() && self::set('copy')) foreach ($files as $file) self::enter((object) $file, now());
    }

    private static function enter(object $file, mixed $since): int
    {
        $new = 0;
        foreach (['file' => $file->file, 'preview' => $file->preview] as $part => $name) {
            $path = $name ? Storage::disk('local')->path("chats/{$file->folder}/$name") : null;
            if ($path && is_file($path)) $new += self::rows()->insertOrIgnore(['folder' => $file->folder, 'part' => $part, 'file' => $name, 'bytes' => filesize($path), 'status' => 'waiting', 'shelf_at' => $since, 'created_at' => now()]);
        }
        return $new;
    }

    /** Nobody uses these any more. The worker drops them outside, so nobody waits for it. @param list<string> $folders */
    public static function drop(array $folders): void
    {
        if ($folders) self::rows()->whereIn('folder', $folders)->update(['status' => 'gone', 'shelf_at' => null] + self::GOOD);
    }

    /** What only the outside store still has. */
    public static function away(string $folder, string $part): ?object
    {
        return self::rows()->where('folder', $folder)->where('part', $part)->whereNotNull('message_id')->where('status', '<>', 'gone')->first();
    }

    // MARK: The worker

    /**
     * One shift: prepares big videos, copies, looks at copies, drops, and clears the shelf. It ends as soon as nothing is left.
     * One program at a time talks to the store. When a shift ends before it, it finishes alone and the next shift writes down how it went.
     * @return bool false when another worker is at it
     */
    public static function work(float $seconds, bool $copies = false): bool
    {
        $worker = self::lock('worker.lock');
        if (!$worker) return false;
        $until = microtime(true) + $seconds; $isFirst = true;
        do {
            $isBusy = self::isBusy();
            if (!$isBusy) self::collect();
            $left = $until - microtime(true);
            $prepared = ($isFirst || $left > 100) && ChatUploads::prepareNext((int) min(130, max(15, $left - 35)));
            $isFirst = false;
            if (!$isBusy) $isBusy = self::next($copies, $until);
            if ($isBusy) usleep(50_000); elseif (!$prepared) break;
        } while (microtime(true) < $until);
        self::alert();
        fclose($worker);
        return true;
    }

    /** @return resource|null Programs that are started do not get it ("e"), so it is free as soon as its holder is gone. */
    private static function lock(string $name)
    {
        $lock = fopen(self::path($name), 'ce');
        if ($lock && flock($lock, LOCK_EX | LOCK_NB)) return $lock;
        if ($lock) fclose($lock);
        return null;
    }

    /** The program that was started holds this lock until it ends, also when its worker is gone. */
    private static function isBusy(): bool
    {
        if ($lock = self::lock('job.lock')) { fclose($lock); return false; }
        $job = self::job();
        // One that hangs would keep everything waiting.
        if ($job && $job['at'] + $job['limit'] < time() && ($id = (int) @file_get_contents(self::path('job.pid'))) > 1) (new Process(['kill', '-9', (string) $id]))->run();
        return true;
    }

    private static function job(): ?array { return json_decode((string) @file_get_contents(self::path('job.json')), true); }

    /** @param list<string|int> $words @param list<int> $ids */
    private static function start(array $words, array $ids, int $bytes = 0): bool
    {
        $lock = fopen(self::path('job.lock'), 'c');
        if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return true;
        foreach (['out', 'err', 'code', 'pid'] as $one) @unlink(self::path("job.$one"));
        // Half an hour, and more for a large file on a slow line.
        file_put_contents(self::path('job.json'), json_encode(['verb' => $words[0], 'ids' => $ids, 'at' => time(), 'limit' => 1800 + intdiv($bytes, 500_000)]));
        $process = new Process(['/bin/sh', '-c', 'cd "$1" && shift && { "$@" >job.out 2>job.err & echo $! >job.pid; wait $!; echo $? >job.code; }', 'sh', dirname(self::path('job')),
            self::set('program'), ...array_map(strval(...), $words)], null, self::surroundings(), null, null);
        $process->setOptions(['create_new_console' => true]); // it may outlive this worker
        $process->disableOutput(); $process->start();
        fclose($lock);
        return true;
    }

    /** Writes down how the last program ended. */
    private static function collect(): void
    {
        if (!$job = self::job()) { self::rows()->where('status', 'sending')->update(['status' => 'waiting']); return; }
        $code = @file_get_contents(self::path('job.code')); $code = $code === false || trim($code) === '' ? 99 : (int) $code;
        $said = json_decode((string) @file_get_contents(self::path('job.err')), true) ?: []; $made = json_decode((string) @file_get_contents(self::path('job.out')), true) ?: [];
        $rows = self::rows()->whereIn('id', $job['ids'])->get();
        if ($job['verb'] === 'put' && $code === 0 && ((int) ($made['message'] ?? 0) < 1 || (int) ($made['bytes'] ?? -1) !== (int) ($rows[0]->bytes ?? -2) || !preg_match('/^[0-9a-f]{64}$/', $made['sha256'] ?? ''))) $code = 98;
        if ($code === self::TOLD_TO_WAIT) Cache::put(self::PAUSE, 1, now()->addSeconds(max(1, (int) ($said['wait'] ?? 60))));
        foreach ($rows as $row) {
            $change = match ($job['verb']) {
                'put' => $code === 0 ? ['message_id' => (int) $made['message'], 'sha256' => $made['sha256'], 'checked_at' => now(), 'status' => $row->status === 'gone' ? 'gone' : 'checked'] + self::GOOD : null,
                'check' => match ($code) { 0 => ['checked_at' => now()] + self::GOOD, 3, 6 => ['status' => 'waiting', 'message_id' => null, 'checked_at' => null] + self::GOOD, default => null },
                default => $code === 0 || $code === 3 ? [] : null,
            };
            // Deleted meanwhile: only the number of a new copy matters, so that it is dropped too.
            if ($row->status === 'gone' && $job['verb'] !== 'drop') { if ($job['verb'] === 'put' && $change) self::rows()->where('id', $row->id)->update($change); continue; }
            if ($change === null) self::trouble($row, $said['error'] ?? 'The program stopped ('.$code.')', $row->status === 'sending' ? 'failed' : $row->status, $code === self::TOLD_TO_WAIT);
            elseif ($change === []) self::rows()->where('id', $row->id)->delete();
            else self::rows()->where('id', $row->id)->update($change);
            // The changed copy is of no use to anybody.
            if ($job['verb'] === 'check' && $code === 6) self::rows()->insert(['folder' => (string) Str::uuid(), 'message_id' => $row->message_id, 'status' => 'gone', 'created_at' => now()] + array_intersect_key((array) $row, ['part' => 1, 'file' => 1, 'bytes' => 1]));
        }
        foreach (['json', 'out', 'err', 'code', 'pid'] as $one) @unlink(self::path("job.$one"));
    }

    private static function trouble(object $row, string $words, string $status, bool $isWait = false): void
    {
        // No address or folder in the words: the report shows them.
        $words = mb_substr(preg_replace('~(?:/[^\s:,"]+)+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}~i', '…', $words), 0, 200);
        self::rows()->where('id', $row->id)->update(['status' => $status, 'last_error' => $words, 'failing_since' => $row->failing_since ?? now()]
            + ($isWait ? ['try_at' => null] : ['tries' => $row->tries + 1, 'try_at' => now()->addSeconds(min(3600, 60 * 2 ** min(6, (int) $row->tries)))]));
    }

    /** Starts the next program, or does what needs none. @return bool whether something was found to do */
    private static function next(bool $copies, float $until): bool
    {
        if (!self::isReady() || Cache::has(self::PAUSE)) return false;
        self::rows()->where('status', 'gone')->whereNull('message_id')->delete();
        $gone = self::due()->where('status', 'gone')->orderBy('id')->limit(50)->get(['id', 'message_id']);
        if ($gone->isNotEmpty()) return self::start(['drop', ...$gone->pluck('message_id')], $gone->pluck('id')->all());
        if (self::set('clear') && self::clear($until)) return true;
        if (!$copies && !self::set('copy')) return false;
        $row = self::due()->whereIn('status', ['waiting', 'failed'])->orderBy('id')->first();
        if (!$row) return false;
        if (!is_file(self::place($row))) { self::trouble($row, 'The file is not on the shelf', 'failed'); return true; }
        self::rows()->where('id', $row->id)->where('status', $row->status)->update(['status' => 'sending']);
        return self::start(['put', self::place($row), $row->folder, $row->part], [$row->id], (int) $row->bytes);
    }

    /** The oldest go first, when they are old enough or the shelf holds too much. Previews always stay. */
    private static function clear(float $until): bool
    {
        $over = self::shelf() - self::set('shelf_gb') * self::GB;
        while (microtime(true) < $until) {
            $row = self::due()->where('part', 'file')->where('status', 'checked')->whereNotNull('shelf_at')->orderBy('shelf_at')->orderBy('id')->first();
            if (!$row || ($over <= 0 && $row->shelf_at > now()->subSeconds((int) (self::set('shelf_days') * 86400))->toDateTimeString())) return false;
            if ($row->checked_at < now()->subDay()->toDateTimeString()) return self::start(['check', $row->message_id, $row->folder, 'file', $row->bytes, $row->sha256], [$row->id], (int) $row->bytes);
            $path = self::place($row);
            if (is_file($path) && hash_file('sha256', $path) !== $row->sha256) { self::trouble($row, 'The file on the shelf is not the one that was copied', 'checked'); continue; }
            // First written down, so that whoever opens it now fetches it.
            self::rows()->where('id', $row->id)->update(['shelf_at' => null]); @unlink($path);
            $over -= $row->bytes;
        }
        return false;
    }

    /** One alert, however many files fail, until all of them are well again. */
    private static function alert(): void
    {
        $late = self::rows()->where('alerted', false)->where('failing_since', '<=', now()->subHours(6))->pluck('id');
        if ($late->isEmpty()) return;
        $isKnown = self::rows()->where('alerted', true)->exists();
        self::rows()->whereIn('id', $late)->update(['alerted' => true]);
        if (!$isKnown) AdminNotice::send('Chat files need a look', 'Some chat files could not be copied to Viola cloud for 6 hours. Nothing is lost: they are still on the server.');
    }

    // MARK: Fetching

    /**
     * The bytes while they arrive, or null when they do not start: then nothing was sent yet and the answer can say so.
     * @return Generator<string>|null
     */
    public static function read(object $row, ?int $from = null, ?int $to = null): ?Generator
    {
        if (!self::isReady() || !$slot = self::slot()) return null;
        $pieces = (function () use ($row, $from, $to, $slot) {
            $process = new Process([self::set('program'), 'get', (string) $row->message_id, $row->folder, $row->part, (string) $row->bytes, ...($from === null ? [] : [(string) $from, (string) $to])], null, self::surroundings(), null, null);
            try {
                $process->start(); $last = microtime(true);
                foreach ($process->getIterator(Process::ITER_SKIP_ERR | Process::ITER_NON_BLOCKING) as $piece) {
                    if ($piece !== '') { yield $piece; $last = microtime(true); continue; }
                    // Counted from the last time somebody took a piece, so a slow phone is no reason to stop.
                    if (microtime(true) - $last > 15) throw new \RuntimeException('Nothing came for 15 seconds');
                    usleep(10_000);
                }
                if ($process->getExitCode() !== 0) {
                    $said = json_decode($process->getErrorOutput(), true) ?: [];
                    throw new \RuntimeException($said['error'] ?? 'The program stopped', $process->getExitCode() === self::TOLD_TO_WAIT ? max(1, (int) ($said['wait'] ?? 60)) : 0);
                }
            } finally {
                $process->stop(0); fclose($slot);
            }
        })();
        try { $pieces->valid(); } catch (\Throwable $error) { self::$wait = $error->getCode(); self::rows()->where('id', $row->id)->update(['last_error' => mb_substr($error->getMessage(), 0, 200)]); return null; }
        return $pieces;
    }

    /** How long the store wants to be left alone, after it refused to start. */
    private static int $wait = 0;

    /** @return resource|null one of the few places for a program that fetches */
    private static function slot()
    {
        $until = microtime(true) + self::set('wait_seconds');
        do {
            for ($number = 1; $number <= self::GETS; $number++) if ($lock = self::lock("get-$number.lock")) return $lock;
            usleep(100_000);
        } while (microtime(true) < $until);
        return null;
    }

    /** Puts it back on the shelf, when it is the very same. The gateway gives up after 25 seconds, so a request does before. */
    public static function fetch(object $row, ?float $seconds = null): bool
    {
        $until = $seconds ? microtime(true) + $seconds : null;
        $pieces = self::read($row);
        if (!$pieces) return false;
        // Somebody else may have fetched it while this one waited.
        if (is_file(self::place($row))) return true;
        $half = self::path(Str::random(20).'.tmp'); $out = fopen($half, 'xb'); $hash = hash_init('sha256'); $isGood = (bool) $out;
        try {
            foreach ($pieces as $piece) {
                hash_update($hash, $piece);
                if (!$isGood = $isGood && fwrite($out, $piece) === strlen($piece) && (!$until || microtime(true) < $until)) break;
            }
        } catch (\Throwable) { $isGood = false; }
        unset($pieces);
        if ($out) fclose($out);
        if (!$isGood || hash_final($hash) !== $row->sha256) { @unlink($half); return false; }
        Storage::disk('local')->makeDirectory('chats/'.$row->folder);
        $isGood = rename($half, self::place($row));
        // Deleted while it was on its way.
        if (!self::rows()->where('id', $row->id)->where('status', '<>', 'gone')->exists()) { Storage::disk('local')->deleteDirectory('chats/'.$row->folder); return false; }
        if ($isGood) self::rows()->where('id', $row->id)->update(['shelf_at' => now(), 'checked_at' => now(), 'last_error' => null]);
        return $isGood;
    }

    // MARK: How full it is

    /** Bytes of the files on the shelf. Counted from the lists, never by looking through the disk. */
    private static function shelf(): int
    {
        $all = DB::query()->fromSub(DB::table('workspace_chat_files')->groupBy('folder')->selectRaw('max(bytes) as bytes'), 'files')->sum('bytes');
        return (int) $all - (int) self::rows()->where('part', 'file')->whereNull('shelf_at')->where('status', '<>', 'gone')->sum('bytes');
    }

    /** The shelf and everything that is still on its way to it. */
    public static function used(): int { return self::shelf() + ChatUploads::onTheirWay(); }

    /** A large file that would come now has to wait. The super admins hear of it once. */
    public static function isFullFor(int $bytes): bool
    {
        if ($bytes <= self::LARGE || (!self::isReady() && !self::set('big'))) return false;
        $used = self::used(); $budget = self::set('budget_gb') * self::GB;
        if ($used < $budget * 0.9) Cache::forget(self::FULL);
        if ($used <= $budget) return false;
        if (Cache::add(self::FULL, 1, now()->addDays(30))) AdminNotice::send('Viola cloud is almost full', 'Chat files over 100 MB have to wait until there is room again. Messages, photos and voices go on.');
        return true;
    }

    /** The words that say why so much does not fit, or null. */
    public static function noRoomFor(int $bytes): ?string
    {
        if (self::used() + $bytes > self::set('budget_gb') * self::GB) return 'Not enough room: '.self::megabytes($bytes).' would go over CHAT_FILES_BUDGET_GB.';
        return @disk_free_space(Storage::disk('local')->path('')) < $bytes + self::GB ? 'Not enough room on the disk.' : null;
    }

    public static function megabytes(int $bytes): string { return round($bytes / self::MB, 1).' MB'; }

    // MARK: The commands

    /** Lists the files of before for the worker. @return array{int, int} new ones, and files that are nowhere */
    public static function keepOld(): array
    {
        $new = 0; $lost = 0;
        $files = DB::table('workspace_chat_files as files')->join('workspace_chat_messages as messages', 'messages.seq', '=', 'files.message_seq')->whereNull('messages.waiting')->orderBy('files.message_seq')->get(['files.*'])->unique('folder');
        foreach ($files as $file) {
            $path = Storage::disk('local')->path("chats/{$file->folder}/{$file->file}");
            if (is_file($path)) $new += self::enter($file, now()->setTimestamp(filemtime($path))); elseif (!self::away($file->folder, 'file')) $lost++;
        }
        self::rows()->whereIn('status', ['waiting', 'failed'])->update(['try_at' => null]);
        return [$new, $lost];
    }

    /** @return array<string, int> */
    public static function counts(): array
    {
        return self::rows()->where('status', '<>', 'gone')->groupBy('status')->selectRaw('status, count(*) as total')->pluck('total', 'status')->map(fn ($total) => (int) $total)->all();
    }

    public static function awayFiles(): Collection
    {
        return self::rows()->whereNotNull('message_id')->where('status', '<>', 'gone')->orderBy('id')->get()->filter(fn ($row) => !is_file(self::place($row)))->values();
    }

    public static function bringBack(object $row): bool
    {
        for ($try = 1, $waits = 0; $try <= 3; $try++) {
            self::$wait = 0;
            if (self::fetch($row)) return true;
            // Told to wait is no failure.
            if (self::$wait && $waits++ < 50) { sleep(min(600, self::$wait)); $try--; }
        }
        return false;
    }

    /** @return array<string, string|int> */
    public static function report(): array
    {
        $lines = ['store' => self::isReady() ? 'set up' : 'not set up'];
        foreach (['copy', 'clear', 'big'] as $one) $lines[$one] = self::set($one) ? 'on' : 'off';
        $lines += ['on the shelf' => self::megabytes(self::shelf()), 'on their way' => self::megabytes(ChatUploads::onTheirWay()), 'budget' => self::set('budget_gb').' GB'];
        foreach (self::rows()->groupBy('status')->selectRaw('status, count(*) as total, sum(bytes) as bytes')->orderBy('status')->get() as $row) $lines[$row->status] = $row->total.' files, '.self::megabytes((int) $row->bytes);
        $away = self::rows()->where('status', '<>', 'gone')->whereNull('shelf_at');
        $lines['only in the store'] = $away->count().' files, '.self::megabytes((int) $away->sum('bytes'));
        foreach (self::rows()->whereNotNull('last_error')->groupBy('last_error')->selectRaw('last_error, count(*) as total')->get() as $row) $lines['error, '.$row->last_error] = (int) $row->total;
        return $lines;
    }
}
