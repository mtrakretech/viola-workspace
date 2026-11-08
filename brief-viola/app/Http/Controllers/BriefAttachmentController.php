<?php

namespace App\Http\Controllers;

use App\Models\BriefAttachment;
use App\Services\BriefLinkAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class BriefAttachmentController extends Controller
{
    private const FIELD_KEYS = [
        'brand_files',
        'photography_references',
        'design_examples',
        'final_attachments',
    ];

    private const ALLOWED_MIMES = 'jpg,jpeg,png,webp,pdf,doc,docx,zip';

    public function store(Request $request, string $token): JsonResponse
    {
        $access = app(BriefLinkAccess::class);
        $link = $access->byToken($token);
        if ($error = $access->apiError($request, $link, mutating: true)) return $error;
        $submission = $link->submission;

        $validated = $request->validate([
            'field_key' => ['required', 'string', 'in:' . implode(',', self::FIELD_KEYS)],
            'file' => [
                'required',
                'file',
                'max:10240',
                'mimes:' . self::ALLOWED_MIMES,
            ],
        ]);

        try {
            $file = $validated['file'];
            // New uploads are private. They are served only through the link-aware route below.
            $folder = "brief-attachments/{$submission->id}";
            $path = $file->store($folder, 'local');

            if (! $path) {
                Log::error('BriefAttachment: store failed to write file', [
                    'link_id' => $link->id,
                    'field_key' => $validated['field_key'],
                    'original_name' => $file->getClientOriginalName(),
                ]);
                return response()->json([
                    'message' => 'Could not store file. Please try again.',
                ], 500);
            }

            $attachment = $submission->attachments()->create([
                'field_key' => $validated['field_key'],
                'disk' => 'local',
                'path' => $path,
                'original_name' => $file->getClientOriginalName(),
                'mime_type' => $file->getMimeType(),
                'size' => $file->getSize(),
            ]);

            return response()->json([
                'id' => $attachment->id,
                'field_key' => $attachment->field_key,
                'original_name' => $attachment->original_name,
                'mime_type' => $attachment->mime_type,
                'size' => $attachment->size,
                'url' => route('brief.attachments.view', ['token' => $token, 'attachment' => $attachment->id]),
            ], 201);
        } catch (\Throwable $e) {
            Log::error('BriefAttachment: upload exception', [
                'link_id' => $link->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Upload failed. Please try again.',
            ], 500);
        }
    }

    public function destroy(Request $request, string $token, BriefAttachment $attachment): JsonResponse
    {
        $access = app(BriefLinkAccess::class);
        $link = $access->byToken($token);
        if ($error = $access->apiError($request, $link, mutating: true)) return $error;
        $submission = $link->submission;

        if ($attachment->brief_submission_id !== $submission->id) {
            return response()->json([
                'message' => 'Attachment not found.',
            ], 404);
        }

        Storage::disk($attachment->disk)->delete($attachment->path);
        $attachment->delete();

        return response()->json(['status' => 'deleted']);
    }

    public function view(Request $request, string $token, BriefAttachment $attachment)
    {
        $access = app(BriefLinkAccess::class);
        $link = $access->byToken($token);
        if ($error = $access->apiError($request, $link)) return $error;

        if (! $link->submission || $attachment->brief_submission_id !== $link->submission->id) {
            abort(404);
        }

        $disk = Storage::disk($attachment->disk);
        if (! $disk->exists($attachment->path)) {
            abort(404);
        }

        return response()->file($disk->path($attachment->path), [
            'Content-Type' => $attachment->mime_type ?: 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }
}
