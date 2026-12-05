<?php
/**
 * POST /backend/api/login.php
 * Authenticates a user using password_verify() and regenerates the PHP session ID.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
requireMethod(['POST']);

$input = readJsonInput();
requireCsrfToken($input);

$email = strtolower(cleanText($input['email'] ?? '', 150));
$password = (string) ($input['password'] ?? '');

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendJson(['success' => false, 'error' => 'Please enter a valid email address.'], 422);
}

if ($password === '') {
    sendJson(['success' => false, 'error' => 'Please enter your password.'], 422);
}

try {
    $pdo = getDbConnection();

    $stmt = $pdo->prepare(
        'SELECT user_id, full_name, email, password FROM users WHERE email = :email LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        sendJson(['success' => false, 'error' => 'Invalid email or password.'], 401);
    }

    // Rehash transparently if PHP upgrades default algorithm cost
    if (password_needs_rehash($user['password'], PASSWORD_DEFAULT)) {
        $newHash = password_hash($password, PASSWORD_DEFAULT);
        $rehashStmt = $pdo->prepare('UPDATE users SET password = :password WHERE user_id = :user_id');
        $rehashStmt->execute([
            ':password' => $newHash,
            ':user_id' => (int) $user['user_id'],
        ]);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['user_id'];
    $_SESSION['full_name'] = $user['full_name'];
    $_SESSION['email'] = $user['email'];
    $newCsrf = rotateCsrfToken();

    sendJson([
        'success' => true,
        'message' => 'Login successful.',
        'user' => [
            'user_id' => (int) $user['user_id'],
            'full_name' => $user['full_name'],
            'email' => $user['email'],
        ],
        'csrf_token' => $newCsrf,
    ]);
} catch (PDOException $e) {
    error_log('Login error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Unable to process login. Please try again.'], 500);
}
