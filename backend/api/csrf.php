<?php
/**
 * GET /backend/api/csrf.php
 * Returns current session authentication status and CSRF token.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
requireMethod(['GET']);

$authenticated = !empty($_SESSION['user_id']);
$user = null;

if ($authenticated) {
    $user = [
        'user_id' => (int) $_SESSION['user_id'],
        'full_name' => (string) ($_SESSION['full_name'] ?? ''),
        'email' => (string) ($_SESSION['email'] ?? ''),
    ];
}

sendJson([
    'success' => true,
    'authenticated' => $authenticated,
    'user' => $user,
    'csrf_token' => getCsrfToken(),
]);
