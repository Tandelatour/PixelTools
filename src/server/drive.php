<?php
/**
 * Relay between PixelTools and the user's Seafile drive, which refuses calls
 * from another site. It only reads and writes the PNG files of one folder.
 *
 * The password goes through and is never kept. The drive's access token stays
 * in an HttpOnly cookie that scripts can't read. Nothing is stored here.
 */
declare(strict_types=1);

const FOLDER = '/CosyRPG/Graphismes';
const COOKIE = 'pixeltools_drive';
const MAX_BYTES = 8 * 1024 * 1024;

// Another drive can only be named when testing on a developer's computer.
define('DRIVE', PHP_SAPI === 'cli-server' ? (getenv('DRIVE_URL') ?: 'http://127.0.0.1:9') : 'https://drive.tanlatour.fr');

function answer(int $code, array $body): never
{
    http_response_code($code);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($body);
    exit;
}

/** @return array{code:int, body:string, otp:bool} */
function call(string $method, string $url, ?string $token = null, mixed $fields = null, array $headers = []): array
{
    // The drive gives absolute links for files: the token and the files only ever go to the drive.
    if (!str_starts_with($url, DRIVE . '/')) {
        answer(502, ['error' => 'drive']);
    }
    $otp = false;
    if ($token !== null) {
        $headers[] = 'Authorization: Token ' . $token;
    }
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_HEADERFUNCTION => function ($c, string $line) use (&$otp): int {
            if (stripos($line, 'X-Seafile-OTP:') === 0) {
                $otp = true;
            }
            return strlen($line);
        },
    ]);
    if ($fields !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, $fields);
    }
    $body = curl_exec($curl);
    $code = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    if ($body === false || $code === 0 || $code >= 500) {
        answer(502, ['error' => 'drive']);
    }
    return ['code' => $code, 'body' => (string) $body, 'otp' => $otp];
}

