<?php
namespace Tests\Feature;

use App\Models\{Client, Role, User};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\{DB, Storage};
use Symfony\Component\Process\Process;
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
        $tools = config('services.client_assets.video_tools');
        if (!is_string($tools) || !is_executable($tools.'/ffmpeg') || !is_executable($tools.'/ffprobe')) {
            $this->markTestSkipped('Set CLIENT_ASSETS_VIDEO_TOOLS to test video streaming.');
        }

        $file = tempnam(sys_get_temp_dir(), 'workspace-test-video-');
        try {
            (new Process([$tools.'/ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'color=size=32x32',
                '-frames:v', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-f', 'mp4', '-y', $file]))->mustRun();
            $video = file_get_contents($file);
        } finally {
            unlink($file);
        }
        $id = $this->asset($client, 'outro.mp4', $video);
        $url = '/clients/'.$client->id.'/assets/'.$id.'/media';
        $this->actingAs($this->account('super-admin'));
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'video/mp4')->assertHeader('Accept-Ranges', 'bytes')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get($url, ['Range' => 'bytes=10-19'])->assertStatus(206)->assertHeader('Content-Range', 'bytes 10-19/'.strlen($video))->assertHeader('Content-Length', '10');
        $this->get($url, ['Range' => 'bytes='.(strlen($video) + 1).'-'.(strlen($video) + 10)])->assertStatus(416);
    }

    public function test_only_known_media_types_are_served_and_the_type_never_comes_from_the_file(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Cafe', 'is_active' => true]);
        $this->actingAs($this->account('viola-staff'));
        $page = $this->asset($client, 'evil.mp4', '<html><script>alert(1)</script></html>');
        $tools = config('services.client_assets.video_tools');
        $expected = is_string($tools) && is_executable($tools.'/ffmpeg') && is_executable($tools.'/ffprobe') ? 422 : 503;
        $this->get('/clients/'.$client->id.'/assets/'.$page.'/media')->assertStatus($expected);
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

    public function test_grid_previews_are_small_keep_transparency_and_go_away_with_the_file(): void
    {
        Storage::fake('local');
        $client = Client::create(['name' => 'Cafe', 'is_active' => true]);
        $image = imagecreatetruecolor(1200, 600);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        for ($x = 0; $x < 1200; $x++) for ($y = 0; $y < 600; $y++) imagesetpixel($image, $x, $y, imagecolorallocatealpha($image, random_int(0, 255), 0, 0, $x < 600 ? 127 : 0));
        ob_start();
        imagepng($image);
        $png = ob_get_clean();
        $id = $this->asset($client, 'logo.png', $png);
        $url = '/clients/'.$client->id.'/assets/'.$id;
        $this->get($url.'/media?preview=1')->assertRedirect();
        $this->actingAs($this->account('super-admin'));

        $response = $this->get($url.'/media?preview=1')->assertOk()->assertHeader('Content-Type', 'image/webp');
        $small = imagecreatefromstring(file_get_contents($response->baseResponse->getFile()->getPathname()));
        $this->assertSame([480, 240], [imagesx($small), imagesy($small)]);
        $this->assertSame(127, (imagecolorat($small, 40, 120) >> 24) & 127);
        $this->assertSame(0, (imagecolorat($small, 440, 120) >> 24) & 127);
        $this->get($url.'/media')->assertOk()->assertHeader('Content-Type', 'image/png')->assertHeader('Content-Length', (string) strlen($png));
        $this->assertCount(1, Storage::disk('local')->files('workspace-asset-previews'));

        $this->delete($url);
        $this->assertCount(0, Storage::disk('local')->files('workspace-asset-previews'));
    }
}
