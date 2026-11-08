<?php
declare(strict_types=1);

$root = realpath(__DIR__ . '/../clientreport_violakrd');
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$cookie = $_SERVER['HTTP_COOKIE'] ?? '';
if (str_contains($cookie, "\r") || str_contains($cookie, "\n")) { http_response_code(401); exit; }
$context = stream_context_create(['http' => ['header' => "Accept: application/json\r\nCookie: $cookie\r\n", 'timeout' => 3, 'follow_location' => 0]]);
$body = @file_get_contents('http://127.0.0.1:3002/clients-calendar/workspace/session', false, $context);
$session = $body === false ? null : json_decode($body, true);
if (empty($session['user']['id'])) { http_response_code(401); exit('Workspace sign-in required.'); }
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)) {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== 'http://localhost:3000') { http_response_code(403); exit('Invalid request origin.'); }
}
if (PHP_SAPI === 'cli-server' && (in_array($path, ['/tailwind.css', '/viola-client-roster.json', '/assets/css/app.css', '/assets/js/app.js', '/assets/js/report-period.mjs', '/assets/brand/Viola-Logo.png'], true) || preg_match('~^/assets/fonts/(?:ViolaEng-Medium|ViolaKrd-Bold)\.ttf$~', $path))) {
    $file = realpath($root . $path);
    if ($file && str_starts_with($file, $root . DIRECTORY_SEPARATOR) && is_file($file)) return false;
}
if ($path !== '/' && !str_starts_with($path, '/api/')) { http_response_code(404); exit('Not found'); }
require $root . '/index.php';
