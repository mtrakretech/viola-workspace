<?php
namespace App\Support;
use App\Models\Setting;
use App\Models\User;
use App\Jobs\DeliverWorkspaceWebPush;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
class DailyStaffNotifications {
    public static function defaults(): array {
        return [
            ['id'=>'morning','enabled'=>true,'time'=>'10:10','role'=>'viola-staff','title'=>'بەسمەت لەبیر نەچێت ⏱️','description'=>'بەیانی باش، ئەگەر هێشتا بەسمەت نەکردووە، ئێستا بیکە تا کاتی کارت تۆمار بێت 🤍'],
            ['id'=>'design','enabled'=>true,'time'=>'18:00','role'=>'designer','title'=>'دیزاینەکانی ئەمڕۆ تەواو بوون؟ 🎨','description'=>'دەستت خۆش بۆ کاری ئەمڕۆ، ئەو دیزاینانەی تەواوت کردوون لە Workspace بە Done بکە ✅'],
            ['id'=>'production','enabled'=>true,'time'=>'18:00','role'=>'production-team','title'=>'خام و ڕیلەکانی ئەمڕۆ 🎬','description'=>'دەستت خۆش، خامی ئەمڕۆ داخیل بکە و ئەو ڕیلانەشی تەواو بوون بە Done بکە ✅'],
            ['id'=>'manager','enabled'=>true,'time'=>'18:00','role'=>'manager','title'=>'با کارەکانی ئەمڕۆ ڕێک بخەین 🤝','description'=>'دیزاین و پۆستەکانی ئەمڕۆ بپشکنە، ئەوانەی تەواو بوون لە Workspace بە Done بکە ✅'],
            ['id'=>'tomorrow','enabled'=>true,'time'=>'22:00','role'=>'viola-staff','title'=>'با سبەی لەبیرمان نەچێت 🌙','description'=>'پێش ئەوەی ڕۆژەکەت کۆتایی بێت، تاسکەکانی سبەی لە Workspace زیاد بکە و ڕیمایندەریشی بۆ دابنێ 🔔'],
        ];
    }
    public static function templates(): array {
        $path = base_path('daily-notifications.json');
        if (is_file($path)) {
            $templates = json_decode(file_get_contents($path), true);
            if (!is_array($templates)) throw new \RuntimeException('Invalid daily notification template file; delivery stopped.');
            return $templates;
        }
        return json_decode(Setting::get('daily_staff_notifications', 'null'), true) ?? self::defaults();
    }
    public static function run(): int {
        if (!config('services.workspace_support.staff_automation')) return 0;
        $now = Carbon::now('Asia/Baghdad'); $sent = 0;
        foreach (self::templates() as $template) {
            // Five-minute window tolerates scheduler jitter, but never backfills old reminders.
            $scheduled = $now->copy()->setTimeFromTimeString($template['time']);
            if (!$template['enabled'] || $now->lt($scheduled) || $now->gte($scheduled->copy()->addMinutes(5))) continue;
            $sent += DB::transaction(function () use ($template, $now) {
                // Lock a persistent settings row; serialize concurrent scheduler invocations.
                DB::table('settings')->insertOrIgnore(['key'=>'daily_staff_notifications_lock','value'=>'1','type'=>'text','created_at'=>now(),'updated_at'=>now()]);
                DB::table('settings')->where('key','daily_staff_notifications_lock')->lockForUpdate()->first();
                $requestId = substr(hash('sha256', 'daily:'.$template['id'].':'.$now->toDateString()),0,32);
                $requestId = substr($requestId,0,8).'-'.substr($requestId,8,4).'-'.substr($requestId,12,4).'-'.substr($requestId,16,4).'-'.substr($requestId,20,12);
                if (DB::table('workspace_announcements')->where('request_id',$requestId)->exists()) return 0;
                $creator = User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug','super-admin'))->orderBy('id')->value('id');
                if (!$creator) return 0;
                $recipients = User::where('is_active',true)->whereHas('roles',fn($q)=>$q->where('slug',$template['role']))->whereDoesntHave('roles',fn($q)=>$q->where('slug','client'))->pluck('id');
                if ($recipients->isEmpty()) return 0;
                $id=DB::table('workspace_announcements')->insertGetId(['created_by'=>$creator,'request_id'=>$requestId,'title'=>$template['title'],'body'=>$template['description'],'audience'=>'task-update','sound'=>'chime','action_url'=>route('dashboard',[],false),'recipient_count'=>$recipients->count(),'created_at'=>now(),'updated_at'=>now()]);
                foreach ($recipients as $recipient) DB::table('workspace_announcement_recipients')->insert(['announcement_id'=>$id,'user_id'=>$recipient,'delivered_at'=>now(),'created_at'=>now(),'updated_at'=>now()]);
                if (DB::table('workspace_push_keys')->where('id',1)->exists()) foreach (DB::table('workspace_push_subscriptions')->whereIn('user_id',$recipients)->get(['id','user_id']) as $device) DeliverWorkspaceWebPush::dispatch($device->id,$device->user_id,$id)->afterCommit();
                return 1;
            });
        }
        return $sent;
    }
}
