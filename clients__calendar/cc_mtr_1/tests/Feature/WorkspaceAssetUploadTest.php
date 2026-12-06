<?php
namespace Tests\Feature;
use App\Http\Controllers\WorkspaceClientAssetController;
use App\Models\Client;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Database\Schema\Blueprint;
use Tests\TestCase;
class WorkspaceAssetUploadTest extends TestCase
{
    public function test_categories_preserve_bytes_and_retries_do_not_duplicate_assets(): void
    {
        Storage::fake('local');
        Schema::create('workspace_client_assets', function (Blueprint $table) {
            $table->id(); $table->integer('client_id'); $table->string('category');
            $table->string('path'); $table->text('relative_path')->nullable(); $table->string('name'); $table->timestamps();
        });
        $client = new Client;
        $client->id = 36;
        $client->is_active = true;
        $controller = new WorkspaceClientAssetController;
        $categories = ['Brief', 'Logos', 'Fonts', 'Brand Assets', 'Video Outro', 'Notes', 'Links'];
        foreach ($categories as $category) {
            $transfer = (string) \Illuminate\Support\Str::uuid();
            $original = random_bytes(257).'original';
            $send = function ($offset, $bytes) use ($controller, $client, $category, $transfer, $original) {
                $request = Request::create('/upload', 'POST', [
                    'transfer' => $transfer, 'category' => $category, 'name' => 'original.psd',
                    'relative_path' => 'Artwork/Source/original.psd', 'size' => strlen($original), 'offset' => $offset,
                ], [], ['file' => UploadedFile::fake()->createWithContent('chunk.bin', $bytes)]);
                $request->setUserResolver(fn () => (new class extends \App\Models\User {
                    public function isSuperAdmin(): bool { return true; }
                })->forceFill(['id' => 1, 'is_active' => true]));
                return $controller->store($request, $client);
            };
            $this->assertSame(100, $send(0, substr($original, 0, 100))->getData()->received);
            $this->assertSame(100, $send(0, substr($original, 0, 100))->getData()->received);
            try {
                $send(0, 'duplicate');
                $this->fail('Wrong offset accepted');
            } catch (\Symfony\Component\HttpKernel\Exception\HttpException $error) {
                $this->assertSame(409, $error->getStatusCode());
            }
            $this->assertSame(strlen($original), $send(100, substr($original, 100))->getData()->received);
            $retry = $send(100, substr($original, 100))->getData();
            $this->assertSame(strlen($original), $retry->received);
            $record = DB::table('workspace_client_assets')->where('category', $category)->first();
            $this->assertSame($original, Storage::disk('local')->get($record->path));
            $this->assertSame($record->id, $retry->asset->id);
            $this->assertSame('original.psd', $record->name);
            $this->assertSame('Artwork/Source/original.psd', $record->relative_path);
        }
        $this->assertSame(count($categories), DB::table('workspace_client_assets')->count());
    }
}
