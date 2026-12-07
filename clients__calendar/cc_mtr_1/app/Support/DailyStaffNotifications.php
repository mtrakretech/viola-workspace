<?php
namespace App\Support;
use App\Models\Setting;
use App\Models\User;
use App\Jobs\DeliverWorkspaceWebPush;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
class DailyStaffNotifications {
    public static function firstName(string $name): string {
        return preg_split('/\s+/u', trim($name), 2)[0] ?? '';
    }
    // Isolate dynamic values in plain-text payloads as well as HTML views.
    public static function isolate(string $text): string {
        $text = preg_replace('/[\x{2066}-\x{2069}]/u', '', trim($text));
        return "\u{2068}".$text."\u{2069}";
    }
    public static function senderLine(string $name): string {
        return PHP_EOL.'لەلایەن '.self::isolate(self::firstName($name));
    }
    public static function personalized(string $text, string $name): string {
        $first = self::isolate(self::firstName($name));
        $text = strtr($text, ['@{name}' => $first, '{name}' => $first, '@'.$name => $first]);
        // Explicit LTR runs prevent Latin names, client names and punctuation
        // from being reordered when the surrounding paragraph is Sorani/Arabic.
        return preg_replace_callback('/[A-Za-z0-9][A-Za-z0-9 _.,:!\/\-]*/u',
            fn ($match) => "\u{2066}".rtrim($match[0])."\u{2069}".substr($match[0], strlen(rtrim($match[0]))), $text);
    }
    public static function androidText(string $text): string {
        return implode("\n", array_map(function (string $line): string {
            // Give each paragraph an explicit base direction without reversing
            // isolated English names or changing their internal letter order.
            return preg_match('/[\x{0600}-\x{06ff}]/u', $line)
                ? "\u{200F}\u{202B}".$line."\u{202C}\u{200F}" : $line;
        }, explode("\n", $text)));
    }
    public static function messageTemplate(array $template): string {
        $body = $template['description'];
        if (str_contains($body, '{name}')) return $body;
        if ($template['id'] === 'morning' && str_contains($body, 'بەیانی باش')) {
            return str_replace('بەیانی باش', 'بەیانی باش @{name}', $body);
        }
        return 'سڵاو @{name} 🤍'.PHP_EOL.$body;
    }
    public static function updateTemplate(): array {
        return ['id'=>'updates','enabled'=>true,'time'=>'23:00','role'=>'viola-staff','title'=>'چێژ لە نوێکارییەکان ببە ✨','description'=>'سڵاو @{name}، بە نوێکارییەکانی ڤیۆلا وۆرکسپەیس چێژ ببە! ئێستا بیکەرەوە و تایبەتمەندییە نوێیەکان تاقی بکەرەوە.'];
    }
    public static function defaults(): array {
        return [
            ['id'=>'morning','enabled'=>true,'time'=>'10:10','role'=>'viola-staff','title'=>'بەسمەت لەبیر نەچێت ⏱️','description'=>'بەیانی باش، ئەگەر هێشتا بەسمەت نەکردووە، ئێستا بیکە تا کاتی کارت تۆمار بێت 🤍'],
            ['id'=>'design','enabled'=>true,'time'=>'18:00','role'=>'designer','title'=>'دیزاینەکانی ئەمڕۆ تەواو بوون؟ 🎨','description'=>'دەستت خۆش بۆ کاری ئەمڕۆ، ئەو دیزاینانەی تەواوت کردوون لە Workspace بە Done بکە ✅'],
            ['id'=>'production','enabled'=>true,'time'=>'18:00','role'=>'production-team','title'=>'خام و ڕیلەکانی ئەمڕۆ 🎬','description'=>'دەستت خۆش، خامی ئەمڕۆ داخیل بکە و ئەو ڕیلانەشی تەواو بوون بە Done بکە ✅'],
            ['id'=>'manager','enabled'=>true,'time'=>'18:00','role'=>'manager','title'=>'با کارەکانی ئەمڕۆ ڕێک بخەین 🤝','description'=>'دیزاین و پۆستەکانی ئەمڕۆ بپشکنە، ئەوانەی تەواو بوون لە Workspace بە Done بکە ✅'],
            ['id'=>'tomorrow','enabled'=>true,'time'=>'22:00','role'=>'viola-staff','title'=>'با سبەی لەبیرمان نەچێت 🌙','description'=>'پێش ئەوەی ڕۆژەکەت کۆتایی بێت، تاسکەکانی سبەی لە Workspace زیاد بکە و ڕیمایندەریشی بۆ دابنێ 🔔'],
            self::updateTemplate(),
        ];
    }
    public static function templates(): array {
        $path = base_path('daily-notifications.json');
        if (is_file($path)) {
            $templates = json_decode(file_get_contents($path), true);
            if (!is_array($templates)) throw new \RuntimeException('Invalid daily notification template file; delivery stopped.');
            return self::withUpdateTemplate($templates);
        }
        return self::withUpdateTemplate(json_decode(Setting::get('daily_staff_notifications', 'null'), true) ?? self::defaults());
    }
    private static function withUpdateTemplate(array $templates): array {
        if (!in_array('updates',array_column($templates,'id'),true)) $templates[]=self::updateTemplate();
        foreach ($templates as &$template) {
            $template['description'] = str_replace('@{name}', '{name}', self::messageTemplate($template));
        }
        unset($template);
        return $templates;
    }
    public static function run(): int {
        if (!config('services.workspace_support.staff_automation')) return 0;
        $now = Carbon::now('Asia/Baghdad'); $sent = 0;
        if ($now->isFriday()) return 0;
        $templates = self::templates();
        $templates[] = ['id'=>'attendance-missing','enabled'=>true,'time'=>'10:30','role'=>'viola-staff','title'=>'بەسمەتت تۆمار نەکراوە ⏱️','description'=>'بەیانی باش @{name}، ئەمڕۆ هێشتا بەسمەتت تۆمار نەکراوە. تکایە بەسمەت بکە 🤍'];
        $templates[] = ['id'=>'weekly-review','enabled'=>true,'time'=>'12:00','role'=>'viola-staff','title'=>'پێداچوونەوەی هەفتانە 📋','description'=>'سڵاو @{name}، تکایە ڕاپۆرتی هەفتانە و کارەکانی کڕیارەکان بۆ ئەم هەفتەیە بپشکنە ✅'];
        foreach ($templates as $template) {
            if ($template['id'] === 'weekly-review' && !$now->isSaturday()) continue;
            // Five-minute window tolerates scheduler jitter, but never backfills old reminders.
            $scheduled = $now->copy()->setTimeFromTimeString($template['time']);
            if (!$template['enabled'] || $now->lt($scheduled) || $now->gte($scheduled->copy()->addMinutes(5))) continue;
            $attendance = null;
            if ($template['id'] === 'attendance-missing') {
                try { $attendance = app(\App\Services\Attendance::class)->fetch(); }
                catch (\Throwable $error) { report($error); continue; }
            }
            $sent += DB::transaction(function () use ($template, $now, $attendance) {
                // Lock a persistent settings row; serialize concurrent scheduler invocations.
                DB::table('settings')->insertOrIgnore(['key'=>'daily_staff_notifications_lock','value'=>'1','type'=>'text','created_at'=>now(),'updated_at'=>now()]);
                DB::table('settings')->where('key','daily_staff_notifications_lock')->lockForUpdate()->first();
                $requestId = substr(hash('sha256', 'daily:'.$template['id'].':'.$now->toDateString()),0,32);
                $requestId = substr($requestId,0,8).'-'.substr($requestId,8,4).'-'.substr($requestId,12,4).'-'.substr($requestId,16,4).'-'.substr($requestId,20,12);
                if (DB::table('workspace_announcements')->where('request_id',$requestId)->exists()) return 0;
                $creator = User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug','super-admin'))->orderBy('id')->value('id');
                if (!$creator) return 0;
                $recipients = User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug',$template['role']))->whereDoesntHave('roles',fn($q)=>$q->where('slug','client'))->pluck('id');
                if ($attendance !== null) {
                    $known = collect($attendance['employees'])->pluck('employee_id')->all();
                    $punched = collect($attendance['punches'] ?? [])->filter(fn ($p) => str_starts_with($p['timestamp'] ?? '', $now->toDateString().'T'))->pluck('employee_id');
                    $present = collect($attendance['records'])->where('date', $now->toDateString())->filter(fn ($r) => $r['seconds'] > 0 || in_array($r['status'], ['Checked in', 'Checked out', 'Open session — unverified'], true))->pluck('employee_id');
                    $recipients = User::whereIn('id', $recipients)->whereIn('attendance_employee_id', $known)->whereNotIn('attendance_employee_id', $punched->merge($present)->uniqueStrict()->values()->all())->pluck('id');
                }
                if ($recipients->isEmpty()) return 0;
                $id=DB::table('workspace_announcements')->insertGetId(['created_by'=>$creator,'request_id'=>$requestId,'title'=>$template['title'],'body'=>self::messageTemplate($template),'audience'=>'task-update','sound'=>'chime','action_url'=>($template['id'] === 'weekly-review' ? '/clients-calendar/reports' : route('dashboard',[],false)),'recipient_count'=>$recipients->count(),'created_at'=>now(),'updated_at'=>now()]);
                foreach ($recipients as $recipient) DB::table('workspace_announcement_recipients')->insert(['announcement_id'=>$id,'user_id'=>$recipient,'delivered_at'=>now(),'created_at'=>now(),'updated_at'=>now()]);
                if (DB::table('workspace_push_keys')->where('id',1)->exists()) foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id',$recipients)->get(['id','user_id']) as $device) DeliverWorkspaceWebPush::dispatch($device->id,$device->user_id,$id)->afterCommit();
                return 1;
            });
        }
        return $sent;
    }
}
