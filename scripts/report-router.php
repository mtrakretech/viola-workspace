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
$cookie = $_SERVER['HTTP_COOKIE'] ?? '';
if (str_contains($cookie, "\r") || str_contains($cookie, "\n")) { http_response_code(401); exit; }
$context = stream_context_create(['http' => ['header' => "Accept: application/json\r\nCookie: $cookie\r\n", 'timeout' => 3, 'follow_location' => 0]]);
$body = @file_get_contents($sessionUrl, false, $context);
$session = $body === false ? null : json_decode($body, true);
if (empty($session['user']['id'])) { http_response_code(401); exit('Workspace sign-in required.'); }
if ($production && parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) === '/monthly-report' && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    header('Location: /monthly-report/', true, 308);
    exit;
}
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== $origin) { http_response_code(403); exit('Invalid request origin.'); }
}
if (!$production && PHP_SAPI === 'cli-server' && (in_array($path, ['/tailwind.css', '/viola-client-roster.json', '/assets/css/app.css', '/assets/js/app.js', '/assets/js/report-period.mjs', '/assets/brand/Viola-Logo.png'], true) || preg_match('~^/assets/fonts/(?:ViolaEng-Medium|ViolaKrd-Bold)\.ttf$~', $path))) {
    $file = realpath($root . $path);
    if ($file && str_starts_with($file, $root . DIRECTORY_SEPARATOR) && is_file($file)) return false;
}
if ($production && in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    $assets = [
        '/tailwind.css' => 'text/css',
        '/viola-client-roster.json' => 'application/json',
        '/assets/css/app.css' => 'text/css',
        '/assets/js/app.js' => 'text/javascript',
        '/assets/js/report-period.mjs' => 'text/javascript',
        '/assets/brand/Viola-Logo.png' => 'image/png',
        '/assets/fonts/ViolaEng-Medium.ttf' => 'font/ttf',
        '/assets/fonts/ViolaKrd-Bold.ttf' => 'font/ttf',
    ];
    if (isset($assets[$path])) {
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
if ($path !== '/' && !str_starts_with($path, '/api/')) { http_response_code(404); exit('Not found'); }
if ($production) {
    $_SERVER['REQUEST_URI'] = $path . (isset($_SERVER['QUERY_STRING']) && $_SERVER['QUERY_STRING'] !== '' ? '?' . $_SERVER['QUERY_STRING'] : '');
}
require $root . '/index.php';
