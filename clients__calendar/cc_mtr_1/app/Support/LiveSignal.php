<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Tells open apps that something changed, so they show it within seconds.
 * Every saved change marks its area in a tiny file; the gateway (/workspace-live) serves those marks without
 * PHP or MySQL, because the host allows only 20 new database connections per second.
 */
class LiveSignal
{
    // Tables left out change constantly or matter to one person only (presence, read marks, logs, queues).
    private const AREAS = [
        'stories' => 'stories', 'story_rules' => 'stories', 'story_views' => 'story-activity', 'story_replies' => 'stories', 'story_answers' => 'story-activity', 'story_mentions' => 'stories',
        'tasks' => 'tasks', 'task_assignees' => 'tasks', 'task_references' => 'tasks', 'task_reminders' => 'tasks', 'calendar_reminders' => 'tasks', 'reminder_history' => 'tasks',
        'client_monthly_targets' => 'tasks', 'work_types' => 'tasks',
        'production_entries' => 'production', 'production_plans' => 'production',
        'clients' => 'clients', 'workspace_client_assets' => 'clients', 'workspace_client_assignments' => 'clients',
        'users' => 'people', 'roles' => 'people', 'user_role' => 'people', 'user_permission' => 'people', 'role_permission' => 'people',
        'spaces' => 'spaces', 'space_nodes' => 'space-content', 'space_connections' => 'space-content', 'space_assets' => 'space-content', 'space_library' => 'space-content',
        'settings' => 'settings',
        'workspace_announcements' => 'inbox', 'workspace_section_updates' => 'updates',
        'workspace_support_messages' => 'support', 'workspace_support_threads' => 'support', 'workspace_contact_requests' => 'support',
        // Every change in a chat raises its revision, so the one table tells of all of them.
        'workspace_chats' => 'chats', 'workspace_chat_reads' => 'chat-seen',
        'workspace_attendance_requests' => 'attendance', 'workspace_attendance_messages' => 'attendance', 'workspace_attendance_chat' => 'attendance',
    ];

    public static ?string $directory = null;

    private static array $waiting = [];

    public static function query(string $sql): void
    {
        if (!preg_match('/^\s*(?:insert\s+(?:ignore\s+|or\s+ignore\s+)?into|update|delete\s+from|replace\s+into)\s+[`"]?(\w+)/i', $sql, $match)) return;
        // The scheduler makes sure its lock rows exist every minute; that changes nothing on screen.
        if (strtolower($match[1]) === 'settings' && preg_match('/^\s*insert\s+(?:or\s+)?ignore/i', $sql)) return;
        if ($area = self::AREAS[strtolower($match[1])] ?? null) self::mark($area);
    }

    /** Written only after the change is really saved, so nobody reloads too early. */
    public static function mark(string $area): void
    {
        if (app()->runningUnitTests() && !self::$directory) return;
        self::$waiting[$area] = true;
        DB::afterCommit(function () use ($area) {
            if (!isset(self::$waiting[$area])) return;
            unset(self::$waiting[$area]);
            $directory = self::$directory ?? storage_path('app/live');
            // A missed mark only means the normal slower refresh shows the change.
            if (!is_dir($directory)) @mkdir($directory, 0755, true);
            @file_put_contents($directory.'/'.$area, (string) microtime(true));
        });
    }
}
