<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureStaffUser
{
    public function handle(Request $request, Closure $next): mixed
    {
        $user = $request->user();

        if (! $user) {
            abort(403);
        }

        if ($user->isClient()) {
            abort(403, 'Client accounts cannot access this area.');
        }

        return $next($request);
    }
}
