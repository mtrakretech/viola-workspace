<?php

namespace App\Http\Controllers;

use App\Models\{BriefAttachment, BriefLink, BriefSubmission, User};
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\Storage;

/**
 * The social media briefs as data, for the iPhone and Android apps. The same people see the same briefs here as on the
 * pages under /social-brief/workspace: the staff all of them, a client only those of their own businesses.
 */
class WorkspaceSocialBriefController extends Controller
{
    private const FIELDS = ['id', 'client_id', 'status', 'business_name', 'industry', 'website', 'phone', 'email', 'created_at', 'submitted_at'];

    /** Only what this person may see. */
    private static function visible(User $user): Builder
    {
        abort_unless($user->is_active, 403);

        return BriefSubmission::query()->when($user->isClient(), fn ($query) => $query->whereIn('client_id', $user->workspaceClients()->select('id')));
    }

    private static function answer(array $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'no-store, private');
    }

    public function index(Request $request): JsonResponse
    {
        $briefs = self::visible($request->user())->select(self::FIELDS)->withCount('attachments')->latest('id')->limit(500)->get();

        return self::answer(['briefs' => $briefs->map(fn (BriefSubmission $brief) => $brief->only([...self::FIELDS, 'attachments_count']))]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $brief = self::visible($request->user())->with('attachments')->findOrFail($id);
        $answer = ['brief' => $brief->only(self::FIELDS) + [
            'attachments_count' => $brief->attachments->count(),
            'data' => (object) ($brief->data ?? []),
            'attachments' => $brief->attachments->map(fn (BriefAttachment $file) => $file->only(['id', 'field_key', 'original_name', 'mime_type', 'size'])),
        ]];
        // A link opens the brief for whoever holds it, so only those who may make one also see them.
        if ($request->user()->isSuperAdmin()) {
            $answer['links'] = $brief->links()->latest('id')->get()->map(fn (BriefLink $link) => $link->only(['id', 'label', 'custom_slug', 'access_mode', 'show_expiry_countdown', 'allow_edit_after_submit']) + [
                'url' => $link->shareUrl(), 'expires_at' => $link->expires_at?->toIso8601String(), 'is_revoked' => (bool) $link->revoked_at,
            ]);
        }

        return self::answer($answer);
    }

    public function file(Request $request, int $id, int $file)
    {
        $file = self::visible($request->user())->findOrFail($id)->attachments()->findOrFail($file);
        abort_unless(Storage::disk($file->disk)->exists($file->path), 404);

        // As a download, so nothing that somebody sent in ever runs as a page of the workspace.
        return Storage::disk($file->disk)->download($file->path, $file->original_name, ['Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
    }
}
