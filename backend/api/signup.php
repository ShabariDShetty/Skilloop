<?php
/**
 * POST /backend/api/signup.php
 * Registers a new user account with hashed password and creates an authenticated session.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
requireMethod(['POST']);

$input = readJsonInput();
requireCsrfToken($input);

$fullName = cleanText($input['full_name'] ?? '', 100);
$email = strtolower(cleanText($input['email'] ?? '', 150));
$password = (string) ($input['password'] ?? '');
$confirmPassword = (string) ($input['confirm_password'] ?? '');

if ($fullName === '' || strlen($fullName) < 2) {
    sendJson(['success' => false, 'error' => 'Please enter your full name (at least 2 characters).'], 422);
}

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendJson(['success' => false, 'error' => 'Please enter a valid email address.'], 422);
}

if (strlen($password) < 8 || strlen($password) > 128) {
    sendJson(['success' => false, 'error' => 'Password must be between 8 and 128 characters.'], 422);
}

if ($password !== $confirmPassword) {
    sendJson(['success' => false, 'error' => 'Passwords do not match.'], 422);
}

try {
    $pdo = getDbConnection();

    // Check for duplicate email
    $checkStmt = $pdo->prepare('SELECT user_id FROM users WHERE email = :email LIMIT 1');
    $checkStmt->execute([':email' => $email]);
    if ($checkStmt->fetch()) {
        sendJson(['success' => false, 'error' => 'An account with this email already exists.'], 409);
    }

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    $insertStmt = $pdo->prepare(
        'INSERT INTO users (full_name, email, password) VALUES (:full_name, :email, :password)'
    );
    $insertStmt->execute([
        ':full_name' => $fullName,
        ':email' => $email,
        ':password' => $passwordHash,
    ]);

    $userId = (int) $pdo->lastInsertId();

    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    $_SESSION['full_name'] = $fullName;
    $_SESSION['email'] = $email;
    $newCsrf = rotateCsrfToken();

    sendJson([
        'success' => true,
        'message' => 'Account created successfully.',
        'user' => [
            'user_id' => $userId,
            'full_name' => $fullName,
            'email' => $email,
        ],
        'csrf_token' => $newCsrf,
    ], 201);
} catch (PDOException $e) {
    error_log('Signup error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Unable to create account right now. Please try again.'], 500);
}
