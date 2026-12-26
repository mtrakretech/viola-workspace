<?php
declare(strict_types=1);

/**
 * Shows a Bio Link page at its own short address, like zofia.violakrd.com.
 *
 * Every short address on Hostinger points at this one folder; Bio Link decides
 * which page belongs to which name (Bio pages > Address). Only the public parts
 * of Bio pass through here: never the editor, never cookies.
 */
$upstream = getenv('BIO_RELAY_UPSTREAM') ?: 'https://workspace.violakrd.com';
$host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
header_remove('X-Powered-By');
header('X-Content-Type-Options: nosniff');
if (!preg_match('/^([a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?)\.violakrd\.com$/', $host, $name)) { http_response_code(404); exit; }
// Bio Link asks this to learn that the address has started to work.
if ($path === '/viola-bio-check') { header('Content-Type: text/plain'); header('Cache-Control: no-store'); exit('viola-bio'); }
if ($path === '/robots.txt') { header('Content-Type: text/plain'); exit("User-agent: *\nAllow: /\n"); }

if (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'http') { header("Location: https://$host/", true, 301); exit; }

$body = null;
if ($path === '/') $target = '/bio-link/at/' . $name[1];
elseif (preg_match('~^/bio-link/(?:_next/static/[A-Za-z0-9._/\~-]+|uploads/[A-Za-z0-9._/-]+|[a-z0-9-]+\.(?:svg|png|ico))$~', $path) && !str_contains($path, '..')) $target = $path;
elseif ($path === '/bio-link/api/track' && $method === 'POST') { $target = $path; $body = (string) file_get_contents('php://input', false, null, 0, 2048); }
else { header('Location: /', true, 302); exit; }
if ($body === null && !in_array($method, ['GET', 'HEAD'], true)) { http_response_code(405); exit; }

$send = ['User-Agent: ' . preg_replace('/[^\x20-\x7e]/', '', $_SERVER['HTTP_USER_AGENT'] ?? 'Viola Bio relay'), 'Accept: ' . ($path === '/' ? 'text/html' : '*/*')];
if ($body !== null) $send[] = 'Content-Type: application/json';
if (!empty($_SERVER['HTTP_IF_NONE_MATCH'])) $send[] = 'If-None-Match: ' . preg_replace('/[^\x20-\x7e]/', '', $_SERVER['HTTP_IF_NONE_MATCH']);

$keep = ['content-type', 'cache-control', 'etag', 'last-modified', 'content-security-policy', 'referrer-policy', 'permissions-policy'];
$curl = curl_init($upstream . $target);
curl_setopt_array($curl, [
    CURLOPT_HTTPHEADER => $send, CURLOPT_ENCODING => '', CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 25,
    CURLOPT_NOBODY => $method === 'HEAD',
    CURLOPT_HEADERFUNCTION => function ($curl, string $line) use ($keep): int {
        if (preg_match('~^HTTP/\S+ (\d{3})~', $line, $status)) http_response_code((int) $status[1]);
        elseif (in_array(strtolower(strtok($line, ':')), $keep, true)) header(trim($line));
        return strlen($line);
    },
    CURLOPT_WRITEFUNCTION => function ($curl, string $part): int { echo $part; return strlen($part); },
]);
if ($body !== null) curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
if (!curl_exec($curl) && !headers_sent()) { http_response_code(502); header('Content-Type: text/plain; charset=utf-8'); echo 'This page is not available right now. Please try again.'; }
