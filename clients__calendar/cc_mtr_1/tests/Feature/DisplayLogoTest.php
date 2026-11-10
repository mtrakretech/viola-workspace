<?php
namespace Tests\Feature;

use App\Support\DisplayLogo;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DisplayLogoTest extends TestCase
{
    public function test_display_logo_is_small_transparent_cached_and_preserves_original(): void
    {
        Storage::fake('public');
        $disk = Storage::disk('public');
        $disk->makeDirectory('clients');
        $image = imagecreatetruecolor(1024, 512);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, imagecolorallocatealpha($image, 12, 24, 36, 127));
        imagepng($image, $disk->path('clients/test.png'));
        imagedestroy($image);
        $original = hash_file('sha256', $disk->path('clients/test.png'));
        DisplayLogo::generate('clients/test.png');
        $preview = $disk->path('clients/display/test.png.png');
        $this->assertSame([256, 128], array_slice(getimagesize($preview), 0, 2));
        $thumb = imagecreatefrompng($preview);
        $this->assertSame(127, (imagecolorat($thumb, 0, 0) >> 24) & 127);
        imagedestroy($thumb);
        $this->assertSame($original, hash_file('sha256', $disk->path('clients/test.png')));
        $this->assertStringEndsWith('/clients/display/test.png.png', DisplayLogo::url('clients/test.png'));
        $mtime = filemtime($preview);
        DisplayLogo::generate('clients/test.png');
        $this->assertSame($mtime, filemtime($preview));
        $this->assertStringEndsWith('/clients/missing.png', DisplayLogo::url('clients/missing.png'));
    }
}
