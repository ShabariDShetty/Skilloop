<?php
/**
 * POST / DELETE /backend/api/resume-delete.php
 * Deletes a resume owned by the authenticated user (cascading to child records).
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
requireMethod(['POST', 'DELETE']);
$userId = requireAuth();

$input = readJsonInput();
requireCsrfToken($input);

$resumeId = (int) ($input['resume_id'] ?? $_GET['resume_id'] ?? 0);

try {
    $pdo = getDbConnection();
    assertResumeOwnership($pdo, $resumeId, $userId);

    $stmt = $pdo->prepare('DELETE FROM resumes WHERE resume_id = :resume_id AND user_id = :user_id');
    $stmt->execute([':resume_id' => $resumeId, ':user_id' => $userId]);

    sendJson([
        'success' => true,
        'message' => 'Resume deleted successfully.',
    ]);
} catch (PDOException $e) {
    error_log('Resume delete error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to delete resume.'], 500);
}
