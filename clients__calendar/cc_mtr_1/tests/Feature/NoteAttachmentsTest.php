<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NoteAttachmentsTest extends TestCase
{
    use RefreshDatabase;

    public function test_upload_is_authenticated_private_and_downloaded_as_attachment(): void
    {
        Storage::fake('local');
        $owner = User::factory()->create(['is_active' => true]);
        $other = User::factory()->create(['is_active' => true]);
        $permission = \App\Models\Permission::firstOrCreate(['slug' => 'workspace-notes'], ['name' => 'Manage own notes']);
        $owner->permissions()->attach($permission);
        $other->permissions()->attach($permission);
        $this->postJson('/workspace/note-attachments')->assertUnauthorized();
        $upload = $this->actingAs($owner)->postJson('/workspace/note-attachments', [
            'file' => UploadedFile::fake()->createWithContent('notes.txt', 'private note attachment'),
        ])->assertCreated()->assertJsonPath('name', 'notes.txt');
        $id = $upload->json('id');
        $this->actingAs($other)->get('/workspace/note-attachments/'.$id)->assertNotFound();
        $this->actingAs($owner)->get('/workspace/note-attachments/'.$id)->assertOk()->assertHeader('Content-Type', 'application/octet-stream');
        $noteId = (string) \Illuminate\Support\Str::uuid();
        $this->actingAs($owner)->postJson('/workspace/notes', ['notes' => [['id' => $noteId, 'title' => '', 'body' => '', 'updatedAt' => now()->toISOString(), 'attachments' => [['id' => $id, 'name' => 'notes.txt']]]]])->assertOk();
        $this->getJson('/workspace/notes')->assertOk()->assertJsonPath('notes.0.attachments.0.id', $id);
        $this->actingAs($owner)->postJson('/workspace/note-attachments', [
            'file' => UploadedFile::fake()->create('large.bin', 10241),
        ])->assertUnprocessable();
    }
}
