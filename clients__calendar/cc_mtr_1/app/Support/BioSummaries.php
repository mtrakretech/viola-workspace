<?php

namespace App\Support;

use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Last month's visits, calls and WhatsApp taps of a client's Bio Link page, as a
 * notification to that client's own accounts. Bio decides which pages take part
 * (a switch per page, off until somebody turns it on) and writes the message.
 */
final class BioSummaries
{
    private const TICKET = 'bio-summary-ticket:';

    /** @return int how many pages were sent; every page at most once per month */
    public static function run(): int
    {
        $creator = User::where('is_active', true)->whereHas('roles', fn ($q) => $q->where('slug', 'super-admin'))->orderBy('id')->value('id');
        if (!$creator) return 0;
        $month = Carbon::now('Asia/Baghdad')->startOfMonth()->subMonth()->format('Y-m');
        $sent = 0;
        foreach (self::pages($month) as $page) $sent += self::send($creator, $month, $page) ? 1 : 0;
        return $sent;
    }

    /** Bio asks here whether a request for the numbers really came from this app. Works once. */
    public static function redeem(string $ticket): bool
    {
        return $ticket !== '' && (bool) Cache::store('file')->pull(self::TICKET.hash('sha256', $ticket));
    }

    private static function pages(string $month): array
    {
        $ticket = Str::random(48);
        Cache::store('file')->put(self::TICKET.hash('sha256', $ticket), true, 60);
        return Http::withHeaders(['X-Bio-Ticket' => $ticket])->acceptJson()->timeout(20)
            ->get(self::address().'/api/summaries', ['month' => $month])->throw()->json('pages') ?? [];
    }

    private static function address(): string
    {
        $url = parse_url(config('app.url'));
        return rtrim(config('services.bio_link.url') ?: $url['scheme'].'://'.$url['host'].'/bio-link', '/');
    }

    private static function send(int $creator, string $month, array $page): bool
    {
        $people = User::where('is_active', true)->where('client_id', (int) ($page['clientId'] ?? 0))
            ->whereHas('roles', fn ($q) => $q->where('slug', 'client'))
            ->whereIn('client_id', DB::table('clients')->where('is_active', true)->select('id'))->pluck('id');
        if ($people->isEmpty() || empty($page['slug']) || empty($page['title']) || empty($page['body'])) return false;
        $hash = hash('sha256', "bio-summary:{$page['slug']}:{$month}");
        $request = implode('-', [substr($hash, 0, 8), substr($hash, 8, 4), substr($hash, 12, 4), substr($hash, 16, 4), substr($hash, 20, 12)]);

        $id = DB::transaction(function () use ($creator, $page, $people, $request) {
            DB::table('users')->where('id', $creator)->lockForUpdate()->first(['id']);
            if (DB::table('workspace_announcements')->where('request_id', $request)->exists()) return null;
            $now = now();
            $id = DB::table('workspace_announcements')->insertGetId([
                'created_by' => $creator, 'request_id' => $request, 'title' => Str::limit($page['title'], 110), 'body' => $page['body'],
                'audience' => 'bio-summary', 'sound' => 'chime', 'recipient_count' => $people->count(), 'created_at' => $now, 'updated_at' => $now,
            ]);
            DB::table('workspace_announcement_recipients')->insert($people->map(fn ($user) => ['announcement_id' => $id, 'user_id' => $user, 'delivered_at' => $now, 'created_at' => $now, 'updated_at' => $now])->all());
            return $id;
        });
        if (!$id) return false;
        if (!app()->environment('local') && DB::table('workspace_push_keys')->where('id', 1)->exists()) {
            foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id', $people)->get(['id', 'user_id']) as $device) DeliverWorkspaceWebPush::dispatch($device->id, $device->user_id, $id);
        }
        return true;
    }
}
