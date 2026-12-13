<?php
namespace Tests\Feature;

use App\Models\{Client, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Storage};
use Tests\TestCase;

class ClientAssetMediaTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $role): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::firstOrCreate(['slug' => $role], ['name' => $role]));
        return $user;
    }

    private function asset(Client $client, string $name, string $contents): int
    {
        $path = 'workspace-client-assets/'.$client->id.'/'.md5($name);
        Storage::disk('local')->put($path, $contents);
        return DB::table('workspace_client_assets')->insertGetId(['client_id' => $client->id, 'category' => 'Video Outro', 'name' => $name, 'path' => $path]);
    }

    public function test_videos_stream_with_byte_ranges_so_phones_can_play_and_seek(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Cafe', 'is_active' => true]);
        $id = $this->asset($client, 'outro.mp4', str_repeat('A', 100));
        $url = '/clients/'.$client->id.'/assets/'.$id.'/media';
        $this->actingAs($this->account('super-admin'));
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'video/mp4')->assertHeader('Accept-Ranges', 'bytes')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get($url, ['Range' => 'bytes=10-19'])->assertStatus(206)->assertHeader('Content-Range', 'bytes 10-19/100')->assertHeader('Content-Length', '10');
        $this->get($url, ['Range' => 'bytes=500-600'])->assertStatus(416);
    }

    public function test_only_known_media_types_are_served_and_the_type_never_comes_from_the_file(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Cafe', 'is_active' => true]);
        $this->actingAs($this->account('viola-staff'));
        $page = $this->asset($client, 'evil.mp4', '<html><script>alert(1)</script></html>');
        $this->get('/clients/'.$client->id.'/assets/'.$page.'/media')->assertOk()->assertHeader('Content-Type', 'video/mp4')->assertHeader('X-Content-Type-Options', 'nosniff');
        $exe = $this->asset($client, 'setup.exe', 'MZ');
        $this->get('/clients/'.$client->id.'/assets/'.$exe.'/media')->assertStatus(415);
        $fakePng = $this->asset($client, 'photo.png', '<html>not an image</html>');
        $this->get('/clients/'.$client->id.'/assets/'.$fakePng.'/media')->assertStatus(415);
        $svg = $this->asset($client, 'logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        $this->get('/clients/'.$client->id.'/assets/'.$svg.'/media')->assertOk()->assertHeader('Content-Type', 'image/svg+xml')->assertHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        $pdf = $this->asset($client, 'brief.PDF', '%PDF-1.4');
        $this->get('/clients/'.$client->id.'/assets/'.$pdf.'/media')->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_people_without_access_to_the_business_cannot_stream_its_files(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Cafe', 'is_active' => true]);
        $id = $this->asset($client, 'outro.mp4', 'video');
        $this->actingAs($this->account('client'))->get('/clients/'.$client->id.'/assets/'.$id.'/media')->assertForbidden();
        $this->actingAs($this->account('designer'))->get('/clients/'.$client->id.'/assets/'.$id.'/media')->assertForbidden();
    }
}
