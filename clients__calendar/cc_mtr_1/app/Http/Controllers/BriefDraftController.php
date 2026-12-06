<?php

namespace App\Http\Controllers;

use App\Models\BriefSubmission;
use App\Models\BriefLink;
use App\Services\BriefLinkAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\View\View;

class BriefDraftController extends Controller
{
    public function workspaceQuestionnaire(Request $request): HttpResponse
    {
        return response()->view('brief.wizard', [
            'submission' => null,
            'workspaceMode' => true,
            'clientQuestionnaire' => $request->user()->isClient(),
            'initialData' => [],
            'attachments' => [],
            'wasSubmitted' => false,
            'linkToken' => '',
            'resumeUrl' => '',
            'showExpiryCountdown' => false,
            'expiresAtIso' => null,
            'expiryLabel' => null,
        ])->withHeaders(['Cache-Control' => 'private, no-store, max-age=0', 'Referrer-Policy' => 'no-referrer', 'X-Robots-Tag' => 'noindex, nofollow']);
    }

    public function create(Request $request): JsonResponse
    {
        if ($request->user()?->isClient()) abort_unless($request->user()->workspaceClients()->count() === 1, 422, 'A single linked business is required.');
        $draft = BriefSubmission::createDraft();
        if ($request->user()?->isClient()) { $draft->client_id = $request->user()->workspaceClients()->value('clients.id'); $draft->save(); }
        $link = BriefLink::createForSubmission($draft, $draft->draft_token, legacy: true);

        return response()->json([
            'token' => $link->rawToken(),
            'resume_url' => $link->shareUrl(),
            'status' => $draft->status,
        ], 201);
    }

    public function resume(Request $request, string $token): View|HttpResponse
    {
        return $this->renderLink($request, app(BriefLinkAccess::class)->byToken($token), $token, route('brief.resume.unlock', $token));
    }

    public function resumeSlug(Request $request, string $slug): View|HttpResponse
    {
        $link = app(BriefLinkAccess::class)->bySlug($slug);

        return $this->renderLink($request, $link, $link?->rawToken() ?? '', route('brief.slug.unlock', $slug));
    }

    public function unlockToken(Request $request, string $token): RedirectResponse
    {
        return $this->unlock($request, app(BriefLinkAccess::class)->byToken($token), route('brief.resume', $token));
    }

    public function unlockSlug(Request $request, string $slug): RedirectResponse
    {
        $link = app(BriefLinkAccess::class)->bySlug($slug);

        return $this->unlock($request, $link, route('brief.slug', $slug));
    }

    public function update(Request $request, string $token): JsonResponse
    {
        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $access = app(BriefLinkAccess::class);
        $link = $access->byToken($token);
        if ($error = $access->apiError($request, $link, mutating: true)) return $error;
        $draft = $link->submission;

        $request->validate([
            'current_section' => ['nullable', 'integer', 'min:1', 'max:15'],
            'data' => ['present', 'array'],
        ]);

        // Use raw input data to preserve ALL fields — never use validated() for the full data array
        $draft->syncFromData($request->input('data', []), $request->input('current_section'));
        $draft->save();

        return response()->json([
            'status' => $draft->status,
            'summary' => [
                'business_name' => $draft->business_name,
                'industry' => $draft->industry,
                'email' => $draft->email,
                'phone' => $draft->phone,
            ],
        ]);
    }

    public function submit(Request $request, string $token): JsonResponse
    {
        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $access = app(BriefLinkAccess::class);
        $link = $access->byToken($token);
        if ($error = $access->apiError($request, $link, mutating: true)) return $error;
        $draft = $link->submission;

        // Validate only the required fields — the full data array will be stored as-is
        $validator = Validator::make($request->all(), [
            'data' => ['required', 'array'],
            'data.business_name' => ['required', 'string', 'max:255'],
            'data.industry' => ['required', 'string', 'max:255'],
            'data.email' => ['nullable', 'email', 'max:255'],
            'data.phone' => ['nullable', 'string', 'max:255'],
            'data.social_media_accounts' => ['nullable', 'array'],
            'data.final_review_confirmed' => ['accepted'],
        ]);

        $validator->after(function ($validator) use ($request): void {
            $data = $request->input('data', []);
            $hasSocial = collect($data['social_media_accounts'] ?? [])
                ->filter(function ($item): bool {
                    if (is_string($item)) {
                        return trim($item) !== '';
                    }

                    if (is_array($item)) {
                        return filled($item['url'] ?? $item['value'] ?? null);
                    }

                    return filled($item);
                })
                ->isNotEmpty();

            if (blank($data['email'] ?? null) && blank($data['phone'] ?? null) && ! $hasSocial) {
                $validator->errors()->add('data.contact', 'Provide at least one contact method.');
            }
        });

        // This throws ValidationException if validation fails
        $validator->validate();

        // CRITICAL: Use raw input data, NOT validated() — validated() strips
        // all keys except the 6 dot-notation rules above, losing 90% of the form.
        $fullData = $request->input('data', []);

        // Safety: reject submissions with almost no data (prevents empty drafts from being submitted)
        $meaningfulKeys = array_filter($fullData, fn ($v) => filled($v));
        if (count($meaningfulKeys) < 3) {
            return response()->json([
                'message' => 'Please fill out the brief before submitting. Not enough data provided.',
            ], 422);
        }

        // Updates the EXISTING record in-place — never creates a new record.
        // Same ID, same token, same attachments — only status and data change.
        $draft->syncFromData($fullData);
        $firstSubmission = $draft->status !== BriefSubmission::STATUS_SUBMITTED;
        $draft->status = BriefSubmission::STATUS_SUBMITTED;
        $draft->submitted_at = now();
        $draft->save();
        if ($firstSubmission) \App\Services\WorkspaceSectionNotification::added($request->user(), 'بریفی سۆشیال میدیا', $draft->business_name ?? '', '/clients-calendar/social-brief/admin/submissions', $draft->client_id, 'social-brief:'.$draft->id);

        return response()->json([
            'status' => $draft->status,
            'submitted_at' => $draft->submitted_at?->setTimezone('Asia/Baghdad')->toIso8601String(),
            'id' => $draft->id,
        ]);
    }

