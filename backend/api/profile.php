<?php
/**
 * GET / PUT / POST /backend/api/profile.php
 * Fetches or updates the logged-in user's profile and optionally changes their password.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
$method = requireMethod(['GET', 'POST', 'PUT']);
$userId = requireAuth();

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT user_id, full_name, email, phone, location, linkedin_url, portfolio_url, created_at
             FROM users WHERE user_id = :user_id LIMIT 1'
        );
        $stmt->execute([':user_id' => $userId]);
        $profile = $stmt->fetch();

        if (!$profile) {
            sendJson(['success' => false, 'error' => 'User account not found.'], 404);
        }

        $statsStmt = $pdo->prepare(
            'SELECT
                (SELECT COUNT(*) FROM resumes WHERE user_id = :u1) AS resume_count,
                (SELECT COUNT(*) FROM skills WHERE user_id = :u2) AS skill_count,
                (SELECT COUNT(*) FROM ai_recommendations WHERE user_id = :u3) AS recommendation_count'
        );
        $statsStmt->execute([':u1' => $userId, ':u2' => $userId, ':u3' => $userId]);
        $stats = $statsStmt->fetch() ?: ['resume_count' => 0, 'skill_count' => 0, 'recommendation_count' => 0];

        $skillsStmt = $pdo->prepare(
            'SELECT skill_id, skill_name, category, proficiency
             FROM skills WHERE user_id = :user_id ORDER BY skill_name ASC'
        );
        $skillsStmt->execute([':user_id' => $userId]);
        $skills = $skillsStmt->fetchAll();

        sendJson([
            'success' => true,
            'profile' => $profile,
            'stats' => [
                'resume_count' => (int) $stats['resume_count'],
                'skill_count' => (int) $stats['skill_count'],
                'recommendation_count' => (int) $stats['recommendation_count'],
            ],
            'skills' => $skills,
        ]);
    }

    // POST or PUT: update profile
    $input = readJsonInput();
    requireCsrfToken($input);

    $fullName = cleanText($input['full_name'] ?? '', 100);
    $email = strtolower(cleanText($input['email'] ?? '', 150));
    $phone = cleanText($input['phone'] ?? '', 30);
    $location = cleanText($input['location'] ?? '', 120);
    $linkedin = validateOptionalUrl($input['linkedin_url'] ?? '', 255);
    $portfolio = validateOptionalUrl($input['portfolio_url'] ?? '', 255);

    if ($fullName === '' || strlen($fullName) < 2) {
        sendJson(['success' => false, 'error' => 'Full name must be at least 2 characters.'], 422);
    }

    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJson(['success' => false, 'error' => 'Please enter a valid email address.'], 422);
    }

    if ($linkedin === null) {
        sendJson(['success' => false, 'error' => 'Please enter a valid LinkedIn URL.'], 422);
    }

    if ($portfolio === null) {
        sendJson(['success' => false, 'error' => 'Please enter a valid Portfolio URL.'], 422);
    }

    // Check email uniqueness if changed
    $emailStmt = $pdo->prepare('SELECT user_id FROM users WHERE email = :email AND user_id <> :user_id LIMIT 1');
    $emailStmt->execute([':email' => $email, ':user_id' => $userId]);
    if ($emailStmt->fetch()) {
        sendJson(['success' => false, 'error' => 'That email address is already registered to another account.'], 409);
    }

    $currentPassword = (string) ($input['current_password'] ?? '');
    $newPassword = (string) ($input['new_password'] ?? '');
    $updatePasswordHash = null;

    if ($newPassword !== '' || $currentPassword !== '') {
        if ($currentPassword === '' || $newPassword === '') {
            sendJson(['success' => false, 'error' => 'Both current password and new password are required to change your password.'], 422);
        }
        if (strlen($newPassword) < 8 || strlen($newPassword) > 128) {
            sendJson(['success' => false, 'error' => 'New password must be between 8 and 128 characters.'], 422);
        }

        $pwStmt = $pdo->prepare('SELECT password FROM users WHERE user_id = :user_id LIMIT 1');
        $pwStmt->execute([':user_id' => $userId]);
        $row = $pwStmt->fetch();
        if (!$row || !password_verify($currentPassword, $row['password'])) {
            sendJson(['success' => false, 'error' => 'Current password is incorrect.'], 403);
        }

        $updatePasswordHash = password_hash($newPassword, PASSWORD_DEFAULT);
    }

    if ($updatePasswordHash !== null) {
        $stmt = $pdo->prepare(
            'UPDATE users
             SET full_name = :full_name,
                 email = :email,
                 phone = :phone,
                 location = :location,
                 linkedin_url = :linkedin_url,
                 portfolio_url = :portfolio_url,
                 password = :password
             WHERE user_id = :user_id'
        );
        $stmt->execute([
            ':full_name' => $fullName,
            ':email' => $email,
            ':phone' => $phone !== '' ? $phone : null,
            ':location' => $location !== '' ? $location : null,
            ':linkedin_url' => $linkedin !== '' ? $linkedin : null,
            ':portfolio_url' => $portfolio !== '' ? $portfolio : null,
            ':password' => $updatePasswordHash,
            ':user_id' => $userId,
        ]);
    } else {
        $stmt = $pdo->prepare(
            'UPDATE users
             SET full_name = :full_name,
                 email = :email,
                 phone = :phone,
                 location = :location,
                 linkedin_url = :linkedin_url,
                 portfolio_url = :portfolio_url
             WHERE user_id = :user_id'
        );
        $stmt->execute([
            ':full_name' => $fullName,
            ':email' => $email,
            ':phone' => $phone !== '' ? $phone : null,
            ':location' => $location !== '' ? $location : null,
            ':linkedin_url' => $linkedin !== '' ? $linkedin : null,
            ':portfolio_url' => $portfolio !== '' ? $portfolio : null,
            ':user_id' => $userId,
        ]);
    }

    $_SESSION['full_name'] = $fullName;
    $_SESSION['email'] = $email;

    sendJson([
        'success' => true,
        'message' => 'Profile updated successfully.',
        'profile' => [
            'user_id' => $userId,
            'full_name' => $fullName,
            'email' => $email,
            'phone' => $phone,
            'location' => $location,
            'linkedin_url' => $linkedin,
            'portfolio_url' => $portfolio,
        ],
    ]);
} catch (PDOException $e) {
    error_log('Profile error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to process profile request.'], 500);
}
