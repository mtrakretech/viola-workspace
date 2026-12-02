<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\Process\Process;

class WorkspaceStorageController extends Controller
{
    public function index(Request $request)
    {
        abort_unless($request->user()?->is_active, 403);
        if (!$request->user()->isSuperAdmin()) return response()->json(['items' => [], 'message' => 'Private browser cache is managed by this device. Server storage administration is restricted.']);
        $report = Cache::remember('workspace-storage-report-v1', 300, function () {
            $rows = [];
            foreach ([
                ['Private Calendar files', 'app/private', 'Keep: workspace uploads and private files.'],
                ['Public Calendar files', 'app/public', 'Keep: client, profile and task assets.'],
                ['Application cache', 'framework/cache', 'Regenerates; use the framework cache command.'],
                ['Compiled templates', 'framework/views', 'Regenerates; use the framework view cache command.'],
                ['Sessions', 'framework/sessions', 'Keep: deleting sessions signs people out.'],
                ['Logs', 'logs', 'Check retention before rotating.'],
            ] as [$label, $path, $guidance]) {
                $bytes = null;
                try {
                    $process = new Process(['du', '-skx', storage_path($path)], timeout: 1.5);
                    $process->run();
                    if ($process->isSuccessful() && preg_match('/^(\d+)\s/', $process->getOutput(), $m)) $bytes = (int) $m[1] * 1024;
                } catch (\Throwable) { /* Measurement may be unavailable on shared hosting. */ }
                $rows[] = compact('label', 'bytes', 'guidance');
            }
            return ['rows' => $rows, 'measuredAt' => now()->toIso8601String()];
        });
        return response()->json($report)->header('Cache-Control', 'private, no-store');
    }
}
