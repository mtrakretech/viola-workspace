<?php
namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Storage;

class InspirationLinkPreviewController extends Controller
{
    private const PAGE_HOSTS = ['instagram.com', 'instagr.am', 'facebook.com', 'fb.watch', 'fb.com', 'tiktok.com', 'pinterest.com', 'pin.it', 'x.com', 'twitter.com'];
    private const TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/gif' => 'gif', 'image/webp' => 'webp'];

    public function __invoke(Request $request)
    {
        abort_unless(WorkspaceInspirationController::allows($request->user()), 403);
        $url = $request->validate(['url' => ['required', 'url:https', 'max:2048']])['url'];
        $parts = parse_url($url);
        abort_unless($this->allowedPage($url) && !isset($parts['user']) && !isset($parts['pass']) && ($parts['port'] ?? 443) === 443, 422);

        $page = $this->fetch($url, 1024 * 1024, fn ($next) => $this->allowedPage($next), true);
        $cover = $page && $page['status'] === 200 ? $this->coverUrl($page['body'], $url) : null;
        $stored = $cover ? $this->store($request, $cover) : null;
        return response()->json(['image' => $stored])->header('Cache-Control', 'private, no-store');
    }

    private function allowedPage(string $url): bool
    {
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');
        return collect(self::PAGE_HOSTS)->contains(fn ($domain) => $host === $domain || str_ends_with($host, '.'.$domain));
    }

    private function coverUrl(string $html, string $base): ?string
    {
        $dom = new \DOMDocument();
        @$dom->loadHTML($html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        foreach ($dom->getElementsByTagName('meta') as $meta) {
            $name = strtolower($meta->getAttribute('property') ?: $meta->getAttribute('name'));
            if (!in_array($name, ['og:image', 'og:image:secure_url', 'twitter:image'], true)) continue;
            $candidate = trim($meta->getAttribute('content'));
            if (str_starts_with($candidate, '//')) $candidate = 'https:'.$candidate;
            if (str_starts_with($candidate, 'https://') && filter_var($candidate, FILTER_VALIDATE_URL)) return $candidate;
        }
        return null;
    }

    /** Keep the cover on our own storage: social CDN links are signed and expire. */
    private function store(Request $request, string $cover): ?string
    {
        $image = $this->fetch($cover, 10 * 1024 * 1024, null, false);
        if (!$image || $image['status'] !== 200) return null;
        $info = @getimagesizefromstring($image['body']);
        $type = $info['mime'] ?? '';
        if (!isset(self::TYPES[$type]) || $info[0] < 1 || $info[1] < 1) return null;
        $scope = WorkspaceInspirationController::scopeFor($request);
        $name = Str::random(40).'.'.self::TYPES[$type];
        if (!Storage::disk('local')->put("workspace-inspiration-images/{$scope}/{$name}", $image['body'])) return null;
        WorkspaceInspirationController::saveThumbnail($scope, $name);
        return '/clients-calendar/workspace/inspiration/images/'.($scope === 'viola-staff-team' ? 'team-' : '').$name;
    }

    /**
     * HTTPS only, public addresses only, DNS pinned, redirects re-validated at every hop.
     * @return array{status:int, type:string, body:string}|null
     */
    private function fetch(string $url, int $maxBytes, ?callable $allowHop, bool $keepPartial): ?array
    {
        for ($hop = 0; $hop < 5; $hop++) {
            $parts = parse_url($url);
            $host = strtolower($parts['host'] ?? '');
            if (($parts['scheme'] ?? '') !== 'https' || !$host || isset($parts['user']) || isset($parts['pass']) || ($parts['port'] ?? 443) !== 443) return null;
            if ($allowHop && !$allowHop($url)) return null;
            $ip = gethostbyname($host);
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null;
            $body = ''; $type = ''; $location = null; $over = false;
            $curl = curl_init($url);
            curl_setopt_array($curl, [
                CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10,
                CURLOPT_RESOLVE => [$host.':443:'.$ip], CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; ViolaPreview/1.0)',
                CURLOPT_HEADERFUNCTION => function ($curl, $line) use (&$type, &$location) {
                    if (stripos($line, 'content-type:') === 0) $type = strtolower(trim(explode(';', substr($line, 13))[0]));
                    if (stripos($line, 'location:') === 0) $location = trim(substr($line, 9));
                    return strlen($line);
                },
                CURLOPT_WRITEFUNCTION => function ($curl, $chunk) use (&$body, $maxBytes, &$over) {
                    if (strlen($body) + strlen($chunk) > $maxBytes) { $over = true; return 0; }
                    $body .= $chunk; return strlen($chunk);
                },
            ]);
            curl_exec($curl);
            $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
            curl_close($curl);
            if ($status >= 300 && $status < 400 && $location) {
                $url = $this->absolute($location, $url);
                continue;
            }
            if ($over && !$keepPartial) return null;
            return ['status' => $status, 'type' => $type, 'body' => $body];
        }
        return null;
    }

    private function absolute(string $location, string $base): string
    {
        if (preg_match('~^https?://~i', $location)) return $location;
        $parts = parse_url($base);
        if (str_starts_with($location, '//')) return 'https:'.$location;
        return 'https://'.$parts['host'].(str_starts_with($location, '/') ? $location : '/'.$location);
    }
}
