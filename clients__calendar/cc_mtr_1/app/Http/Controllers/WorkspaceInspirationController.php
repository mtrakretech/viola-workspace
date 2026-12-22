<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

class WorkspaceInspirationController extends Controller
{
    /** Super admins, Viola staff, and anyone (including clients) explicitly granted the Inspiration permission. */
    public static function allows(?User $user): bool
    {
        return $user && $user->is_active && ($user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff')) || $user->hasPermission('workspace-inspiration'));
    }

    public static function scopeFor(Request $request, bool $teamImage = false): string
    {
        $user = $request->user();
        abort_unless(self::allows($user), 403);
        if (!$teamImage && !$request->boolean('team')) return (string) $user->id;
        abort_unless($user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff')), 403);
        return 'viola-staff-team';
    }

    private function scope(Request $request, bool $teamImage = false): string
    {
        return self::scopeFor($request, $teamImage);
    }

    /** Best effort: a missing thumbnail only means the gallery falls back to the original file. */
    public static function saveThumbnail(string $scope, string $name): void
    {
        try {
            $disk = Storage::disk('local');
            $contents = self::thumbnailContents($disk->path("workspace-inspiration-images/{$scope}/{$name}"));
            if ($contents !== null) $disk->put("workspace-inspiration-images/{$scope}/thumbnails/{$name}.jpg", $contents);
        } catch (\Throwable $error) {
            report($error);
        }
    }

    private static function thumbnailContents(string $source): ?string
    {
        $info = @getimagesize($source);
        if (!$info || $info[0] < 1 || $info[1] < 1 || !function_exists('imagecreatetruecolor')) return null;
        // GD needs roughly 5 bytes per pixel while decoding; stay well inside memory_limit.
        $limit = self::memoryLimit();
        if ($limit > 0 && $info[0] * $info[1] * 5 > $limit * 0.7) return null;
        $create = match ($info[2]) {
            IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng',
            IMAGETYPE_GIF => 'imagecreatefromgif', IMAGETYPE_WEBP => 'imagecreatefromwebp', default => null,
        };
        $image = $create && function_exists($create) ? @$create($source) : false;
        if (!$image) return null;
        if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            // Phone photos store rotation in EXIF; GD ignores it, so apply it before resizing.
            $angle = [3 => 180, 6 => -90, 8 => 90][(@exif_read_data($source)['Orientation'] ?? 1)] ?? 0;
            if ($angle && ($rotated = imagerotate($image, $angle, 0))) { imagedestroy($image); $image = $rotated; }
        }
        $width = imagesx($image); $height = imagesy($image);
        $scale = min(1, 600 / max($width, $height));
        $thumb = imagecreatetruecolor(max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));
        imagefill($thumb, 0, 0, imagecolorallocate($thumb, 255, 255, 255));
        imagecopyresampled($thumb, $image, 0, 0, 0, 0, imagesx($thumb), imagesy($thumb), $width, $height);
        ob_start();
        imagejpeg($thumb, null, 75);
        $contents = ob_get_clean();
        imagedestroy($thumb);
        imagedestroy($image);
        return $contents !== false && $contents !== '' ? $contents : null;
    }

    private static function memoryLimit(): int
    {
        $value = trim((string) ini_get('memory_limit'));
        if ($value === '' || $value === '-1') return 0;
        $number = (int) $value;
        return match (strtolower(substr($value, -1))) { 'g' => $number * 1073741824, 'm' => $number * 1048576, 'k' => $number * 1024, default => $number };
    }

    public function upload(Request $request)
    {
        $user = $request->user();
        $scope = $this->scope($request);
        $request->validate(['image' => ['required', 'file', 'mimes:jpg,jpeg,png,gif,webp', 'max:204800']]);
        $path = $request->file('image')->store("workspace-inspiration-images/{$scope}", 'local');
        abort_unless($path, 500, 'Could not store the image.');
        self::saveThumbnail($scope, basename($path));
        return response()->json(['url' => '/clients-calendar/workspace/inspiration/images/'.($scope === 'viola-staff-team' ? 'team-' : '').basename($path)], 201);
    }

