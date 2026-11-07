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
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            return $request->expectsJson()
                ? response()->json(['message' => 'This account is inactive.'], 401)
                : redirect()->route('login');
        }
        return $next($request);
    }
}
