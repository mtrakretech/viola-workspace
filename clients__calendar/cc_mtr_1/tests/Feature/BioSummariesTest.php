<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Support\BioSummaries;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BioSummariesTest extends TestCase
{
    use RefreshDatabase;

    private function person(string $role, ?Client $client = null, bool $active = true): User
    {
        $user = User::factory()->create(['is_active' => $active, 'client_id' => $client?->id]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    public function test_nothing_is_sent_while_every_page_is_off(): void
    {
        $this->person('super-admin');
        Http::fake(['*/api/summaries*' => Http::response(['pages' => []])]);
        $this->assertSame(0, BioSummaries::run());
        $this->assertDatabaseCount('workspace_announcements', 0);
    }

    public function test_a_page_goes_once_a_month_to_its_own_active_client_accounts_only(): void
    {
        $this->person('super-admin');
        $own = Client::create(['name' => 'Own', 'is_active' => true]);
        $other = Client::create(['name' => 'Other', 'is_active' => true]);
        $gone = Client::create(['name' => 'Gone', 'is_active' => false]);
        $reader = $this->person('client', $own);
        $this->person('client', $own, false); $this->person('client', $other); $this->person('client', $gone); $this->person('viola-staff', $own);
        $page = ['title' => 'T', 'body' => "B\n1"];
        Http::fake(['*/api/summaries*' => Http::response(['pages' => [
            ['slug' => 'own', 'clientId' => (string) $own->id] + $page, ['slug' => 'gone', 'clientId' => (string) $gone->id] + $page, ['slug' => 'none', 'clientId' => ''] + $page,
        ]])]);
        $this->travelTo(\Carbon\Carbon::parse('2027-01-02 10:05', 'Asia/Baghdad'));
        $this->assertSame(1, BioSummaries::run());
        $this->assertSame(0, BioSummaries::run());
        $this->assertSame([$reader->id], DB::table('workspace_announcement_recipients')->pluck('user_id')->all());
        Http::assertSent(fn ($request) => $request['month'] === '2026-12' && strlen($request->header('X-Bio-Ticket')[0]) === 48);
        $this->travelTo(\Carbon\Carbon::parse('2027-02-01 10:05', 'Asia/Baghdad'));
        $this->assertSame(1, BioSummaries::run());
    }

    public function test_a_ticket_works_once_and_a_made_up_one_never(): void
    {
        $this->person('super-admin');
        $answers = [];
        Http::fake(function ($request) use (&$answers) {
            foreach ([1, 2] as $_) $answers[] = $this->withHeaders(['X-Bio-Ticket' => $request->header('X-Bio-Ticket')[0]])->get('/workspace/bio-summary/ticket')->status();
            return Http::response(['pages' => []]);
        });
        BioSummaries::run();
        $this->assertSame([204, 404], $answers);
        $this->withHeaders(['X-Bio-Ticket' => str_repeat('a', 48)])->get('/workspace/bio-summary/ticket')->assertNotFound();
        $this->flushHeaders()->get('/workspace/bio-summary/ticket')->assertNotFound();
    }

    public function test_only_super_admins_see_how_many_accounts_a_client_has(): void
    {
        $client = Client::create(['name' => 'Own', 'is_active' => true]);
        $reader = $this->person('client', $client);
        $this->actingAs($this->person('super-admin'))->getJson('/workspace/clients')->assertOk()->assertJsonPath('clients.0.accounts', 1);
        $this->actingAs($reader)->getJson('/workspace/clients')->assertOk()->assertJsonMissingPath('clients.0.accounts');
    }
}
