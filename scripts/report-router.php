<?php
declare(strict_types=1);

$root = realpath(__DIR__ . '/../clientreport_violakrd');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$production = PHP_SAPI !== 'cli-server' || getenv('WORKSPACE_REPORT_MODE') === 'production';
$origin = getenv('WORKSPACE_REPORT_ORIGIN') ?: ($production ? '' : 'http://localhost:3000');
$sessionUrl = getenv('WORKSPACE_REPORT_SESSION_URL') ?: ($production ? '' : 'http://127.0.0.1:3002/clients-calendar/workspace/session');
if ($production && (!preg_match('~^https://[a-z0-9.-]+$~iD', $origin) || $sessionUrl !== $origin . '/clients-calendar/workspace/session')) {
    http_response_code(503);
    exit('Workspace reports are unavailable.');
}
if ($production) {
    header('Cache-Control: private, no-store');
    $path = preg_replace('~^/monthly-report(?=/|$)~', '', $path) ?: '/';
}
if ($production && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    $assets = [
        '/assets/vendor/quill.js' => 'text/javascript',
        '/assets/vendor/quill.snow.css' => 'text/css',
        '/assets/vendor/html2canvas.min.js' => 'text/javascript',
        '/assets/vendor/jspdf.umd.min.js' => 'text/javascript',
        '/tailwind.css' => 'text/css',
        '/viola-client-roster.json' => 'application/json',
        '/assets/css/app.css' => 'text/css',
        '/assets/js/app.js' => 'text/javascript',
        '/assets/js/workspace-delete-dialog.js' => 'text/javascript',
        '/assets/js/workspace-delete-dialog.css' => 'text/css',
        '/assets/js/report-motion.mjs' => 'text/javascript',
        '/assets/js/report-period.mjs' => 'text/javascript',
        '/assets/brand/Viola-Logo.png' => 'image/png',
        '/assets/fonts/ViolaEng-Medium.ttf' => 'font/ttf',
        '/assets/fonts/ViolaKrd-Bold.ttf' => 'font/ttf',
    ];
    if (isset($assets[$path]) && $path !== '/viola-client-roster.json') {
        $file = realpath($root . $path);
        if (!$file || !str_starts_with($file, $root . DIRECTORY_SEPARATOR) || !is_file($file)) {
            http_response_code(404);
            exit;
        }
        header('Content-Type: ' . $assets[$path]);
        header('X-Content-Type-Options: nosniff');
        if ($_SERVER['REQUEST_METHOD'] === 'GET') readfile($file);
        exit;
    }
}
// Only allowlisted public code assets bypass authentication. Reports, media and roster do not.
$cookie = $_SERVER['HTTP_COOKIE'] ?? '';
if (str_contains($cookie, "\r") || str_contains($cookie, "\n")) { http_response_code(401); exit; }
$context = stream_context_create(['http' => ['header' => "Accept: application/json\r\nCookie: $cookie\r\n", 'timeout' => 8, 'follow_location' => 0, 'ignore_errors' => true]]);
try {
    if (isset($reportSession)) {
        [$sessionStatus, $body] = $reportSession();
    } else {
        $body = @file_get_contents($sessionUrl, false, $context);
        preg_match('~^HTTP/\S+ (\d{3})~', $http_response_header[0] ?? '', $match);
        $sessionStatus = (int) ($match[1] ?? 0);
    }
} catch (Throwable) {
    $sessionStatus = 0;
    $body = false;
}
$session = is_string($body) ? json_decode($body, true) : null;
if ($sessionStatus !== 200 || !is_array($session)) {
    header('Content-Type: application/json');
    http_response_code(503);
    echo json_encode(['error' => 'Workspace sign-in could not be checked.']);
    exit;
}
if (empty($session['user']['id'])) { header('Content-Type: application/json'); http_response_code(401); echo json_encode(['error' => 'Sign in again before saving.']); exit; }
$isAdmin = ($session['user']['accountType'] ?? null) === 'super-admin' || (($session['user']['accountType'] ?? null) !== 'client' && in_array('viola-staff', $session['user']['roles'] ?? [], true));
if (!$isAdmin && !in_array('workspace-reports-view', $session['user']['permissions'] ?? [], true)) {
    header('Cache-Control: private, no-store');
    http_response_code(403);
    exit('Ask your admin for access to this report feature.');
}
if (!$isAdmin || $path === '/api/client-directory') {
    header('Cache-Control: private, no-store');
    header('Content-Type: application/json');
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || !in_array($path, $isAdmin ? ['/api/client-directory'] : ['/api/scoped-reports'], true)) {
        http_response_code(403);
        exit('{"error":"Ask your admin for access to this report feature."}');
    }
    $ids = [];
    if (!$isAdmin) {
        $scope = @file_get_contents(dirname($sessionUrl) . '/report-clients?include_match_candidates=1', false, $context);
        $scope = $scope === false ? null : json_decode($scope, true);
        if (!is_array($scope['ids'] ?? null)) { http_response_code(503); exit('{"error":"Report access is temporarily unavailable."}'); }
        $ids = $scope['ids'];
    }
    require $root . '/app/Bootstrap.php';
    $db = \App\Core\Database::connection();
    if ($isAdmin) {
        $rows = $db->query('SELECT id, data FROM clients ORDER BY position');
        echo json_encode(['clients' => array_map(fn ($row) => ['id' => $row['id'], 'name' => json_decode($row['data'], true)['name'] ?? 'Unnamed client'], $rows->fetchAll(PDO::FETCH_ASSOC))], JSON_THROW_ON_ERROR);
        exit;
    }
    $allowedNames = array_fill_keys($scope['names'] ?? [], true);
    $reserved = array_fill_keys($scope['reserved'] ?? [], true);
    if ($allowedNames) {
        $matches = [];
        foreach ($db->query('SELECT id, data FROM clients') as $row) {
            $name = json_decode($row['data'], true)['name'] ?? '';
            if (!is_string($name)) continue;
            $key = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $name)));
            if (isset($allowedNames[$key])) $matches[$key][] = (string) $row['id'];
        }
        foreach ($matches as $candidates) {
            if (count($candidates) === 1 && !isset($reserved[hash('sha256', $candidates[0])])) $ids[] = $candidates[0];
        }
    }
    $report = $db->prepare('SELECT data FROM clients WHERE id = ?');
    $posts = $db->prepare('SELECT data FROM posts WHERE client_id = ? ORDER BY position');
    $reports = [];
    foreach (array_unique($ids) as $id) {
        $report->execute([$id]);
        $raw = $report->fetchColumn();
        if ($raw === false) continue;
        $client = json_decode($raw, true, flags: JSON_THROW_ON_ERROR);
        $posts->execute([$id]);
        $items = array_map(fn ($row) => array_intersect_key(json_decode($row, true, flags: JSON_THROW_ON_ERROR), array_flip(['date', 'platform', 'type', 'url'])), $posts->fetchAll(PDO::FETCH_COLUMN));
        $reports[] = ['id' => $id, 'name' => $client['name'], 'posts' => $items, 'excludedPostUrls' => $client['excludedPostUrls'] ?? []];
    }
    echo json_encode(['reports' => $reports], JSON_THROW_ON_ERROR);
    exit;
}
if ($production && parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) === '/monthly-report' && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    header('Location: /monthly-report/', true, 308);
    exit;
}
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin) { http_response_code(403); exit('Invalid request origin.'); }
}
if (!$production && PHP_SAPI === 'cli-server' && (in_array($path, ['/assets/vendor/quill.js', '/assets/vendor/quill.snow.css', '/assets/vendor/html2canvas.min.js', '/assets/vendor/jspdf.umd.min.js', '/tailwind.css', '/viola-client-roster.json', '/assets/css/app.css', '/assets/js/app.js', '/assets/js/workspace-delete-dialog.js', '/assets/js/workspace-delete-dialog.css', '/assets/js/report-motion.mjs', '/assets/js/report-period.mjs', '/assets/brand/Viola-Logo.png'], true) || preg_match('~^/assets/fonts/(?:ViolaEng-Medium|ViolaKrd-Bold)\.ttf$~', $path))) {
    $file = realpath($root . $path);
    if ($file && str_starts_with($file, $root . DIRECTORY_SEPARATOR) && is_file($file)) return false;
}
if ($production && $path === '/viola-client-roster.json' && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    header('Content-Type: application/json');
    if ($_SERVER['REQUEST_METHOD'] === 'GET') readfile($root . '/viola-client-roster.json');
    exit;
}
if ($path !== '/' && !str_starts_with($path, '/api/')) { http_response_code(404); exit('Not found'); }
if ($production) {
    $_SERVER['REQUEST_URI'] = $path . (isset($_SERVER['QUERY_STRING']) && $_SERVER['QUERY_STRING'] !== '' ? '?' . $_SERVER['QUERY_STRING'] : '');
}
require $root . '/index.php';
