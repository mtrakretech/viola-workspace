<?php
declare(strict_types=1);

$config = require '/home/u621208804/.viola-workspace/config/workspace-config.php';
$key = $config['gateway_key'] ?? '';
if (!preg_match('/\A[a-f0-9]{64}\z/i', $key) || !hash_equals($key, $_SERVER['HTTP_X_VIOLA_WORKSPACE_KEY'] ?? '')) {
    http_response_code(404);
    exit;
}
$origin = $config['origin'];
$host = parse_url($origin, PHP_URL_HOST);
$_SERVER['HTTP_HOST'] = $_SERVER['SERVER_NAME'] = $host;
$_SERVER['HTTPS'] = 'on';
$_SERVER['SERVER_PORT'] = '443';
$_SERVER['SCRIPT_NAME'] = $_SERVER['PHP_SELF'] = '/index.php';
unset($_SERVER['HTTP_FORWARDED'], $_SERVER['HTTP_X_FORWARDED_HOST'], $_SERVER['HTTP_X_FORWARDED_PROTO']);
$session = $origin . '/clients-calendar/workspace/session';
$code = $config['code'];
$data = $config['data'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
if (preg_match('~%(?:2f|5c|00|25)~i', $path)) { http_response_code(400); exit; }
$path = rawurldecode($path);

function workspaceAsset(string $root, string $name): bool {
    if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true) || preg_match('~(?:^|/)\.|[\\\\\x00-\x1f]~', $name)) return false;
    $base = realpath($root);
    $file = $base ? realpath($base . '/' . ltrim($name, '/')) : false;
    if (!$file || !str_starts_with($file, $base . DIRECTORY_SEPARATOR) || !is_file($file)) return false;
    $type = match (strtolower(pathinfo($file, PATHINFO_EXTENSION))) {
        'css' => 'text/css', 'js','mjs' => 'text/javascript', 'json' => 'application/json',
        'png' => 'image/png', 'jpg','jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'gif' => 'image/gif',
        'svg' => 'image/svg+xml', 'ico' => 'image/x-icon', 'ttf' => 'font/ttf', 'woff2' => 'font/woff2',
        default => null,
    };
    if ($type === null) return false;
    header('Content-Type: ' . $type);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-cache');
    if ($_SERVER['REQUEST_METHOD'] === 'GET') readfile($file);
    return true;
}

if (preg_match('~^/(clients-calendar|flux|livewire(?:-[a-zA-Z0-9]+)?)(?:/|$)~', $path)) {
    $calendar = $code . '/clients__calendar/cc_mtr_1';
    if (str_starts_with($path, '/clients-calendar/')) {
        $relative = substr($path, strlen('/clients-calendar/'));
        if (str_starts_with($relative, 'storage/')) {
            if (workspaceAsset($calendar . '/storage/app/public', substr($relative, 8))) exit;
        } elseif (workspaceAsset($calendar . '/public', $relative)) exit;
    }
    require $calendar . '/public/index.php';
    exit;
}
if (preg_match('~^/monthly-report(?:/|$)~', $path)) {
    putenv('WORKSPACE_REPORT_ORIGIN=' . $origin);
    putenv('WORKSPACE_REPORT_SESSION_URL=' . $session);
    putenv('REPORT_DATA_DIR=' . $data . '/report');
    putenv('REPORT_ENV_FILE=' . $data . '/report/.env');
    // Authenticate through Calendar's normal middleware without holding one PHP
    // worker open while waiting for a second request through the public gateway.
    $reportSession = static function () use ($code, $session): array {
        $calendar = $code . '/clients__calendar/cc_mtr_1';
        require_once $calendar . '/vendor/autoload.php';
        // Keep Laravel's environment out of the report app's getenv-based config.
        \Illuminate\Support\Env::disablePutenv();
        $app = require $calendar . '/bootstrap/app.php';
        $request = \Illuminate\Http\Request::create($session, 'GET', [], $_COOKIE, [], [
            'HTTP_ACCEPT' => 'application/json',
            'REMOTE_ADDR' => $_SERVER['REMOTE_ADDR'] ?? '',
        ]);
        $kernel = $app->make(\Illuminate\Contracts\Http\Kernel::class);
        $response = $kernel->handle($request);
        $kernel->terminate($request, $response);
        return [$response->getStatusCode(), $response->getContent()];
    };
    require $code . '/scripts/report-router.php';
    exit;
}
if (preg_match('~^/branding-presentation(?:/|$)~', $path)) {
    $branding = $code . '/branding-viola/public';
    $route = substr($path, strlen('/branding-presentation'));
    if ($route === '') { header('Location: /branding-presentation/', true, 308); exit; }
    if (workspaceAsset($branding, $route)) exit;
    putenv('BRANDING_BASE_URL=' . $origin . '/branding-presentation');
    putenv('BRANDING_DATA_DIR=' . $data . '/branding');
    putenv('BRANDING_WORKSPACE_EMBED=1');
    putenv('BRANDING_WORKSPACE_SESSION_URL=' . $session);
    if (in_array($route, ['/','/api.php','/media.php','/manifest.php','/share.php'], true)) {
        require $branding . ($route === '/' ? '/index.php' : $route);
        exit;
    }
    if (preg_match('~^/([a-z0-9]+(?:-[a-z0-9]+)*)/?$~D', $route, $match)) {
        $_GET['slug'] = $match[1];
        require $branding . '/share.php';
        exit;
    }
}
http_response_code(404);
