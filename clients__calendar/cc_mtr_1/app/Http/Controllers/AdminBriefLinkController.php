<?php

namespace App\Http\Controllers;

use App\Models\BriefLink;
use App\Models\BriefSubmission;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Str;

class AdminBriefLinkController extends Controller
{
    private const TIMEZONE = 'Asia/Baghdad';

    public function createInvitation(): View
    {
        return view('admin.submissions.create-link', [
            'defaultExpiry' => now(self::TIMEZONE)->addDays(30)->format('Y-m-d\\TH:i'),
        ]);
    }

    public function storeInvitation(Request $request): RedirectResponse
    {
        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'custom_slug' => ['nullable', 'string', 'min:3', 'max:80', 'regex:/^[A-Za-z0-9][A-Za-z0-9-]*$/', Rule::unique('brief_links', 'custom_slug')],
            'access_mode' => ['required', Rule::in([BriefLink::ACCESS_NONE, BriefLink::ACCESS_PIN, BriefLink::ACCESS_PASSWORD])],
            'access_code' => ['nullable', 'string', 'max:128'],
            'expires_at' => ['nullable', 'date_format:Y-m-d\\TH:i'],
            'allow_edit_after_submit' => ['nullable', 'boolean'],
            'show_expiry_countdown' => ['nullable', 'boolean'],
        ]);

        $this->validateCode($validated['access_mode'], $validated['access_code'] ?? null, required: true);
        $this->ensureFutureExpiry($validated['expires_at'] ?? null);

        $submission = DB::transaction(function () use ($request, $validated): BriefSubmission {
            $submission = BriefSubmission::createDraft();
            $link = BriefLink::createForSubmission(
                submission: $submission,
                createdBy: $request->user()?->id,
                label: $validated['label'],
            );
            $this->applySettings($link, $validated);
            $link->save();

            return $submission;
        });

        return to_route('admin.submissions.links', $submission)
            ->with('success', 'Invitation created. Share the URL and access code separately.');
    }

    public function index(BriefSubmission $submission): View
    {
        return view('admin.submissions.links', [
            'submission' => $submission,
            'links' => $submission->links()->latest()->get(),
            'defaultExpiry' => now(self::TIMEZONE)->addDays(30)->format('Y-m-d\TH:i'),
        ]);
    }

    public function store(Request $request, BriefSubmission $submission): RedirectResponse
    {
        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'custom_slug' => ['nullable', 'string', 'min:3', 'max:80', 'regex:/^[A-Za-z0-9][A-Za-z0-9-]*$/', Rule::unique('brief_links', 'custom_slug')],
            'access_mode' => ['required', Rule::in([BriefLink::ACCESS_NONE, BriefLink::ACCESS_PIN, BriefLink::ACCESS_PASSWORD])],
            'access_code' => ['nullable', 'string', 'max:128'],
            'expires_at' => ['nullable', 'date_format:Y-m-d\TH:i'],
            'allow_edit_after_submit' => ['nullable', 'boolean'],
            'show_expiry_countdown' => ['nullable', 'boolean'],
        ]);

        $this->validateCode($validated['access_mode'], $validated['access_code'] ?? null, required: true);
        $this->ensureFutureExpiry($validated['expires_at'] ?? null);

        $link = DB::transaction(function () use ($request, $submission, $validated): BriefLink {
            $link = BriefLink::createForSubmission(
                submission: $submission,
                createdBy: $request->user()?->id,
                label: $validated['label'],
            );
            $this->applySettings($link, $validated);
            $link->save();

            return $link;
        });

        return to_route('admin.submissions.links', $submission)
            ->with('success', 'Link created. Share the URL and access code separately.');
    }

    public function update(Request $request, BriefSubmission $submission, BriefLink $link): RedirectResponse
    {
        abort_unless($link->brief_submission_id === $submission->id, 404);

        $request->merge(BriefSubmission::normalizeAsciiDigits($request->all()));
        $validated = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'custom_slug' => ['nullable', 'string', 'min:3', 'max:80', 'regex:/^[A-Za-z0-9][A-Za-z0-9-]*$/', Rule::unique('brief_links', 'custom_slug')->ignore($link->id)],
            'access_mode' => ['required', Rule::in([BriefLink::ACCESS_NONE, BriefLink::ACCESS_PIN, BriefLink::ACCESS_PASSWORD])],
            'access_code' => ['nullable', 'string', 'max:128'],
            'expires_at' => ['nullable', 'date_format:Y-m-d\TH:i'],
            'allow_edit_after_submit' => ['nullable', 'boolean'],
            'show_expiry_countdown' => ['nullable', 'boolean'],
            'link_state' => ['required', Rule::in(['active', 'revoked'])],
        ]);

        $this->validateCode(
            $validated['access_mode'],
            $validated['access_code'] ?? null,
            required: $validated['access_mode'] !== BriefLink::ACCESS_NONE
                && ($link->access_mode !== $validated['access_mode'] || ! $link->access_code_hash),
        );
        $this->ensureFutureExpiry($validated['expires_at'] ?? null);

        $wasRevoked = (bool) $link->revoked_at;
        $willBeRevoked = $validated['link_state'] === 'revoked';
        $authChanged = $link->access_mode !== $validated['access_mode']
            || filled($validated['access_code'] ?? null)
            || $wasRevoked !== $willBeRevoked;

        $this->applySettings($link, $validated);
        $link->custom_slug = filled($validated['custom_slug'] ?? null) ? Str::lower($validated['custom_slug']) : null;
        $link->revoked_at = $validated['link_state'] === 'revoked' ? ($link->revoked_at ?? now()) : null;
        if ($authChanged) {
            $link->auth_version++;
        }
        $link->save();

        return to_route('admin.submissions.links', $submission)->with('success', 'Link settings saved.');
    }

    public function rotate(Request $request, BriefSubmission $submission, BriefLink $link): RedirectResponse
    {
        abort_unless($link->brief_submission_id === $submission->id, 404);

        $token = Str::random(48);
        $link->forceFill([
            'token_hash' => hash('sha256', $token),
            'token_encrypted' => Crypt::encryptString($token),
            'custom_slug' => null,
            'revoked_at' => null,
            'auth_version' => $link->auth_version + 1,
        ])->save();

        return to_route('admin.submissions.links', $submission)->with('success', 'Link rotated. The previous URL and custom slug no longer work.');
    }

    private function validateCode(string $mode, ?string $code, bool $required): void
    {
        if ($mode === BriefLink::ACCESS_NONE) {
            return;
        }

        if (! filled($code) && ! $required) {
            return;
        }

        if (! filled($code)) {
            throw ValidationException::withMessages(['access_code' => 'Enter an access code for this link.']);
        }

        if ($mode === BriefLink::ACCESS_PIN && ! preg_match('/^\d{6}$/', $code)) {
            throw ValidationException::withMessages(['access_code' => 'A PIN must contain exactly six digits.']);
        }

        if ($mode === BriefLink::ACCESS_PASSWORD && mb_strlen($code) < 8) {
            throw ValidationException::withMessages(['access_code' => 'A password must contain at least eight characters.']);
        }
    }

    private function applySettings(BriefLink $link, array $validated): void
    {
        $previousMode = $link->access_mode;
        $link->label = $validated['label'];
        $link->access_mode = $validated['access_mode'];
        $link->custom_slug = filled($validated['custom_slug'] ?? null)
            ? Str::lower($validated['custom_slug'])
            : null;
        $link->allow_edit_after_submit = (bool) ($validated['allow_edit_after_submit'] ?? false);
        $link->show_expiry_countdown = (bool) ($validated['show_expiry_countdown'] ?? false);

        if ($link->access_mode === BriefLink::ACCESS_NONE) {
            $link->access_code_hash = null;
        } elseif (filled($validated['access_code'] ?? null)) {
            $link->access_code_hash = Hash::make($validated['access_code']);
        } elseif ($previousMode !== $link->access_mode) {
            throw ValidationException::withMessages(['access_code' => 'Enter an access code for this link.']);
        }

        if (filled($validated['expires_at'] ?? null)) {
            $expiry = CarbonImmutable::createFromFormat('Y-m-d\TH:i', $validated['expires_at'], self::TIMEZONE);
            if ($expiry->lessThanOrEqualTo(now(self::TIMEZONE))) {
                throw ValidationException::withMessages(['expires_at' => 'Choose a future date and time in Iraq time.']);
            }
            // Eloquent reads date columns in the workspace application timezone.
            $link->expires_at = $expiry;
        } else {
            $link->expires_at = null;
        }
    }

    private function ensureFutureExpiry(?string $value): void
    {
        if (! filled($value)) {
            return;
        }

        $expiry = CarbonImmutable::createFromFormat('Y-m-d\TH:i', $value, self::TIMEZONE);
        if ($expiry->lessThanOrEqualTo(now(self::TIMEZONE))) {
            throw ValidationException::withMessages(['expires_at' => 'Choose a future date and time in Iraq time.']);
        }
    }
}
