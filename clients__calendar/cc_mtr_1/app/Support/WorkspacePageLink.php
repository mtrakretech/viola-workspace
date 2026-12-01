<?php

namespace App\Support;

final class WorkspacePageLink
{
    public static function to(string $tab, string $path, array $query = []): string
    {
        $destination = $path.($query ? '?'.http_build_query($query, '', '&', PHP_QUERY_RFC3986) : '');

        return '/?'.http_build_query(['tab' => $tab, 'destination' => $destination], '', '&', PHP_QUERY_RFC3986);
    }
}
