<?php
namespace Tests\Feature;

use App\Models\User;
use App\Models\Setting;
use App\Support\ReminderDelivery;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class NotificationLogoTest extends TestCase
{
    use RefreshDatabase;

    public function test_reminder_preserves_client_logo_and_recipient_isolation(): void
    {
        $user = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        Setting::set('reminder_notification_push', '0');
        config(['services.workspace_support.staff_automation' => true]);
        ReminderDelivery::send($user->id, $user->id, 'Test client', 'Test note', $user->name, now()->toDateTimeString(), '/storage/clients/test.png');
        $this->assertDatabaseHas('workspace_announcements', ['client_logo_url' => '/storage/clients/test.png']);
        $request = \Illuminate\Http\Request::create('/');
        $request->setUserResolver(fn () => $user);
        $controller = new \App\Http\Controllers\WorkspaceAnnouncementController;
        $this->assertSame('/storage/clients/test.png', $controller->index($request)->getData(true)['items'][0]['client_logo_url']);
        $request->setUserResolver(fn () => $other);
        $this->assertSame([], $controller->index($request)->getData(true)['items']);
    }
}
