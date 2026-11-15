<?php

namespace App\Http\Controllers;

use App\Models\Client;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class WorkspaceClientAssetController extends Controller
{
    private const CATEGORIES = ['Brief', 'Logos', 'Fonts', 'Brand Assets', 'Video Outro'];

    private function authorizeRead(Request $request, Client $client): void
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || $user->workspaceClients()->whereKey($client->id)->exists(), 403);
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
            'file' => ['required', 'file', 'max:102400', 'extensions:pdf,doc,docx,txt,png,jpeg,jpg,webp,gif,svg,ai,eps,otf,ttf,woff,woff2,zip,mp4,mov,webm'],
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
        return back()->with('success', 'Asset uploaded.');
    }

    private function storeChunk(Request $request, Client $client)
    {
        $data = $request->validate([
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'transfer' => 'required|uuid',
            'name' => 'required|string|max:255',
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
        $out = fopen($partial, 'c+b');
        abort_unless($out, 507, 'Cannot open the upload on storage.');
        try {
            abort_unless(flock($out, LOCK_EX), 503);
            abort_if($disk->exists($final) || fstat($out)['size'] !== $offset, 409, 'Upload offset does not match.');
            $in = fopen($data['file']->getPathname(), 'rb');
            abort_unless($in, 500);
            try {
                fseek($out, $offset);
                if (stream_copy_to_stream($in, $out) !== $chunkSize || !fflush($out)) {
                    ftruncate($out, $offset);
                    abort(507, 'Not enough storage to finish the upload.');
                }
            } finally {
                fclose($in);
            }
            if ($offset + $chunkSize === $size) {
                abort_unless(rename($partial, $disk->path($final)), 507);
                try {
                    DB::table('workspace_client_assets')->insert([
                        'client_id' => $client->id, 'category' => $data['category'], 'path' => $final,
                        'name' => basename(str_replace(chr(92), '/', $data['name'])),
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                } catch (\Throwable $error) {
                    $disk->delete($final);
                    throw $error;
                }
            }
        } finally {
            fclose($out);
        }
        return response()->json(['received' => $offset + $chunkSize]);
    }

    public function originalLogo(Request $request, Client $client)
    {
        $this->authorizeRead($request, $client);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-assets-download'), 403);
        $path = $client->main_logo_path;
        abort_unless($path && str_starts_with($path, 'clients/') && Storage::disk('public')->exists($path), 404);
        return Storage::disk('public')->download($path, basename($path), [
            'Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function download(Request $request, Client $client, int $asset)
    {
        $this->authorizeRead($request, $client);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-assets-download'), 403);
        $file = DB::table('workspace_client_assets')->where('client_id', $client->id)->find($asset);
        abort_unless($file && Storage::disk('local')->exists($file->path), 404);
        return Storage::disk('local')->download($file->path, basename(str_replace('\\', '/', $file->name)), [
            'Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store',
        ]);
    }

    public function preview(Request $request, Client $client, int $asset)
    {
        $this->authorizeRead($request, $client);
        abort_unless($request->user()->isSuperAdmin() || $request->user()->hasPermission('workspace-assets-download'), 403);
        $file = DB::table('workspace_client_assets')->where('client_id', $client->id)->find($asset);
        $disk = Storage::disk('local');
        abort_unless($file && $disk->exists($file->path), 404);
        $mime = mime_content_type($disk->path($file->path));
        abort_unless(in_array($mime, ['image/png', 'image/jpeg', 'image/gif', 'image/webp'], true), 415);
        return $disk->response($file->path, null, ['Content-Type' => $mime, 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    public function destroy(Request $request, Client $client, int $asset)
    {
        abort_unless($request->user()->isSuperAdmin(), 403);
        $query = DB::table('workspace_client_assets')->where('client_id', $client->id)->where('id', $asset);
        $file = $query->first();
        abort_unless($file, 404);
        $query->delete();
        Storage::disk('local')->delete($file->path);
        return back()->with('success', 'Asset deleted.');
    }
}
