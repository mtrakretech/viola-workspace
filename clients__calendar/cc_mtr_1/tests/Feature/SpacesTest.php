<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\SpaceNode;
use App\Models\Space;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SpacesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'workspace-spaces'], ['name' => 'Access Spaces']);
        Role::where('slug', 'content-writer')->firstOrFail()->permissions()->syncWithoutDetaching([$permission->id]);
    }

    public function test_nodes_can_move_beyond_old_board_edges(): void
    {
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $space = Space::create(['name' => 'Infinite']);
        $node = SpaceNode::create(['space_id' => $space->id, 'kind' => 'text', 'x' => 10, 'y' => 10]);
        $this->actingAs($writer)->put('/spaces/'.$space->id.'/nodes/'.$node->id, ['x' => -50000, 'y' => 90000])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertDatabaseHas('space_nodes', ['id' => $node->id, 'x' => -50000, 'y' => 90000]);
    }

    public function test_reference_accepts_a_link_without_files(): void
    {
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $space = Space::create(['name' => 'Links']);
        $node = SpaceNode::create(['space_id' => $space->id, 'kind' => 'reference', 'x' => 10, 'y' => 10]);
        $this->actingAs($writer)->post('/spaces/'.$space->id.'/nodes/'.$node->id.'/assets', ['link' => 'https://example.com/reference'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertDatabaseHas('space_assets', ['space_node_id' => $node->id, 'kind' => 'link', 'value' => 'https://example.com/reference']);
    }

    public function test_only_writers_can_edit_and_nodes_cannot_link_to_another_client(): void
    {
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $staff = User::factory()->create(['is_active' => true]);
        $client = Space::create(['name' => 'Example']);
        $other = Space::create(['name' => 'Other']);
        $node = SpaceNode::create(['space_id' => $other->id, 'kind' => 'text', 'content' => 'Private']);
        $this->actingAs($staff)->get('/spaces/'.$client->id)->assertForbidden();
        $this->post('/spaces/'.$client->id.'/nodes', ['kind' => 'text', 'x' => 10, 'y' => 10])->assertForbidden();
        $this->actingAs($writer)->post('/spaces/'.$client->id.'/nodes', ['kind' => 'text', 'content' => 'Idea', 'x' => 10, 'y' => 10])->assertRedirect();
        $this->assertDatabaseHas('space_nodes', ['space_id' => $client->id, 'content' => 'Idea']);
        $this->put('/spaces/'.$client->id.'/nodes/'.$node->id, ['content' => 'Changed'])->assertForbidden();
        $this->post('/spaces/'.$client->id.'/nodes', ['kind' => 'link', 'content' => 'javascript:alert(1)', 'x' => 10, 'y' => 10])->assertSessionHasErrors('content');
    }

    public function test_position_history_does_not_overwrite_concurrent_changes(): void
    {
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $space = Space::create(['name' => 'Example']);
        $node = SpaceNode::create(['space_id' => $space->id, 'kind' => 'text', 'x' => 30, 'y' => 40]);
        $url = '/spaces/'.$space->id.'/nodes/'.$node->id.'/history-position';
        $this->actingAs($writer)->put($url, ['expected_x' => 30, 'expected_y' => 40, 'x' => 10, 'y' => 20])->assertRedirect();
        $this->assertDatabaseHas('space_nodes', ['id' => $node->id, 'x' => 10, 'y' => 20]);
        $this->put($url, ['expected_x' => 30, 'expected_y' => 40, 'x' => 0, 'y' => 0])->assertSessionHasErrors('history');
        $this->assertDatabaseHas('space_nodes', ['id' => $node->id, 'x' => 10, 'y' => 20]);
    }

    public function test_task_connection_history_checks_permissions_and_expected_value(): void
    {
        $writer = User::factory()->create(['is_active' => true]);
        $writer->roles()->attach(Role::where('slug', 'content-writer')->firstOrFail());
        $staff = User::factory()->create(['is_active' => true]);
        $space = Space::create(['name' => 'Example']);
        $node = SpaceNode::create(['space_id' => $space->id, 'kind' => 'text', 'x' => 10, 'y' => 10]);
        $url = '/spaces/'.$space->id.'/nodes/'.$node->id.'/history-task';
        $this->actingAs($staff)->put($url, ['expected' => null, 'task_id' => null])->assertForbidden();
        $this->actingAs($writer)->put($url, ['expected' => 999999, 'task_id' => null])->assertSessionHasErrors('history');
        $this->assertDatabaseHas('space_nodes', ['id' => $node->id, 'task_id' => null]);
    }
}
