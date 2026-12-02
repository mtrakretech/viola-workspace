<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission): mixed
    {
        $user = $request->user();

        if (!$user) {
            abort(403);
        }

        // Super admin can do everything
        if ($user->isSuperAdmin() || (!$user->isClient() && $user->hasRole('viola-staff') && in_array($permission, ['view-calendar','view-clients','view-tasks','view-own-tasks','view-production-team'], true))) {
            return $next($request);
        }

        if (($user->hasPostOnlyAccess() && !in_array($permission, ['view-calendar', 'view-clients', 'view-own-tasks', 'view-tasks', 'complete-tasks', 'view-production-team', 'fill-production-team'], true))
            || !$user->hasPermission($permission)) {
            abort(403, 'Unauthorized. You do not have the required permission.');
        }

        return $next($request);
    }
}
