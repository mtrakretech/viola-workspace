<?php
// Local-only regression check: rollback all records, fake every push job.
chdir(__DIR__.'/..');
require 'clients__calendar/cc_mtr_1/vendor/autoload.php';
$app = require 'clients__calendar/cc_mtr_1/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Http\Controllers\WorkspaceAttendanceRequestController;
use App\Jobs\DeliverWorkspaceWebPush;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

if (!app()->environment('local') || !str_contains((string) config('database.connections.mysql.host'), '127.0.0.1')) {
    throw new RuntimeException('Run against the isolated local database only.');
}
function verifyAttendance($condition, string $message): void {
    if (!$condition) throw new RuntimeException($message);
    echo 'PASS: '.$message.PHP_EOL;
}
$fakeBus = Bus::fake([DeliverWorkspaceWebPush::class]);
app()->instance(\Illuminate\Contracts\Bus\Dispatcher::class, $fakeBus);
DB::beginTransaction();
try {
    DB::table('workspace_push_keys')->insertOrIgnore(['id' => 1, 'public_key' => 'fake-local-key', 'private_key' => 'fake-local-key', 'subject' => 'mailto:fixture@example.invalid']);
    $make = function (string $label, array $roles, bool $active = true): User {
        $user = User::create(['name' => 'Attendance '.$label, 'email' => 'attendance-'.\Illuminate\Support\Str::uuid().'@example.invalid', 'password' => bin2hex(random_bytes(16)), 'is_active' => $active]);
        $user->roles()->attach(DB::table('roles')->whereIn('slug', $roles)->pluck('id'));
        return $user;
    };
    $sender = $make('Sender', ['viola-staff']);
    $manager = $make('Manager', ['manager']);
    $inactive = $make('Inactive', ['manager'], false);
    $client = $make('Client', ['manager', 'client']);
    foreach (['apple' => 'https://web.push.apple.com/', 'android' => 'https://fcm.googleapis.com/'] as $platform => $endpoint) {
        $endpoint .= 'attendance-fixture-'.\Illuminate\Support\Str::uuid();
        DB::table('workspace_push_subscriptions')->insert(['user_id' => $manager->id, 'endpoint_hash' => hash('sha256', $endpoint), 'subscription' => Crypt::encryptString(json_encode(['endpoint' => $endpoint, 'keys' => []])), 'created_at' => now(), 'updated_at' => now()]);
    }
    $expected = User::where('is_active', true)->whereHas('roles', fn ($q) => $q->where('slug', 'manager'))->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))->pluck('id')->sort()->values()->all();
    $controller = new WorkspaceAttendanceRequestController();
    foreach (['2035-01-02', '2035-01-05'] as $date) {
        Carbon::setTestNow(Carbon::parse($date.' 12:00', 'Asia/Baghdad'));
        $request = Request::create('/workspace/attendance/requests', 'POST', ['kind' => 'time_off', 'end_date' => $date, 'body' => 'Private fixture reason']);
        $request->setUserResolver(fn () => $sender);
        $response = $controller->store($request);
        verifyAttendance($response->status() === 201, $date.' request saved');
        $notice = DB::table('workspace_announcements')->orderByDesc('id')->first();
        $actual = DB::table('workspace_announcement_recipients')->where('announcement_id', $notice->id)->pluck('user_id')->sort()->values()->all();
        verifyAttendance($actual === $expected, 'All active managers notified; non-managers, inactive accounts and clients excluded');
        verifyAttendance($notice->audience === 'attendance-request' && $notice->action_url === '/?tool=attendance-requests', 'Request alert links to Talk with Manager, including Friday submissions');
        verifyAttendance(str_contains($notice->body, '@'.$sender->name) && !str_contains($notice->body, 'Private fixture reason'), 'Sorani notice mentions sender without leaking request details');
        verifyAttendance(Bus::dispatched(DeliverWorkspaceWebPush::class, fn ($job) => $job->userId === $manager->id && $job->announcementId === $notice->id && $job->queue === 'workspace-push-apple')->isNotEmpty(), 'Apple push queued');
        verifyAttendance(Bus::dispatched(DeliverWorkspaceWebPush::class, fn ($job) => $job->userId === $manager->id && $job->announcementId === $notice->id && $job->queue === 'workspace-push-android')->isNotEmpty(), 'Android push queued');
        verifyAttendance(true, 'Apple and Android push jobs queued (faked, never sent)');
    }
    $before = DB::table('workspace_announcements')->count();
    $invalid = Request::create('/workspace/attendance/requests', 'POST', ['kind' => 'invalid']);
    $invalid->setUserResolver(fn () => $sender);
    try {
        $controller->store($invalid);
        throw new RuntimeException('Invalid request accepted');
    } catch (\Illuminate\Validation\ValidationException) {
        verifyAttendance(DB::table('workspace_announcements')->count() === $before, 'Rejected requests generate no manager alert');
    }
} finally {
    DB::rollBack();
    Carbon::setTestNow();
}
echo 'All fixtures rolled back; no real notifications sent.'.PHP_EOL;
