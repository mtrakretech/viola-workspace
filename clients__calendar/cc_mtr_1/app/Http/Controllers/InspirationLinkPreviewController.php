<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;

class InspirationLinkPreviewController extends Controller
{
    public function __invoke(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || (!$user->isClient() && ($user->hasRole('viola-staff') || $user->hasPermission('workspace-inspiration')))), 403);
        $url = $request->validate(['url' => ['required', 'url:https', 'max:2048']])['url'];
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');
        $allowed = ['instagram.com', 'facebook.com', 'fb.watch', 'tiktok.com', 'pinterest.com', 'pin.it', 'x.com', 'twitter.com'];
        abort_unless(collect($allowed)->contains(fn ($domain) => $host === $domain || str_ends_with($host, '.'.$domain)), 422);
        abort_if(parse_url($url, PHP_URL_USER) || parse_url($url, PHP_URL_PASS) || (parse_url($url, PHP_URL_PORT) ?? 443) !== 443, 422);
        $ip = gethostbyname($host);
        abort_unless(filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE), 422);
        // Pin public DNS; never follow redirects to an unchecked destination.
        $html = '';
        $curl = curl_init($url);
        curl_setopt_array($curl, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 8,
            CURLOPT_RESOLVE => [$host.':443:'.$ip], CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; ViolaPreview/1.0)',
            CURLOPT_WRITEFUNCTION => function ($curl, $chunk) use (&$html) {
                if (strlen($html) + strlen($chunk) > 1024 * 1024) return 0;
                $html .= $chunk; return strlen($chunk);
            },
        ]);
        curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        curl_close($curl);
        $image = null;
        if ($status === 200 && $html) {
            $dom = new \DOMDocument();
            @$dom->loadHTML($html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
            foreach ($dom->getElementsByTagName('meta') as $meta) {
                if (in_array(strtolower($meta->getAttribute('property') ?: $meta->getAttribute('name')), ['og:image', 'twitter:image'], true)) {
                    $candidate = $meta->getAttribute('content');
                    if (filter_var($candidate, FILTER_VALIDATE_URL) && str_starts_with($candidate, 'https://')) { $image = $candidate; break; }
                }
            }
        }
        return response()->json(['image' => $image])->header('Cache-Control', 'private, no-store');
    }
}
