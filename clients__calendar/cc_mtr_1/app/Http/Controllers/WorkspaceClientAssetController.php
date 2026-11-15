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
