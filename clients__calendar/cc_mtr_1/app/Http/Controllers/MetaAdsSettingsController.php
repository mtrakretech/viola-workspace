<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;

class MetaAdsSettingsController extends Controller
{
    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(), 403);
    }

    public static function settings(): array
    {
        $disk = Storage::disk('local');
        if (!$disk->exists('meta-ads/settings.enc')) {
            return ['base_url' => 'https://meta-mcp-api.violakrd.com', 'api_key' => ''];
        }
        return json_decode(Crypt::decryptString($disk->get('meta-ads/settings.enc')), true, 512, JSON_THROW_ON_ERROR);
    }

    public function show(Request $request)
    {
        $this->authorizeAdmin($request);
        $settings = self::settings();
        return response()->json(['base_url' => $settings['base_url'], 'key_set' => $settings['api_key'] !== ''])->header('Cache-Control', 'no-store');
    }

    public function save(Request $request)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate(['base_url' => 'required|url:https|max:2048', 'api_key' => 'nullable|string|max:4096']);
        $url = parse_url($data['base_url']);
        abort_if(isset($url['user']) || isset($url['pass']) || isset($url['query']) || isset($url['fragment']), 422, 'Use an HTTPS API base URL without credentials, query or fragment.');
        $settings = ['base_url' => rtrim($data['base_url'], '/'), 'api_key' => ($data['api_key'] ?? '') ?: self::settings()['api_key']];
        abort_unless(Storage::disk('local')->put('meta-ads/settings.enc', Crypt::encryptString(json_encode($settings, JSON_THROW_ON_ERROR))), 500, 'Could not save Meta Ads API settings.');
        return response()->json(['ok' => true])->header('Cache-Control', 'no-store');
    }
}
