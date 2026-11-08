<?php

namespace App\Services;

use App\Models\BriefLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class BriefLinkAccess
{
    public function byToken(string $token): ?BriefLink
    {
        return BriefLink::query()->where('token_hash', hash('sha256', $token))->first();
    }

    public function bySlug(string $slug): ?BriefLink
    {
        return BriefLink::query()->where('custom_slug', $slug)->first();
    }

    public function isUnlocked(Request $request, BriefLink $link): bool
    {
        if (! $link->requiresCode()) {
            return true;
        }

        $session = $request->session()->get($link->unlockedSessionKey());

        return is_array($session)
            && (int) ($session['version'] ?? 0) === (int) $link->auth_version
            && (int) ($session['unlocked_at'] ?? 0) >= now('UTC')->subHours(8)->timestamp;
    }

    public function unlock(Request $request, BriefLink $link, string $code): bool
    {
        if ($link->unavailableReason() !== null || ! $link->requiresCode()) {
            return ! $link->requiresCode() && $link->unavailableReason() === null;
        }

        $key = $this->rateLimitKey($request, $link);

        if (RateLimiter::tooManyAttempts($key, 6)) {
            return false;
        }

        if (! filled($link->access_code_hash) || ! Hash::check($code, $link->access_code_hash)) {
            RateLimiter::hit($key, 600);

            return false;
        }

        RateLimiter::clear($key);
        // Rotate the session ID without invalidating forms open in another workspace tab.
        $request->session()->migrate(true);
        $request->session()->put($link->unlockedSessionKey(), [
            'version' => (int) $link->auth_version,
            'unlocked_at' => now('UTC')->timestamp,
        ]);

        return true;
    }

    public function apiError(Request $request, ?BriefLink $link, bool $mutating = false): ?JsonResponse
    {
        if (! $link) {
            return response()->json(['message' => 'Brief link not found.'], 404);
        }

        if ($reason = $link->unavailableReason()) {
            return response()->json([
                'message' => $reason === 'expired' ? 'This brief link has expired.' : 'This brief link is no longer active.',
                'link_unavailable' => true,
            ], 410);
        }

        if (! $this->isUnlocked($request, $link)) {
            return response()->json([
                'message' => 'Enter the access code to continue.',
                'access_code_required' => true,
            ], 423);
        }

        if ($mutating && $link->submission?->status === 'submitted' && ! $link->allow_edit_after_submit) {
            return response()->json([
                'message' => 'Editing is closed for this submitted brief.',
                'editing_closed' => true,
            ], 409);
        }

        return null;
    }

    public function rateLimitKey(Request $request, BriefLink $link): string
    {
        return 'brief-link-unlock:'.$link->getKey().':'.($request->ip() ?? 'unknown');
    }
}