    public function image(Request $request, string $name)
    {
        $teamImage = str_starts_with($name, 'team-');
        $scope = $this->scope($request, $teamImage);
        if ($teamImage) $name = substr($name, 5);
        abort_unless(preg_match('/^[a-zA-Z0-9]+\.(jpg|jpeg|png|gif|webp)$/i', $name), 404);
        $disk = Storage::disk('local');
        $path = "workspace-inspiration-images/{$scope}/{$name}";
        abort_unless($disk->exists($path), 404);
        if ($request->boolean('thumbnail')) {
            $thumbnail = "workspace-inspiration-images/{$scope}/thumbnails/{$name}.jpg";
            if (! $disk->exists($thumbnail)) self::saveThumbnail($scope, $name);
            if ($disk->exists($thumbnail)) return $disk->response($thumbnail, null, ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=2592000, immutable', 'X-Content-Type-Options' => 'nosniff']);
        }
        return $disk->response($path, null, ['Cache-Control' => 'private, max-age=604800, immutable', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function __invoke(Request $request)
    {
        $user = $request->user();
        $scope = $this->scope($request);
        $disk = Storage::disk('local');
        $path = "workspace-inspiration/{$scope}.json";
        if ($request->isMethod('get')) {
            $board = $disk->exists($path) ? json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR) : null;
            if ($board) {
                $ids = collect($board['items'])->pluck('author.id')->filter(fn ($id) => is_scalar($id) && ctype_digit((string) $id))->unique()->values();
                $authors = User::whereKey($ids->all())->get(['id', 'avatar'])->keyBy('id');
                foreach ($board['items'] as &$item) {
                    if ($scope === 'viola-staff-team') {
                        $canonical = static fn ($url) => preg_replace('~^(/clients-calendar/workspace/inspiration/images/)([a-zA-Z0-9]+[.](?:jpg|jpeg|png|gif|webp))[?]team=1$~i', '$1team-$2', $url);
                        if (isset($item['imageUrl'])) $item['imageUrl'] = $canonical($item['imageUrl']);
                        if (isset($item['images'])) $item['images'] = array_map($canonical, $item['images']);
                    }
                    if (isset($item['author']['id'])) {
                        $author = $authors->get($item['author']['id']);
                        $item['author']['avatar'] = $author?->avatar && Storage::disk('public')->exists($author->avatar) ? $author->avatar_url : null;
                    }
                }
                unset($item);
            }
            return response()->json(['board' => $board])
                ->header('Cache-Control', 'private, no-store');
        }

        abort_if(strlen($request->getContent()) > 12 * 1024 * 1024, 413, 'The inspiration board is too large.');
        $data = $request->validate([
            'items' => ['present', 'array', 'max:2000'],
            'items.*.id' => ['required', 'string', 'max:100', 'distinct'],
            'items.*.title' => ['required', 'string', 'max:300'],
            'items.*.category' => ['required', 'string', 'max:100'],
            'items.*.clientId' => ['nullable', 'string', 'max:100'],
            'items.*.industryType' => ['nullable', 'string', 'max:100'],
            'items.*.note' => ['nullable', 'string', 'max:4000'],
            'items.*.sourceUrl' => ['nullable', 'string', 'max:2048', 'regex:/^(https?:\/\/|www\.)/i'],
            'items.*.imageUrl' => ['nullable', 'string', 'max:3145728', 'regex:/^(https?:\/\/|\/[^\/]|data:image\/(?:png|jpeg|gif|webp);base64,)/i'],
            'items.*.images' => ['nullable', 'array', 'max:4'],
            'items.*.images.*' => ['required', 'string', 'max:3145728', 'regex:/^(https?:\/\/|\/[^\/]|data:image\/(?:png|jpeg|gif|webp);base64,)/i'],
            'items.*.isPinned' => ['nullable', 'boolean'],
            'items.*.linkPreview' => ['nullable', 'boolean'],
            'items.*.viewerLiked' => ['nullable', 'boolean'],
            'items.*.likeCount' => ['nullable', 'integer', 'min:0'],
            'items.*.createdAt' => ['nullable', 'date'],
            'items.*.updatedAt' => ['nullable', 'date'],
            'categories' => ['present', 'array', 'max:40'],
            'categories.*.id' => ['required', 'string', 'regex:/^custom-[a-z0-9-]{1,80}$/', 'distinct'],
            'categories.*.name' => ['required', 'string', 'max:60'],
        ]);
        $save = function () use ($disk, $path, $request, $scope, $data, $user) {
            $previous = $disk->exists($path) ? json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR) : [];
            if ($scope === 'viola-staff-team' && !$user->isSuperAdmin()) {
                $submitted = collect($data['categories'])->pluck('name', 'id');
                foreach ($previous['categories'] ?? [] as $category) {
                    abort_unless($submitted->get($category['id']) === $category['name'], 403,
                        'Only a super admin can rename or delete an inspiration category.');
                }
            }
            if ($scope === 'viola-staff-team') {
                abort_unless($request->input('revision', 0) === ($previous['revision'] ?? 0), 409, 'The team board changed. Reload Inspiration before saving again.');
                $data['revision'] = ($previous['revision'] ?? 0) + 1;
            }
            $authors = collect($previous['items'] ?? [])->keyBy('id');
            foreach ($data['items'] as &$item) {
                $old = $authors->get($item['id']);
                $item['author'] = $old ? ($old['author'] ?? null) : ['id' => (string) $user->id, 'name' => $user->name];
                if (($item['author']['id'] ?? null) == $user->id) $item['author']['avatar'] = $user->avatar_url;
            }
            unset($item);
            $previousCategories = collect($previous['categories'] ?? [])->pluck('id');
            $promoted = collect($data['categories'])->pluck('id')->diff($previousCategories);
            foreach ($data['items'] as $item) {
                $old = $authors->get($item['id']);
                $images = array_filter(array_merge($item['images'] ?? [], [$item['imageUrl'] ?? null]));
                $oldImages = array_filter(array_merge($old['images'] ?? [], [$old['imageUrl'] ?? null]));
                if (!$old || ($old['clientId'] ?? null) !== ($item['clientId'] ?? null) || array_diff($images, $oldImages)) {
                    $promoted->push($item['clientId'] ?? '');
                }
            }
            $order = $promoted->unique()->concat($previousCategories)->unique()->values()->flip();
            $data['categories'] = collect($data['categories'])
                ->sortBy(fn ($category) => $order->get($category['id'], PHP_INT_MAX))
                ->values()->all();
            abort_unless($disk->put($path, json_encode($data, JSON_THROW_ON_ERROR)), 500);
            \App\Support\LiveSignal::mark('inspiration');
            if ($scope === 'viola-staff-team') {
                $categories = collect($data['categories'])->keyBy('id');
                foreach ($data['items'] as $item) {
                    $old = $authors->get($item['id']);
                    $images = array_filter(array_merge($item['images'] ?? [], [$item['imageUrl'] ?? null]));
                    $before = array_filter(array_merge($old['images'] ?? [], [$old['imageUrl'] ?? null]));
                    if ($old && !array_diff($images, $before)) {
                        continue;
                    }

                    $category = $categories->get($item['clientId'] ?? '');
                    $name = $category['name'] ?? $item['category'];
                    $this->notifyCategory($user, $name, false);
                }

                foreach ($categories->except($previousCategories->all()) as $category) {
                    $this->notifyCategory($user, $category['name'], true);
                }
            }
            return response()->json(['ok' => true, 'board' => $data])->header('Cache-Control', 'private, no-store');
        };
        return $scope === 'viola-staff-team'
            ? \Illuminate\Support\Facades\Cache::store('file')->lock('workspace-inspiration-team', 30)->block(5, $save)
            : $save();
    }

    /** Light list for the browser extension: categories with idea counts, no item payloads. */
    public function categories(Request $request)
    {
        $user = $request->user();
        $scope = $this->scope($request);
        $disk = Storage::disk('local');
        $path = "workspace-inspiration/{$scope}.json";
        $board = $disk->exists($path) ? json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR) : [];
        $items = collect($board['items'] ?? []);
        $counts = $items->countBy(fn ($item) => $item['clientId'] ?? '');
        $covers = $items->groupBy(fn ($item) => $item['clientId'] ?? '')
            ->map(fn ($group) => $group->map(fn ($item) => $item['images'][0] ?? $item['imageUrl'] ?? null)
                ->first(fn ($url) => is_string($url) && !str_starts_with($url, 'data:')));
        return response()->json([
            'categories' => collect($board['categories'] ?? [])->map(fn ($category) => [
                'id' => $category['id'], 'name' => $category['name'], 'count' => $counts->get($category['id'], 0),
                'cover' => $covers->get($category['id']),
            ])->values(),
            'canUseTeam' => $user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff')),
            'canManageCategories' => $scope !== 'viola-staff-team' || $user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff')),
            'user' => ['id' => (string) $user->id, 'name' => $user->name],
        ])->header('Cache-Control', 'private, no-store');
    }

    /** Adds one idea (from the browser extension) without resending the whole board. */
    public function quickSave(Request $request)
    {
        $user = $request->user();
        $scope = $this->scope($request);
        $data = $request->validate([
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,gif,webp', 'max:204800'],
            'category_id' => ['nullable', 'required_without:category_name', 'string', 'regex:/^custom-[a-z0-9-]{1,80}$/'],
            'category_name' => ['nullable', 'required_without:category_id', 'string', 'max:60'],
            'title' => ['nullable', 'string', 'max:300'],
            'note' => ['nullable', 'string', 'max:4000'],
            'source_url' => ['nullable', 'string', 'max:2048', 'regex:/^https?:\/\//i'],
            'kind' => ['nullable', 'in:image,video'],
        ]);
        $stored = $request->file('image')->store("workspace-inspiration-images/{$scope}", 'local');
        abort_unless($stored, 500, 'Could not store the image.');
        self::saveThumbnail($scope, basename($stored));
        $imageUrl = '/clients-calendar/workspace/inspiration/images/'.($scope === 'viola-staff-team' ? 'team-' : '').basename($stored);

        $disk = Storage::disk('local');
        $path = "workspace-inspiration/{$scope}.json";
        $save = function () use ($disk, $path, $scope, $data, $user, $imageUrl) {
            $board = $disk->exists($path) ? json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR) : [];
            $board['items'] = $board['items'] ?? [];
            $board['categories'] = $board['categories'] ?? [];
            $categories = collect($board['categories']);
            $created = false;
            if (!empty($data['category_id'])) {
                $category = $categories->firstWhere('id', $data['category_id']);
                abort_unless($category, 422, 'That category no longer exists.');
            } else {
                $name = trim(preg_replace('/\s+/u', ' ', $data['category_name']));
                abort_if($name === '', 422, 'Category name is required.');
                $category = $categories->first(fn ($c) => mb_strtolower($c['name']) === mb_strtolower($name));
                if (!$category) {
                    abort_if(count($board['categories']) >= 40, 422, 'You already have 40 categories.');
                    $category = ['id' => 'custom-'.strtolower(\Illuminate\Support\Str::random(16)), 'name' => $name];
                    $created = true;
                }
            }
            $now = now()->toISOString();
            $isVideo = ($data['kind'] ?? 'image') === 'video';
            $item = [
                'id' => 'insp_'.((int) floor(microtime(true) * 1000)).bin2hex(random_bytes(2)),
                'title' => trim((string) ($data['title'] ?? '')) ?: 'Web Resource',
                'category' => $category['name'],
                'clientId' => $category['id'],
                'industryType' => $category['id'],
                'note' => trim((string) ($data['note'] ?? '')) ?: null,
                'sourceUrl' => $data['source_url'] ?? null,
                'images' => [$imageUrl],
                'isPinned' => false,
                'linkPreview' => $isVideo && !empty($data['source_url']),
                'viewerLiked' => false,
                'likeCount' => 0,
                'createdAt' => $now,
                'updatedAt' => $now,
                'author' => ['id' => (string) $user->id, 'name' => $user->name],
            ];
            array_unshift($board['items'], $item);
            abort_if(count($board['items']) > 2000, 422, 'The board is full (2000 ideas).');
            // Newest category first, like the Workspace board does on save.
            $board['categories'] = collect($board['categories'])->reject(fn ($c) => $c['id'] === $category['id'])
                ->prepend(['id' => $category['id'], 'name' => $category['name']])->values()->all();
            if ($scope === 'viola-staff-team') $board['revision'] = ($board['revision'] ?? 0) + 1;
            abort_unless($disk->put($path, json_encode($board, JSON_THROW_ON_ERROR)), 500);
            \App\Support\LiveSignal::mark('inspiration');
            if ($scope === 'viola-staff-team') $this->notifyCategory($user, $category['name'], $created);
            return response()->json([
                'ok' => true,
                'item' => ['id' => $item['id'], 'imageUrl' => $imageUrl],
                'category' => $category + ['created' => $created],
            ], 201)->header('Cache-Control', 'private, no-store');
        };
        return $scope === 'viola-staff-team'
            ? \Illuminate\Support\Facades\Cache::store('file')->lock('workspace-inspiration-team', 30)->block(5, $save)
            : \Illuminate\Support\Facades\Cache::store('file')->lock('workspace-inspiration-'.$scope, 30)->block(5, $save);
    }

