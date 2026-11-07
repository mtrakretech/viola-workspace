<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureStandardArea
{
    public function handle(Request $request, Closure $next): mixed
    {
        abort_if($request->user()?->isProductionOnly(), 403, 'This account has Production Team access only.');
        return $next($request);
    }
}
