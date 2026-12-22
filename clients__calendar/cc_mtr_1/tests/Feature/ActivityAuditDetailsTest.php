<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Schema\Blueprint;
use Tests\TestCase;

class ActivityAuditDetailsTest extends TestCase
{
    use RefreshDatabase;

    public function test_model_edits_record_old_new_and_submitted_values_without_credentials(): void
    {
        $actor = User::factory()->create(['is_active' => true]);
        $role = Role::create(['name' => 'Original', 'slug' => 'audit-test']);
        Route::middleware(['web', 'auth'])->put('/audit-test/{role}', function (Request $request, Role $role) {
            $role->update(['name' => $request->input('name')]);
            return response()->json(['saved' => true]);
        });
        $this->actingAs($actor)->putJson('/audit-test/'.$role->id, ['name' => 'Revised', 'nested' => ['text' => 'Full text', 'api_key' => 'never-record']])->assertOk();
        $log = ActivityLog::latest('id')->firstOrFail();
        $event = collect($log->metadata['events'])->firstWhere('resource', 'Role');
        $this->assertSame('Original', $event['before']['name']);
        $this->assertSame('Revised', $event['after']['name']);
        $this->assertSame('Full text', $log->metadata['submitted']['nested']['text']);
        $this->assertStringNotContainsString('never-record', json_encode($log->metadata));
    }

    public function test_task_events_include_actual_client_logo_task_and_people(): void
    {
        Storage::fake('local'); Storage::fake('public');
        Storage::disk('public')->put('clients/a.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='));
        $actor = User::factory()->create(['is_active' => true, 'name' => 'Assigned designer']);
        $client = \App\Models\Client::create(['name' => 'Actual Client', 'main_logo_path' => 'clients/a.png', 'is_active' => true]);
        $type = \App\Models\WorkType::create(['name' => 'Reel', 'slug' => 'reel', 'color' => '#123456']);
        $task = \App\Models\Task::create(['user_id' => $actor->id, 'created_by' => $actor->id, 'client_id' => $client->id, 'work_type_id' => $type->id, 'scheduled_date' => '2026-12-06', 'notes' => 'Launch campaign', 'status' => 'pending']);
        Route::middleware(['web', 'auth'])->put('/audit-complete/{task}', function (\App\Models\Task $task) {
            $task->markCompleted(); return response()->noContent();
        })->name('audit.complete');
        $this->actingAs($actor)->put('/audit-complete/'.$task->id)->assertNoContent();
        $log = ActivityLog::latest('id')->firstOrFail();
        $this->assertSame('Actual Client', $log->metadata['context']['client']['name']);
        $this->assertSame('Reel', $log->metadata['context']['task']['name']);
        $this->assertSame(['Assigned designer'], $log->metadata['context']['task']['assignees']);
        $this->assertStringContainsString('Actual Client', $log->description);
        $this->assertStringContainsString('#'.$task->id, $log->description);
        $file = collect($log->metadata['files'])->firstWhere('id', $log->metadata['context']['client']['logo_file']);
        Storage::disk('local')->assertExists($file['path']);
        $this->get('/activity-logs/'.$log->id.'/files/'.$file['id'].'?preview=1')->assertOk()->assertHeader('Content-Type', 'image/png');
    }

    public function test_bulk_deletion_preserves_text_and_file_and_protects_downloads(): void
    {
        Storage::fake('local');
        Schema::create('audit_test_documents', function (Blueprint $table) {
            $table->id(); $table->string('name'); $table->string('file_path'); $table->text('content');
        });
        DB::table('audit_test_documents')->insert(['id' => 1, 'name' => 'Deleted document', 'file_path' => 'documents/test.txt', 'content' => 'Text that was deleted']);
        Storage::disk('local')->put('documents/test.txt', 'Original file bytes');
        Route::middleware(['web', 'auth'])->delete('/audit-delete', function () {
            DB::table('audit_test_documents')->where('id', 1)->delete();
            Storage::disk('local')->delete('documents/test.txt');
            return response()->noContent();
        });
        $actor = User::factory()->create(['is_active' => true]);
        $this->actingAs($actor)->delete('/audit-delete')->assertNoContent();
        $log = ActivityLog::latest('id')->firstOrFail();
        $this->assertSame('Text that was deleted', $log->metadata['events'][0]['before']['content']);
        $this->assertNull($log->metadata['events'][0]['after']);
        $file = $log->metadata['files'][0];
        $this->assertSame('Original file bytes', Storage::disk('local')->get($file['path']));
        $url = '/activity-logs/'.$log->id.'/files/'.$file['id'];
        $this->get($url)->assertOk()->assertDownload('test.txt');
        $this->actingAs(User::factory()->create(['is_active' => true]))->get($url)->assertForbidden();
        $this->actingAs($actor)->get('/activity-logs/'.$log->id.'/files/'.str_repeat('a', 64))->assertNotFound();
    }

    public function test_two_calendar_month_cutoff_hides_and_prunes_expired_records_and_files(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::parse('2026-12-06 12:00:00'));
        try {
            $actor = User::factory()->create(['is_active' => true]);
            $id = str_repeat('a', 64);
            $path = 'activity-archive/2026-10-06/'.$id;
            Storage::disk('local')->put($path, 'Expired bytes');
            $base = ['user_id' => $actor->id, 'user_name' => $actor->name, 'category' => 'other', 'action' => 'test', 'description' => 'Test'];
            ActivityLog::create($base + ['created_at' => now()->subMonthsNoOverflow(2)->subSecond(), 'metadata' => ['files' => [['id' => $id, 'path' => $path, 'name' => 'test.txt']]]]);
            ActivityLog::create($base + ['created_at' => now()->subMonthsNoOverflow(2), 'metadata' => []]);
            $this->actingAs($actor)->getJson('/activity-logs/feed?from=2026-01-01T00:00')->assertOk()->assertJsonCount(1, 'logs.items');
            $this->artisan('activity:prune')->assertSuccessful();
            $this->assertDatabaseCount('activity_logs', 1);
            Storage::disk('local')->assertMissing($path);
        } finally { Carbon::setTestNow(); }
    }

    public function test_an_update_before_the_account_is_loaded_is_recorded_without_recursion(): void
    {
        $user = \App\Models\User::factory()->create(['is_active' => true, 'name' => 'Before']);
        $guard = auth()->guard('web');
        $guard->login($user);
        $guard->forgetUser();
        request()->setUserResolver(fn () => $guard->user());
        request()->attributes->set('audit_recording', true);
        \Illuminate\Support\Facades\DB::table('users')->where('id', $user->id)->update(['name' => 'After']);
        request()->attributes->set('audit_recording', false);
        $this->assertSame('users', request()->attributes->get('audit_bulk')['users:'.$user->id]['table']);
    }
}
