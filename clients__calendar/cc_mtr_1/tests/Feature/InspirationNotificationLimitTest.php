<?php

namespace Tests\Feature;

use App\Models\{Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{Cache, DB, Storage};
use Tests\TestCase;

class InspirationNotificationLimitTest extends TestCase
{
    use RefreshDatabase;

    private array $board = ['items' => [], 'categories' => []];
    private int $revision = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config(['cache.stores.file.driver' => 'array']);
        Cache::forgetDriver('file');
    }

    private function staff(): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'viola-staff'], ['name' => 'Viola Staff']));
        return $user;
    }

    private function addIdea(User $user, int $number): void
    {
        // Every idea goes to its own new category: the old limit was per category.
        $this->board['categories'][] = ['id' => "custom-$number", 'name' => "Category $number"];
        $this->board['items'][] = ['id' => "idea-$number", 'title' => 'Idea', 'category' => "Category $number", 'clientId' => "custom-$number", 'imageUrl' => "https://example.test/$number.jpg"];
        $this->actingAs($user)->postJson('/workspace/inspiration?team=1', $this->board + ['revision' => $this->revision++])->assertOk();
    }

    private function sentBy(User $user): int
    {
        return DB::table('workspace_announcements')->where('audience', 'inspiration')->where('created_by', $user->id)->count();
    }

    public function test_each_person_sends_one_notification_per_24_hours(): void
    {
        $this->freezeTime();
        [$first, $second] = [$this->staff(), $this->staff()];
        foreach (range(1, 10) as $number) $this->addIdea($first, $number);
        $this->assertSame(1, $this->sentBy($first));

        $this->addIdea($second, 11);
        $this->assertSame(1, $this->sentBy($second));

        $this->travel(24 * 60 - 1)->minutes();
        $this->addIdea($first, 12);
        $this->assertSame(1, $this->sentBy($first));

        $this->travel(2)->minutes();
        $this->addIdea($first, 13);
        $this->addIdea($first, 14);
        $this->assertSame(2, $this->sentBy($first));
        $this->assertCount(14, $this->board['items']);
    }
}
