<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class EnsureActiveWorkspaceUser
{
    public function handle(Request $request, Closure $next): mixed
    {
        if ($request->user() && !$request->user()->fresh()?->is_active) {
            $pending = $request->user()->fresh();
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            if ($pending?->email_verified_at) {
                $request->session()->put('workspace_pending_user', $pending->id);
            }
            return $request->expectsJson()
                ? response()->json(['message' => 'This account is inactive.'], 401)
                : redirect()->route('login');
        }
        return $next($request);
    }
}
