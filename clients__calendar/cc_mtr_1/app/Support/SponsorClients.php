<?php

namespace App\Support;

use App\Http\Controllers\MetaAdsController;
use App\Models\Client;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/** Names the client behind each campaign, for display only. Access is decided by MetaAdsController, never here. */
final class SponsorClients
{
    public static function attach(array $campaigns, User $user): array
    {
        if ($user->isClient()) {
            $own = self::card($user->client);
            return array_map(fn ($campaign) => ['client' => $own] + $campaign, $campaigns);
        }
        $clients = Client::orderBy('name')->get()->keyBy('id');
        $names = $clients->map(fn ($client) => self::key($client->name))->filter(fn ($name) => mb_strlen($name) >= 4)->sortByDesc(fn ($name) => mb_strlen($name));
        // A page an admin assigned to a client's user is certain; names are the fallback.
        $assigned = DB::table('meta_ads_user_pages')->join('users', 'users.id', '=', 'meta_ads_user_pages.user_id')
            ->whereNotNull('users.client_id')->pluck('users.client_id', 'page_id');
        ['pages' => $pages, 'past' => $past] = self::known();
        $find = function (?string $text) use ($names) {
            $text = self::key($text);
            return $text === '' ? null : $names->search(fn ($name) => str_starts_with($text, $name)
                // "Lupa Lupa 18 til 21" is a date, not the client "Lupa Lupa 1".
                && !(ctype_digit(substr($name, -1)) && ctype_digit(substr($text, strlen($name), 1))));
        };
        $byPage = [];
        // Older campaigns of the same page help when this period only has short names like "market_5day".
        foreach ([...$campaigns, ...$past] as $campaign) {
            $page = (string) ($campaign['page_id'] ?? '');
            if ($page === '' || !empty($byPage[$page])) continue;
            $byPage[$page] = $assigned[$page] ?? ($find($pages[$page] ?? null) ?: $find($campaign['name'] ?? null));
        }
        return array_map(function ($campaign) use ($clients, $byPage, $pages) {
            $page = (string) ($campaign['page_id'] ?? '');
            $client = $clients[$byPage[$page] ?? 0] ?? null;
            return ['client' => $client ? self::card($client) : (isset($pages[$page]) ? ['name' => $pages[$page], 'logo' => null] : null)] + $campaign;
        }, $campaigns);
    }

    private static function card(?Client $client): ?array
    {
        return $client ? ['name' => $client->name, 'logo' => $client->main_logo_url] : null;
    }

    private static function key(?string $text): string
    {
        return preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower((string) $text)) ?? '';
    }

    /** Page names, and the name and page of every past campaign. @return array{pages: array<string,string>, past: list<array>} */
    private static function known(): array
    {
        $key = 'meta-known-pages:'.hash('sha256', json_encode(\App\Http\Controllers\MetaAdsSettingsController::settings()));
        if (is_array($saved = Cache::get($key))) return $saved;
        try {
            $names = collect(MetaAdsController::fetch('/api/pages', [], null, 4, 1)['pages'] ?? [])
                ->filter(fn ($page) => !empty($page['page_id']) && !empty($page['page']) && $page['page'] !== 'Unassigned')->pluck('page', 'page_id')->all();
            $past = array_map(fn ($campaign) => ['page_id' => $campaign['page_id'] ?? '', 'name' => $campaign['name'] ?? ''],
                MetaAdsController::fetch('/api/campaigns', ['since' => '2000-01-01', 'until' => now()->toDateString(), 'entities' => 0, 'limit' => 1000], null, 5, 1)['campaigns'] ?? []);
            Cache::put($key, $known = ['pages' => $names, 'past' => $past], 3600);
            return $known;
        } catch (HttpException) {
            // Names are a nicety: the campaigns still show, and the names are tried again in five minutes.
            Cache::put($key, $known = ['pages' => $names ?? [], 'past' => []], 300);
            return $known;
        }
    }
}
