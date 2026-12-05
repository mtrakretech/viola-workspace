<?php

namespace App\Http\Middleware;

use App\Support\WorkspacePageLink;
use Closure;
use Illuminate\Http\Request;

class EnsureWorkspacePageEntry
{
    public function handle(Request $request, Closure $next): mixed
    {
        $client = $request->route('client');
        $clientId = $client instanceof \Illuminate\Contracts\Routing\UrlRoutable ? $client->getRouteKey() : $client;
        $pages = [
            'clients.index' => ['assets', '/clients-calendar/clients'],
            'clients.show' => ['assets', '/clients-calendar/clients/'.$clientId],
            'production-team.index' => ['calendar', '/clients-calendar/production-team'],
            'production-team.show' => ['calendar', '/clients-calendar/production-team/'.$clientId],
        ];
        $page = $pages[$request->route()?->getName()] ?? null;
        if (!$page || !in_array($request->method(), ['GET', 'HEAD'], true)) {
            return $next($request);
        }

        // This chooses the UI entry point. Existing auth and permissions still run.
        $destination = $request->header('Sec-Fetch-Dest');
        if ($destination === 'iframe' || $request->query('workspace_embed') === '1') return $next($request);

        $referer = parse_url($request->header('Referer', ''));
        $embeddedNavigation = in_array($destination, ['empty', null], true)
            && $request->header('X-Inertia') === 'true'
            && ($referer['scheme'] ?? null) === $request->getScheme()
            && ($referer['host'] ?? null) === $request->getHost()
            && ($referer['port'] ?? null) === parse_url($request->getSchemeAndHttpHost(), PHP_URL_PORT)
            && str_starts_with($referer['path'] ?? '', '/clients-calendar/');
        if ($embeddedNavigation) return $next($request);

        return redirect(WorkspacePageLink::to($page[0], $page[1], $request->query()));
    }
}
