<?php
// Local development front controller; production must point only to public/.
$public = realpath(__DIR__.'/../clients__calendar/cc_mtr_1/public');
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$relative = preg_replace('#^/clients-calendar#', '', $path);
$assetRoot = str_starts_with($relative, '/storage/')
    ? realpath(__DIR__.'/../clients__calendar/cc_mtr_1/storage/app/public') : $public;
$assetPath = str_starts_with($relative, '/storage/') ? substr($relative, 8) : $relative;
$file = realpath($assetRoot.$assetPath);
if ($file && str_starts_with($file, $assetRoot.DIRECTORY_SEPARATOR) && is_file($file) && !str_ends_with($file, '.php')) {
    $types = ['js'=>'application/javascript', 'css'=>'text/css', 'svg'=>'image/svg+xml', 'png'=>'image/png', 'jpg'=>'image/jpeg', 'jpeg'=>'image/jpeg', 'webp'=>'image/webp', 'ttf'=>'font/ttf', 'woff2'=>'font/woff2'];
    header('Content-Type: '.($types[pathinfo($file, PATHINFO_EXTENSION)] ?? 'application/octet-stream'));
    readfile($file);
    return;
}
require $public.'/index.php';
