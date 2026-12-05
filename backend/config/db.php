<?php
/**
 * Skill Loop - Database Connection (PDO MySQL)
 *
 * Establishes a secure PDO connection using environment variables or
 * private configuration in backend/config/env.php.
 */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'db.php') {
    http_response_code(403);
    exit('Direct access forbidden.');
}

/**
 * Load private configuration values (env vars take precedence over env.php).
 */
function loadAppEnv(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $fileConfig = [];
    $envFile = __DIR__ . '/env.php';
    if (is_file($envFile) && is_readable($envFile)) {
        $loaded = require $envFile;
        if (is_array($loaded)) {
            $fileConfig = $loaded;
        }
    }

    $keys = [
        'DB_HOST' => '127.0.0.1',
        'DB_PORT' => '3306',
        'DB_NAME' => 'skill_loop_db',
        'DB_USER' => 'root',
        'DB_PASS' => '',
        'ANTHROPIC_API_KEY' => '',
        'CLAUDE_MODEL' => 'claude-sonnet-4-20250514',
        'ALLOWED_ORIGIN' => '',
    ];

    $resolved = [];
    foreach ($keys as $key => $default) {
        $envVal = getenv($key);
        if ($envVal !== false && $envVal !== '') {
            $resolved[$key] = $envVal;
        } elseif (array_key_exists($key, $fileConfig) && $fileConfig[$key] !== null) {
            $resolved[$key] = (string) $fileConfig[$key];
        } else {
            $resolved[$key] = $default;
        }
    }

    $cached = $resolved;
    return $cached;
}

/**
 * Retrieve a single configuration value safely.
 */
function getConfigValue(string $key, string $default = ''): string
{
    $env = loadAppEnv();
    return $env[$key] ?? $default;
}

/**
 * Return a shared PDO instance connected to MySQL.
 */
function getDbConnection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getConfigValue('DB_HOST', '127.0.0.1');
    $port = getConfigValue('DB_PORT', '3306');
    $dbName = getConfigValue('DB_NAME', 'skill_loop_db');
    $user = getConfigValue('DB_USER', 'root');
    $pass = getConfigValue('DB_PASS', '');

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $host,
        $port,
        $dbName
    );

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    try {
        $pdo = new PDO($dsn, $user, $pass, $options);
        return $pdo;
    } catch (PDOException $e) {
        error_log('Skill Loop DB connection failed: ' . $e->getMessage());
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'error' => 'Database connection error. Please verify MySQL is running and configured.',
        ]);
        exit;
    }
}
