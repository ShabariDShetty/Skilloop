<?php
/**
 * GET /backend/api/resume-get.php?resume_id=123
 * Fetches a single resume and all associated education, skills, projects, and experience records.
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
requireMethod(['GET']);
$userId = requireAuth();

$resumeId = (int) ($_GET['resume_id'] ?? $_GET['id'] ?? 0);

try {
    $pdo = getDbConnection();
    $resume = fetchCompleteResume($pdo, $resumeId, $userId);

    sendJson([
        'success' => true,
        'resume' => $resume,
    ]);
} catch (PDOException $e) {
    error_log('Resume get error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to load resume details.'], 500);
}
