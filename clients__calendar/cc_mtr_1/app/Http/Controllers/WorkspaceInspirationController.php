<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class WorkspaceInspirationController extends Controller
{
    public function __invoke(Request $request)
    {
        $user = $request->user();
        abort_unless($user->is_active && ($user->isSuperAdmin() || $user->hasPermission('workspace-inspiration')), 403);
        $disk = Storage::disk('local');
        $path = "workspace-inspiration/{$user->id}.json";
        if ($request->isMethod('get')) {
            return response()->json(['board' => $disk->exists($path) ? json_decode($disk->get($path), true, flags: JSON_THROW_ON_ERROR) : null])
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
        abort_unless($disk->put($path, json_encode($data, JSON_THROW_ON_ERROR)), 500);
        return response()->json(['ok' => true])->header('Cache-Control', 'private, no-store');
    }
}
