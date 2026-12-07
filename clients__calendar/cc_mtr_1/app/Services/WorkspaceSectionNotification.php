<?php
namespace App\Services;

use App\Models\User;

final class WorkspaceSectionNotification
{
    public static function added(?User $actor, string $section, string $detail, string $url, ?int $clientId = null, ?string $sourceKey = null): void
    {
        $keys = ['بەڕێوەبەری وشەی نهێنی'=>'tool:password-manager','فایلەکانی کڕیار'=>'Client Assets','کڕیارەکان'=>'Client Assets','سەرچاوەی ئیلهام'=>'Inspiration','بریفی سۆشیال میدیا'=>'tool:social-media-brief','بریفی لۆگۆ'=>'tool:logo-branding-brief','بۆچوونەکان'=>'shortcut:feedback'];
        if (isset($keys[$section])) {
            $inserted = \Illuminate\Support\Facades\DB::table('workspace_section_updates')->insertOrIgnore(['section'=>$keys[$section],'actor_id'=>$actor?->id,'client_id'=>$clientId,'source_key'=>$sourceKey,'created_at'=>now()]);
            if (!$inserted) return;
        }
        $sender = $actor ?: User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug','super-admin'))->first();
        if (!$sender) return;
        $roles = ['viola-staff','super-admin'];
        RoleTaskNotification::send($sender, 'نوێکاری لە '.$section.' 🔔', 'سڵاو @{name}، '.($actor ? \App\Support\DailyStaffNotifications::firstName($actor->name) : 'کڕیار').' زانیاریی نوێی زیاد کرد لە '.$section.($detail ? ' · '.$detail : ''), $url, $roles);
    }
}
