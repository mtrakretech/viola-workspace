<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class IconCreditsTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_view_icon_credits(): void
    {
        $this->actingAs(User::factory()->create())
            ->get('/credits')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Credits'));
    }

    public function test_guest_is_redirected_away_from_icon_credits(): void
    {
        $this->get('/credits')->assertRedirect('/login');
    }
}
