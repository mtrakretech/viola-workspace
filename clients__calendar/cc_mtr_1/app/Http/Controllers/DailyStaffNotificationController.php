<?php
namespace App\Http\Controllers;
use App\Support\DailyStaffNotifications;
use App\Models\Setting;
use Illuminate\Http\Request;
class DailyStaffNotificationController extends Controller {
    public function settings(Request $request) {
        abort_unless($request->user()->is_active && $request->user()->isSuperAdmin(),403);
        if ($request->isMethod('post')) {
            $data=$request->validate(['templates'=>['required','array','size:6'],'templates.*.id'=>['required','distinct','in:morning,design,production,manager,tomorrow,updates'],'templates.*.enabled'=>['required','boolean'],'templates.*.time'=>['required','date_format:H:i'],'templates.*.role'=>['required','in:viola-staff,designer,production-team,manager'],'templates.*.title'=>['required','string','max:120'],'templates.*.description'=>['required','string','max:2000']]);
            $json = json_encode($data['templates'],JSON_UNESCAPED_UNICODE|JSON_PRETTY_PRINT);
            if (is_file(base_path('daily-notifications.json'))) {
                $temp = tempnam(base_path(), 'daily-');
                file_put_contents($temp, $json, LOCK_EX);
                rename($temp, base_path('daily-notifications.json'));
            }
            Setting::set('daily_staff_notifications',$json);
        }
        return response()->json(['templates'=>DailyStaffNotifications::templates(),'timezone'=>'Asia/Baghdad','automationEnabled'=>(bool) config('services.workspace_support.staff_automation')]);
    }
}
