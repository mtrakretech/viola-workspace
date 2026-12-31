<?php

/**
 * Stands in for the outside store in the tests. It keeps everything in VAULT_HOME, turned over byte by byte so that a copy
 * is never mistaken for the file itself. "say" in that folder makes it fail: {"put": {"exit": 4, "wait": 30}}.
 */
$home = getenv('VAULT_HOME');
[$verb, $in] = [$argv[1] ?? '', array_slice($argv, 2)];
file_put_contents("$home/calls", $verb.' '.implode(' ', array_map('basename', $in))."\n", FILE_APPEND);
file_put_contents("$home/procs", getenv('GOMAXPROCS')."\n", FILE_APPEND);
$say = json_decode((string) @file_get_contents("$home/say"), true)[$verb] ?? [];
$stop = function (int $code, string $words, ?int $wait = null): never {
    fwrite(STDERR, json_encode(array_filter(['error' => $words, 'wait' => $wait]))."\n");
    exit($code);
};
if (isset($say['slow'])) usleep((int) ($say['slow'] * 1e6));
if (isset($say['exit'])) $stop($say['exit'], 'Pretended', $say['wait'] ?? null);
$place = fn ($id) => "$home/store-".(int) $id;
$open = function () use ($in, $place, $stop) {
    if (!is_file($place($in[0]))) $stop(3, 'Not there');
    [$folder, $part, $bytes] = [$in[1], $in[2], (int) $in[3]];
    [$head, $body] = explode("\n", file_get_contents($place($in[0])), 2);
    if ($head !== "$folder $part $bytes") $stop(2, 'Another file');
    return ~$body;
};
switch ($verb) {
    case 'hello': echo "{}\n"; break;
    case 'put':
        if (!is_file($in[0])) $stop(2, 'No such file');
        $body = file_get_contents($in[0]); $id = count(glob("$home/store-*")) + 100;
        while (is_file($place($id))) $id++;
        file_put_contents($place($id), "$in[1] $in[2] ".strlen($body)."\n".~$body);
        echo json_encode(['message' => $id, 'bytes' => strlen($body), 'sha256' => hash('sha256', $body)])."\n"; break;
    case 'get':
        $body = $open(); $from = (int) ($in[4] ?? 0); $to = (int) ($in[5] ?? strlen($body) - 1);
        echo substr($body, $from, $to - $from + 1); break;
    case 'check': hash('sha256', $open()) === $in[4] || $stop(6, 'Changed'); break;
    case 'drop': foreach ($in as $one) @unlink($place($one)); break;
    default: $stop(2, 'Wrong call');
}
