<?php

// One-time local import. The source database and source files remain untouched.
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Encryption\Encrypter;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

$root = dirname(__DIR__);
$calendar = $root.'/clients__calendar/cc_mtr_1';
require $calendar.'/vendor/autoload.php';
$app = require $calendar.'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$sourceDatabase = 'viola_social_brief_example';
$sourceEnv = Dotenv\Dotenv::parse(file_get_contents($root.'/brief-viola/.env'));
$key = $sourceEnv['APP_KEY'] ?? '';
$key = str_starts_with($key, 'base64:') ? base64_decode(substr($key, 7), true) : $key;
$cipher = $sourceEnv['APP_CIPHER'] ?? 'AES-256-CBC';
if (! is_string($key) || ! Encrypter::supported($key, $cipher)) {
    throw new RuntimeException('The source application encryption key is unavailable.');
}
$sourceCrypt = new Encrypter($key, $cipher);
$source = static fn (string $table) => DB::table($sourceDatabase.'.'.$table);
$tables = ['brief_submissions', 'brief_attachments', 'brief_links'];
foreach ($tables as $table) {
    if (DB::table($table)->exists()) {
        throw new RuntimeException("Target {$table} is not empty; refusing to overwrite workspace data.");
    }
}

// Validate and re-encrypt before inserting anything: the workspace has a different app key.
$links = $source('brief_links')->get()->map(function ($row) use ($sourceCrypt) {
    $row = (array) $row;
    $row['token_encrypted'] = Crypt::encryptString($sourceCrypt->decryptString($row['token_encrypted']));
    // Legacy IDs refer to a different users table and must never be attributed to workspace users.
    $row['created_by'] = null;
    return $row;
});
$attachments = $source('brief_attachments')->get()->map(function ($row) use ($root) {
    $row = (array) $row;
    $path = $row['path'];
    if (! is_string($path) || $path === '' || str_starts_with($path, '/') || str_contains($path, '..') || str_contains($path, '\\')) {
        throw new RuntimeException('Unsafe attachment path in the example database.');
    }
    if (! in_array($row['disk'], ['local', 'public'], true)) {
        throw new RuntimeException('Unsupported example attachment disk.');
    }
    $sourceFile = $root.'/brief-viola/storage/app/'.($row['disk'] === 'local' ? 'private' : 'public').'/'.$path;
    if (! is_file($sourceFile)) {
        throw new RuntimeException('An example attachment is missing; no database rows were imported.');
    }
    if (Storage::disk('local')->exists($path)) {
        $existing = Storage::disk('local')->readStream($path);
        $hash = hash_init('sha256');
        hash_update_stream($hash, $existing);
        fclose($existing);
        if (! hash_equals(hash_file('sha256', $sourceFile), hash_final($hash))) {
            throw new RuntimeException('A different private file already occupies an example attachment path.');
        }
        $row['disk'] = 'local';
        return $row;
    }
    $stream = fopen($sourceFile, 'rb');
    try {
        if (! $stream || ! Storage::disk('local')->put($path, $stream)) {
            throw new RuntimeException('Could not copy an example attachment into private storage.');
        }
    } finally {
        if (is_resource($stream)) fclose($stream);
    }
    $row['disk'] = 'local';
    return $row;
});

DB::transaction(function () use ($source, $attachments, $links): void {
    foreach ($source('brief_submissions')->get() as $row) DB::table('brief_submissions')->insert((array) $row);
    foreach ($attachments as $row) DB::table('brief_attachments')->insert($row);
    foreach ($links as $row) DB::table('brief_links')->insert($row);
});
echo "Imported example brief submissions, links, and private attachments.\n";
