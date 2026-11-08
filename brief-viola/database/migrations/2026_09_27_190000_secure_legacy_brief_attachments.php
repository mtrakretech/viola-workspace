<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('brief_attachments')) {
            return;
        }

        $publicDisk = Storage::disk('public');
        $privateDisk = Storage::disk('local');

        DB::table('brief_attachments')
            ->where('disk', 'public')
            ->orderBy('id')
            ->chunkById(100, function ($attachments) use ($publicDisk, $privateDisk): void {
                foreach ($attachments as $attachment) {
                    $path = (string) $attachment->path;
                    if ($path === '' || str_starts_with($path, '/') || str_contains($path, '..') || str_contains($path, '\\')) {
                        throw new RuntimeException("Unsafe path in brief attachment {$attachment->id}; migration stopped before changing its database record.");
                    }

                    if (! $publicDisk->exists($path)) {
                        if ($privateDisk->exists($path)) {
                            DB::table('brief_attachments')->where('id', $attachment->id)->update(['disk' => 'local']);
                            continue;
                        }

                        throw new RuntimeException("Brief attachment {$attachment->id} is missing from both public and private storage.");
                    }

                    $source = $publicDisk->readStream($path);
                    if (! is_resource($source)) {
                        throw new RuntimeException("Could not read brief attachment {$attachment->id}; migration stopped.");
                    }

                    try {
                        $copied = $privateDisk->put($path, $source);
                    } finally {
                        fclose($source);
                    }

                    if (! $copied || ! $privateDisk->exists($path)) {
                        throw new RuntimeException("Could not copy brief attachment {$attachment->id} to private storage.");
                    }

                    if ($publicDisk->size($path) !== $privateDisk->size($path)) {
                        throw new RuntimeException("Brief attachment {$attachment->id} failed private-copy size verification.");
                    }

                    $sourceHash = $this->hashStream($publicDisk->readStream($path));
                    $privateHash = $this->hashStream($privateDisk->readStream($path));
                    if (! hash_equals($sourceHash, $privateHash)) {
                        throw new RuntimeException("Brief attachment {$attachment->id} failed private-copy checksum verification.");
                    }

                    DB::table('brief_attachments')->where('id', $attachment->id)->update(['disk' => 'local']);

                    if (! $publicDisk->delete($path)) {
                        throw new RuntimeException("Private copy saved for brief attachment {$attachment->id}, but its public copy could not be removed.");
                    }
                }
            });

        // Also secure abandoned uploads that no longer have a database row. Their
        // guessed or previously shared public URLs must not keep exposing files.
        foreach ($publicDisk->allFiles('brief-attachments') as $path) {
            if (str_starts_with($path, '/') || str_contains($path, '..') || str_contains($path, '\\')) {
                throw new RuntimeException('Unsafe orphaned brief attachment path; migration stopped.');
            }

            $publicSize = $publicDisk->size($path);
            if (! $privateDisk->exists($path)) {
                $source = $publicDisk->readStream($path);
                if (! is_resource($source)) {
                    throw new RuntimeException('Could not read an orphaned brief attachment; migration stopped.');
                }

                try {
                    $copied = $privateDisk->put($path, $source);
                } finally {
                    fclose($source);
                }

                if (! $copied || ! $privateDisk->exists($path)) {
                    throw new RuntimeException('Could not copy an orphaned brief attachment to private storage.');
                }
            }

            if ($publicSize !== $privateDisk->size($path)) {
                throw new RuntimeException('An orphaned brief attachment failed private-copy size verification.');
            }

            $sourceHash = $this->hashStream($publicDisk->readStream($path));
            $privateHash = $this->hashStream($privateDisk->readStream($path));
            if (! hash_equals($sourceHash, $privateHash)) {
                throw new RuntimeException('An orphaned brief attachment failed private-copy checksum verification.');
            }

            if (! $publicDisk->delete($path)) {
                throw new RuntimeException('Private copy saved for an orphaned brief attachment, but its public copy could not be removed.');
            }
        }
    }

    public function down(): void
    {
        // Deliberately keep migrated files private when rolling back database migrations.
    }

    private function hashStream(mixed $stream): string
    {
        if (! is_resource($stream)) {
            throw new RuntimeException('Could not open an attachment to verify its private copy.');
        }

        $context = hash_init('sha256');
        hash_update_stream($context, $stream);
        fclose($stream);

        return hash_final($context);
    }
};