function keep(string $value, int $until): void
{
    setcookie(COOKIE, $value, [
        'expires' => $until,
        'path' => strtok($_SERVER['REQUEST_URI'] ?? '/drive.php', '?'),
        'secure' => PHP_SAPI !== 'cli-server',
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

function fileName(array $in): string
{
    $name = $in['name'] ?? '';
    if (!is_string($name) || !preg_match('/^[a-z0-9-]{1,120}\.png$/D', $name)) {
        answer(400, ['error' => 'name']);
    }
    return $name;
}

/** A link the drive gives as a JSON string. */
function link_(array $response): string
{
    $url = json_decode($response['body']);
    if ($response['code'] !== 200 || !is_string($url)) {
        answer($response['code'] === 404 ? 404 : 502, ['error' => 'file']);
    }
    return $url;
}

// Only the editor's own page may ask: same origin, in JSON.
$origin = parse_url($_SERVER['HTTP_ORIGIN'] ?? '');
$from = is_array($origin) ? ($origin['host'] ?? '') . (isset($origin['port']) ? ':' . $origin['port'] : '') : '';
if (
    $_SERVER['REQUEST_METHOD'] !== 'POST'
    || $from === ''
    || $from !== ($_SERVER['HTTP_HOST'] ?? '')
    || !str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')
) {
    answer(403, ['error' => 'forbidden']);
}
$in = json_decode((string) file_get_contents('php://input', false, null, 0, 2 * MAX_BYTES), true);
if (!is_array($in)) {
    answer(400, ['error' => 'json']);
}
$action = $in['action'] ?? '';

if ($action === 'logout') {
    keep('', 1);
    answer(200, ['ok' => true]);
}

if ($action === 'login') {
    $user = $in['user'] ?? '';
    $password = $in['password'] ?? '';
    $code = $in['code'] ?? '';
    if (!is_string($user) || !is_string($password) || !is_string($code) || $user === '' || $password === '') {
        answer(400, ['error' => 'login']);
    }
    $headers = preg_match('/^\d{6}$/D', $code) ? ['X-SEAFILE-OTP: ' . $code] : [];
    $response = call('POST', DRIVE . '/api2/auth-token/', null, http_build_query(['username' => $user, 'password' => $password]), $headers);
    $token = json_decode($response['body'], true)['token'] ?? null;
    if (!is_string($token) || !preg_match('/^[A-Za-z0-9]+$/D', $token)) {
        answer(401, ['error' => $response['code'] === 429 ? 'drive' : ($response['otp'] ? 'code' : 'login')]);
    }
    // The library that holds the folder.
    $repos = json_decode(call('GET', DRIVE . '/api2/repos/?type=mine', $token)['body'], true);
    foreach (is_array($repos) ? $repos : [] as $repo) {
        $id = $repo['id'] ?? '';
        if (!is_string($id) || !preg_match('/^[0-9a-f-]{36}$/D', $id) || !empty($repo['encrypted'])) {
            continue;
        }
        if (call('GET', DRIVE . "/api2/repos/$id/dir/?p=" . rawurlencode(FOLDER), $token)['code'] === 200) {
            keep($token . '.' . $id, time() + 90 * 86400);
            answer(200, ['ok' => true]);
        }
    }
    answer(404, ['error' => 'folder']);
}

if (!preg_match('/^([A-Za-z0-9]+)\.([0-9a-f-]{36})$/D', $_COOKIE[COOKIE] ?? '', $match)) {
    answer(401, ['error' => 'off']);
}
[, $token, $repo] = $match;
$api = DRIVE . "/api2/repos/$repo";

if ($action === 'list') {
    $response = call('GET', "$api/dir/?p=" . rawurlencode(FOLDER), $token);
    if ($response['code'] === 401 || $response['code'] === 403) {
        keep('', 1);
        answer(401, ['error' => 'off']);
    }
    $entries = json_decode($response['body'], true);
    if ($response['code'] !== 200 || !is_array($entries)) {
        answer(502, ['error' => 'drive']);
    }
    $files = [];
    foreach ($entries as $entry) {
        if (($entry['type'] ?? '') === 'file' && preg_match('/^[a-z0-9-]{1,120}\.png$/D', $entry['name'])) {
            $files[] = ['name' => $entry['name'], 'version' => $entry['id'], 'time' => $entry['mtime']];
        }
    }
    answer(200, ['files' => $files]);
}

if ($action === 'get') {
    $path = rawurlencode(FOLDER . '/' . fileName($in));
    $file = call('GET', link_(call('GET', "$api/file/?p=$path", $token)));
    if ($file['code'] !== 200 || strlen($file['body']) > MAX_BYTES) {
        answer(502, ['error' => 'file']);
    }
    answer(200, ['png' => base64_encode($file['body'])]);
}

if ($action === 'put') {
    $name = fileName($in);
    $png = is_string($in['png'] ?? null) ? base64_decode($in['png'], true) : false;
    if ($png === false || strlen($png) > MAX_BYTES || !str_starts_with($png, "\x89PNG\r\n\x1a\n")) {
        answer(400, ['error' => 'png']);
    }
    $link = link_(call('GET', "$api/upload-link/?p=" . rawurlencode(FOLDER), $token));
    $response = call('POST', $link . '?ret-json=1', $token, [
        'parent_dir' => FOLDER,
        'replace' => '1',
        'file' => new CURLStringFile($png, $name, 'image/png'),
    ]);
    $version = json_decode($response['body'], true)[0]['id'] ?? null;
    if ($response['code'] !== 200 || !is_string($version)) {
        answer(502, ['error' => 'file']);
    }
    answer(200, ['version' => $version]);
}

if ($action === 'remove') {
    // The drive keeps it in its trash.
    $response = call('DELETE', "$api/file/?p=" . rawurlencode(FOLDER . '/' . fileName($in)), $token);
    if ($response['code'] !== 200 && $response['code'] !== 404) {
        answer(502, ['error' => 'file']);
    }
    answer(200, ['ok' => true]);
}

answer(400, ['error' => 'action']);
