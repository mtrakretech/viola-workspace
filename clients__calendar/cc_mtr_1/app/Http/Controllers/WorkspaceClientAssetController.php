<?php

namespace App\Http\Controllers;

use App\Models\Client;
use App\Support\AssetPreview;
use App\Support\ClientAssetAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class WorkspaceClientAssetController extends Controller
{
    private const CATEGORIES = ['Brief', 'Logos', 'Fonts', 'Brand Assets', 'Video Outro', 'Notes', 'Links'];

    /** Types the viewer may play inline. The response type comes from this map, never from the uploaded file. */
    private const MEDIA = [
        'jpg' => ['image', 'image/jpeg'], 'jpeg' => ['image', 'image/jpeg'], 'png' => ['image', 'image/png'], 'gif' => ['image', 'image/gif'],
        'webp' => ['image', 'image/webp'], 'avif' => ['image', 'image/avif'], 'svg' => ['image', 'image/svg+xml'],
        'mp4' => ['video', 'video/mp4'], 'm4v' => ['video', 'video/mp4'], 'mov' => ['video', 'video/quicktime'], 'webm' => ['video', 'video/webm'], 'ogv' => ['video', 'video/ogg'],
        'mp3' => ['audio', 'audio/mpeg'], 'm4a' => ['audio', 'audio/mp4'], 'aac' => ['audio', 'audio/aac'], 'wav' => ['audio', 'audio/wav'],
        'ogg' => ['audio', 'audio/ogg'], 'oga' => ['audio', 'audio/ogg'], 'flac' => ['audio', 'audio/flac'],
        'pdf' => ['pdf', 'application/pdf'],
    ];

    private function authorizeRead(Request $request, Client $client): void
    {
        $user = $request->user();
        abort_unless(ClientAssetAccess::canRead($user, $client), 403);
    }

    public function store(Request $request, Client $client)
    {
        $this->authorizeRead($request, $client);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-assets-upload'), 403);
        if ($request->has('transfer')) {
            return $this->storeChunk($request, $client);
        }
        $data = $request->validate([
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'file' => ['required', 'file', 'max:102400'],
        ]);
        $path = $data['file']->store('workspace-client-assets/'.$client->id, 'local');
        abort_unless($path, 500);
        try {
            DB::table('workspace_client_assets')->insert([
                'client_id' => $client->id, 'category' => $data['category'], 'path' => $path,
                'name' => mb_substr($data['file']->getClientOriginalName(), 0, 255),
                'created_at' => now(), 'updated_at' => now(),
            ]);
        } catch (\Throwable $error) {
            Storage::disk('local')->delete($path);
            throw $error;
        }
        \App\Services\WorkspaceSectionNotification::added($request->user(), 'فایلەکانی کڕیار', $client->name, '/clients-calendar/clients/'.$client->id, $client->id);
        return back()->with('success', 'Asset uploaded.');
    }

    public function storeEntry(Request $request, Client $client)
    {
        $this->authorizeRead($request, $client);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-assets-upload'), 403);
        $data = $request->validate([
            'category' => ['required', Rule::in(['Notes', 'Links'])],
            'name' => $request->input('category') === 'Links' ? 'nullable|string|max:255' : 'required|string|max:255',
            'content' => $request->input('category') === 'Links'
                ? 'required|string|max:2048|url:http,https'
                : 'required|string|max:10000',
        ]);

        if ($data['category'] === 'Links') {
            $data['name'] = trim($data['name'] ?? '') ?: (parse_url($data['content'], PHP_URL_HOST) ?: 'Link');
        }

        DB::table('workspace_client_assets')->insert($data + [
            'client_id' => $client->id, 'path' => '',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        \App\Services\WorkspaceSectionNotification::added($request->user(), 'فایلەکانی کڕیار', $client->name, '/clients-calendar/clients/'.$client->id, $client->id);
        return back()->with('success', 'Entry saved.');
    }

    private function storeChunk(Request $request, Client $client)
    {
        $data = $request->validate([
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'transfer' => 'required|uuid',
            'name' => 'required|string|max:255',
            'relative_path' => ['nullable', 'string', 'max:2048', function ($attribute, $value, $fail) {
                $segments = explode('/', $value);
                if (count($segments) < 2 || array_intersect($segments, ['', '.', '..']) || str_contains($value, chr(92)) || preg_match('/[[:cntrl:]]/', $value)) {
                    $fail('The folder path is invalid.');
                }
            }],
            'offset' => 'required|integer|min:0',
            'size' => 'required|integer|min:1',
            'file' => 'required|file|max:8192',
        ]);
        $disk = Storage::disk('local');
        $dir = 'workspace-client-assets/'.$client->id;
        $disk->makeDirectory($dir);
        $base = $dir.'/'.$request->user()->id.'-'.$data['transfer'];
        $partial = $disk->path($base.'.part');
        $final = $base.'.original';
        $chunkSize = $data['file']->getSize();
        $offset = (int) $data['offset'];
        $size = (int) $data['size'];
        abort_if($chunkSize < 1 || $offset > $size - $chunkSize, 422);
        $lock = fopen($disk->path($base.'.lock'), 'c+b');
        abort_unless($lock, 507, 'Cannot open upload storage.');
        try {
            abort_unless(flock($lock, LOCK_EX), 503);
            $existing = DB::table('workspace_client_assets')->where('client_id', $client->id)->where('path', $final)->first();
            if ($existing) {
                abort_unless($existing->category === $data['category'] && $existing->name === basename(str_replace(chr(92), '/', $data['name']))
                    && $existing->relative_path === ($data['relative_path'] ?? null) && $disk->exists($final) && $disk->size($final) === $size, 409, 'Upload metadata does not match.');
                return response()->json(['received' => $offset + $chunkSize, 'asset' => ['id' => $existing->id]]);
            }

            $out = fopen($partial, 'c+b');
            abort_unless($out, 507, 'Cannot open the upload on storage.');
            try {
                $currentSize = fstat($out)['size'];
                abort_if($offset > $currentSize, 409, 'Upload offset does not match.');
                $in = fopen($data['file']->getPathname(), 'rb');
                abort_unless($in, 500);
                try {
                    fseek($out, $offset);
                    if ($offset < $currentSize) {
                        abort_unless($offset + $chunkSize <= $currentSize && fread($out, $chunkSize) === stream_get_contents($in), 409, 'Retried chunk does not match.');
                    } elseif (stream_copy_to_stream($in, $out) !== $chunkSize || !fflush($out)) {
                        ftruncate($out, $offset);
                        abort(507, 'Not enough storage to finish the upload.');
                    }
                } finally {
                    fclose($in);
                }
            } finally {
                fclose($out);
            }

            $asset = null;
            if ($offset + $chunkSize === $size) {
                abort_unless($disk->size($base.'.part') === $size && rename($partial, $disk->path($final)), 507);
                try {
                    $id = DB::table('workspace_client_assets')->insertGetId([
                        'client_id' => $client->id, 'category' => $data['category'], 'path' => $final,
                        'name' => basename(str_replace(chr(92), '/', $data['name'])),
                        'relative_path' => $data['relative_path'] ?? null,
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                    $asset = ['id' => $id];
                    \App\Services\WorkspaceSectionNotification::added($request->user(), 'فایلەکانی کڕیار', $client->name, '/clients-calendar/clients/'.$client->id, $client->id);
                } catch (\Throwable $error) {
                    rename($disk->path($final), $partial);
                    throw $error;
                }
            }
            return response()->json(['received' => $offset + $chunkSize, 'asset' => $asset]);
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    public function originalLogo(Request $request, Client $client)
    {
        $this->authorizeRead($request, $client);
        abort_unless(ClientAssetAccess::canDownload($request->user()), 403);
        $path = $client->main_logo_path;
        abort_unless($path && str_starts_with($path, 'clients/') && Storage::disk('public')->exists($path), 404);
        return Storage::disk('public')->download($path, basename($path), [
            'Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function download(Request $request, Client $client, int $asset)
    {
        $this->authorizeRead($request, $client);
        abort_unless(ClientAssetAccess::canDownload($request->user()), 403);
        $file = DB::table('workspace_client_assets')->where('client_id', $client->id)->find($asset);
        abort_unless($file && $file->path && Storage::disk('local')->exists($file->path), 404);
        return Storage::disk('local')->download($file->path, basename(str_replace('\\', '/', $file->name)), [
            'Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store',
        ]);
    }

    public function preview(Request $request, Client $client, int $asset)
    {
        $this->authorizeRead($request, $client);
        abort_unless(ClientAssetAccess::canDownload($request->user()), 403);
        $file = DB::table('workspace_client_assets')->where('client_id', $client->id)->find($asset);
        $disk = Storage::disk('local');
        abort_unless($file && $file->path && $disk->exists($file->path), 404);
        $mime = mime_content_type($disk->path($file->path));
        abort_unless(in_array($mime, ['image/png', 'image/jpeg', 'image/gif', 'image/webp'], true), 415);
        return $disk->response($file->path, null, ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    /**
     * Streams an asset for in-page viewing. BinaryFileResponse answers Range requests (206),
     * which iPhones and Safari require before they will play or seek a video.
     */
    public function media(Request $request, Client $client, int $asset)
    {
        $this->authorizeRead($request, $client);
        abort_unless(ClientAssetAccess::canDownload($request->user()), 403);
        $file = DB::table('workspace_client_assets')->where('client_id', $client->id)->find($asset);
        $disk = Storage::disk('local');
        abort_unless($file && $file->path && $disk->exists($file->path), 404);
        $extension = strtolower(pathinfo(str_replace('\\', '/', $file->name), PATHINFO_EXTENSION));
        abort_unless(isset(self::MEDIA[$extension]), 415);
        [$kind, $mime] = self::MEDIA[$extension];
        $full = $disk->path($file->path);
        if ($kind === 'image' && in_array($extension, ['jpg', 'jpeg', 'png', 'gif', 'webp'], true)) {
            abort_unless(str_starts_with((string) @mime_content_type($full), 'image/'), 415);
            if ($request->boolean('preview') && ($small = AssetPreview::path($full))) {
                return response()->file($small, ['Content-Type' => 'image/webp', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=2592000, immutable']);
            }
        }
        if ($kind === 'video') {
            $full = $this->compatibleVideoPreview($full, $extension);
            $mime = 'video/mp4';
        }
        $headers = ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, max-age=3600'];
        // An SVG can carry script; the sandbox keeps it inert even if it is opened directly.
        if ($extension === 'svg') $headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
        return response()->file($full, $headers);
    }

    private function compatibleVideoPreview(string $original, string $extension): string
    {
        $tools = config('services.client_assets.video_tools');
        abort_unless(is_string($tools) && is_executable($tools.'/ffprobe') && is_executable($tools.'/ffmpeg'), 503, 'Video preview is unavailable.');
        $probe = new \Symfony\Component\Process\Process([
            $tools.'/ffprobe', '-v', 'error', '-show_entries',
            'stream=codec_type,codec_name,pix_fmt:format=format_name:format_tags=major_brand', '-of', 'json', $original,
        ]);
        $probe->setTimeout(15);
        $probe->run();
        $metadata = json_decode($probe->getOutput(), true);
        $streams = collect($metadata['streams'] ?? []);
        $video = $streams->firstWhere('codec_type', 'video');
        $audio = $streams->firstWhere('codec_type', 'audio');
        abort_unless($probe->isSuccessful() && $video, 422, 'Could not inspect this video.');
        if (
            in_array($extension, ['mp4', 'm4v'], true)
            && in_array('mp4', explode(',', $metadata['format']['format_name'] ?? ''), true)
            && trim($metadata['format']['tags']['major_brand'] ?? 'qt') !== 'qt'
            && $video['codec_name'] === 'h264'
            && ($video['pix_fmt'] ?? '') === 'yuv420p'
            && (!$audio || $audio['codec_name'] === 'aac')
        ) {
            return $original;
        }

        $directory = storage_path('app/private/workspace-video-previews');
        abort_unless(is_dir($directory) || @mkdir($directory, 0700, true) || is_dir($directory), 503, 'Video preview is unavailable.');
        $key = hash('sha256', $original.'|'.filesize($original).'|'.filemtime($original));
        $target = $directory.'/'.$key.'.mp4';
        $lock = fopen($directory.'/'.$key.'.lock', 'c');
        abort_unless($lock && flock($lock, LOCK_EX), 503, 'Video preview is unavailable.');
        try {
            if (!is_file($target) || filesize($target) === 0) {
                $temporary = $directory.'/'.$key.'.'.bin2hex(random_bytes(8)).'.tmp.mp4';
                $process = new \Symfony\Component\Process\Process([$tools.'/ffmpeg', '-nostdin', '-v', 'error', '-i', $original, '-map', '0:v:0', '-map', '0:a:0?', '-vf', "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', '-y', $temporary]);
                $process->setTimeout(120);
                try {
                    $process->run();
                    if (!$process->isSuccessful() || !is_file($temporary) || filesize($temporary) === 0 || !rename($temporary, $target)) {
                        abort(503, 'Could not prepare a compatible video preview.');
                    }
                } finally {
                    if (is_file($temporary)) unlink($temporary);
                }
            }
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
        return $target;
    }

    public function destroy(Request $request, Client $client, int $asset)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $query = DB::table('workspace_client_assets')->where('client_id', $client->id)->where('id', $asset);
        $file = $query->first();
        abort_unless($file, 404);
        $query->delete();
        if ($file->path) {
            AssetPreview::forget(Storage::disk('local')->path($file->path));
            Storage::disk('local')->delete($file->path);
        }
        return back()->with('success', 'Asset deleted.');
    }
}
