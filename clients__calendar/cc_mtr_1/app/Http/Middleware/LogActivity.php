<?php

namespace App\Http\Middleware;

use App\Models\ActivityLog;
use App\Models\Client;
use App\Models\ProductionPlan;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;
use App\Models\User;
use Symfony\Component\HttpFoundation\Response;

class LogActivity
{
    public function handle(Request $request, Closure $next): Response
    {
        $actorBefore = $request->user();
        try {
            $response = $next($request);
        } catch (Throwable $exception) {
            if ($request->isMethod('post') && $request->is('login') && ! $request->user()) {
                ActivityLog::create([
                    'user_id' => null, 'user_name' => null, 'action' => 'auth.login_failed',
                    'category' => 'authentication', 'description' => 'Sign-in attempt failed',
                    'route_name' => $request->route()?->getName(), 'status_code' => 302,
                    'ip_address' => $request->ip(), 'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
                    'metadata' => ['method' => 'POST', 'parameters' => [], 'fields' => ['email']], 'created_at' => now(),
                ]);
            }
            throw $exception;
        }
        $route = $request->route();
        $routeName = $route?->getName();
        $isLogin = $request->isMethod('post') && $request->is('login');
        $isLogout = $request->isMethod('post') && $request->is('logout');

        if (! $isLogin && ! $isLogout && ! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return $response;
        }

        if ($routeName === 'activity-logs.feed' || $routeName === 'activity-logs.index') {
            return $response;
        }

        $actor = $request->user() ?? $actorBefore;
        $actorId = $actor && User::whereKey($actor->id)->exists() ? $actor->id : null;
        $action = $isLogin
            ? ($actor ? 'auth.login' : 'auth.login_failed')
            : ($isLogout ? 'auth.logout' : ($routeName ?: strtolower($request->method())));
        $category = $isLogin || $isLogout ? 'authentication' : $this->category($routeName, $request);
        $description = $isLogin
            ? ($actor ? 'User signed in' : 'Sign-in attempt failed')
            : ($isLogout ? 'User signed out' : $this->describe($routeName, $request));

        $params = [];
        foreach (($route?->parameters() ?? []) as $key => $value) {
            if (is_scalar($value) && ctype_digit((string) $value)) {
                $params[$key] = (int) $value;
            }
        }
        $fieldNames = collect(array_keys($request->except(['_token', '_method'])))
            ->reject(fn ($key) => preg_match('/password|token|secret|credential|authorization|file|avatar|logo/i', (string) $key))
            ->take(40)->values()->all();
        $metadata = ['method' => $request->method(), 'parameters' => $params, 'fields' => $fieldNames];

        if ($routeName === 'production-team.entries') {
            $clientRoute = $route?->parameter('client');
            $clientId = $clientRoute instanceof Client ? $clientRoute->id : (int) $clientRoute;
            $month = (string) $request->input('month', '');
            $position = (int) $route?->parameter('position');
            $plan = ProductionPlan::where(['client_id' => $clientId, 'month' => $month])->first();
            $entryId = $plan?->entries()->where('position', $position)->value('id');
            if ($entryId) {
                $change = DB::table('production_entry_changes')->where('production_entry_id', $entryId)->latest('id')->first();
                $metadata = array_merge($metadata, [
                    'client_id' => $clientId, 'client_name' => $clientRoute instanceof Client ? $clientRoute->name : null,
                    'month' => $month, 'position' => $position,
                    'changes' => $change ? json_decode($change->changes, true) : [],
                ]);
                $action = 'production.entry.updated';
                if ($metadata['client_name']) $description = "Updated {$metadata['client_name']} · XAM {$position} · plan {$month}";
            }
        }

        ActivityLog::create([
            'user_id' => $actorId,
            'user_name' => $actor?->name,
            'action' => $action,
            'category' => $category,
            'description' => $description,
            'route_name' => $routeName,
            'status_code' => $response->getStatusCode(),
            'ip_address' => $request->ip(),
            'user_agent' => mb_substr((string) $request->userAgent(), 0, 1000),
            'metadata' => $metadata,
            'created_at' => now(),
        ]);

        return $response;
    }

    private function category(?string $routeName, Request $request): string
    {
        if (str_starts_with((string) $routeName, 'production-team')) return 'production';
        if (str_starts_with((string) $routeName, 'clients.')) return 'clients';
        if (str_starts_with((string) $routeName, 'users.')) return 'users';
        if (str_starts_with((string) $routeName, 'roles.')) return 'roles';
        if (str_starts_with((string) $routeName, 'tasks.')) return 'tasks';
        if (str_starts_with((string) $routeName, 'profile.')) return 'profile';
        if (str_starts_with((string) $routeName, 'settings.')) return 'settings';
        return 'other';
    }

    private function describe(?string $routeName, Request $request): string
    {
        $action = match ($request->method()) {
            'POST' => 'Created or submitted',
            'PUT', 'PATCH' => 'Updated',
            'DELETE' => 'Deleted',
            default => 'Changed',
        };
        $resource = str($routeName ?: $request->path())->replace(['.', '-', '_'], ' ')->lower()->squish()->value();
        return mb_substr($action.' '.$resource, 0, 255);
    }
}
