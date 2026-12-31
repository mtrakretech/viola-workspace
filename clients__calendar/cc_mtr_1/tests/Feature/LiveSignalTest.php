<?php

namespace Tests\Feature;

use App\Support\LiveSignal;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class LiveSignalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        LiveSignal::$directory = sys_get_temp_dir().'/viola-live-'.uniqid();
    }

    protected function tearDown(): void
    {
        File::deleteDirectory(LiveSignal::$directory);
        LiveSignal::$directory = null;
        parent::tearDown();
    }

    public function test_a_saved_change_marks_only_its_area(): void
    {
        DB::table('roles')->where('id', 0)->update(['name' => 'x']);
        $this->assertFileExists(LiveSignal::$directory.'/people');
        $this->assertFileDoesNotExist(LiveSignal::$directory.'/tasks');
    }

    public function test_a_chat_tells_of_messages_and_of_reading_apart(): void
    {
        DB::table('workspace_chats')->where('id', 'x')->update(['revision' => DB::raw('revision + 1')]);
        $this->assertFileExists(LiveSignal::$directory.'/chats');
        $this->assertFileDoesNotExist(LiveSignal::$directory.'/chat-seen');
        DB::table('workspace_chat_reads')->where('id', 0)->delete();
        $this->assertFileExists(LiveSignal::$directory.'/chat-seen');
    }

    public function test_space_edits_do_not_wake_the_space_list(): void
    {
        DB::table('space_nodes')->where('id', 0)->update(['x' => 1]);
        $this->assertFileExists(LiveSignal::$directory.'/space-content');
        $this->assertFileDoesNotExist(LiveSignal::$directory.'/spaces');
    }

    public function test_reading_and_private_marks_stay_silent(): void
    {
        DB::table('tasks')->count();
        DB::table('workspace_section_reads')->where('user_id', 0)->delete();
        DB::table('settings')->insertOrIgnore(['key' => 'some_lock', 'value' => '1', 'type' => 'text']);
        $this->assertDirectoryDoesNotExist(LiveSignal::$directory);
    }

    public function test_a_change_is_announced_only_after_it_is_committed(): void
    {
        DB::transaction(function () {
            DB::table('tasks')->where('id', 0)->delete();
            $this->assertFileDoesNotExist(LiveSignal::$directory.'/tasks');
        });
        $this->assertFileExists(LiveSignal::$directory.'/tasks');
    }
}
