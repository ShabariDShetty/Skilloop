<?php
/**
 * Skill Loop - Session, CORS, CSRF, and Request/Response Helpers
 */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'session.php') {
    http_response_code(403);
    exit('Direct access forbidden.');
}

require_once __DIR__ . '/db.php';

/**
 * Apply CORS headers if ALLOWED_ORIGIN is configured for split-domain deployment.
 */
function applyCorsHeaders(): void
{
    $allowedOrigin = trim(getConfigValue('ALLOWED_ORIGIN', ''));
    $requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';

    if ($allowedOrigin !== '' && $requestOrigin !== '') {
        $allowedList = array_map('trim', explode(',', $allowedOrigin));
        if (in_array($requestOrigin, $allowedList, true)) {
            header('Access-Control-Allow-Origin: ' . $requestOrigin);
            header('Vary: Origin');
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
            header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
        }
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/**
 * Initialize secure PHP session and ensure a CSRF token exists.
 */
function initAppSession(): void
{
    applyCorsHeaders();

    if (session_status() === PHP_SESSION_NONE) {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['SERVER_PORT'] ?? '') === '443')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        $allowedOrigin = trim(getConfigValue('ALLOWED_ORIGIN', ''));
        $sameSite = ($allowedOrigin !== '' && $isHttps) ? 'None' : 'Lax';

        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'domain' => '',
            'secure' => $isHttps,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        session_name('SKILLLOOP_SESSID');
        session_start();
    }

    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}

/**
 * Send a JSON response and terminate execution.
 */
function sendJson(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Ensure the HTTP method matches one of the allowed methods.
 */
function requireMethod(array $allowedMethods): string
{
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    $normalized = array_map('strtoupper', $allowedMethods);
    if (!in_array($method, $normalized, true)) {
        sendJson([
            'success' => false,
            'error' => 'Method not allowed.',
        ], 405);
    }
    return $method;
}

/**
 * Parse JSON request body safely.
 */
function readJsonInput(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson([
            'success' => false,
            'error' => 'Invalid JSON request payload.',
        ], 400);
    }

    return $decoded;
}

/**
 * Return current CSRF token.
 */
function getCsrfToken(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string) $_SESSION['csrf_token'];
}

/**
 * Rotate CSRF token (called on login/signup).
 */
function rotateCsrfToken(): string
{
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

/**
 * Verify CSRF token from X-CSRF-Token header or request payload.
 */
function requireCsrfToken(?array $input = null): void
{
    $sessionToken = $_SESSION['csrf_token'] ?? '';
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';

    if ($provided === '' && $input !== null && isset($input['csrf_token'])) {
        $provided = (string) $input['csrf_token'];
    }
    if ($provided === '' && isset($_POST['csrf_token'])) {
        $provided = (string) $_POST['csrf_token'];
    }

    if ($sessionToken === '' || $provided === '' || !hash_equals($sessionToken, $provided)) {
        sendJson([
            'success' => false,
            'error' => 'Invalid or missing CSRF security token. Please refresh the page and try again.',
        ], 403);
    }
}

/**
 * Require an authenticated user and return their user_id.
 */
function requireAuth(): int
{
    if (empty($_SESSION['user_id'])) {
        sendJson([
            'success' => false,
            'error' => 'Authentication required. Please log in.',
        ], 401);
    }
    return (int) $_SESSION['user_id'];
}

/**
 * Clean and bound a text field.
 */
function cleanText($value, int $maxLength = 500): string
{
    $str = trim((string) ($value ?? ''));
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLength, 'UTF-8');
    }
    return substr($str, 0, $maxLength);
}

/**
 * Validate optional URL (returns empty string if blank, or null if invalid).
 */
function validateOptionalUrl(?string $url, int $maxLength = 255): ?string
{
    $trimmed = cleanText($url ?? '', $maxLength);
    if ($trimmed === '') {
        return '';
    }
    if (!preg_match('/^https?:\/\//i', $trimmed)) {
        $trimmed = 'https://' . $trimmed;
    }
    if (filter_var($trimmed, FILTER_VALIDATE_URL) === false) {
        return null;
    }
    return $trimmed;
}
