<?php

namespace App\Support;

use App\Models\Client;
use App\Models\User;

final class ClientAssetAccess
{
    public static function isStaff(User $user): bool
    {
        return !$user->isClient() && $user->hasRole('viola-staff');
    }

    public static function canBrowse(User $user): bool
    {
        return $user->is_active && ($user->isSuperAdmin() || $user->isClient() || self::isStaff($user) || $user->hasPostOnlyAccess() || $user->hasPermission('view-clients'));
    }

    public static function canRead(User $user, Client $client): bool
    {
        return ($client->is_active || $user->isSuperAdmin() || self::isStaff($user)) && self::canBrowse($user)
            && ($user->isSuperAdmin() || (!$user->isClient() && self::isStaff($user)) || $user->workspaceClients()->whereKey($client->id)->exists());
    }

    public static function canDownload(User $user): bool
    {
        return $user->is_active && ($user->isSuperAdmin() || $user->isClient() || self::isStaff($user) || $user->hasPermission('workspace-assets-download'));
    }
}