    private function renderLink(Request $request, ?BriefLink $link, string $token, string $unlockAction): View|HttpResponse
    {
        if (! $link) {
            return response()->view('brief.link-unavailable', ['reason' => 'not-found'], 404);
        }

        if ($reason = $link->unavailableReason()) {
            return response()->view('brief.link-unavailable', compact('reason'), 410);
        }

        $access = app(BriefLinkAccess::class);
        if (! $access->isUnlocked($request, $link)) {
            return response()->view('brief.access-code', [
                'label' => $link->label,
                'mode' => $link->access_mode,
                'action' => $unlockAction,
                'shareUrl' => $link->shareUrl(),
                'showExpiryCountdown' => $link->show_expiry_countdown && $link->expires_at !== null,
                'expiresAtIso' => $link->expires_at?->setTimezone('UTC')->toIso8601String(),
                'expiryLabel' => $link->expires_at?->setTimezone('Asia/Baghdad')->format('M j, Y · g:i A').' Iraq time',
            ])->withHeaders([
                'Cache-Control' => 'private, no-store, max-age=0',
                'Referrer-Policy' => 'no-referrer',
                'X-Robots-Tag' => 'noindex, nofollow',
            ]);
        }

        $draft = $link->submission;
        if (! $draft) {
            return response()->view('brief.link-unavailable', ['reason' => 'not-found'], 404);
        }

        $link->forceFill([
            'last_accessed_at' => now(),
            'access_count' => $link->access_count + 1,
        ])->save();

        if ($draft->status === BriefSubmission::STATUS_SUBMITTED && ! $link->allow_edit_after_submit) {
            return view('brief.closed');
        }

        $attachments = $draft->attachments()->latest()->get()->map(fn ($attachment): array => [
            'id' => $attachment->id,
            'field_key' => $attachment->field_key,
            'original_name' => $attachment->original_name,
            'mime_type' => $attachment->mime_type,
            'size' => $attachment->size,
            'url' => route('brief.attachments.view', ['token' => $token, 'attachment' => $attachment->id]),
        ]);

        return response()->view('brief.wizard', [
            'submission' => $draft,
            'initialData' => $draft->data ?? [],
            'attachments' => $attachments,
            'wasSubmitted' => $draft->status === BriefSubmission::STATUS_SUBMITTED,
            'linkToken' => $token,
            'resumeUrl' => $link->shareUrl(),
            'showExpiryCountdown' => $link->show_expiry_countdown && $link->expires_at !== null,
            'expiresAtIso' => $link->expires_at?->setTimezone('UTC')->toIso8601String(),
            'expiryLabel' => $link->expires_at?->setTimezone('Asia/Baghdad')->format('M j, Y · g:i A').' Iraq time',
        ])->withHeaders([
            'Cache-Control' => 'private, no-store, max-age=0',
            'Referrer-Policy' => 'no-referrer',
            'X-Robots-Tag' => 'noindex, nofollow',
        ]);
    }

    private function unlock(Request $request, ?BriefLink $link, string $destination): RedirectResponse
    {
        if (! $link || $link->unavailableReason() !== null) {
            return redirect()->to($destination)->withErrors(['code' => 'This link is expired or no longer active.']);
        }

        $request->merge(['code' => BriefSubmission::normalizeAsciiDigits((string) $request->input('code', ''))]);
        $request->validate(['code' => ['required', 'string', 'max:128']]);
        $code = (string) $request->input('code');

        if ($link->access_mode === BriefLink::ACCESS_PIN && ! preg_match('/^\d{6}$/', $code)) {
            return back()->withErrors(['code' => 'Enter the six-digit PIN.']);
        }

        $access = app(BriefLinkAccess::class);
        $key = $access->rateLimitKey($request, $link);
        if (RateLimiter::tooManyAttempts($key, 6)) {
            return back()->withErrors(['code' => 'Too many attempts. Please wait ten minutes and try again.']);
        }

        if (! $access->unlock($request, $link, $code)) {
            return back()->withErrors(['code' => 'That access code is not correct.']);
        }

        return redirect()->to($destination);
    }
}