    private function notifyCategory(User $user, string $category, bool $created): void
    {
        // One notification per person every 24 hours, whatever the category: someone may add hundreds of ideas a day.
        // The team board lock serializes this check across staff saves.
        $cache = \Illuminate\Support\Facades\Cache::store('file');
        $key = 'workspace-inspiration-notification-daily:'.$user->id;
        if ($cache->has($key)) {
            return;
        }

        $firstName = \App\Support\DailyStaffNotifications::firstName($user->name);
        $body = $created
            ? "کەتەگۆرییەکی نوێ بە ناوی \u{2068}{$category}\u{2069} لەلایەن \u{2068}{$firstName}\u{2069} زیادکرا"
            : "ئیلهامێکی نوێ بۆ \u{2068}{$category}\u{2069} لەلایەن \u{2068}{$firstName}\u{2069} زیادکرا";

        \App\Services\RoleTaskNotification::send(
            $user,
            $created ? 'کەتەگۆریی نوێی ئیلهام 🧠' : 'ئیلهامی نوێ 🧠',
            $body,
            '/?tool=inspiration',
            ['super-admin', 'viola-staff', 'manager', 'content-writer', 'designer', 'production-team'],
            'inspiration',
            greetRecipient: false
        );
        $cache->put($key, true, now()->addDay());
    }
}
