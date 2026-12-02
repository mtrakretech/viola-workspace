<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureWorkspaceSpacesAccess
{
    public function handle(Request $request, Closure $next): mixed
    {
        $user = $request->user();
        abort_unless($user && $user->is_active && (!$user->isClient() && ($user->isSuperAdmin() || $user->hasRole('viola-staff') || $user->hasRole('manager') || $user->hasRole('content-writer')) && ($user->isSuperAdmin() || $user->hasPermission('workspace-spaces'))), 403);
        return $next($request);
    }
}
