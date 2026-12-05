<?php
/**
 * POST / PUT /backend/api/resume-update.php
 * Updates an existing resume and its child sections atomically within a transaction.
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
requireMethod(['POST', 'PUT']);
$userId = requireAuth();

$input = readJsonInput();
requireCsrfToken($input);

$resumeId = (int) ($input['resume_id'] ?? 0);
$pdo = getDbConnection();

assertResumeOwnership($pdo, $resumeId, $userId);
$core = extractResumePayload($input);

$hasEducation = array_key_exists('education', $input) && is_array($input['education']);
$hasSkills = array_key_exists('skills', $input) && is_array($input['skills']);
$hasProjects = array_key_exists('projects', $input) && is_array($input['projects']);
$hasExperience = array_key_exists('experience', $input) && is_array($input['experience']);

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        'UPDATE resumes
         SET resume_title = :resume_title,
             full_name = :full_name,
             email = :email,
             phone = :phone,
             location = :location,
             linkedin_url = :linkedin_url,
             portfolio_url = :portfolio_url,
             target_role = :target_role,
             career_objective = :career_objective,
             professional_summary = :professional_summary
         WHERE resume_id = :resume_id AND user_id = :user_id'
    );

    $stmt->execute([
        ':resume_title' => $core['resume_title'],
        ':full_name' => $core['full_name'],
        ':email' => $core['email'],
        ':phone' => $core['phone'],
        ':location' => $core['location'],
        ':linkedin_url' => $core['linkedin_url'],
        ':portfolio_url' => $core['portfolio_url'],
        ':target_role' => $core['target_role'],
        ':career_objective' => $core['career_objective'],
        ':professional_summary' => $core['professional_summary'],
        ':resume_id' => $resumeId,
        ':user_id' => $userId,
    ]);

    if ($hasEducation) {
        syncResumeEducation($pdo, $resumeId, $input['education']);
    }
    if ($hasSkills) {
        syncResumeSkills($pdo, $userId, $resumeId, $input['skills']);
    }
    if ($hasProjects) {
        syncResumeProjects($pdo, $resumeId, $input['projects']);
    }
    if ($hasExperience) {
        syncResumeExperience($pdo, $resumeId, $input['experience']);
    }

    $pdo->commit();

    sendJson([
        'success' => true,
        'message' => 'Resume updated successfully.',
        'resume_id' => $resumeId,
    ]);
} catch (InvalidArgumentException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    sendJson(['success' => false, 'error' => $e->getMessage()], 422);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Resume update error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to update resume.'], 500);
}
