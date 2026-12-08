<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

class WorkspaceInspirationController extends Controller
{
    private function scope(Request $request, bool $teamImage = false): string
    {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || (!$user->isClient() && ($user->hasRole('viola-staff') || $user->hasPermission('workspace-inspiration')))), 403);
        if (!$teamImage && !$request->boolean('team')) return (string) $user->id;
        abort_unless($user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff')), 403);
        return 'viola-staff-team';
    }

    public function upload(Request $request)
    {
        $user = $request->user();
        $scope = $this->scope($request);
        $request->validate(['image' => ['required', 'file', 'mimes:jpg,jpeg,png,gif,webp', 'max:204800']]);
        $path = $request->file('image')->store("workspace-inspiration-images/{$scope}", 'local');
        abort_unless($path, 500, 'Could not store the image.');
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
            if (! $disk->exists($thumbnail)) {
                $source = $disk->path($path);
                $info = @getimagesize($source);
                // ponytail: Cap decoded pixels to avoid exhausting PHP memory; use an image worker for larger images.
                if ($info && $info[0] > 0 && $info[1] > 0 && $info[0] * $info[1] <= 16000000 && function_exists('imagecreatetruecolor')) {
                    $create = match ($info[2]) {
                        IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng',
                        IMAGETYPE_GIF => 'imagecreatefromgif', IMAGETYPE_WEBP => 'imagecreatefromwebp', default => null,
                    };
                    $image = $create && function_exists($create) ? @$create($source) : false;
                    if ($image) {
                        $scale = min(1, 600 / max($info[0], $info[1]));
                        $thumb = imagecreatetruecolor(max(1, (int) round($info[0] * $scale)), max(1, (int) round($info[1] * $scale)));
                        imagefill($thumb, 0, 0, imagecolorallocate($thumb, 255, 255, 255));
                        imagecopyresampled($thumb, $image, 0, 0, 0, 0, imagesx($thumb), imagesy($thumb), $info[0], $info[1]);
                        ob_start();
                        imagejpeg($thumb, null, 75);
                        $contents = ob_get_clean();
                        imagedestroy($thumb);
                        imagedestroy($image);
                        if ($contents !== false) $disk->put($thumbnail, $contents);
                    }
                }
            }
            if ($disk->exists($thumbnail)) return $disk->response($thumbnail, null, ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=86400', 'X-Content-Type-Options' => 'nosniff']);
        }
        return $disk->response($path, null, ['Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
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
            'items' => ['present', 'array', 'max:100'],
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
            $removedCategories = collect($previous['categories'] ?? [])->pluck('id')->diff(collect($data['categories'])->pluck('id'));
            abort_if($removedCategories->isNotEmpty() && !$user->isSuperAdmin(), 403, 'Only a super admin can delete an inspiration category.');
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
            abort_unless($disk->put($path, json_encode($data, JSON_THROW_ON_ERROR)), 500);
            if ($scope === 'viola-staff-team' && collect($data['items'])->contains(fn ($item) => !$authors->has($item['id']))) \App\Services\WorkspaceSectionNotification::added($user, 'سەرچاوەی ئیلهام', '', '/?tool=inspiration');
            return response()->json(['ok' => true, 'board' => $data])->header('Cache-Control', 'private, no-store');
        };
        return $scope === 'viola-staff-team'
            ? \Illuminate\Support\Facades\Cache::store('file')->lock('workspace-inspiration-team', 30)->block(5, $save)
            : $save();
    }
}
