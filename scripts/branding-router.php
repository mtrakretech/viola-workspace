<?php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (preg_match('~(?:^|/)\.~', $path)) { http_response_code(404); return true; }
$public = realpath(__DIR__ . '/../branding-viola/public');
$file = realpath($public . $path);
if ($file && str_starts_with($file, $public . DIRECTORY_SEPARATOR) && is_file($file)) return false;
if ($path === '/') { require $public . '/index.php'; return true; }
if (preg_match('~^/([a-z0-9]+(?:-[a-z0-9]+)*)/?$~', $path, $matches)) {
    $_GET['slug'] = $matches[1];
    require $public . '/share.php';
    return true;
}
http_response_code(404);
echo 'Not found';
