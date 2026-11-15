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
    public function test_categories_preserve_chunked_bytes_and_reject_wrong_offsets(): void
    {
        Storage::fake('local');
        Schema::create('workspace_client_assets', function (Blueprint $table) {
            $table->id(); $table->integer('client_id'); $table->string('category');
            $table->string('path'); $table->string('name'); $table->timestamps();
        });
        $client = new Client;
        $client->id = 36;
        $controller = new WorkspaceClientAssetController;
        foreach (['Brief', 'Logos', 'Fonts', 'Brand Assets', 'Video Outro'] as $category) {
            $transfer = (string) \Illuminate\Support\Str::uuid();
            $original = random_bytes(257).'original';
            $send = function ($offset, $bytes) use ($controller, $client, $category, $transfer, $original) {
                $request = Request::create('/upload', 'POST', [
                    'transfer' => $transfer, 'category' => $category, 'name' => 'original.psd',
                    'size' => strlen($original), 'offset' => $offset,
                ], [], ['file' => UploadedFile::fake()->createWithContent('chunk.bin', $bytes)]);
                $request->setUserResolver(fn () => new class {
                    public $id = 1;
                    public function isSuperAdmin() { return true; }
                });
                return $controller->store($request, $client);
            };
            $this->assertSame(100, $send(0, substr($original, 0, 100))->getData()->received);
            try {
                $send(0, 'duplicate');
                $this->fail('Wrong offset accepted');
            } catch (\Symfony\Component\HttpKernel\Exception\HttpException $error) {
                $this->assertSame(409, $error->getStatusCode());
            }
            $this->assertSame(strlen($original), $send(100, substr($original, 100))->getData()->received);
            $record = DB::table('workspace_client_assets')->where('category', $category)->first();
            $this->assertSame($original, Storage::disk('local')->get($record->path));
            $this->assertSame('original.psd', $record->name);
        }
        $this->assertSame(5, DB::table('workspace_client_assets')->count());
    }
}
